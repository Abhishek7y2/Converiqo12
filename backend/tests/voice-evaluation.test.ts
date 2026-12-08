import { describe, it, expect, vi } from 'vitest';
import {
  sanitizeAndFilterSttNoise,
  isBackchannelOnly,
  shouldTriggerBargeIn,
  computeIncompleteUtteranceDelay,
  twilioStreamGateway,
} from '../src/modules/voice/twilio-stream.gateway';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { knowledgeService } from '../src/modules/knowledge/knowledge.service';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';

describe('Sprint 4.6 — Repeatable Voice AI Evaluation Suite', () => {
  it('1. Evaluates transcription filtering across Hindi, Hinglish, English, regional variants, noise, short and long speech', () => {
    const dataset: Array<{
      category: string;
      input: string;
      expectedAccepted: boolean;
    }> = [
      { category: 'hindi', input: 'नमस्ते, मुझे प्लान की कीमत जाननी है', expectedAccepted: true },
      { category: 'hinglish', input: 'Starter plan ka price kitna hai?', expectedAccepted: true },
      { category: 'english', input: 'What is your refund policy for monthly plans?', expectedAccepted: true },
      { category: 'regional_variation', input: 'thali ke daam bataiye na please', expectedAccepted: true },
      { category: 'background_noise_short', input: 'uh', expectedAccepted: false },
      { category: 'background_noise_hallucination', input: 'thank thank thank thank', expectedAccepted: false },
      { category: 'short_speech_valid', input: 'yes', expectedAccepted: true },
      { category: 'short_speech_valid_hi', input: 'haan', expectedAccepted: true },
      {
        category: 'long_speech',
        input:
          'Mujhe apne office ke liye 15 tiffin roz chahiye sector 62 Noida mein aur timing 1 baje ki honi chahiye',
        expectedAccepted: true,
      },
    ];

    for (const row of dataset) {
      const res = sanitizeAndFilterSttNoise(row.input);
      expect(res.accepted, `Failed category ${row.category}`).toBe(row.expectedAccepted);
    }

    // Long / incomplete utterance detection extends wait window safely
    const ext = computeIncompleteUtteranceDelay({
      transcript: 'Mera naam',
      speechFinal: false,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext.shouldExtend).toBe(true);
    expect(ext.delayMs).toBe(250);
  });

  it('2. Evaluates interruption accuracy (barge-in vs. backchannel suppression)', () => {
    // Backchannels ("haan", "hmm", "ji") must NOT trigger false barge-in
    expect(isBackchannelOnly('haan', 200)).toBe(true);
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 12,
        requiredFrames: 10,
        deepgramSpeechStarted: true,
        interimTranscript: 'haan',
      })
    ).toBe(false);

    // Real multi-word interruption MUST trigger barge-in
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 10,
        requiredFrames: 10,
        deepgramSpeechStarted: true,
        interimTranscript: 'ruko price batao',
      })
    ).toBe(true);
  });

  it('3. Evaluates repeated questions: drops duplicate STT callback before AI reply, allows legitimate repeat after AI reply', async () => {
    const mockWs: any = { readyState: 1, send: vi.fn() };
    const session: any = {
      sessionId: 'eval-repeat',
      streamSid: 'MZ-eval',
      callSid: 'CA-eval',
      tenantId: 't-eval',
      state: 'LISTENING',
      isAiSpeaking: false,
      isProcessingTurn: false,
      cleanedUp: false,
      turnCount: 0,
      history: [],
      confirmedSpokenText: [],
      confirmedMarksBySeq: new Map(),
      spokenChunksByMark: new Map(),
      lastProcessedTurnText: 'starter plan ka price kya hai',
      lastProcessedTurnAt: Date.now() - 300,
      lastAiTurnCompletedAt: undefined,
    };

    // Case A: duplicate STT callback before AI completed -> skipped
    const origProcess = session.lastProcessedTurnAt;
    await twilioStreamGateway.handleUserTranscriptTurn(mockWs, session, 'Starter plan ka price kya hai');
    expect(session.turnCount).toBe(0);
    expect(session.lastProcessedTurnAt).toBe(origProcess);

    // Case B: AI completed response -> legitimate repeated question MUST NOT be dropped
    session.lastAiTurnCompletedAt = Date.now();
    const prepSpy = vi
      .spyOn(knowledgeOrchestrator, 'prepareVoiceTurnContext')
      .mockResolvedValue({
        systemPrompt: 'sys',
        trimmedQuery: 'Starter plan ka price kya hai',
        trimmedHistory: [],
        retrievalMs: 5,
        dynamicToolsMs: 0,
        classification: 'kb',
        ragCacheHit: false,
        blocked: true,
        safeRefusalReply: '',
      });
    try {
      await twilioStreamGateway.handleUserTranscriptTurn(mockWs, session, 'Starter plan ka price kya hai');
      expect(session.turnCount).toBe(1);
    } finally {
      prepSpy.mockRestore();
    }
  });

  it('4. Evaluates RAG-grounded vs. unknown questions, language switching, and latency instrumentation', async () => {
    const searchSpy = vi.spyOn(knowledgeService, 'searchKnowledge');

    // RAG-grounded Hinglish question
    searchSpy.mockResolvedValueOnce({
      results: [
        {
          chunkId: 'c-eval-1',
          documentId: 'd-eval-1',
          fileName: 'Plans.pdf',
          heading: 'Pricing',
          content: 'Enterprise plan is ₹2999 per month with 24x7 support.',
          similarity: 0.92,
        },
      ],
    } as any);

    const groundedCtx = await knowledgeOrchestrator.prepareVoiceTurnContext({
      tenantId: 't-eval-rag',
      query: 'Enterprise plan ka price kitna hai?',
      channel: 'VOICE',
      agentName: 'Asha',
    });
    expect(groundedCtx.preferredLanguage).toBe('hindi');
    expect(groundedCtx.lowConfidence).toBe(false);
    expect(groundedCtx.retrievalConfidence).toBeGreaterThanOrEqual(0.75);
    expect(groundedCtx.evidenceTexts.some((t) => t.includes('2999'))).toBe(true);

    // Unknown question -> lowConfidence: true, empty citations
    searchSpy.mockResolvedValueOnce({ results: [] } as any);
    const unknownCtx = await knowledgeOrchestrator.prepareVoiceTurnContext({
      tenantId: 't-eval-rag',
      query: 'Do you sell spacecraft propulsion units?',
      channel: 'VOICE',
      agentName: 'Asha',
    });
    expect(unknownCtx.preferredLanguage).toBe('english');
    expect(unknownCtx.lowConfidence).toBe(true);
    expect(unknownCtx.retrievalConfidence).toBe(0);
    expect(unknownCtx.validCitationIds).toEqual([]);

    searchSpy.mockRestore();

    // Latency instrumentation check
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-eval',
      tenantId: 't-eval-rag',
      sessionId: 'sess-eval',
      callSid: 'CA-eval',
      callId: 'CA-eval',
      callSetupMs: 75,
      turnId: 'turn-eval',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
    });
    tracer.mark('speech_end', 100);
    tracer.mark('stt_first_interim', 140);
    tracer.mark('stt_final', 180);
    tracer.mark('rag_start', 182);
    tracer.mark('rag_context_complete', 222);
    tracer.mark('llm_request_sent', 225);
    tracer.mark('llm_first_token', 310);
    tracer.mark('tts_request_sent', 320);
    tracer.mark('tts_first_byte', 390);
    tracer.mark('first_frame_sent_to_twilio', 405);
    tracer.mark('turn_complete', 450);

    const trace = tracer.finalize(false)!;
    expect(trace.durationsMs.sttMs).toBe(80);
    expect(trace.durationsMs.ragMs).toBe(40);
    expect(trace.durationsMs.llmTtftMs).toBe(85);
    expect(trace.durationsMs.ttsFirstByteMs).toBe(70);
    expect(trace.durationsMs.e2eMs).toBe(305);
    expect(trace.durationsMs.turnTotalMs).toBe(350);
  });
});
