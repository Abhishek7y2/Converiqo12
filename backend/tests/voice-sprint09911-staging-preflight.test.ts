import { describe, it, expect, vi } from 'vitest';

vi.hoisted(async () => {
  const fs = await import('fs');
  const path = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = path.resolve(process.cwd(), '.env.staging');
  if (fs.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
  process.env.APP_ENV = 'test';
});

import { ProviderRouter } from '../src/modules/voice/providers/provider-router';
import {
  getVoiceEnvScope,
  issueStreamToken,
  validatePublicWebhookUrl,
  verifyAndConsumeStreamToken,
  verifyStreamToken,
} from '../src/modules/voice/security/voice-security';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';
import { redactPiiForStorage } from '../src/modules/guardrails/guardrail.service';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';

describe('Sprint 09.9.11 — Secure Staging Preflight & Voice Pipeline Verification', () => {
  it('Phase 2: Staging stream-token security, JTI replay, tenant/callSid binding, public URL & Redis fail-closed', async () => {
    const prevSecret = process.env.VOICE_STREAM_TOKEN_SECRET;
    const prevScope = process.env.VOICE_ENV_SCOPE;
    const prevAppEnv = process.env.APP_ENV;

    process.env.VOICE_STREAM_TOKEN_SECRET = 'staging_09911_high_entropy_secret_32chars';
    process.env.VOICE_ENV_SCOPE = 'staging-09911';
    try {
      expect(getVoiceEnvScope()).toBe('staging-09911');
      expect(validatePublicWebhookUrl('https://staging.converiqo.example').valid).toBe(true);
      expect(validatePublicWebhookUrl('https://staging.local.invalid').valid).toBe(false);
      expect(validatePublicWebhookUrl('http://localhost:8000').valid).toBe(false);

      const tok = issueStreamToken({
        callSid: 'CA-09911',
        accountSid: 'AC-09911',
        tenantId: 'tenant-staging-1',
        ttlMs: 30_000,
      });
      expect(verifyStreamToken(tok, { callSid: 'CA-09911', accountSid: 'AC-09911', tenantId: 'tenant-staging-1' }).valid).toBe(true);
      expect(verifyStreamToken(tok, { callSid: 'CA-OTHER', accountSid: 'AC-09911', tenantId: 'tenant-staging-1' }).valid).toBe(false);
      expect(verifyStreamToken(tok, { callSid: 'CA-09911', accountSid: 'AC-09911', tenantId: 'tenant-other' }).valid).toBe(false);

      // JTI replay blocked
      const first = await verifyAndConsumeStreamToken(tok, { callSid: 'CA-09911', accountSid: 'AC-09911', tenantId: 'tenant-staging-1' });
      expect(first.valid).toBe(true);
      const replay = await verifyAndConsumeStreamToken(tok, { callSid: 'CA-09911', accountSid: 'AC-09911', tenantId: 'tenant-staging-1' });
      expect(replay.valid).toBe(false);

      // Strict staging mode refuses in-memory JTI fallback when Redis is unavailable
      process.env.APP_ENV = 'staging';
      const tok2 = issueStreamToken({ callSid: 'CA-09911-2', accountSid: 'AC-09911', tenantId: 'tenant-staging-1', ttlMs: 30_000 });
      const strict = await verifyAndConsumeStreamToken(tok2, { callSid: 'CA-09911-2', accountSid: 'AC-09911', tenantId: 'tenant-staging-1' });
      expect(strict.valid).toBe(false);
    } finally {
      if (prevSecret === undefined) delete process.env.VOICE_STREAM_TOKEN_SECRET;
      else process.env.VOICE_STREAM_TOKEN_SECRET = prevSecret;
      if (prevScope === undefined) delete process.env.VOICE_ENV_SCOPE;
      else process.env.VOICE_ENV_SCOPE = prevScope;
      if (prevAppEnv === undefined) delete process.env.APP_ENV;
      else process.env.APP_ENV = prevAppEnv;
    }
  });

  it('Phase 4: ProviderRouter STT/LLM/TTS timeout fallback, barge-in AbortSignal cancellation & first-audio telemetry (mocked)', async () => {
    const telemetryEvents: Array<{ stage: string; provider: string; outcome: string; fallbackUsed: boolean }> = [];

    const router = new ProviderRouter({
      sttProviders: [
        {
          name: 'deepgram-mock-slow',
          isConfigured: () => true,
          transcribeAudio: (_buf, _mime, _lang, sig) =>
            new Promise((_res, rej) => {
              sig?.addEventListener('abort', () => rej(new Error('aborted')), { once: true });
            }),
        },
        {
          name: 'sarvam-mock-fast',
          isConfigured: () => true,
          transcribeAudio: async () => ({ transcript: '20 Samosa chahiye', sttMs: 12, languageCode: 'hi-IN' }),
        },
      ],
      llmProviders: [
        {
          name: 'sarvam-llm-error',
          isConfigured: () => true,
          streamReply: async () => {
            throw new Error('403 auth error');
          },
        },
        {
          name: 'groq-llm-ok',
          isConfigured: () => true,
          streamReply: async (_req, cb) => {
            const text = 'Ji, 20 Samosa verify ho gaye hain.';
            cb.onToken?.(text);
            cb.onComplete?.(text);
            return { fullText: text, ttftMs: 5, totalMs: 10 };
          },
        },
      ],
      ttsProviders: [
        {
          name: 'cartesia-tts-slow',
          isConfigured: () => true,
          synthesizeMulaw8k: (_txt, _opts, sig) =>
            new Promise((_res, rej) => {
              sig?.addEventListener('abort', () => rej(new Error('aborted')), { once: true });
            }),
        },
        {
          name: 'sarvam-tts-ok',
          isConfigured: () => true,
          synthesizeMulaw8k: async () => Buffer.from([0x7f, 0x7f, 0x7f]),
        },
      ],
      config: {
        sttTimeoutMs: 40,
        llmFirstTokenTimeoutMs: 100,
        llmHedgeDelayMs: 50,
        ttsFirstByteTimeoutMs: 40,
        onTelemetry: (ev) => telemetryEvents.push({ stage: ev.stage, provider: ev.provider, outcome: ev.outcome, fallbackUsed: ev.fallbackUsed }),
      },
    });

    // 1. STT timeout -> fallback
    const sttRes = await router.transcribeAudioWithFallback(Buffer.from([1, 2, 3]));
    expect(sttRes.provider).toBe('sarvam-mock-fast');
    expect(sttRes.fallbackUsed).toBe(true);

    // 2. LLM error -> fallback
    let streamedText = '';
    const llmRes = await router.streamLlmWithHedging(
      { userMessage: 'Hi', history: [] },
      { onToken: (t) => { streamedText += t; }, onComplete: () => {} }
    );
    expect(llmRes.provider).toBe('groq-llm-ok');
    expect(llmRes.fallbackUsed).toBe(true);
    expect(streamedText).toContain('20 Samosa');

    // 3. TTS timeout -> fallback
    const ttsRes = await router.synthesizeMulaw8kWithFallback('Hello');
    expect(ttsRes.provider).toBe('sarvam-tts-ok');
    expect(ttsRes.fallbackUsed).toBe(true);
    expect(ttsRes.audio.length).toBeGreaterThan(0);

    // 4. Barge-in AbortSignal cancellation aborts TTS immediately
    const bargeAbort = new AbortController();
    bargeAbort.abort();
    await expect(router.synthesizeMulaw8kWithFallback('Should abort', undefined, bargeAbort.signal)).rejects.toThrow(/aborted/i);

    expect(telemetryEvents.some((e) => e.stage === 'stt' && e.fallbackUsed && e.outcome === 'success')).toBe(true);
    expect(telemetryEvents.some((e) => e.stage === 'tts' && e.fallbackUsed && e.outcome === 'success')).toBe(true);
  });

  it('Phase 4: Language switching, PII redaction, tenant isolation & first-audio observability', async () => {
    const sess = `sess-09911-lang-${Date.now()}`;
    await shadowMemoryService.updateShadowAsync({
      tenantId: 'tenant-09911-a',
      sessionKey: sess,
      userMessage: 'मुझे समोसा चाहिए',
      assistantReply: '',
      detectedLanguage: 'hindi',
    });
    const sHindi = await shadowMemoryService.getState('tenant-09911-a', sess);
    expect(sHindi?.preferredLanguage).toBe('hindi');

    await shadowMemoryService.updateShadowAsync({
      tenantId: 'tenant-09911-a',
      sessionKey: sess,
      userMessage: 'Speak in English please',
      assistantReply: '',
      detectedLanguage: 'english',
    });
    const sEng = await shadowMemoryService.getState('tenant-09911-a', sess);
    expect(sEng?.preferredLanguage).toBe('english');

    // Tenant isolation
    expect(await shadowMemoryService.getState('tenant-09911-b', sess)).toBeNull();

    // PII redaction
    const redacted = redactPiiForStorage('Call +919876543210 or email test@example.com');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');

    // First-audio observability tracer
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-09911',
      tenantId: 'tenant-09911-a',
      sessionId: sess,
      callSid: 'CA-09911',
      turnId: 'turn-1',
      turnIndex: 1,
    });
    tracer.setProviders({ stt: 'sarvam', llm: 'groq', tts: 'cartesia' });
    tracer.mark('sttStart', 0);
    tracer.mark('sttFinal', 18);
    tracer.mark('llm_request_sent', 20);
    tracer.mark('llm_first_token', 85);
    tracer.mark('tts_request_sent', 90);
    tracer.mark('tts_first_byte', 140);
    const trace = tracer.finalize(false);
    expect(trace).not.toBeNull();
    expect(trace!.durationsMs.ttsFirstByteMs).toBe(50);
    expect(trace!.durationsMs.llmTtftMs).toBe(65);
  });
});
