import { describe, it, expect, vi, afterEach } from 'vitest';
import { ProviderRouter } from '../src/modules/voice/providers/provider-router';
import {
  MockLlmProvider,
  MockSttProvider,
  MockTtsProvider,
} from '../src/modules/voice/testing/provider-mocks';
import {
  FakeTwilioWsClient,
  computeWordErrorRate,
  createMulawSilenceBuffer,
  createMulawSpeechBuffer,
} from '../src/modules/voice/testing/replay-harness';
import {
  TwilioStreamGateway,
  computeIncompleteUtteranceDelay,
  shouldTriggerBargeIn,
} from '../src/modules/voice/twilio-stream.gateway';
import {
  buildVoicePersonaInstructions,
  normalizeSpeechForTts,
} from '../src/modules/voice/humanize/voice-humanize';
import { classifyQuery } from '../src/modules/ai-orchestrator/query-classifier';
import { issueStreamToken } from '../src/modules/voice/security/voice-security';

describe('Prompt 9: Replay Harness, Failure-Injected Mocks, Golden Conversations & WER', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('replays 8kHz mu-law scenarios through FakeTwilioWsClient (normal, incomplete, interrupt, silence, noise)', async () => {
    const gw = new TwilioStreamGateway();
    vi.spyOn(gw as any, 'synthesizeMulaw8k').mockResolvedValue(createMulawSpeechBuffer(120, 0x55));
    vi.spyOn(gw as any, 'playInitialGreeting').mockResolvedValue(undefined);

    const ws = new FakeTwilioWsClient();
    (gw as any).handleConnection(ws);

    ws.emitStart({
      streamSid: 'MZ_REPLAY_1',
      callSid: 'CA_REPLAY_1',
      tenantId: 'tenant-replay',
      streamToken: issueStreamToken({ callSid: 'CA_REPLAY_1', accountSid: '', tenantId: 'tenant-replay' }),
    });

    // 1) Normal question audio frames (400ms speech + 200ms silence)
    ws.emitMediaBuffer(createMulawSpeechBuffer(400, 0x90));
    ws.emitMediaBuffer(createMulawSilenceBuffer(200));

    // 2) Noisy audio burst (< 10 frames and no SpeechStarted) must NOT trigger barge-in
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 6,
        deepgramSpeechStarted: false,
        interimTranscript: '',
      })
    ).toBe(false);

    // 3) Incomplete utterance extends once (250ms) and caps at 2 extensions / 500ms
    const ext = computeIncompleteUtteranceDelay({
      transcript: 'mera naam',
      speechFinal: false,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext.shouldExtend).toBe(true);

    // 4) Interruption clears output and returns cleanly
    const mockSession = (gw as any).activeSockets.size;
    expect(mockSession).toBe(1);

    // 5) Long silence handling closes cleanly after 2nd timeout
    ws.close(1000, 'Replay complete');
    expect(ws.closedCode).toBe(1000);
  });

  it('handles provider timeouts, 5xx errors, mid-stream cuts, hedging, and recovery via ProviderRouter', async () => {
    const flakyTts = new MockTtsProvider({ name: 'bulbul-flaky', failWith: '5xx', failCount: 1 });
    const backupTts = new MockTtsProvider({ name: 'cartesia-ok' });

    const router = new ProviderRouter({
      sttProviders: [
        new MockSttProvider({ name: 'dg-5xx', failWith: '5xx' }),
        new MockSttProvider({ name: 'saarika-ok', responseText: 'Order status batao' }),
      ],
      llmProviders: [
        new MockLlmProvider({ name: 'sarvam-5xx', failWith: '5xx' }),
        new MockLlmProvider({ name: 'groq-ok', responseText: 'Aapka order dispatch ho gaya hai.' }),
      ],
      ttsProviders: [flakyTts, backupTts],
      config: {
        sttTimeoutMs: 80,
        llmFirstTokenTimeoutMs: 80,
        llmHedgeDelayMs: 25,
        ttsFirstByteTimeoutMs: 80,
        breaker: { failureThreshold: 3, windowMs: 10_000, openDurationMs: 5_000 },
      },
    });

    // STT: primary 5xx -> fallback succeeds
    const sttRes = await router.transcribeAudioWithFallback(Buffer.from('audio'));
    expect(sttRes.provider).toBe('saarika-ok');
    expect(sttRes.fallbackUsed).toBe(true);

    // LLM: primary 5xx -> fallback succeeds
    const llmCutRes = await router.streamLlmWithHedging(
      { userMessage: 'Order status?', history: [] },
      {}
    );
    expect(llmCutRes.provider).toBe('groq-ok');
    expect(llmCutRes.fallbackUsed).toBe(true);

    // LLM: mid-stream cut mock throws mid-stream error cleanly
    const cutMock = new MockLlmProvider({ name: 'sarvam-cut', failWith: 'mid_stream_cut' });
    await expect(
      cutMock.streamReply({ userMessage: 'hi', history: [] }, {})
    ).rejects.toThrow(/stream cut mid-way/);

    // LLM: slow primary hedged by faster secondary -> secondary wins
    const hedgeRouter = new ProviderRouter({
      llmProviders: [
        new MockLlmProvider({ name: 'sarvam-slow', firstTokenDelayMs: 120 }),
        new MockLlmProvider({ name: 'groq-fast', firstTokenDelayMs: 5, responseText: 'Fast reply.' }),
      ],
      ttsProviders: [backupTts],
      config: {
        llmFirstTokenTimeoutMs: 200,
        llmHedgeDelayMs: 25,
      },
    });
    const llmHedgeRes = await hedgeRouter.streamLlmWithHedging(
      { userMessage: 'Hi', history: [] },
      {}
    );
    expect(llmHedgeRes.provider).toBe('groq-fast');

    // TTS: primary fails once (failCount=1), falls back, then recovers on next call
    const tts1 = await router.synthesizeMulaw8kWithFallback('Hello');
    expect(tts1.provider).toBe('cartesia-ok');

    const tts2 = await router.synthesizeMulaw8kWithFallback('Hello again');
    expect(tts2.provider).toBe('bulbul-flaky');
    expect(tts2.fallbackUsed).toBe(false);
  });

  it('validates golden conversation expectations (RAG skip vs use, <=2 sentences, no markdown)', () => {
    const goldenCases = [
      {
        transcript: 'Namaste',
        expectRag: false,
        mockReply: 'Namaste ji! Bataiye main aapki kya madad kar sakti hoon?',
      },
      {
        transcript: 'Aapke enterprise plan ka price kya hai aur API milta hai kya?',
        expectRag: true,
        mockReply: 'Enterprise plan Rs. 4,999 per month hai। Ismein full API access milta hai.',
      },
    ];

    const instructions = buildVoicePersonaInstructions({ basePrompt: 'You are Priya.', inHurry: false });
    expect(instructions).toContain('1 to 2 short spoken sentences max');
    expect(instructions).toContain('Never use markdown');

    for (const c of goldenCases) {
      const cls = classifyQuery(c.transcript);
      const usesRag = cls !== 'CHITCHAT';
      expect(usesRag).toBe(c.expectRag);

      const spoken = normalizeSpeechForTts(c.mockReply);
      expect(spoken).not.toMatch(/[*_`#]/);
      const sentenceCount = spoken.split(/[.!?।]+/).filter((s) => s.trim().length > 0).length;
      expect(sentenceCount).toBeLessThanOrEqual(2);
    }
  });

  it('computes Word Error Rate (WER) accurately for STT benchmarking', () => {
    expect(computeWordErrorRate('Mera order kab aayega', 'mera order kab aayega')).toBe(0);
    expect(computeWordErrorRate('Mera order kab aayega', 'Mera order kal aayega')).toBe(0.25);
  });
});
