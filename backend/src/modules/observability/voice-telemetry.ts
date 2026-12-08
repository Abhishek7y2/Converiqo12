import crypto from 'crypto';

export const VOICE_LATENCY_BUCKETS_MS = [50, 100, 200, 300, 500, 750, 1000, 1500, 2500, 5000] as const;

export interface VoiceSpanAttributes {
  traceId: string;
  tenantId?: string | null;
  sessionId?: string | null;
  callSid?: string | null;
  turnId?: string | null;
  generationId?: string | null;
  [key: string]: string | number | boolean | null | undefined;
}

export interface VoiceSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTimeMs: number;
  endTimeMs?: number;
  attributes: VoiceSpanAttributes;
  status: 'OK' | 'ERROR';
  end: (extraAttrs?: Record<string, string | number | boolean | null | undefined>, err?: unknown) => void;
}

export interface TurnCostInput {
  callSid: string;
  tenantId: string;
  turnId: string;
  sttSeconds: number;
  llmInputTokens: number;
  llmOutputTokens: number;
  ttsChars: number;
  sttProvider?: string;
  llmModel?: string;
  ttsProvider?: string;
}

export interface ProviderPricingRates {
  sttPerSecUsd?: Record<string, number>;
  llmPer1kTokensUsd?: Record<string, { input: number; output: number }>;
  ttsPer1kCharsUsd?: Record<string, number>;
}

const DEFAULT_PRICING_TABLE: Required<ProviderPricingRates> = {
  sttPerSecUsd: {
    'deepgram-nova-2': 0.00009,
    'sarvam-saarika': 0.0001,
    'groq-whisper-v3-turbo': 0.00004,
    default: 0.0001,
  },
  llmPer1kTokensUsd: {
    'sarvam-105b': { input: 0.0003, output: 0.0008 },
    'groq': { input: 0.0002, output: 0.0004 },
    'gemini': { input: 0.00015, output: 0.0006 },
    default: { input: 0.0003, output: 0.0008 },
  },
  ttsPer1kCharsUsd: {
    'sarvam-bulbul-v3': 0.015,
    'cartesia': 0.02,
    default: 0.015,
  },
};

export function getVoicePricingTable(): Required<ProviderPricingRates> {
  const raw = process.env.VOICE_PRICING_JSON;
  if (!raw) return DEFAULT_PRICING_TABLE;
  try {
    const parsed = JSON.parse(raw) as ProviderPricingRates;
    return {
      sttPerSecUsd: { ...DEFAULT_PRICING_TABLE.sttPerSecUsd, ...(parsed.sttPerSecUsd || {}) },
      llmPer1kTokensUsd: { ...DEFAULT_PRICING_TABLE.llmPer1kTokensUsd, ...(parsed.llmPer1kTokensUsd || {}) },
      ttsPer1kCharsUsd: { ...DEFAULT_PRICING_TABLE.ttsPer1kCharsUsd, ...(parsed.ttsPer1kCharsUsd || {}) },
    };
  } catch {
    return DEFAULT_PRICING_TABLE;
  }
}

export interface CallCostAggregate {
  callSid: string;
  tenantId: string;
  turns: number;
  sttSeconds: number;
  llmInputTokens: number;
  llmOutputTokens: number;
  ttsChars: number;
  estimatedCostUsd: number;
  costLabel: 'estimate';
}

class PrometheusHistogram {
  private readonly counts: number[];
  private sum = 0;
  private count = 0;

  constructor(private readonly buckets: readonly number[]) {
    this.counts = new Array(buckets.length).fill(0);
  }

  public observe(value: number): void {
    if (!Number.isFinite(value) || value < 0) return;
    this.sum += value;
    this.count += 1;
    for (let i = 0; i < this.buckets.length; i++) {
      if (value <= this.buckets[i]) {
        this.counts[i] += 1;
      }
    }
  }

  public getSnapshot() {
    return {
      count: this.count,
      sum: this.sum,
      buckets: this.buckets.map((le, idx) => ({ le, count: this.counts[idx] })),
    };
  }

  public toPrometheusLines(metricName: string, help: string): string[] {
    const lines = [
      `# HELP ${metricName} ${help}`,
      `# TYPE ${metricName} histogram`,
    ];
    for (let i = 0; i < this.buckets.length; i++) {
      lines.push(`${metricName}_bucket{le="${this.buckets[i]}"} ${this.counts[i]}`);
    }
    lines.push(`${metricName}_bucket{le="+Inf"} ${this.count}`);
    lines.push(`${metricName}_sum ${Math.round(this.sum * 1000) / 1000}`);
    lines.push(`${metricName}_count ${this.count}`);
    lines.push('');
    return lines;
  }
}

export function generateTraceId(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function generateSpanId(): string {
  return crypto.randomBytes(8).toString('hex');
}

/**
 * Masks phone numbers while keeping last 4 digits for correlation.
 */
export function redactPhoneNumber(phone?: string | null): string | null {
  if (!phone) return null;
  const trimmed = String(phone).trim();
  if (trimmed.length <= 4) return '****';
  const prefix = trimmed.startsWith('+') ? trimmed.slice(0, 3) : '';
  const tail = trimmed.slice(-4);
  const maskedLen = Math.max(4, trimmed.length - prefix.length - 4);
  return `${prefix}${'*'.repeat(maskedLen)}${tail}`;
}

/**
 * Redacts or hashes transcript text unless DEBUG_TRANSCRIPTS=true.
 */
export function redactTranscript(
  text?: string | null,
  debugTranscripts = process.env.DEBUG_TRANSCRIPTS === 'true'
): string {
  if (!text) return '';
  if (debugTranscripts) return text;
  const hash = crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);
  return `[REDACTED len=${text.length} sha256=${hash}]`;
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export class VoiceTelemetryService {
  private readonly histograms = {
    voice_turn_total_ms: new PrometheusHistogram(VOICE_LATENCY_BUCKETS_MS),
    voice_first_audio_out_ms: new PrometheusHistogram(VOICE_LATENCY_BUCKETS_MS),
    llm_ttft_ms: new PrometheusHistogram(VOICE_LATENCY_BUCKETS_MS),
    tts_first_byte_ms: new PrometheusHistogram(VOICE_LATENCY_BUCKETS_MS),
    rag_ms: new PrometheusHistogram(VOICE_LATENCY_BUCKETS_MS),
    stt_final_ms: new PrometheusHistogram(VOICE_LATENCY_BUCKETS_MS),
    stt_first_interim_ms: new PrometheusHistogram(VOICE_LATENCY_BUCKETS_MS),
  };

  private bargeInTotal = 0;
  private falseBargeInTotal = 0;
  private providerFallbackTotal = 0;
  private callFailedTotal = 0;
  private hedgeFiredTotal = 0;
  private readonly hedgeWinnerByProvider = new Map<string, number>();
  private readonly activeCallsByTenant = new Map<string, number>();
  private readonly callCosts = new Map<string, CallCostAggregate>();
  private readonly completedSpans: Array<{
    traceId: string;
    spanId: string;
    parentSpanId?: string;
    name: string;
    startTimeUnixNano: string;
    endTimeUnixNano: string;
    attributes: VoiceSpanAttributes;
    status: 'OK' | 'ERROR';
  }> = [];

  public startSpan(
    name: string,
    attributes: VoiceSpanAttributes,
    parentSpanId?: string
  ): VoiceSpan {
    const spanId = generateSpanId();
    const startTimeMs = Date.now();
    let ended = false;

    const span: VoiceSpan = {
      traceId: attributes.traceId,
      spanId,
      parentSpanId,
      name,
      startTimeMs,
      attributes: { ...attributes },
      status: 'OK',
      end: (extraAttrs, err) => {
        if (ended) return;
        ended = true;
        span.endTimeMs = Date.now();
        if (extraAttrs) {
          Object.assign(span.attributes, extraAttrs);
        }
        if (err) {
          span.status = 'ERROR';
          span.attributes.error = err instanceof Error ? err.message : String(err);
        }
        this.recordCompletedSpan(span);
      },
    };

    return span;
  }

  private recordCompletedSpan(span: VoiceSpan): void {
    const startNs = `${span.startTimeMs}000000`;
    const endNs = `${span.endTimeMs || Date.now()}000000`;
    this.completedSpans.push({
      traceId: span.traceId,
      spanId: span.spanId,
      parentSpanId: span.parentSpanId,
      name: span.name,
      startTimeUnixNano: startNs,
      endTimeUnixNano: endNs,
      attributes: span.attributes,
      status: span.status,
    });
    if (this.completedSpans.length > 500) {
      this.completedSpans.shift();
    }

    const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    if (endpoint && process.env.NODE_ENV !== 'test') {
      void this.flushOtlpSpan(endpoint, this.completedSpans[this.completedSpans.length - 1]);
    }
  }

  private async flushOtlpSpan(
    endpoint: string,
    span: (typeof this.completedSpans)[number]
  ): Promise<void> {
    try {
      const url = endpoint.endsWith('/v1/traces') ? endpoint : `${endpoint.replace(/\/$/, '')}/v1/traces`;
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceSpans: [
            {
              resource: {
                attributes: [{ key: 'service.name', value: { stringValue: 'converiqo-voice-gateway' } }],
              },
              scopeSpans: [
                {
                  scope: { name: 'converiqo.voice', version: '1.0.0' },
                  spans: [
                    {
                      traceId: span.traceId,
                      spanId: span.spanId,
                      parentSpanId: span.parentSpanId,
                      name: span.name,
                      startTimeUnixNano: span.startTimeUnixNano,
                      endTimeUnixNano: span.endTimeUnixNano,
                      attributes: Object.entries(span.attributes)
                        .filter(([, v]) => v !== undefined && v !== null)
                        .map(([key, v]) => ({
                          key,
                          value:
                            typeof v === 'number'
                              ? { doubleValue: v }
                              : typeof v === 'boolean'
                              ? { boolValue: v }
                              : { stringValue: String(v) },
                        })),
                      status: { code: span.status === 'OK' ? 1 : 2 },
                    },
                  ],
                },
              ],
            },
          ],
        }),
      }).catch(() => {});
    } catch {
      // Never block or fail live call path on telemetry export
    }
  }

  public observeHistogram(
    name: keyof VoiceTelemetryService['histograms'],
    valueMs: number | null | undefined
  ): void {
    if (valueMs === null || valueMs === undefined) return;
    this.histograms[name].observe(valueMs);
  }

  public incrementBargeIn(): void {
    this.bargeInTotal += 1;
  }

  public incrementFalseBargeIn(): void {
    this.falseBargeInTotal += 1;
  }

  public incrementProviderFallback(): void {
    this.providerFallbackTotal += 1;
  }

  public incrementCallFailed(): void {
    this.callFailedTotal += 1;
  }

  public incrementHedgeFired(): void {
    this.hedgeFiredTotal += 1;
  }

  public incrementHedgeWinner(provider: string): void {
    const key = provider || 'unknown';
    this.hedgeWinnerByProvider.set(key, (this.hedgeWinnerByProvider.get(key) || 0) + 1);
  }

  public incrementActiveCall(tenantId: string): void {
    const key = tenantId || 'default';
    this.activeCallsByTenant.set(key, (this.activeCallsByTenant.get(key) || 0) + 1);
  }

  public decrementActiveCall(tenantId: string): void {
    const key = tenantId || 'default';
    const next = Math.max(0, (this.activeCallsByTenant.get(key) || 0) - 1);
    if (next === 0) {
      this.activeCallsByTenant.delete(key);
    } else {
      this.activeCallsByTenant.set(key, next);
    }
  }

  public recordTurnCost(input: TurnCostInput): CallCostAggregate {
    const key = input.callSid || `unknown:${input.tenantId}`;
    const existing = this.callCosts.get(key) || {
      callSid: input.callSid,
      tenantId: input.tenantId,
      turns: 0,
      sttSeconds: 0,
      llmInputTokens: 0,
      llmOutputTokens: 0,
      ttsChars: 0,
      estimatedCostUsd: 0,
      costLabel: 'estimate' as const,
    };

    const pricing = getVoicePricingTable();
    const sttRate =
      pricing.sttPerSecUsd[input.sttProvider || ''] ?? pricing.sttPerSecUsd.default ?? 0.0001;
    const llmRate =
      pricing.llmPer1kTokensUsd[input.llmModel || ''] ??
      pricing.llmPer1kTokensUsd.default ?? { input: 0.0003, output: 0.0008 };
    const ttsRate =
      pricing.ttsPer1kCharsUsd[input.ttsProvider || ''] ?? pricing.ttsPer1kCharsUsd.default ?? 0.015;

    const sttCost = input.sttSeconds * sttRate;
    const llmCost =
      (input.llmInputTokens / 1000) * llmRate.input +
      (input.llmOutputTokens / 1000) * llmRate.output;
    const ttsCost = (input.ttsChars / 1000) * ttsRate;

    existing.turns += 1;
    existing.sttSeconds = Math.round((existing.sttSeconds + input.sttSeconds) * 1000) / 1000;
    existing.llmInputTokens += input.llmInputTokens;
    existing.llmOutputTokens += input.llmOutputTokens;
    existing.ttsChars += input.ttsChars;
    existing.estimatedCostUsd =
      Math.round((existing.estimatedCostUsd + sttCost + llmCost + ttsCost) * 1_000_000) / 1_000_000;

    this.callCosts.set(key, existing);
    return { ...existing };
  }

  public popCallCost(callSid: string): CallCostAggregate | null {
    const agg = this.callCosts.get(callSid) || null;
    if (agg) this.callCosts.delete(callSid);
    return agg;
  }

  public getCallCost(callSid: string): CallCostAggregate | null {
    return this.callCosts.get(callSid) || null;
  }

  public getCounters() {
    return {
      bargeInTotal: this.bargeInTotal,
      falseBargeInTotal: this.falseBargeInTotal,
      providerFallbackTotal: this.providerFallbackTotal,
      callFailedTotal: this.callFailedTotal,
      hedgeFiredTotal: this.hedgeFiredTotal,
      hedgeWinnerByProvider: Object.fromEntries(this.hedgeWinnerByProvider.entries()),
      activeCallsByTenant: Object.fromEntries(this.activeCallsByTenant.entries()),
    };
  }

  public getHistogramSnapshot(name: keyof VoiceTelemetryService['histograms']) {
    return this.histograms[name].getSnapshot();
  }

  public getRecentSpans(limit = 50) {
    return this.completedSpans.slice(-limit);
  }

  public buildStructuredTurnLog(payload: {
    traceId: string;
    tenantId: string;
    sessionId: string;
    callSid: string | null;
    callerPhone?: string | null;
    turnId: string;
    generationId: string;
    transcript: string;
    replyText: string;
    classification: string;
    ragCacheHit: boolean;
    ragMs: number;
    llmTtftMs: number | null;
    ttsFirstByteMs: number | null;
    firstAudioOutMs: number | null;
    turnTotalMs: number;
    aborted: boolean;
    cost?: CallCostAggregate;
  }): string {
    return JSON.stringify({
      event: 'TwilioStreamTelemetry',
      timestamp: new Date().toISOString(),
      traceId: payload.traceId,
      tenantId: payload.tenantId,
      sessionId: payload.sessionId,
      callSid: payload.callSid,
      callerPhone: redactPhoneNumber(payload.callerPhone),
      turnId: payload.turnId,
      generationId: payload.generationId,
      transcript: redactTranscript(payload.transcript),
      replyPreview: redactTranscript(payload.replyText),
      classification: payload.classification,
      ragCacheHit: payload.ragCacheHit,
      ragMs: payload.ragMs,
      llmTtftMs: payload.llmTtftMs,
      ttsFirstByteMs: payload.ttsFirstByteMs,
      firstAudioOutMs: payload.firstAudioOutMs,
      turnTotalMs: payload.turnTotalMs,
      aborted: payload.aborted,
      cost: payload.cost || null,
    });
  }

  public getPrometheusText(): string {
    const lines: string[] = [
      ...this.histograms.voice_turn_total_ms.toPrometheusLines(
        'voice_turn_total_ms',
        'Total duration of a voice conversation turn in milliseconds'
      ),
      ...this.histograms.voice_first_audio_out_ms.toPrometheusLines(
        'voice_first_audio_out_ms',
        'Latency from end of user speech to first audio frame sent in milliseconds'
      ),
      ...this.histograms.llm_ttft_ms.toPrometheusLines(
        'llm_ttft_ms',
        'LLM time to first token in milliseconds'
      ),
      ...this.histograms.tts_first_byte_ms.toPrometheusLines(
        'tts_first_byte_ms',
        'TTS time to first audio byte in milliseconds'
      ),
      ...this.histograms.rag_ms.toPrometheusLines(
        'rag_ms',
        'RAG context retrieval duration in milliseconds'
      ),
      ...this.histograms.stt_final_ms.toPrometheusLines(
        'stt_final_ms',
        'STT finalization duration in milliseconds'
      ),
      ...this.histograms.stt_first_interim_ms.toPrometheusLines(
        'stt_first_interim_ms',
        'Latency from first speech frame to first STT interim transcript in milliseconds'
      ),
      '# HELP barge_in_total Total number of confirmed caller barge-in events',
      '# TYPE barge_in_total counter',
      `barge_in_total ${this.bargeInTotal}`,
      '',
      '# HELP false_barge_in_total Total number of debounced false barge-in triggers',
      '# TYPE false_barge_in_total counter',
      `false_barge_in_total ${this.falseBargeInTotal}`,
      '',
      '# HELP provider_fallback_total Total number of voice provider fallbacks triggered',
      '# TYPE provider_fallback_total counter',
      `provider_fallback_total ${this.providerFallbackTotal}`,
      '',
      '# HELP call_failed_total Total number of failed voice calls or turns',
      '# TYPE call_failed_total counter',
      `call_failed_total ${this.callFailedTotal}`,
      '',
      '# HELP hedge_fired_total Total number of LLM hedge secondary launches',
      '# TYPE hedge_fired_total counter',
      `hedge_fired_total ${this.hedgeFiredTotal}`,
      '',
      '# HELP hedge_winner Total hedged LLM wins per provider',
      '# TYPE hedge_winner counter',
      ...Array.from(this.hedgeWinnerByProvider.entries()).map(
        ([p, count]) => `hedge_winner{provider="${p.replace(/"/g, '\\"')}"} ${count}`
      ),
      '',
      '# HELP active_calls Currently active voice calls per tenant',
      '# TYPE active_calls gauge',
    ];

    if (this.activeCallsByTenant.size === 0) {
      lines.push('active_calls{tenantId="none"} 0');
    } else {
      for (const [tenantId, count] of this.activeCallsByTenant.entries()) {
        const safeTenant = tenantId.replace(/"/g, '\\"');
        lines.push(`active_calls{tenantId="${safeTenant}"} ${count}`);
      }
    }
    lines.push('');
    return lines.join('\n');
  }
}

export const voiceTelemetry = new VoiceTelemetryService();
