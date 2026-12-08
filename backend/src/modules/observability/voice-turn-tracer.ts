import { monitorEventLoopDelay, IntervalHistogram } from 'perf_hooks';
import { redactPiiForStorage } from '../guardrails/guardrail.service';

export type TurnStageMark =
  | 'speech_end'
  | 'stt_first_interim'
  | 'stt_final'
  | 'classify_done'
  | 'classification_complete'
  | 'rag_start'
  | 'embedding_complete'
  | 'vector_search_complete'
  | 'reranking_complete'
  | 'rag_done'
  | 'rag_context_complete'
  | 'llm_request_sent'
  | 'llm_first_token'
  | 'llm_complete'
  | 'first_clause_flushed'
  | 'tts_request_sent'
  | 'tts_first_byte'
  | 'first_frame_sent_to_twilio'
  | 'turn_complete';

export type SttPathType = 'streaming' | 'buffered';
export type SttFinalSourceType = 'transcript.final' | 'END_SPEECH_flush' | 'buffered-rest';

export interface StagePercentiles {
  count: number;
  p50: number | null;
  p95: number | null;
  p99: number | null;
}

export interface TurnTraceSummary {
  event: 'VoiceTurnTrace';
  traceId: string;
  tenantId: string | null;
  sessionId: string;
  callSid: string | null;
  callId?: string | null;
  turnId: string;
  turnIndex: number;
  sttPath: SttPathType;
  endpointingMs: number | null;
  sttConnectMs?: number | null;
  transcriptWords?: number;
  sttFinalSource?: SttFinalSourceType;
  transcriptPreview?: string;
  providers: {
    stt: string;
    llm: string;
    tts: string;
  };
  flags: {
    faqHit: boolean;
    faqAudioCacheHit: boolean;
    sttFallbackFired: boolean;
    llmHedgeFired: boolean;
    ttsFallbackFired: boolean;
    aborted: boolean;
  };
  providerConnectMs?: Record<string, number>;
  durationsMs: {
    sttMs: number | null;
    silenceToFinalMs: number | null;
    classifyMs: number | null;
    embeddingMs: number | null;
    vectorSearchMs: number | null;
    rerankMs: number | null;
    ragMs: number | null;
    llmTtftMs: number | null;
    llmCompleteMs: number | null;
    firstClauseMs: number | null;
    ttsFirstByteMs: number | null;
    e2eMs: number | null;
    turnTotalMs: number | null;
    callerPerceivedMs: number | null;
    fillerPlayedMs: number;
    callSetupMs?: number | null;
    bargeInCancelMs?: number | null;
    mediaFirstPacketMs?: number | null;
    firstAudioFrameSentMs?: number | null;
    twilioMarkPlaybackCompletedMs?: number | null;
    providerSwitchMs?: number | null;
    ttsConnectionReadyMs?: number | null;
    queueWaitMs?: number | null;
    audioPacketDurationMs?: number | null;
  };
  errorCategory?: string | null;
  retrievalStages?: Record<string, unknown>;
  conversationMetrics?: {
    audioStartMs?: number | null;
    audioEndMs?: number | null;
    vadSpeechStartMs?: number | null;
    vadSpeechEndMs?: number | null;
    silenceDurationMs?: number | null;
    sttPartialAtMs?: number | null;
    sttFinalAtMs?: number | null;
    sttFinalizationLatencyMs?: number | null;
    endpointingDecision?: string | null;
    endpointingReason?: string | null;
    historySize?: number;
    droppedTurnCount?: number;
    duplicateTurnCount?: number;
  };
  streamingTtsMetrics?: {
    fillerDecisionMs?: number | null;
    fillerFirstAudioMs?: number | null;
    fillerPlaybackStartMs?: number | null;
    fillerPlaybackCompleteMs?: number | null;
    mainResponseReadyMs?: number | null;
    mainTtsFirstByteMs?: number | null;
    firstAudioFrameSentMs?: number | null;
    twilioPlaybackMarkAckMs?: number | null;
    cancellationLatencyMs?: number | null;
    staleAudioPacketCount?: number;
  };
  fallbacks?: Array<{ stage: string; from: string; to: string; reason?: string }>;
  percentiles: Record<string, StagePercentiles>;
  tenantPercentiles: Record<string, StagePercentiles>;
  eventLoopP99Ms: number | null;
  timestamp: string;
}

export function isTurnTracerEnabled(): boolean {
  return process.env.VOICE_TURN_TRACER_ENABLED !== 'false';
}

const MAX_WINDOW = 200;
const MAX_TENANT_HISTOGRAMS = 50;

export class StageHistogramStore {
  private readonly windows = new Map<string, number[]>();

  public observe(stage: string, valueMs: number | null): void {
    if (valueMs === null || !Number.isFinite(valueMs) || valueMs < 0) return;
    let arr = this.windows.get(stage);
    if (!arr) {
      arr = [];
      this.windows.set(stage, arr);
    }
    arr.push(Math.round(valueMs * 100) / 100);
    if (arr.length > MAX_WINDOW) arr.shift();
  }

  public getPercentiles(stage: string): StagePercentiles {
    const arr = this.windows.get(stage);
    if (!arr || arr.length === 0) return { count: 0, p50: null, p95: null, p99: null };
    const sorted = [...arr].sort((a, b) => a - b);
    const pick = (p: number) =>
      sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
    return {
      count: sorted.length,
      p50: pick(50),
      p95: pick(95),
      p99: pick(99),
    };
  }

  public getAllPercentiles(): Record<string, StagePercentiles> {
    const out: Record<string, StagePercentiles> = {};
    for (const stage of this.windows.keys()) {
      out[stage] = this.getPercentiles(stage);
    }
    return out;
  }

  public reset(): void {
    this.windows.clear();
  }
}

export class TenantHistogramLru {
  private readonly cache = new Map<string, StageHistogramStore>();

  constructor(private readonly maxTenants = MAX_TENANT_HISTOGRAMS) {}

  public getOrCreate(tenantId: string): StageHistogramStore {
    const existing = this.cache.get(tenantId);
    if (existing) {
      // Refresh LRU position
      this.cache.delete(tenantId);
      this.cache.set(tenantId, existing);
      return existing;
    }
    if (this.cache.size >= this.maxTenants) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    const store = new StageHistogramStore();
    this.cache.set(tenantId, store);
    return store;
  }

  public has(tenantId: string): boolean {
    return this.cache.has(tenantId);
  }

  public size(): number {
    return this.cache.size;
  }

  public reset(): void {
    this.cache.clear();
  }
}

export const turnStageHistograms = new StageHistogramStore();
export const tenantStageHistograms = new TenantHistogramLru(MAX_TENANT_HISTOGRAMS);

let loopMonitor: IntervalHistogram | null = null;

export function ensureEventLoopMonitor(): IntervalHistogram | null {
  if (!isTurnTracerEnabled()) return null;
  if (!loopMonitor) {
    try {
      loopMonitor = monitorEventLoopDelay({ resolution: 20 });
      loopMonitor.enable();
    } catch {
      loopMonitor = null;
    }
  }
  return loopMonitor;
}

export function getEventLoopP99Ms(): number | null {
  try {
    const mon = ensureEventLoopMonitor();
    if (!mon) return null;
    if (mon.count === 0) {
      mon.reset();
      mon.enable();
      return 0;
    }
    const ns = mon.percentile(99);
    // Reset after each read window so values are not cumulative forever
    mon.reset();
    mon.enable();
    if (!Number.isFinite(ns) || ns <= 0) return 0;
    return Math.round((ns / 1e6) * 100) / 100;
  } catch {
    return null;
  }
}

// Enable once at module startup when tracer is enabled
ensureEventLoopMonitor();

function diffMs(start?: number | null, end?: number | null): number | null {
  if (typeof start !== 'number' || typeof end !== 'number') return null;
  const d = end - start;
  return d >= 0 ? Math.round(d * 100) / 100 : null;
}

export class VoiceTurnTracer {
  private readonly marks: Partial<Record<TurnStageMark, number>> = {};
  private sttProvider = 'unknown';
  private llmProvider = 'unknown';
  private ttsProvider = 'unknown';
  private faqHit = false;
  private faqAudioCacheHit = false;
  private sttFallbackFired = false;
  private llmHedgeFired = false;
  private ttsFallbackFired = false;
  private fillerPlayedMs = 0;
  private providerConnectMs: Record<string, number> = {};
  private readonly fallbackEvents: Array<{ stage: string; from: string; to: string; reason?: string }> = [];
  private explicitEmbeddingMs: number | null = null;
  private explicitVectorSearchMs: number | null = null;
  private explicitRerankMs: number | null = null;
  private bargeInCancelMs: number | null = null;
  private mediaFirstPacketMs: number | null = null;
  private firstAudioFrameSentMs: number | null = null;
  private twilioMarkPlaybackCompletedMs: number | null = null;
  private providerSwitchMs: number | null = null;
  private ttsConnectionReadyMs: number | null = null;
  private queueWaitMs: number | null = null;
  private audioPacketDurationMs: number | null = null;
  private errorCategory: string | null = null;
  private retrievalStages: Record<string, unknown> | undefined = undefined;
  private conversationMetrics: TurnTraceSummary['conversationMetrics'] | undefined = undefined;
  private streamingTtsMetrics: TurnTraceSummary['streamingTtsMetrics'] | undefined = undefined;
  private finalTranscript = '';
  private sttFinalSource: SttFinalSourceType = 'buffered-rest';
  private finalized = false;

  constructor(
    private readonly meta: {
      traceId: string;
      tenantId: string | null;
      sessionId: string;
      callSid: string | null;
      callId?: string | null;
      callSetupMs?: number | null;
      bargeInCancelMs?: number | null;
      turnId: string;
      turnIndex: number;
      sttPath: SttPathType;
      endpointingMs: number | null;
      sttConnectMs?: number | null;
      speechEndMs?: number;
      lastVoicedFrameAt?: number | null;
    }
  ) {
    try {
      if (typeof meta.speechEndMs === 'number') {
        this.marks.speech_end = meta.speechEndMs;
      }
      ensureEventLoopMonitor();
    } catch {
      // Never throw into call path
    }
  }

  public mark(stage: TurnStageMark, monotonicMs = performance.now()): void {
    try {
      if (this.marks[stage] === undefined) {
        this.marks[stage] = monotonicMs;
      }
    } catch {
      // Never throw into call path
    }
  }

  public setProviders(input: { stt?: string; llm?: string; tts?: string }): void {
    try {
      if (input.stt) this.sttProvider = input.stt;
      if (input.llm) this.llmProvider = input.llm;
      if (input.tts) this.ttsProvider = input.tts;
    } catch {}
  }

  public setFlags(input: {
    faqHit?: boolean;
    faqAudioCacheHit?: boolean;
    sttFallbackFired?: boolean;
    llmHedgeFired?: boolean;
    ttsFallbackFired?: boolean;
  }): void {
    try {
      if (input.faqHit !== undefined) this.faqHit = input.faqHit;
      if (input.faqAudioCacheHit !== undefined) this.faqAudioCacheHit = input.faqAudioCacheHit;
      if (input.sttFallbackFired !== undefined) this.sttFallbackFired = input.sttFallbackFired;
      if (input.llmHedgeFired !== undefined) this.llmHedgeFired = input.llmHedgeFired;
      if (input.ttsFallbackFired !== undefined) this.ttsFallbackFired = input.ttsFallbackFired;
    } catch {}
  }

  public setProviderConnectMs(provider: string, ms: number): void {
    try {
      if (provider && Number.isFinite(ms) && ms >= 0) {
        this.providerConnectMs[provider] = Math.round(ms * 100) / 100;
      }
    } catch {}
  }

  public setTranscriptDebug(transcript: string, source: SttFinalSourceType): void {
    try {
      this.finalTranscript = redactPiiForStorage(transcript || '');
      this.sttFinalSource = source;
    } catch {}
  }

  public recordFallback(stage: string, from: string, to: string, reason?: string): void {
    try {
      this.fallbackEvents.push({ stage, from, to, ...(reason ? { reason } : {}) });
    } catch {}
  }

  public setRagSubTimings(input: {
    embeddingMs?: number | null;
    vectorSearchMs?: number | null;
    rerankMs?: number | null;
  }): void {
    try {
      if (typeof input.embeddingMs === 'number' && Number.isFinite(input.embeddingMs)) {
        this.explicitEmbeddingMs = Math.round(input.embeddingMs * 100) / 100;
      }
      if (typeof input.vectorSearchMs === 'number' && Number.isFinite(input.vectorSearchMs)) {
        this.explicitVectorSearchMs = Math.round(input.vectorSearchMs * 100) / 100;
      }
      if (typeof input.rerankMs === 'number' && Number.isFinite(input.rerankMs)) {
        this.explicitRerankMs = Math.round(input.rerankMs * 100) / 100;
      }
    } catch {}
  }

  public addFillerPlayedMs(ms: number): void {
    try {
      if (Number.isFinite(ms) && ms > 0) {
        this.fillerPlayedMs = Math.round((this.fillerPlayedMs + ms) * 100) / 100;
      }
    } catch {}
  }

  public setRetrievalStages(stages?: Record<string, unknown>): void {
    try {
      if (stages && typeof stages === 'object') {
        this.retrievalStages = stages;
      }
    } catch {}
  }

  public recordConversationObservability(
    input: NonNullable<TurnTraceSummary['conversationMetrics']>
  ): void {
    try {
      this.conversationMetrics = {
        ...(this.conversationMetrics || {}),
        ...input,
      };
    } catch {}
  }

  public recordStreamingTtsMetrics(
    input: NonNullable<TurnTraceSummary['streamingTtsMetrics']>
  ): void {
    try {
      this.streamingTtsMetrics = {
        ...(this.streamingTtsMetrics || {}),
        ...input,
      };
    } catch {}
  }

  public recordBargeInCancel(ms: number): void {
    try {
      if (Number.isFinite(ms) && ms >= 0) {
        this.bargeInCancelMs = Math.round(ms * 100) / 100;
      }
    } catch {}
  }

  public recordExtendedVoiceMetrics(input: {
    mediaFirstPacketMs?: number | null;
    firstAudioFrameSentMs?: number | null;
    twilioMarkPlaybackCompletedMs?: number | null;
    providerSwitchMs?: number | null;
    ttsConnectionReadyMs?: number | null;
    queueWaitMs?: number | null;
    audioPacketDurationMs?: number | null;
  }): void {
    try {
      const round = (v?: number | null) =>
        typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
      if (input.mediaFirstPacketMs !== undefined) this.mediaFirstPacketMs = round(input.mediaFirstPacketMs);
      if (input.firstAudioFrameSentMs !== undefined) this.firstAudioFrameSentMs = round(input.firstAudioFrameSentMs);
      if (input.twilioMarkPlaybackCompletedMs !== undefined) {
        this.twilioMarkPlaybackCompletedMs = round(input.twilioMarkPlaybackCompletedMs);
      }
      if (input.providerSwitchMs !== undefined) this.providerSwitchMs = round(input.providerSwitchMs);
      if (input.ttsConnectionReadyMs !== undefined) this.ttsConnectionReadyMs = round(input.ttsConnectionReadyMs);
      if (input.queueWaitMs !== undefined) this.queueWaitMs = round(input.queueWaitMs);
      if (input.audioPacketDurationMs !== undefined) this.audioPacketDurationMs = round(input.audioPacketDurationMs);
    } catch {}
  }

  public recordErrorCategory(
    category:
      | 'stt_error'
      | 'rag_error'
      | 'llm_error'
      | 'tts_error'
      | 'timeout'
      | 'quota'
      | 'cancelled'
      | 'unknown'
  ): void {
    try {
      this.errorCategory = category;
    } catch {}
  }

  public finalize(aborted = false): TurnTraceSummary | null {
    try {
      if (this.finalized || !isTurnTracerEnabled()) return null;
      this.finalized = true;

      const m = this.marks;
      const e2eOrigin = m.speech_end ?? m.stt_final;
      const e2eMs = diffMs(e2eOrigin, m.first_frame_sent_to_twilio);
      const endpointingMs =
        typeof this.meta.endpointingMs === 'number' && Number.isFinite(this.meta.endpointingMs)
          ? Math.max(0, Math.round(this.meta.endpointingMs))
          : null;
      const callerPerceivedMs =
        e2eMs !== null ? Math.round((e2eMs + (endpointingMs ?? 0)) * 100) / 100 : null;

      const durationsMs = {
        sttMs: diffMs(m.speech_end, m.stt_final),
        silenceToFinalMs: diffMs(this.meta.lastVoicedFrameAt ?? null, m.stt_final),
        classifyMs: diffMs(m.stt_final, m.classification_complete ?? m.classify_done),
        embeddingMs: this.explicitEmbeddingMs ?? diffMs(m.rag_start, m.embedding_complete),
        vectorSearchMs:
          this.explicitVectorSearchMs ?? diffMs(m.embedding_complete ?? m.rag_start, m.vector_search_complete),
        rerankMs:
          this.explicitRerankMs ?? diffMs(m.vector_search_complete ?? m.rag_start, m.reranking_complete),
        ragMs: diffMs(m.rag_start, m.rag_context_complete ?? m.rag_done),
        llmTtftMs: diffMs(m.llm_request_sent, m.llm_first_token),
        llmCompleteMs: diffMs(m.llm_request_sent, m.llm_complete),
        firstClauseMs: diffMs(m.llm_request_sent, m.first_clause_flushed),
        ttsFirstByteMs: diffMs(m.tts_request_sent, m.tts_first_byte),
        e2eMs,
        turnTotalMs: diffMs(e2eOrigin, m.turn_complete),
        callerPerceivedMs,
        fillerPlayedMs: this.fillerPlayedMs,
        ...(typeof this.meta.callSetupMs === 'number'
          ? { callSetupMs: Math.round(Math.max(0, this.meta.callSetupMs) * 100) / 100 }
          : {}),
        ...((this.bargeInCancelMs ?? this.meta.bargeInCancelMs) !== undefined &&
        (this.bargeInCancelMs ?? this.meta.bargeInCancelMs) !== null
          ? { bargeInCancelMs: this.bargeInCancelMs ?? this.meta.bargeInCancelMs }
          : {}),
        ...(this.mediaFirstPacketMs !== null ? { mediaFirstPacketMs: this.mediaFirstPacketMs } : {}),
        ...(this.firstAudioFrameSentMs !== null ? { firstAudioFrameSentMs: this.firstAudioFrameSentMs } : {}),
        ...(this.twilioMarkPlaybackCompletedMs !== null
          ? { twilioMarkPlaybackCompletedMs: this.twilioMarkPlaybackCompletedMs }
          : {}),
        ...(this.providerSwitchMs !== null ? { providerSwitchMs: this.providerSwitchMs } : {}),
        ...(this.ttsConnectionReadyMs !== null ? { ttsConnectionReadyMs: this.ttsConnectionReadyMs } : {}),
        ...(this.queueWaitMs !== null ? { queueWaitMs: this.queueWaitMs } : {}),
        ...(this.audioPacketDurationMs !== null ? { audioPacketDurationMs: this.audioPacketDurationMs } : {}),
      };

      const tenantStore = this.meta.tenantId
        ? tenantStageHistograms.getOrCreate(this.meta.tenantId)
        : null;

      if (!aborted) {
        for (const [k, v] of Object.entries(durationsMs)) {
          if (k === 'fillerPlayedMs') continue;
          turnStageHistograms.observe(k, v);
          tenantStore?.observe(k, v);
        }
      }

      const includeTranscriptDebug = process.env.VOICE_TRACE_TRANSCRIPTS === 'true';
      const trimmedTranscript = this.finalTranscript.trim();

      const summary: TurnTraceSummary = {
        event: 'VoiceTurnTrace',
        traceId: this.meta.traceId,
        tenantId: this.meta.tenantId,
        sessionId: this.meta.sessionId,
        callSid: this.meta.callSid,
        callId: this.meta.callId ?? this.meta.callSid,
        turnId: this.meta.turnId,
        turnIndex: this.meta.turnIndex,
        sttPath: this.meta.sttPath,
        endpointingMs,
        ...(typeof this.meta.sttConnectMs === 'number' ? { sttConnectMs: this.meta.sttConnectMs } : {}),
        ...(includeTranscriptDebug
          ? {
              transcriptWords: trimmedTranscript ? trimmedTranscript.split(/\s+/).length : 0,
              sttFinalSource: this.sttFinalSource,
              transcriptPreview: trimmedTranscript.slice(0, 80),
            }
          : {}),
        providers: {
          stt: this.sttProvider,
          llm: this.llmProvider,
          tts: this.ttsProvider,
        },
        flags: {
          faqHit: this.faqHit,
          faqAudioCacheHit: this.faqAudioCacheHit,
          sttFallbackFired: this.sttFallbackFired,
          llmHedgeFired: this.llmHedgeFired,
          ttsFallbackFired: this.ttsFallbackFired,
          aborted,
        },
        ...(Object.keys(this.providerConnectMs).length > 0
          ? { providerConnectMs: this.providerConnectMs }
          : {}),
        ...(this.fallbackEvents.length > 0 ? { fallbacks: this.fallbackEvents } : {}),
        ...(this.errorCategory ? { errorCategory: this.errorCategory } : {}),
        ...(this.retrievalStages ? { retrievalStages: this.retrievalStages } : {}),
        ...(this.conversationMetrics ? { conversationMetrics: this.conversationMetrics } : {}),
        ...(this.streamingTtsMetrics ? { streamingTtsMetrics: this.streamingTtsMetrics } : {}),
        durationsMs,
        percentiles: turnStageHistograms.getAllPercentiles(),
        tenantPercentiles: tenantStore ? tenantStore.getAllPercentiles() : {},
        eventLoopP99Ms: getEventLoopP99Ms(),
        timestamp: new Date().toISOString(),
      };

      console.log(JSON.stringify(summary));
      return summary;
    } catch {
      return null;
    }
  }
}

export function logGreetingTrace(input: {
  traceId: string;
  tenantId: string | null;
  sessionId: string;
  callSid: string | null;
  streamStartToFirstGreetingFrameMs: number;
  cacheHit: boolean;
  wordCount: number;
  ttsProvider: string;
  configLoadMs: number;
}) {
  try {
    if (!isTurnTracerEnabled()) return null;
    const payload = {
      event: 'VoiceGreetingTrace',
      traceId: input.traceId,
      tenantId: input.tenantId,
      sessionId: input.sessionId,
      callSid: input.callSid,
      streamStartToFirstGreetingFrameMs:
        Math.round(Math.max(0, input.streamStartToFirstGreetingFrameMs) * 100) / 100,
      cacheHit: input.cacheHit,
      wordCount: input.wordCount,
      ttsProvider: input.ttsProvider,
      configLoadMs: Math.round(Math.max(0, input.configLoadMs) * 100) / 100,
      eventLoopP99Ms: getEventLoopP99Ms(),
      timestamp: new Date().toISOString(),
    };
    console.log(JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}
