import { describe, it, expect, afterEach } from 'vitest';
import { buildApp } from '../src/app';
import { metricsService } from '../src/modules/observability/metrics.service';
import {
  VoiceTelemetryService,
  getVoicePricingTable,
} from '../src/modules/observability/voice-telemetry';
import { analyzeCallTranscriptWithFallback } from '../src/modules/voice/queues/voice-workers';

describe('Queue Metrics, Private /metrics, Pricing Config & LLM Post-Call Analysis', () => {
  const originalPricing = process.env.VOICE_PRICING_JSON;

  afterEach(() => {
    process.env.VOICE_PRICING_JSON = originalPricing;
  });

  it('exports converiqo_voice_queue_depth, _failed, and _oldest_age_ms in Prometheus text', async () => {
    const text = await metricsService.getPrometheusTextAsync();
    expect(text).toContain('converiqo_voice_queue_depth{queue="recording-ingest"}');
    expect(text).toContain('converiqo_voice_queue_failed{queue="recording-ingest"}');
    expect(text).toContain('converiqo_voice_queue_oldest_age_ms{queue="recording-ingest"}');
  });

  it('restricts /metrics to private network or METRICS_AUTH_TOKEN', async () => {
    const app = buildApp();
    // Public IP without token -> 403
    const publicNoAuth = await app.inject({
      method: 'GET',
      url: '/metrics',
      remoteAddress: '8.8.8.8',
    });
    expect(publicNoAuth.statusCode).toBe(403);

    // Loopback IP -> 200
    const localOk = await app.inject({
      method: 'GET',
      url: '/metrics',
      remoteAddress: '127.0.0.1',
    });
    expect(localOk.statusCode).toBe(200);
    expect(localOk.payload).toContain('converiqo_voice_queue_oldest_age_ms');
    await app.close();
  });

  it('loads per-provider/model pricing from VOICE_PRICING_JSON and labels cost as estimate', () => {
    process.env.VOICE_PRICING_JSON = JSON.stringify({
      llmPer1kTokensUsd: { 'groq-custom': { input: 0.001, output: 0.002 } },
    });
    const table = getVoicePricingTable();
    expect(table.llmPer1kTokensUsd['groq-custom']).toEqual({ input: 0.001, output: 0.002 });

    const telemetry = new VoiceTelemetryService();
    const cost = telemetry.recordTurnCost({
      callSid: 'CA_EST_1',
      tenantId: 't1',
      turnId: 't1',
      sttSeconds: 2,
      llmInputTokens: 1000,
      llmOutputTokens: 500,
      ttsChars: 100,
      llmModel: 'groq-custom',
    });
    expect(cost.costLabel).toBe('estimate');
    expect(cost.estimatedCostUsd).toBeGreaterThan(0.002);
  });

  it('validates LLM JSON post-call analysis with Zod and falls back to regex on failure', async () => {
    const llmOk = await analyzeCallTranscriptWithFallback(
      ['USER: Mera order status batao', 'BOT: Dispatch ho gaya hai'],
      45,
      async () =>
        JSON.stringify({
          summary: 'Caller asked for order status; confirmed dispatched.',
          sentiment: 'positive',
          outcome: 'Resolved',
          nextAction: 'Send SMS tracking link',
        })
    );
    expect(llmOk.sentiment).toBe('positive');
    expect(llmOk.outcome).toBe('Resolved');
    expect(llmOk.nextAction).toBe('Send SMS tracking link');

    // Invalid JSON or LLM error -> falls back cleanly to regex
    const fallbackRes = await analyzeCallTranscriptWithFallback(
      ['USER: Mujhe refund chahiye, issue hai', 'BOT: Sorry ji'],
      30,
      async () => {
        throw new Error('LLM timeout');
      }
    );
    expect(fallbackRes.sentiment).toBe('negative');
    expect(fallbackRes.nextAction).toContain('supervisor');
  });
});
