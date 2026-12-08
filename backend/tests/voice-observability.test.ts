import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  VoiceTelemetryService,
  generateTraceId,
  redactPhoneNumber,
  redactTranscript,
} from '../src/modules/observability/voice-telemetry';
import { metricsService } from '../src/modules/observability/metrics.service';

describe('Prompt 4: Voice Observability, Tracing, Histograms, Cost & PII Redaction', () => {
  const originalDebugTranscripts = process.env.DEBUG_TRANSCRIPTS;

  beforeEach(() => {
    process.env.DEBUG_TRANSCRIPTS = 'false';
  });

  afterEach(() => {
    process.env.DEBUG_TRANSCRIPTS = originalDebugTranscripts;
  });

  it('creates call -> turn -> child spans with propagated trace attributes', () => {
    const telemetry = new VoiceTelemetryService();
    const traceId = generateTraceId();
    const baseAttrs = {
      traceId,
      tenantId: 'tenant-1',
      sessionId: 'sess-1',
      callSid: 'CA100',
    };

    const callSpan = telemetry.startSpan('voice.call', baseAttrs);
    const turnSpan = telemetry.startSpan(
      'voice.turn',
      { ...baseAttrs, turnId: 'turn-1', generationId: 'gen-1' },
      callSpan.spanId
    );
    const sttSpan = telemetry.startSpan('stt', { ...baseAttrs, turnId: 'turn-1', generationId: 'gen-1' }, turnSpan.spanId);
    sttSpan.end();
    const ragSpan = telemetry.startSpan('rag', { ...baseAttrs, turnId: 'turn-1', generationId: 'gen-1' }, turnSpan.spanId);
    ragSpan.end();
    turnSpan.end();
    callSpan.end();

    const spans = telemetry.getRecentSpans(10);
    expect(spans.map((s) => s.name)).toEqual(['stt', 'rag', 'voice.turn', 'voice.call']);
    for (const s of spans) {
      expect(s.traceId).toBe(traceId);
      expect(s.attributes.tenantId).toBe('tenant-1');
      expect(s.attributes.sessionId).toBe('sess-1');
    }
    expect(spans[0].parentSpanId).toBe(turnSpan.spanId);
    expect(spans[2].parentSpanId).toBe(callSpan.spanId);
  });

  it('emits Prometheus histograms, counters, and per-tenant active_calls gauge', () => {
    const telemetry = new VoiceTelemetryService();
    telemetry.observeHistogram('voice_turn_total_ms', 820);
    telemetry.observeHistogram('voice_first_audio_out_ms', 410);
    telemetry.observeHistogram('llm_ttft_ms', 220);
    telemetry.observeHistogram('tts_first_byte_ms', 140);
    telemetry.observeHistogram('rag_ms', 35);
    telemetry.observeHistogram('stt_final_ms', 190);

    telemetry.incrementBargeIn();
    telemetry.incrementFalseBargeIn();
    telemetry.incrementProviderFallback();
    telemetry.incrementCallFailed();
    telemetry.incrementActiveCall('tenant-acme');
    telemetry.incrementActiveCall('tenant-acme');
    telemetry.decrementActiveCall('tenant-acme');

    const prom = telemetry.getPrometheusText();
    expect(prom).toContain('voice_first_audio_out_ms_bucket{le="500"} 1');
    expect(prom).toContain('voice_turn_total_ms_count 1');
    expect(prom).toContain('llm_ttft_ms_count 1');
    expect(prom).toContain('tts_first_byte_ms_count 1');
    expect(prom).toContain('rag_ms_count 1');
    expect(prom).toContain('stt_final_ms_count 1');
    expect(prom).toContain('barge_in_total 1');
    expect(prom).toContain('false_barge_in_total 1');
    expect(prom).toContain('provider_fallback_total 1');
    expect(prom).toContain('call_failed_total 1');
    expect(prom).toContain('active_calls{tenantId="tenant-acme"} 1');

    // Also verify global metricsService includes voice metrics
    expect(metricsService.getPrometheusText()).toContain('voice_first_audio_out_ms_bucket');
  });

  it('redacts phone numbers and transcripts in structured JSON logs unless DEBUG_TRANSCRIPTS=true', () => {
    expect(redactPhoneNumber('+919876543210')).toBe('+91******3210');
    expect(redactPhoneNumber('9876543210')).toBe('******3210');

    const redacted = redactTranscript('Mera naamRahul hai aur mujhe loan chahiye', false);
    expect(redacted).toMatch(/^\[REDACTED len=\d+ sha256=[a-f0-9]{12}\]$/);
    expect(redacted).not.toContain('Rahul');

    const unredacted = redactTranscript('Hello caller', true);
    expect(unredacted).toBe('Hello caller');

    const telemetry = new VoiceTelemetryService();
    const jsonLine = telemetry.buildStructuredTurnLog({
      traceId: 'trace-123',
      tenantId: 'tenant-1',
      sessionId: 'sess-1',
      callSid: 'CA999',
      callerPhone: '+919876543210',
      turnId: 'turn-1',
      generationId: 'gen-1',
      transcript: 'Secret customer PII message',
      replyText: 'Sensitive bot reply',
      classification: 'GENERAL',
      ragCacheHit: false,
      ragMs: 25,
      llmTtftMs: 180,
      ttsFirstByteMs: 120,
      firstAudioOutMs: 325,
      turnTotalMs: 650,
      aborted: false,
    });

    const parsed = JSON.parse(jsonLine);
    expect(parsed.event).toBe('TwilioStreamTelemetry');
    expect(parsed.callerPhone).toBe('+91******3210');
    expect(parsed.transcript).not.toContain('Secret customer PII');
    expect(parsed.replyPreview).not.toContain('Sensitive bot reply');
  });

  it('tracks and aggregates per-turn cost per call', () => {
    const telemetry = new VoiceTelemetryService();
    telemetry.recordTurnCost({
      callSid: 'CA_COST_1',
      tenantId: 'tenant-1',
      turnId: 't1',
      sttSeconds: 4.5,
      llmInputTokens: 120,
      llmOutputTokens: 60,
      ttsChars: 240,
    });
    const agg = telemetry.recordTurnCost({
      callSid: 'CA_COST_1',
      tenantId: 'tenant-1',
      turnId: 't2',
      sttSeconds: 3.5,
      llmInputTokens: 100,
      llmOutputTokens: 40,
      ttsChars: 160,
    });

    expect(agg.turns).toBe(2);
    expect(agg.sttSeconds).toBe(8);
    expect(agg.llmInputTokens).toBe(220);
    expect(agg.llmOutputTokens).toBe(100);
    expect(agg.ttsChars).toBe(400);
    expect(agg.estimatedCostUsd).toBeGreaterThan(0);

    const popped = telemetry.popCallCost('CA_COST_1');
    expect(popped?.turns).toBe(2);
    expect(telemetry.getCallCost('CA_COST_1')).toBeNull();
  });
});
