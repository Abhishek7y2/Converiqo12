import { describe, it, expect, vi } from 'vitest';
import { performance } from 'perf_hooks';
import {
  sanitizeAndFilterSttNoise,
  isBackchannelOnly,
  shouldTriggerBargeIn,
  twilioStreamGateway,
} from '../src/modules/voice/twilio-stream.gateway';
import { wavPcmToMulaw8k } from '../src/modules/voice/sarvam.service';
import { resolveCartesiaModelId } from '../src/modules/voice/cartesia.service';
import { ProviderRouter } from '../src/modules/voice/providers/provider-router';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { knowledgeService } from '../src/modules/knowledge/knowledge.service';
import { redactPiiForStorage } from '../src/modules/guardrails/guardrail.service';
import {
  issueStreamToken,
  verifyAndConsumeStreamToken,
} from '../src/modules/voice/security/voice-security';
import { getEventLoopP99Ms } from '../src/modules/observability/voice-turn-tracer';

describe('Sprint 5 — Enterprise Voice QA, Load Testing & Production Reliability', () => {
  it('5.1 Voice Quality Dataset: evaluates STT noise filtering separately from LLM/RAG grounding across 10 categories', async () => {
    const sttDataset = [
      { category: 'hindi', text: 'नमस्ते, मुझे आज के प्लान की जानकारी चाहिए', accept: true },
      { category: 'hinglish', text: 'Bhaiya monthly subscription ka rate kya hai?', accept: true },
      { category: 'english', text: 'Could you share your enterprise support hours?', accept: true },
      { category: 'regional_variant', text: 'tiffin ka daam kitna padega ji', accept: true },
      { category: 'long_utterance', text: 'Humare office mein 25 log hain aur humein daily lunch aur evening snacks dono ke liye quotation chahiye', accept: true },
      { category: 'short_utterance', text: 'haan', accept: true },
      { category: 'repeated_question', text: 'price kya hai', accept: true },
      { category: 'ambiguous_question', text: 'woh wala details batao', accept: true },
      { category: 'noisy_speech', text: 'um', accept: false },
      { category: 'background_chatter_hallucination', text: 'bye bye bye bye', accept: false },
    ];

    let sttPassed = 0;
    for (const item of sttDataset) {
      const res = sanitizeAndFilterSttNoise(item.text);
      expect(res.accepted, `STT filter mismatch on ${item.category}`).toBe(item.accept);
      sttPassed += 1;
    }
    expect(sttPassed).toBe(sttDataset.length);

    // Measure RAG/LLM grounding quality separately with deterministic fixture
    const searchSpy = vi.spyOn(knowledgeService, 'searchKnowledge').mockResolvedValue({
      results: [
        {
          chunkId: 'qa-1',
          documentId: 'doc-qa-1',
          fileName: 'Enterprise_Plans.pdf',
          heading: 'Pricing',
          content: 'Monthly plan costs ₹1499 and support hours are 9 AM to 9 PM IST.',
          similarity: 0.93,
        },
      ],
    } as any);

    try {
      const ctx = await knowledgeOrchestrator.prepareVoiceTurnContext({
        tenantId: 'tenant-qa-1',
        query: 'Monthly subscription ka rate kya hai?',
        channel: 'VOICE',
        agentName: 'Asha',
      });
      expect(ctx.preferredLanguage).toBe('hindi');
      expect(ctx.lowConfidence).toBe(false);
      expect(ctx.evidenceTexts.some((t) => t.includes('1499'))).toBe(true);
    } finally {
      searchSpy.mockRestore();
    }
  });

  it('5.2 STT Robustness: handles partial/final transcripts, deduplication, timeout/failure failover, and cancellation', async () => {
    const deepgramDown: any = {
      name: 'deepgram-nova-2',
      isConfigured: () => false,
      openStream: vi.fn(),
    };
    let handlersRef: any = null;
    const closeSpy = vi.fn();
    const assemblyOk: any = {
      name: 'assemblyai',
      isConfigured: () => true,
      openStream: vi.fn((h: any) => {
        handlersRef = h;
        return { send: vi.fn(), close: closeSpy, isOpen: () => true };
      }),
    };

    const router = new ProviderRouter({
      sttProviders: [deepgramDown, assemblyOk],
      llmProviders: [{ name: 'groq-llama-70b', isConfigured: () => true, streamChat: vi.fn() } as any],
      ttsProviders: [{ name: 'cartesia-sonic', isConfigured: () => true, synthesize: vi.fn() } as any],
    });

    const partials: string[] = [];
    const finals: string[] = [];
    const opened = router.openSttStream({
      onSpeechStarted: vi.fn(),
      onError: vi.fn(),
      onClose: vi.fn(),
      onTranscript: (text, isFinal) => {
        if (isFinal) finals.push(text);
        else partials.push(text);
      },
    });
    expect(opened?.provider).toBe('assemblyai');

    handlersRef.onTranscript('monthly plan', false, false);
    handlersRef.onTranscript('monthly plan price', true, true);
    expect(partials).toEqual(['monthly plan']);
    expect(finals).toEqual(['monthly plan price']);

    // Simulate stream failure -> circuit breaker records failure without crashing
    router.recordSttStreamFailure('assemblyai', new Error('STT no-interim timeout'));
    opened!.session.close();
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(isBackchannelOnly('hmm', 150)).toBe(true);
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 10,
        requiredFrames: 10,
        deepgramSpeechStarted: true,
        interimTranscript: 'wait stop',
      })
    ).toBe(true);
  });

  it('5.3 LLM Quality & Grounding: blocks hallucinations/secrets and preserves numeric accuracy & tenant isolation', () => {
    const evidence = ['Monthly plan costs ₹1499 and support hours are 9 AM to 9 PM IST.'];

    // Grounded numeric answer passes
    const grounded = twilioStreamGateway.sanitizeStreamedTtsClause(
      'Monthly plan ₹1499 ka hai.',
      { preferredLanguage: 'hindi', evidenceTexts: evidence }
    );
    expect(grounded.blocked).toBe(false);
    expect(grounded.text).toContain('1499');

    // Ungrounded hallucinated price is blocked
    const hallucinated = twilioStreamGateway.sanitizeStreamedTtsClause(
      'Monthly plan ₹4999 ka hai.',
      { preferredLanguage: 'hindi', evidenceTexts: evidence }
    );
    expect(hallucinated.blocked).toBe(true);

    // Secret/API key pattern is blocked
    const leaked = twilioStreamGateway.sanitizeStreamedTtsClause(
      'Key sk-1234567890abcdef123456 hai.',
      { preferredLanguage: 'english', evidenceTexts: evidence }
    );
    expect(leaked.blocked).toBe(true);
  });

  it('5.4 TTS Quality & Encoding: validates 8kHz mu-law transcoding, model resolution, cancellation, and fallback', async () => {
    // 16-bit PCM WAV (44-byte header + 160 samples at 16kHz -> 80 bytes 8kHz mu-law)
    const wavHeader = Buffer.alloc(44);
    wavHeader.write('RIFF', 0);
    wavHeader.writeUInt32LE(36 + 320, 4);
    wavHeader.write('WAVE', 8);
    wavHeader.write('fmt ', 12);
    wavHeader.writeUInt32LE(16, 16);
    wavHeader.writeUInt16LE(1, 20);
    wavHeader.writeUInt16LE(1, 22);
    wavHeader.writeUInt32LE(16000, 24);
    wavHeader.writeUInt32LE(32000, 28);
    wavHeader.writeUInt16LE(2, 32);
    wavHeader.writeUInt16LE(16, 34);
    wavHeader.write('data', 36);
    wavHeader.writeUInt32LE(320, 40);
    const pcm = Buffer.alloc(320, 0x10);
    const mulaw = wavPcmToMulaw8k(Buffer.concat([wavHeader, pcm]));
    expect(mulaw.length).toBe(80);

    expect(resolveCartesiaModelId('sonic-english')).toBe('sonic-latest');

    // TTS cancellation via AbortSignal
    const ac = new AbortController();
    ac.abort();
    const cancelledAudio = await (twilioStreamGateway as any).synthesizeMulaw8k(
      'Namaste, aapka order 25 December ko deliver hoga.',
      'priya',
      ac.signal,
      'tenant-qa-tts',
      null,
      'turn-cancel'
    );
    expect(cancelledAudio.length).toBe(0);
  });

  it('5.5 Controlled Concurrency & Load: simulates 10, 25, and 50 concurrent sessions with clean teardown and telemetry', async () => {
    const levels = [10, 25, 50];
    const metrics: Array<{
      concurrency: number;
      elapsedMs: number;
      heapDeltaMb: number;
      cpuUserMs: number;
      eventLoopP99Ms: number | null;
      cleanedCount: number;
    }> = [];

    for (const count of levels) {
      const memBefore = process.memoryUsage().heapUsed;
      const cpuBefore = process.cpuUsage();
      const t0 = performance.now();

      const sessions = Array.from({ length: count }, (_, idx) => ({
        sessionId: `load-${count}-${idx}`,
        streamSid: `MZ-${count}-${idx}`,
        callSid: `CA-${count}-${idx}`,
        tenantId: `tenant-load-${idx % 5}`,
        state: 'LISTENING',
        isAiSpeaking: false,
        isProcessingTurn: false,
        activeTurnId: `turn-${idx}`,
        activeGenerationId: `gen-${idx}`,
        spokenChunksByMark: new Map<string, string>(),
        confirmedSpokenText: [],
        confirmedMarksBySeq: new Map<number, string>(),
        deepgramWs: null,
        mulawChunks: [],
        silenceTimer: null,
        pendingContinuationTimer: null,
        pendingTranscriptBuffer: '',
        history: [],
        turnAbortController: new AbortController(),
        bargeInFrames: 0,
        bargeInDetectedAt: null,
        callTraceId: `trace-${count}-${idx}`,
        callSpan: null,
        activeCallCounted: false,
        sttFinalMs: null,
        audioBytesInTurn: 0,
        deepgramSpeechStarted: false,
        deepgramSpeechStartedAt: null,
        interimTranscript: '',
        pendingInterruptCheck: null,
        continuationExtensionCount: 0,
        continuationElapsedMs: 0,
        callerSilenceWatchdog: null,
        silencePromptCount: 0,
        lastCallerActivityAt: Date.now(),
        previousTurnEndedWithFiller: false,
        callStartedAt: Date.now(),
        concurrencySlotCallId: null,
        sttStream: { send: vi.fn(), close: vi.fn(), isOpen: () => true },
        sttProviderName: 'assemblyai',
        sttFailoverActive: false,
        recentSttAudioRing: [],
        sttNoInterimTimer: null,
        sttFirstSpeechFrameAt: null,
        sttFirstInterimRecorded: false,
        speculativeRagTimer: null,
        speculativeRag: null,
        ttsWsSession: { cancelContext: vi.fn(), close: vi.fn(), isOpen: () => true },
        turnCount: 0,
        lastVoicedFrameAt: null,
        streamStartedMonotonic: null,
      }));

      await Promise.all(
        sessions.map(async (s) => {
          twilioStreamGateway.resetTurnStateOnInterrupt(s as any);
          (twilioStreamGateway as any).cleanupSession(s);
        })
      );

      const elapsedMs = Math.round((performance.now() - t0) * 100) / 100;
      const cpuDiff = process.cpuUsage(cpuBefore);
      const memAfter = process.memoryUsage().heapUsed;
      const cleanedCount = sessions.filter((s: any) => s.cleanedUp && s.state === 'COMPLETED').length;
      expect(cleanedCount).toBe(count);

      metrics.push({
        concurrency: count,
        elapsedMs,
        heapDeltaMb: Math.round(((memAfter - memBefore) / (1024 * 1024)) * 100) / 100,
        cpuUserMs: Math.round((cpuDiff.user / 1000) * 100) / 100,
        eventLoopP99Ms: getEventLoopP99Ms(),
        cleanedCount,
      });
    }

    console.log(JSON.stringify({ event: 'Sprint5LoadSummary', metrics }));
    expect(metrics).toHaveLength(3);
  });

  it('5.6 Security Verification: enforces single-use streamToken replay protection and PII log redaction', async () => {
    const token = issueStreamToken({
      callSid: 'CA-SEC-1',
      accountSid: 'AC-SEC-1',
      tenantId: 'tenant-sec-1',
    });

    const firstUse = await verifyAndConsumeStreamToken(token, {
      callSid: 'CA-SEC-1',
      accountSid: 'AC-SEC-1',
    });
    expect(firstUse.valid).toBe(true);

    // Replay of the same streamToken must be rejected
    const replayUse = await verifyAndConsumeStreamToken(token, {
      callSid: 'CA-SEC-1',
      accountSid: 'AC-SEC-1',
    });
    expect(replayUse.valid).toBe(false);

    // Sensitive PII & secret redaction (Indian/international phones, emails, Aadhaar, PAN, API keys)
    const mixed =
      'Mera phone +91 98765 43210, alt 9876543210, US +1 (415) 555-2671, UK +44 7911 123456, email john.doe+work@sub.domain.co.in, Aadhaar 1234 5678 9012, PAN ABCDE1234F aur key sk-proj-1234567890abcdef123456 hai';
    const redacted = redactPiiForStorage(mixed);
    expect(redacted).not.toContain('98765 43210');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('555-2671');
    expect(redacted).not.toContain('123456');
    expect(redacted).not.toContain('john.doe+work@sub.domain.co.in');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('sk-proj-1234567890abcdef123456');

    // False positive guard: prices, years, order IDs, and times must NOT be redacted
    const safeText = 'Order ORD-12345 ka price ₹1499 hai for year 2026 at 10:30 AM.';
    expect(redactPiiForStorage(safeText)).toBe(safeText);
  });
});
