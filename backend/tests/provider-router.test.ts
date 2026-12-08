import { describe, it, expect } from 'vitest';
import { CircuitBreaker } from '../src/modules/voice/providers/circuit-breaker';
import { ProviderRouter } from '../src/modules/voice/providers/provider-router';
import { LlmProvider, SttProvider, TtsProvider, ProviderCallTelemetry } from '../src/modules/voice/providers/provider.types';

describe('Phase 1 — Provider Abstraction, Circuit Breaker & LLM Hedging', () => {
  it('opens circuit after threshold failures and recovers after cooldown probe', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      windowMs: 10_000,
      cooldownMs: 30,
    });

    expect(breaker.canExecute()).toBe(true);
    breaker.recordFailure('err-1');
    expect(breaker.getState()).toBe('CLOSED');
    breaker.recordFailure('err-2');
    expect(breaker.getState()).toBe('OPEN');
    expect(breaker.canExecute()).toBe(false);

    await new Promise((r) => setTimeout(r, 40));
    expect(breaker.getState()).toBe('HALF_OPEN');
    expect(breaker.canExecute()).toBe(true);
    breaker.recordSuccess();
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('hedges slow primary LLM and aborts the slower loser when secondary wins', async () => {
    let primaryAborted = false;
    let secondaryAborted = false;
    const telemetry: ProviderCallTelemetry[] = [];

    const slowPrimary: LlmProvider = {
      name: 'slow-primary',
      isConfigured: () => true,
      streamReply: (_req, cb, signal) =>
        new Promise((resolve, reject) => {
          signal?.addEventListener('abort', () => {
            primaryAborted = true;
            reject(new Error('Primary aborted'));
          });
          setTimeout(async () => {
            if (signal?.aborted) return;
            cb.onFirstToken?.();
            await cb.onToken?.('late');
            resolve({ reply: 'late', llmMs: 150, model: 'slow' });
          }, 150);
        }),
    };

    const fastSecondary: LlmProvider = {
      name: 'fast-secondary',
      isConfigured: () => true,
      streamReply: (_req, cb, signal) =>
        new Promise((resolve, reject) => {
          signal?.addEventListener('abort', () => {
            secondaryAborted = true;
            reject(new Error('Secondary aborted'));
          });
          setTimeout(async () => {
            if (signal?.aborted) return;
            cb.onFirstToken?.();
            await cb.onToken?.('fast reply');
            await cb.onSentence?.('fast reply');
            resolve({ reply: 'fast reply', llmMs: 10, model: 'fast' });
          }, 10);
        }),
    };

    const router = new ProviderRouter({
      llmProviders: [slowPrimary, fastSecondary],
      ttsProviders: [],
      config: {
        llmHedgeDelayMs: 25,
        llmFirstTokenTimeoutMs: 400,
        onTelemetry: (ev) => telemetry.push(ev),
      },
    });

    const clauses: string[] = [];
    const res = await router.streamLlmWithHedging(
      { userMessage: 'price?', history: [] },
      { onSentence: (c) => { clauses.push(c); } }
    );

    expect(res.provider).toBe('fast-secondary');
    expect(res.fallbackUsed).toBe(true);
    expect(res.reply).toBe('fast reply');
    expect(clauses).toEqual(['fast reply']);
    expect(primaryAborted).toBe(true);
    expect(secondaryAborted).toBe(false);
    expect(telemetry.some((t) => t.provider === 'fast-secondary' && t.outcome === 'success')).toBe(true);
  });

  it('falls back to secondary TTS on timeout and exposes health snapshot', async () => {
    const slowTts: TtsProvider = {
      name: 'slow-tts',
      isConfigured: () => true,
      synthesizeMulaw8k: (_t, _o, signal) =>
        new Promise((resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('aborted')));
          setTimeout(() => resolve(Buffer.from([1, 2])), 200);
        }),
    };

    const fastTts: TtsProvider = {
      name: 'fast-tts',
      isConfigured: () => true,
      synthesizeMulaw8k: async () => Buffer.from([0x7f, 0x7f]),
    };

    const router = new ProviderRouter({
      llmProviders: [],
      ttsProviders: [slowTts, fastTts],
      config: { ttsFirstByteTimeoutMs: 40 },
    });

    const res = await router.synthesizeMulaw8kWithFallback('Namaste');
    expect(res.provider).toBe('fast-tts');
    expect(res.fallbackUsed).toBe(true);
    expect(res.audio.length).toBe(2);

    const health = router.getHealthSnapshot();
    expect(health.providers.length).toBe(2);
  });

  it('propagates external AbortSignal (barge-in) immediately to in-flight LLM', async () => {
    let aborted = false;
    const llm: LlmProvider = {
      name: 'mock-llm',
      isConfigured: () => true,
      streamReply: (_req, _cb, signal) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new Error('Barge-in abort'));
          });
        }),
    };

    const router = new ProviderRouter({
      llmProviders: [llm],
      ttsProviders: [],
      config: { llmFirstTokenTimeoutMs: 1000 },
    });

    const bargeInController = new AbortController();
    const promise = router.streamLlmWithHedging(
      { userMessage: 'hello', history: [] },
      {},
      bargeInController.signal
    );
    bargeInController.abort();

    await expect(promise).rejects.toThrow();
    expect(aborted).toBe(true);
  });

  it('falls back to secondary STT provider on primary STT timeout', async () => {
    const slowStt: SttProvider = {
      name: 'slow-stt',
      isConfigured: () => true,
      transcribeAudio: (_buf, _m, _l, signal) =>
        new Promise((resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('aborted')));
          setTimeout(() => resolve({ transcript: 'late', sttMs: 200, languageCode: 'hi-IN' }), 200);
        }),
    };

    const fastStt: SttProvider = {
      name: 'fast-stt',
      isConfigured: () => true,
      transcribeAudio: async () => ({
        transcript: 'Namaste ji',
        sttMs: 12,
        languageCode: 'hi-IN',
      }),
    };

    const router = new ProviderRouter({
      sttProviders: [slowStt, fastStt],
      llmProviders: [],
      ttsProviders: [],
      config: { sttTimeoutMs: 40 },
    });

    const res = await router.transcribeAudioWithFallback(Buffer.from([0x7f]));
    expect(res.provider).toBe('fast-stt');
    expect(res.fallbackUsed).toBe(true);
    expect(res.transcript).toBe('Namaste ji');
  });
});
