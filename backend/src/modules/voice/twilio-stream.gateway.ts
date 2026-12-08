import http from 'http';
import { faqVoiceCoordinator } from '../faq/faq.voice';
import { faqMemoryCache } from '../faq/faq.cache';
import { faqService } from '../faq/faq.service';
import { WebSocketServer, WebSocket } from 'ws';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { knowledgeOrchestrator, toTwilioVoiceRequest } from '../ai-orchestrator';
import { classifyQuery, classifyQueryFastPath } from '../ai-orchestrator/query-classifier';
import { shadowMemoryService } from '../ai-orchestrator/shadow-memory.service';
import { guardrailService, redactPiiForStorage } from '../guardrails/guardrail.service';
import { enforceFemaleHindiGrammar } from './human-like-instructions';
import { sanitizeTtsOutputOrFallback, verifyNumericGrounding } from '../ai-orchestrator/citation-validator';
import { cartesiaService, CartesiaWsTtsSession } from './cartesia.service';
import { sarvamVoiceService } from './sarvam.service';
import { recordingStorageService } from './recording-storage.service';
import { StreamCallRecorder } from './stream-call-recorder';
import { parseUpgradeUrl } from '../../utils/wsUpgrade';
import { voiceProviderRouter } from './providers/adapters';
import { ProviderRouter } from './providers/provider-router';
import { SttStreamSession } from './providers/provider.types';
import { LayeredCacheStore } from './session/cache-store';
import { voiceSessionRegistry } from './session/session-registry';
import { inboxGateway } from '../inbox/inbox.gateway';
import {
  estimateTokens,
  generateTraceId,
  voiceTelemetry,
  VoiceSpan,
} from '../observability/voice-telemetry';
import { VoiceTurnTracer, logGreetingTrace, SttFinalSourceType } from '../observability/voice-turn-tracer';
import {
  isGreetingCacheEnabled,
  isFaqAudioCacheEnabled,
  getCachedGreetingAudio,
  setCachedGreetingAudio,
  getCachedFaqAudio,
  setCachedFaqAudio,
  prewarmTopFaqsForTenant,
  warnIfGreetingTooLong,
} from './session/voice-audio-cache';
import { isWarmConnectionsEnabled } from './providers/warm-http';
import {
  getTenantVoicePolicy,
  sanitizeCallerSpeech,
  verifyAndConsumeStreamToken,
} from './security/voice-security';
import {
  buildVoicePersonaInstructions,
  chunkForTts,
  classifyFillerContext,
  CONTEXTUAL_FILLER_PHRASES,
  detectCallerInHurry,
  FillerContextType,
  fillerAudioCache,
  isHumanHandoffRequested,
  normalizeSpeechForTts,
  shouldPlayFiller,
} from './humanize/voice-humanize';
import {
  startWaitingAudioLoop,
  WaitingAmbienceKind,
  WaitingAudioLoopHandle,
} from './humanize/hold-audio';
import { TurnFillerStateMachine } from './humanize/filler-state-machine';
import { tenantIsolation } from './tenancy/tenant-isolation';
import crypto from 'crypto';

export type VoiceSessionState =
  | 'IDLE'
  | 'LISTENING'
  | 'TRANSCRIBING'
  | 'CLASSIFYING'
  | 'RETRIEVING_CONTEXT'
  | 'GENERATING_RESPONSE'
  | 'SYNTHESIZING_AUDIO'
  | 'PLAYING_AUDIO'
  | 'INTERRUPTED'
  | 'HANDOFF'
  | 'COMPLETED'
  | 'FAILED';

export interface LatencyHistogram {
  samples: number[];
  p50: number | null;
  p95: number | null;
  p99: number | null;
}

const latencyWindow: number[] = [];

export function recordTurnLatencySample(ms: number): LatencyHistogram {
  if (Number.isFinite(ms) && ms >= 0) {
    latencyWindow.push(ms);
    if (latencyWindow.length > 200) latencyWindow.shift();
  }
  const sorted = [...latencyWindow].sort((a, b) => a - b);
  const pct = (p: number) =>
    sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : null;
  return {
    samples: sorted.slice(-10),
    p50: pct(50),
    p95: pct(95),
    p99: pct(99),
  };
}

export function isLikelyIncompleteUtterance(transcript: string): boolean {
  const raw = transcript.trim().toLowerCase();
  if (!raw || raw.length < 3) return false;
  if (/[!?।]$/.test(raw)) return false;
  const t = raw.replace(/[.,]+$/, '').trim();
  if (!t || t.length < 3) return false;
  return /\b(mera\s+naam|my\s+name\s+is|mujhe|kya[-\s]+kya(?:\s+items?)?|kaun[-\s]+kaun(?:\s+items?)?|order\s+karna(?:\s+hai)?|(?:want|like|need)\s+to\s+order|place\s+(?:an?\s+)?order|looking\s+for|would\s+like|ke\s+baare\s+mein|are\s+these|is\s+this|available\s+for|want\s+to|need\s+to|aur|lekin|par|kyunki|matlab|jaise|agar|ki|ke|ka|ko|se|and|but|or|so|because|with|about|to|for)$/i.test(
    t
  );
}

const VALID_SHORT_UTTERANCES = new Set([
  'haan',
  'han',
  'haanji',
  'nahi',
  'na',
  'yes',
  'no',
  'ji',
  'ok',
  'okay',
  'hello',
  'hi',
  'bye',
  'stop',
  'help',
  'menu',
  'price',
  'order',
  'हाँ',
  'हां',
  'नहीं',
  'जी',
]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SARVAM_SPEAKERS = new Set([
  'priya', 'anushka', 'manisha', 'vidya', 'arya', 'abhilash', 'karun', 'hitesh',
  'meera', 'pavithra', 'maitreyi', 'arvind', 'amol', 'amartya', 'diya', 'neel',
  'misha', 'vian', 'arjun', 'maya', 'neha', 'rohan', 'aditya', 'kabir', 'ishaan',
  'shreya', 'tarun', 'varun', 'pooja', 'sneha', 'kavya', 'rahul', 'amit', 'ritu',
  'simran', 'ratan', 'dev', 'ashutosh', 'manan', 'sumit', 'roopa', 'shruti',
  'suhani', 'mohit', 'kavitha', 'rehan', 'soham', 'rupali', 'anand', 'tanya',
]);
const OPENAI_VOICES = new Set(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']);

export function resolveProviderVoiceConfig(
  agentVoiceId?: string | null,
  preferredLang: 'hindi' | 'english' = 'hindi'
): {
  sarvamSpeaker: string;
  cartesiaVoiceId: string;
  openaiVoice: string;
  languageCode: 'hi-IN' | 'en-IN';
} {
  const raw = String(agentVoiceId || '').trim();
  const isUuid = UUID_RE.test(raw);
  const lower = raw.toLowerCase();
  const defaultCartesia =
    process.env.CARTESIA_HINDI_VOICE_ID || 'e6b71342-48f1-4c70-a13a-d197b176ff24';
  const defaultSarvam = (process.env.SARVAM_DEFAULT_SPEAKER || 'priya').toLowerCase();
  const defaultOpenAi = (process.env.OPENAI_TTS_VOICE || 'nova').toLowerCase();

  return {
    sarvamSpeaker: !isUuid && SARVAM_SPEAKERS.has(lower) ? lower : defaultSarvam,
    cartesiaVoiceId: isUuid ? raw : defaultCartesia,
    openaiVoice: OPENAI_VOICES.has(lower) ? lower : defaultOpenAi,
    languageCode: preferredLang === 'english' ? 'en-IN' : 'hi-IN',
  };
}

/**
 * Phase 3 STT Noise & Repetition Hallucination Filter:
 * - Collapses 3+ consecutive repeated tokens (e.g. "झाल झाल झाल" -> "झाल")
 * - Drops single-word short noise hallucinations or transcripts made purely of repeated noise tokens.
 */
export function sanitizeAndFilterSttNoise(transcript: string): {
  accepted: boolean;
  cleaned: string;
  reason?: string;
} {
  const raw = (transcript || '').trim();
  if (!raw) return { accepted: false, cleaned: '', reason: 'empty' };

  const tokens = raw.split(/\s+/).filter(Boolean);
  const deduped: string[] = [];
  let runCount = 0;
  let hadTripleRepeat = false;

  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i];
    const prev = i > 0 ? tokens[i - 1] : '';
    if (cur.toLowerCase() === prev.toLowerCase()) {
      runCount += 1;
      if (runCount >= 3) {
        hadTripleRepeat = true;
        continue; // collapse 3+ consecutive repeats
      }
      if (runCount === 2) {
        // wait to see if it becomes 3+, or keep max 1 copy if it was noise
        continue;
      }
    } else {
      runCount = 1;
    }
    deduped.push(cur);
  }

  const cleaned = deduped.join(' ').trim();
  const cleanTokens = cleaned.split(/\s+/).filter(Boolean);

  if (hadTripleRepeat && cleanTokens.length <= 2) {
    return { accepted: false, cleaned: '', reason: 'repeated_stt_hallucination' };
  }

  if (cleanTokens.length === 1) {
    const bare = cleanTokens[0].toLowerCase().replace(/[.,!?।]/g, '');
    if (bare.length <= 4 && !VALID_SHORT_UTTERANCES.has(bare)) {
      return { accepted: false, cleaned: '', reason: 'short_single_token_noise' };
    }
  }

  return { accepted: true, cleaned };
}

const BACKCHANNEL_WORDS = new Set(['haan', 'han', 'hmm', 'hm', 'achha', 'accha', 'ji', 'ok', 'okay']);

export function isBackchannelOnly(transcript: string, durationMs = 0): boolean {
  if (durationMs >= 1000) return false;
  const tokens = transcript
    .trim()
    .toLowerCase()
    .replace(/[.,!?।]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0 || tokens.length > 2) return false;
  return tokens.every((tok) => BACKCHANNEL_WORDS.has(tok));
}

export function shouldTriggerBargeIn(input: {
  consecutiveFrames: number;
  requiredFrames?: number;
  deepgramSpeechStarted: boolean;
  interimTranscript: string;
}): boolean {
  const required = input.requiredFrames ?? (process.env.VITEST ? 10 : env.BARGE_IN_CONSECUTIVE_FRAMES) ?? 10;
  if (input.consecutiveFrames < required) return false;
  const interimWords = input.interimTranscript.trim().split(/\s+/).filter(Boolean).length;
  if (isBackchannelOnly(input.interimTranscript, 0)) return false;
  return input.deepgramSpeechStarted || interimWords >= 2;
}

export function computeIncompleteUtteranceDelay(input: {
  transcript: string;
  speechFinal: boolean;
  extensionCount: number;
  elapsedMs: number;
}): { shouldExtend: boolean; delayMs: number; reason: string } {
  const incomplete = isLikelyIncompleteUtterance(input.transcript);
  if (!incomplete) {
    return { shouldExtend: false, delayMs: 0, reason: input.speechFinal ? 'speech_final_complete' : 'complete_utterance' };
  }
  if (input.extensionCount >= 2 || input.elapsedMs >= 500) {
    return { shouldExtend: false, delayMs: 0, reason: 'max_extension_reached' };
  }
  if (input.speechFinal && input.extensionCount > 0) {
    return { shouldExtend: false, delayMs: 0, reason: 'speech_final_after_extension' };
  }
  const configuredStep = Number(process.env.VOICE_ENDPOINTING_CONTINUATION_MS || 250);
  const stepMs = Number.isFinite(configuredStep) && configuredStep > 0 ? Math.min(400, configuredStep) : 250;
  const remaining = Math.max(0, 500 - input.elapsedMs);
  const delayMs = Math.min(stepMs, remaining);
  return {
    shouldExtend: delayMs > 0,
    delayMs,
    reason: delayMs > 0 ? 'incomplete_trailing_clause' : 'max_extension_reached',
  };
}

export function resolveBufferedSilenceMs(chunkCount: number, baseOverrideMs?: number): number {
  const envBase = Number(baseOverrideMs ?? process.env.VOICE_BUFFERED_SILENCE_MS ?? 450);
  const baseMs = Number.isFinite(envBase) && envBase > 0 ? envBase : 450;
  // For longer utterances (>= ~1s = 50 x 20ms frames), add 150ms grace to reduce mid-sentence cutoffs
  // without blindly inflating silence delay for short 1-2 word replies.
  if (chunkCount >= 50) {
    return Math.max(baseMs, Math.min(750, baseMs + 150));
  }
  return baseMs;
}

export function computeNormalizedEditDistance(a: string, b: string): number {
  const s1 = a.trim().toLowerCase();
  const s2 = b.trim().toLowerCase();
  if (!s1 && !s2) return 0;
  const maxLen = Math.max(s1.length, s2.length);
  if (maxLen === 0) return 0;
  const dp: number[][] = Array.from({ length: s1.length + 1 }, () =>
    new Array(s2.length + 1).fill(0)
  );
  for (let i = 0; i <= s1.length; i++) dp[i][0] = i;
  for (let j = 0; j <= s2.length; j++) dp[0][j] = j;
  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[s1.length][s2.length] / maxLen;
}

export interface PlaybackMarkMeta {
  markName: string;
  kind: 'filler' | 'main' | 'recovery';
  generationId: string;
  clauseIndex?: number;
  bytesSent: number;
  status: 'pending' | 'played' | 'cleared';
  createdAt: number;
}

export interface TwilioStreamSession {
  sessionId: string;
  state: VoiceSessionState;
  streamSid: string | null;
  callSid: string | null;
  tenantId: string | null;
  agentId?: string;
  agentName?: string;
  greeting?: string;
  callerPhone?: string;
  isAiSpeaking: boolean;
  isProcessingTurn: boolean;
  activeTurnId: string | null;
  activeGenerationId: string | null;
  spokenChunksByMark: Map<string, string>;
  confirmedSpokenText: string[];
  deepgramWs: WebSocket | null;
  mulawChunks: Buffer[];
  silenceTimer: NodeJS.Timeout | null;
  pendingContinuationTimer: NodeJS.Timeout | null;
  pendingTranscriptBuffer: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  turnAbortController: AbortController | null;
  bargeInFrames: number;
  bargeInDetectedAt: number | null;
  callTraceId: string;
  callSpan: VoiceSpan | null;
  activeCallCounted: boolean;
  sttFinalMs: number | null;
  audioBytesInTurn: number;
  deepgramSpeechStarted: boolean;
  deepgramSpeechStartedAt: number | null;
  interimTranscript: string;
  pendingInterruptCheck: { turnId: string | null; triggeredAt: number } | null;
  continuationExtensionCount: number;
  continuationElapsedMs: number;
  confirmedMarksBySeq: Map<number, string>;
  callerSilenceWatchdog: NodeJS.Timeout | null;
  silencePromptCount: number;
  lastCallerActivityAt: number;
  previousTurnEndedWithFiller: boolean;
  callStartedAt: number;
  concurrencySlotCallId: string | null;
  sttStream: SttStreamSession | null;
  sttProviderName: string | null;
  sttFailoverActive: boolean;
  recentSttAudioRing: Buffer[];
  sttNoInterimTimer: NodeJS.Timeout | null;
  sttFirstSpeechFrameAt: number | null;
  sttFirstInterimRecorded: boolean;
  speculativeRagTimer: NodeJS.Timeout | null;
  speculativeRag: {
    query: string;
    abortController: AbortController;
    promise: Promise<Awaited<ReturnType<typeof knowledgeOrchestrator.prepareVoiceTurnContext>>>;
  } | null;
  ttsWsSession: CartesiaWsTtsSession | null;
  playbackEndTimer?: NodeJS.Timeout | null;
  playbackCooldownUntil?: number;
  activePlaybackMarkId?: string | null;
  queuedPlaybackBytes?: number;
  waitingAudioLoop?: WaitingAudioLoopHandle | null;
  waitingAudioActive?: boolean;
  consecutiveFallbacks?: number;
  unclearSttCount?: number;
  turnCount: number;
  greetingPlayed?: boolean;
  droppedTurnCount?: number;
  duplicateTurnCount?: number;
  vadSpeechStartAt?: number | null;
  vadSpeechEndAt?: number | null;
  sttPartialAt?: number | null;
  sttFinalAt?: number | null;
  endpointingDecision?: string | null;
  endpointingReason?: string | null;
  lastVoicedFrameAt: number | null;
  streamStartedMonotonic: number | null;
  fillerOnlyPlaying?: boolean;
  fillerCoordinator?: TurnFillerStateMachine | null;
  isGeneratingResponse?: boolean;
  playbackMarks?: Map<string, PlaybackMarkMeta>;
  pendingHistoryTurn?: {
    generationId: string;
    assistantIdx: number;
  } | null;
  staleAudioPacketCount?: number;
  sttConnectMs?: number;
  sttFallbackWarned?: boolean;
  sttLastFailureReason?: 'connect timeout' | 'WS error' | 'breaker open' | 'concurrency limit';
  recorder?: StreamCallRecorder;
  recordingPersisted?: boolean;
  cleanedUp?: boolean;
  lastProcessedTurnText?: string;
  lastProcessedTurnAt?: number;
  lastAiTurnCompletedAt?: number;
  lastBargeInCancelMs?: number;
  callSetupMs?: number;
  ttsWsInitPromise?: Promise<CartesiaWsTtsSession | null> | null;
  ttsConnectionReadyMs?: number | null;
  mediaFirstPacketAt?: number | null;
  lastMarkConfirmedAt?: number | null;
}

interface CachedAgentConfig {
  id: string;
  name: string;
  systemPrompt: string | null;
  temperature: number;
  voiceId: string | null;
  greetingMessage: string | null;
  allowedDocumentIds?: string[];
  expiresAt: number;
}

const AGENT_CONFIG_TTL_MS = 60_000;
const GREETING_CACHE_TTL_MS = 5 * 60_000;

/**
 * Splits a full LLM reply into short, natural spoken micro-chunks (30-110 chars)
 * so the first clause synthesizes and streams immediately to Twilio while remaining clauses synthesize in parallel.
 */
export function splitIntoMicroChunks(text: string): string[] {
  return chunkForTts(text);
}

/**
 * Estimates RMS-like energy from 8-bit mu-law bytes (0xFF / 0x7F are silence in mu-law).
 */
export function estimateMulawEnergy(mulawBuf: Buffer): number {
  if (mulawBuf.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < mulawBuf.length; i++) {
    const b = mulawBuf[i] ^ 0xff;
    const magnitude = b & 0x7f;
    total += magnitude;
  }
  return total / mulawBuf.length;
}

/**
 * Wraps raw 8kHz mu-law bytes in a minimal 58-byte RIFF/WAV (format 7 = mu-law) container
 * so batch STT fallback (Sarvam Saarika) can decode it cleanly when Deepgram WS is unavailable.
 */
export function wrapMulawAsWav(mulawData: Buffer, sampleRate = 8000): Buffer {
  const header = Buffer.alloc(58);
  header.write('RIFF', 0);
  header.writeUInt32LE(50 + mulawData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(18, 16); // fmt chunk size
  header.writeUInt16LE(7, 20); // format = 7 (ITU G.711 mu-law)
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate, 28); // byte rate
  header.writeUInt16LE(1, 32); // block align
  header.writeUInt16LE(8, 34); // bits per sample
  header.writeUInt16LE(0, 36); // cbSize
  header.write('fact', 38);
  header.writeUInt32LE(4, 42);
  header.writeUInt32LE(mulawData.length, 46);
  header.write('data', 50);
  header.writeUInt32LE(mulawData.length, 54);
  return Buffer.concat([header, mulawData]);
}

export class TwilioStreamGateway {
  private wss: WebSocketServer | null = null;
  private draining = false;
  private activeSockets = new Set<WebSocket>();
  private agentConfigCache = new LayeredCacheStore<CachedAgentConfig>({
    namespace: 'voice:agent',
    maxL1Entries: 100,
  });
  private greetingAudioCache = new LayeredCacheStore<Buffer>({
    namespace: 'voice:greeting',
    maxL1Entries: 50,
    serializeBuffer: true,
  });

  public isDraining(): boolean {
    return this.draining;
  }

  public getActiveSessionCount(): number {
    return this.activeSockets.size;
  }

  /**
   * Stops accepting new Twilio WS connections and waits up to `timeoutMs`
   * for active calls to finish cleanly before closing remaining sockets.
   */
  public async beginDrain(timeoutMs = 15_000): Promise<void> {
    this.draining = true;
    const deadline = Date.now() + timeoutMs;
    while (this.activeSockets.size > 0 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 200));
    }
    for (const sock of this.activeSockets) {
      try {
        sock.close(1001, 'Server shutting down cleanly');
      } catch {}
    }
  }

  public async invalidateAgentConfigCache(tenantId: string, agentId?: string): Promise<void> {
    if (agentId) {
      await this.agentConfigCache.del(`${tenantId}:${agentId}`);
    }
    await this.agentConfigCache.del(`${tenantId}:default`);
  }

  private async getCachedAgentConfig(
    tenantId: string,
    agentId?: string
  ): Promise<CachedAgentConfig | null> {
    if (!agentId) return null;
    const cacheKey = `${tenantId}:${agentId}`;
    const cached = await this.agentConfigCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached;
    }

    try {
      const agent = await prisma.voiceAgent.findFirst({
        where: { id: agentId, tenantId },
        select: {
          id: true,
          name: true,
          systemPrompt: true,
          temperature: true,
          voiceId: true,
          greetingMessage: true,
          knowledgeDocsJson: true,
        },
      });
      if (!agent) return null;

      let allowedDocumentIds: string[] | undefined = undefined;
      if (agent.knowledgeDocsJson) {
        try {
          const parsed =
            typeof agent.knowledgeDocsJson === 'string'
              ? JSON.parse(agent.knowledgeDocsJson)
              : agent.knowledgeDocsJson;
          if (Array.isArray(parsed)) {
            const docRefs = parsed
              .map((item: any) =>
                typeof item === 'string' ? item.trim() : String(item?.documentId || item?.id || '').trim()
              )
              .filter((s: string) => s.length > 0);
            if (docRefs.length > 0) {
              const matchedDocs = await prisma.knowledgeDocument
                .findMany({
                  where: {
                    tenantId,
                    OR: [{ id: { in: docRefs } }, { fileName: { in: docRefs } }],
                  },
                  select: { id: true },
                })
                .catch(() => []);
              allowedDocumentIds = matchedDocs.map((d) => d.id);
            } else {
              allowedDocumentIds = [];
            }
          }
        } catch {
          allowedDocumentIds = undefined;
        }
      }

      const entry: CachedAgentConfig = {
        id: agent.id,
        name: agent.name,
        systemPrompt: agent.systemPrompt,
        temperature: agent.temperature,
        voiceId: agent.voiceId,
        greetingMessage: agent.greetingMessage,
        allowedDocumentIds,
        expiresAt: Date.now() + AGENT_CONFIG_TTL_MS,
      };
      await this.agentConfigCache.set(cacheKey, entry, AGENT_CONFIG_TTL_MS);
      if (process.env.NODE_ENV !== 'test') {
        const synth = (phrase: string, spk: string) => this.synthesizeMulaw8k(phrase, spk);
        void fillerAudioCache.prewarmAgentFillers(agent.id, agent.voiceId || 'priya', synth);
        void fillerAudioCache.prewarmContextualFillers(agent.id, agent.voiceId || 'priya', synth);
        if (isFaqAudioCacheEnabled()) {
          void prewarmTopFaqsForTenant({
            tenantId,
            voiceId: agent.voiceId || 'priya',
            provider: 'sarvam-bulbul-v3',
            synthesizeFn: (ans, v) => this.synthesizeMulaw8k(ans, v, undefined, tenantId),
          });
        }
      }
      return entry;
    } catch {
      return null;
    }
  }

  public canUseStreamingPipeline(allowedLlm?: string[], allowedTts?: string[]): boolean {
    const snap = voiceProviderRouter.getHealthSnapshot().providers;
    const llmOk = snap.some(
      (p) =>
        p.stage === 'llm' &&
        p.operational &&
        (!allowedLlm || allowedLlm.length === 0 || allowedLlm.includes(p.provider))
    );
    const ttsOk = snap.some(
      (p) =>
        p.stage === 'tts' &&
        p.operational &&
        (!allowedTts || allowedTts.length === 0 || allowedTts.includes(p.provider))
    );
    return llmOk && ttsOk;
  }

  public async ensureCartesiaWsSession(
    session: TwilioStreamSession,
    allowedTts?: string[],
    voiceId?: string,
    signal?: AbortSignal
  ): Promise<CartesiaWsTtsSession | null> {
    if (session.cleanedUp || session.state === 'COMPLETED' || session.state === 'FAILED' || signal?.aborted) {
      return null;
    }
    const cartesiaAllowed =
      !allowedTts || allowedTts.length === 0 || allowedTts.includes('cartesia-sonic');
    if (!cartesiaAllowed || !cartesiaService.isConfigured() || process.env.NODE_ENV === 'test') {
      return null;
    }
    const shouldUseCartesiaWs =
      process.env.VOICE_TTS_CARTESIA_WS_PRIMARY === 'true' ||
      !sarvamVoiceService.isConfigured() ||
      sarvamVoiceService.isQuotaPaused();
    if (!shouldUseCartesiaWs) {
      return null;
    }
    if (session.ttsWsSession?.isOpen()) {
      return session.ttsWsSession;
    }
    if (session.ttsWsInitPromise) {
      return session.ttsWsInitPromise;
    }

    const tStart = performance.now();
    session.ttsWsInitPromise = (async () => {
      try {
        const wsSess = cartesiaService.openWsStream({ voiceId });
        const opened = await wsSess.waitUntilOpen(1200, signal);
        if (!opened || session.cleanedUp || signal?.aborted) {
          wsSess.close();
          return null;
        }
        session.ttsWsSession = wsSess;
        session.ttsConnectionReadyMs = Math.round((performance.now() - tStart) * 100) / 100;
        return wsSess;
      } catch {
        return null;
      } finally {
        session.ttsWsInitPromise = null;
      }
    })();

    return session.ttsWsInitPromise;
  }

  private async synthesizeMulaw8k(
    text: string,
    speaker = 'priya',
    signal?: AbortSignal,
    tenantId?: string | null,
    ttsWsSession?: CartesiaWsTtsSession | null,
    contextId?: string | null,
    languageCode = 'hi-IN',
    allowedTtsOverride?: string[]
  ): Promise<Buffer> {
    if (signal?.aborted) return Buffer.alloc(0);
    const spokenText = normalizeSpeechForTts(text);
    if (!spokenText) return Buffer.alloc(0);

    let releaseBulkhead: (() => void) | null = null;
    let allowedTts: string[] | undefined = allowedTtsOverride;
    if (tenantId) {
      if (!allowedTts) {
        const limits = await tenantIsolation.getTenantLimits(tenantId);
        allowedTts = limits.allowedProviders.tts;
      }
      const bh = await tenantIsolation.acquireProviderBulkhead(tenantId, 'tts');
      if (!bh.acquired) {
        const cachedHold = await fillerAudioCache.pickRandomFiller(tenantId, speaker);
        return cachedHold || Buffer.alloc(0);
      }
      releaseBulkhead = bh.release;
    }

    try {
      const cartesiaAllowed =
        !allowedTts || allowedTts.length === 0 || allowedTts.includes('cartesia-sonic');
      if (cartesiaAllowed && ttsWsSession && ttsWsSession.isOpen()) {
        try {
          const wsBuf = await ttsWsSession.synthesizeClause(
            spokenText,
            contextId || 'default-ctx',
            signal
          );
          if (wsBuf.length > 0 || signal?.aborted) return wsBuf;
        } catch {
          // Fall back to REST ProviderRouter seamlessly
        }
      }
      const res = await voiceProviderRouter.synthesizeMulaw8kWithFallback(
        spokenText,
        { languageCode, speaker },
        signal,
        allowedTts
      );
      return res.audio;
    } catch (err: any) {
      console.error(
        JSON.stringify({
          event: 'VoiceTtsAllFailed',
          tenantId,
          speaker,
          error: err?.message || String(err),
        })
      );
      return Buffer.alloc(0);
    } finally {
      releaseBulkhead?.();
    }
  }

  private prunePlaybackMarks(session: TwilioStreamSession, now = Date.now()): void {
    const marks = session.playbackMarks;
    if (!marks || marks.size === 0) return;
    const ttlMs = 60_000;
    const maxEntries = 128;
    for (const [name, meta] of marks.entries()) {
      if (now - meta.createdAt > ttlMs) {
        marks.delete(name);
      }
    }
    if (marks.size > maxEntries) {
      for (const [name, meta] of marks.entries()) {
        if (marks.size <= maxEntries) break;
        if (meta.status !== 'pending') {
          marks.delete(name);
        }
      }
      for (const name of marks.keys()) {
        if (marks.size <= maxEntries) break;
        marks.delete(name);
      }
    }
  }

  private hasPendingMainMarks(session: TwilioStreamSession, generationId?: string | null): boolean {
    const marks = session.playbackMarks;
    if (!marks || marks.size === 0) return false;
    for (const meta of marks.values()) {
      if (
        meta.status === 'pending' &&
        meta.kind !== 'filler' &&
        (!generationId || meta.generationId === generationId)
      ) {
        return true;
      }
    }
    return false;
  }

  public clearPendingPlaybackMarks(session: TwilioStreamSession): number {
    const marks = session.playbackMarks;
    if (!marks || marks.size === 0) return 0;
    let clearedCount = 0;
    for (const [name, meta] of marks.entries()) {
      if (meta.status === 'pending') {
        meta.status = 'cleared';
        session.spokenChunksByMark.delete(name);
        clearedCount += 1;
      }
    }
    return clearedCount;
  }

  /**
   * Immediately preempts any pending/playing filler audio when the first main-response
   * audio chunk becomes playable, preserving main-response marks and generation ownership.
   */
  public preemptFillerForMainResponse(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    generationId: string,
    fillerSm?: TurnFillerStateMachine | null
  ): { preempted: boolean; clearedFillerMarks: number } {
    if (session.activeGenerationId !== generationId) {
      return { preempted: false, clearedFillerMarks: 0 };
    }

    const wasFillerPlaying =
      Boolean(session.fillerOnlyPlaying) ||
      Boolean(session.waitingAudioActive) ||
      fillerSm?.getState() === 'FILLER_PLAYING';

    fillerSm?.markMainResponseReady();
    fillerSm?.cancel();
    this.stopWaitingAudio(twilioWs, session, false);

    let clearedFillerMarks = 0;
    if (session.playbackMarks) {
      for (const [name, meta] of session.playbackMarks.entries()) {
        if (meta.kind === 'filler' && meta.status === 'pending') {
          meta.status = 'cleared';
          session.spokenChunksByMark.delete(name);
          clearedFillerMarks += 1;
        }
      }
    }

    if (wasFillerPlaying && session.streamSid && twilioWs.readyState === WebSocket.OPEN) {
      twilioWs.send(JSON.stringify({ event: 'clear', streamSid: session.streamSid }));
    }

    session.fillerOnlyPlaying = false;
    return { preempted: wasFillerPlaying, clearedFillerMarks };
  }

  private sendMulawFrames(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    mulawOut: Buffer,
    generationId?: string,
    markId?: string,
    onFirstFrameSent?: () => void,
    markMeta?: { kind: 'filler' | 'main' | 'recovery'; clauseIndex?: number }
  ): { bytesSent: number; markSent: boolean } {
    if (!session.streamSid || twilioWs.readyState !== WebSocket.OPEN || mulawOut.length === 0) {
      return { bytesSent: 0, markSent: false };
    }
    if (generationId && session.activeGenerationId !== generationId) {
      session.staleAudioPacketCount = (session.staleAudioPacketCount || 0) + 1;
      return { bytesSent: 0, markSent: false }; // Reject stale or cleared generation audio
    }
    if (generationId && session.turnAbortController?.signal.aborted) {
      session.staleAudioPacketCount = (session.staleAudioPacketCount || 0) + 1;
      return { bytesSent: 0, markSent: false };
    }
    // Stream 160-byte (20ms @ 8kHz) mu-law frames to Twilio Media Stream
    const frameSize = 160;
    let firstFrameNotified = false;
    let bytesSent = 0;
    session.isAiSpeaking = true;
    for (let offset = 0; offset < mulawOut.length; offset += frameSize) {
      if (
        twilioWs.readyState !== WebSocket.OPEN ||
        (generationId && session.activeGenerationId !== generationId) ||
        (generationId && session.turnAbortController?.signal.aborted)
      ) {
        if (generationId && session.activeGenerationId !== generationId) {
          session.staleAudioPacketCount = (session.staleAudioPacketCount || 0) + 1;
        }
        break;
      }
      const chunk = mulawOut.subarray(offset, offset + frameSize);
      twilioWs.send(
        JSON.stringify({
          event: 'media',
          streamSid: session.streamSid,
          media: { payload: chunk.toString('base64') },
        })
      );
      bytesSent += chunk.length;
      session.recorder?.recordAgentMulaw(chunk);
      if (!firstFrameNotified) {
        firstFrameNotified = true;
        onFirstFrameSent?.();
      }
    }
    if (bytesSent <= 0) {
      return { bytesSent: 0, markSent: false };
    }
    session.queuedPlaybackBytes = (session.queuedPlaybackBytes || 0) + bytesSent;
    let markSent = false;
    if (
      markId &&
      twilioWs.readyState === WebSocket.OPEN &&
      (!generationId || session.activeGenerationId === generationId)
    ) {
      session.activePlaybackMarkId = markId;
      session.playbackMarks ??= new Map();
      const inferredKind: 'filler' | 'main' | 'recovery' =
        markMeta?.kind ?? (markId.startsWith('filler:') ? 'filler' : 'main');
      session.playbackMarks.set(markId, {
        markName: markId,
        kind: inferredKind,
        generationId: generationId || session.activeGenerationId || '',
        clauseIndex: markMeta?.clauseIndex,
        bytesSent,
        status: 'pending',
        createdAt: Date.now(),
      });
      this.prunePlaybackMarks(session);
      twilioWs.send(
        JSON.stringify({
          event: 'mark',
          streamSid: session.streamSid,
          mark: { name: markId },
        })
      );
      markSent = true;
    }
    return { bytesSent, markSent };
  }

  private startWaitingAmbience(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    kind: WaitingAmbienceKind,
    generationId: string,
    signal: AbortSignal
  ) {
    if (
      signal.aborted ||
      !session.streamSid ||
      twilioWs.readyState !== WebSocket.OPEN ||
      session.activeGenerationId !== generationId
    ) {
      return;
    }
    this.stopWaitingAudio(twilioWs, session, false);
    session.waitingAudioActive = true;
    session.waitingAudioLoop = startWaitingAudioLoop({
      kind,
      signal,
      maxDurationMs: 10_000,
      onFrame: (frame) => {
        if (
          signal.aborted ||
          !session.streamSid ||
          twilioWs.readyState !== WebSocket.OPEN ||
          session.activeGenerationId !== generationId
        ) {
          return false;
        }
        twilioWs.send(
          JSON.stringify({
            event: 'media',
            streamSid: session.streamSid,
            media: { payload: frame.toString('base64') },
          })
        );
        return true;
      },
    });
  }

  private stopWaitingAudio(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    sendClear = true
  ) {
    const hadSentFrames = session.waitingAudioLoop?.hasSentFrames() ?? false;
    if (session.waitingAudioLoop) {
      session.waitingAudioLoop.stop();
      session.waitingAudioLoop = null;
    }
    if (session.waitingAudioActive) {
      session.waitingAudioActive = false;
      if (sendClear && hadSentFrames && session.streamSid && twilioWs.readyState === WebSocket.OPEN) {
        twilioWs.send(JSON.stringify({ event: 'clear', streamSid: session.streamSid }));
      }
    }
  }

  private sendAndSchedulePlayback(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    audioBuf: Buffer,
    generationId: string,
    markId: string | null,
    onFirstFrame?: () => void
  ): void {
    if (audioBuf.length === 0 || twilioWs.readyState !== WebSocket.OPEN) return;
    session.isAiSpeaking = true;
    session.state = 'PLAYING_AUDIO';
    session.fillerOnlyPlaying = false;
    this.sendMulawFrames(twilioWs, session, audioBuf, generationId, markId || undefined, onFirstFrame);
    this.schedulePlaybackEndGuard(session, markId);
  }

  private schedulePlaybackEndGuard(session: TwilioStreamSession, markId: string | null) {
    if (session.playbackEndTimer) {
      clearTimeout(session.playbackEndTimer);
      session.playbackEndTimer = null;
    }
    const bytes = session.queuedPlaybackBytes || 0;
    const estDurationMs = Math.ceil((bytes / 8000) * 1000);
    if (estDurationMs <= 0) {
      this.finishAiPlayback(session);
      return;
    }
    if (markId) {
      session.activePlaybackMarkId = markId;
    }
    session.playbackEndTimer = setTimeout(() => {
      session.playbackEndTimer = null;
      this.finishAiPlayback(session);
    }, estDurationMs + 600);
    session.playbackEndTimer.unref?.();
  }

  private finishAiPlayback(session: TwilioStreamSession) {
    if (session.playbackEndTimer) {
      clearTimeout(session.playbackEndTimer);
      session.playbackEndTimer = null;
    }
    const wasFillerOnly = Boolean(session.fillerOnlyPlaying);
    session.fillerOnlyPlaying = false;
    if (wasFillerOnly && (session.isGeneratingResponse || this.hasPendingMainMarks(session, session.activeGenerationId))) {
      return;
    }
    session.activePlaybackMarkId = null;
    session.queuedPlaybackBytes = 0;
    session.isAiSpeaking = false;
    session.bargeInFrames = 0;
    session.bargeInDetectedAt = null;
    // Discard any residual acoustic echo frames queued during playback
    session.mulawChunks = [];
    if (session.silenceTimer) {
      clearTimeout(session.silenceTimer);
      session.silenceTimer = null;
    }
    if (!wasFillerOnly) {
      session.playbackCooldownUntil = Date.now() + (env.PLAYBACK_ECHO_COOLDOWN_MS ?? 300);
    }
    session.lastCallerActivityAt = Date.now();
    if (session.state !== 'COMPLETED' && session.state !== 'FAILED' && !session.isProcessingTurn) {
      session.state = 'LISTENING';
    }
  }

  /**
   * Pre-warms greeting audio in memory while Twilio is ringing so call pickup plays in <50ms.
   */
  public async prewarmGreeting(
    agentName: string,
    greetingText: string,
    tenantId?: string,
    voiceId = 'priya'
  ) {
    if (!greetingText.trim()) return;
    const speakerName = agentName || 'Priya';
    const policy = tenantId ? getTenantVoicePolicy(tenantId) : null;
    const fullGreetingText =
      policy?.recordingConsentEnabled && policy.recordingDisclosureText
        ? `${policy.recordingDisclosureText} ${greetingText}`
        : greetingText;
    if (isGreetingCacheEnabled()) {
      warnIfGreetingTooLong(fullGreetingText, 'PrewarmGreeting');
      const existingRedis = await getCachedGreetingAudio({
        tenantId: tenantId || 'default',
        greetingText: fullGreetingText,
        voiceId,
        ttsProvider: 'sarvam-bulbul-v3',
        sampleRate: 8000,
      });
      if (existingRedis && existingRedis.length > 0) return;
    }
    const cacheKey = `${speakerName}:${fullGreetingText}`;
    const existing = await this.greetingAudioCache.get(cacheKey);
    if (existing && existing.length > 0) return;

    try {
      const mulawBuf = await this.synthesizeMulaw8k(fullGreetingText, voiceId, undefined, tenantId);
      if (mulawBuf.length > 0) {
        await this.greetingAudioCache.set(cacheKey, mulawBuf, GREETING_CACHE_TTL_MS);
        if (isGreetingCacheEnabled()) {
          await setCachedGreetingAudio(
            {
              tenantId: tenantId || 'default',
              greetingText: fullGreetingText,
              voiceId,
              ttsProvider: 'sarvam-bulbul-v3',
              sampleRate: 8000,
            },
            mulawBuf
          );
        }
      }
    } catch {
      // Non-fatal: playInitialGreeting will synthesize on demand if prewarm fails
    }
  }

  private async playInitialGreeting(twilioWs: WebSocket, session: TwilioStreamSession) {
    if (!session.tenantId || !session.streamSid || twilioWs.readyState !== WebSocket.OPEN) return;
    if (session.greetingPlayed || (session.turnCount || 0) > 0 || session.history.length > 0 || session.isProcessingTurn) {
      return;
    }
    session.greetingPlayed = true;
    const greetGenId = `greet-${crypto.randomUUID().slice(0, 8)}`;
    if (!session.activeGenerationId) {
      session.activeGenerationId = greetGenId;
    }
    const isGreetingStillValid = () =>
      twilioWs.readyState === WebSocket.OPEN &&
      (session.turnCount || 0) === 0 &&
      !session.isProcessingTurn &&
      session.activeGenerationId === greetGenId;
    const tGreetingStart = performance.now();

    try {
      const policy = getTenantVoicePolicy(session.tenantId);
      let configLoadMs = 0;
      let agentCfg: CachedAgentConfig | null = null;
      let speakerName = session.agentName || 'Priya';
      let voiceId = 'priya';

      // Fast path when VOICE_GREETING_CACHE=true and session.greeting is already known:
      // play cached greeting immediately without awaiting DB/config load!
      if (isGreetingCacheEnabled() && session.greeting) {
        const fastGreetingText =
          policy.recordingConsentEnabled && policy.recordingDisclosureText
            ? `${policy.recordingDisclosureText} ${session.greeting}`
            : session.greeting;
        warnIfGreetingTooLong(fastGreetingText, 'TwilioGreeting');
        const fastBuf = await getCachedGreetingAudio({
          tenantId: session.tenantId,
          greetingText: fastGreetingText,
          voiceId,
          ttsProvider: 'sarvam-bulbul-v3',
          sampleRate: 8000,
        });
        if (fastBuf && fastBuf.length > 0 && isGreetingStillValid()) {
          void this.getCachedAgentConfig(session.tenantId, session.agentId);
          session.history.push({ role: 'assistant', content: fastGreetingText });
          const greetMark = `greet:${session.sessionId}:${Date.now()}`;
          session.queuedPlaybackBytes = 0;
          session.isAiSpeaking = true;
          this.sendMulawFrames(twilioWs, session, fastBuf, greetGenId, greetMark, () => {
            logGreetingTrace({
              traceId: session.callTraceId,
              tenantId: session.tenantId,
              sessionId: session.sessionId,
              callSid: session.callSid,
              streamStartToFirstGreetingFrameMs:
                performance.now() - (session.streamStartedMonotonic ?? tGreetingStart),
              cacheHit: true,
              wordCount: fastGreetingText.trim().split(/\s+/).filter(Boolean).length,
              ttsProvider: 'greeting-cache',
              configLoadMs: 0,
            });
          });
          this.schedulePlaybackEndGuard(session, greetMark);
          return;
        }
      }

      const tCfgStart = performance.now();
      agentCfg = await this.getCachedAgentConfig(session.tenantId, session.agentId);
      configLoadMs = performance.now() - tCfgStart;
      speakerName = session.agentName || agentCfg?.name || 'Priya';
      voiceId = agentCfg?.voiceId || 'priya';
      const baseGreeting =
        session.greeting ||
        agentCfg?.greetingMessage ||
        `Namaste ji! Main ${speakerName} bol rahi hoon — bataiye aaj main aapki kya sahayata kar sakti hoon?`;
      const greetingText = policy.recordingConsentEnabled && policy.recordingDisclosureText
        ? `${policy.recordingDisclosureText} ${baseGreeting}`
        : baseGreeting;
      if (isGreetingCacheEnabled()) {
        warnIfGreetingTooLong(greetingText, 'TwilioGreeting');
      }

      const cacheKey = `${speakerName}:${greetingText}`;
      let mulawBuf = isGreetingCacheEnabled()
        ? await getCachedGreetingAudio({
            tenantId: session.tenantId,
            greetingText,
            voiceId,
            ttsProvider: 'sarvam-bulbul-v3',
            sampleRate: 8000,
          })
        : null;
      if (!mulawBuf || mulawBuf.length === 0) {
        mulawBuf = await this.greetingAudioCache.get(cacheKey);
      }
      const cacheHit = Boolean(mulawBuf && mulawBuf.length > 0);
      if (!mulawBuf || mulawBuf.length === 0) {
        mulawBuf = await this.synthesizeMulaw8k(
          greetingText,
          voiceId,
          undefined,
          session.tenantId,
          session.ttsWsSession
        );
        if (mulawBuf.length > 0) {
          await this.greetingAudioCache.set(cacheKey, mulawBuf, GREETING_CACHE_TTL_MS);
          if (isGreetingCacheEnabled()) {
            void setCachedGreetingAudio(
              {
                tenantId: session.tenantId,
                greetingText,
                voiceId,
                ttsProvider: 'sarvam-bulbul-v3',
                sampleRate: 8000,
              },
              mulawBuf
            );
          }
        }
      }

      if (!mulawBuf || mulawBuf.length === 0 || !isGreetingStillValid()) return;
      session.history.push({ role: 'assistant', content: greetingText });
      const greetMark = `greet:${session.sessionId}:${Date.now()}`;
      session.queuedPlaybackBytes = 0;
      session.isAiSpeaking = true;
      this.sendMulawFrames(twilioWs, session, mulawBuf, greetGenId, greetMark, () => {
        logGreetingTrace({
          traceId: session.callTraceId,
          tenantId: session.tenantId,
          sessionId: session.sessionId,
          callSid: session.callSid,
          streamStartToFirstGreetingFrameMs:
            performance.now() - (session.streamStartedMonotonic ?? tGreetingStart),
          cacheHit,
          wordCount: greetingText.trim().split(/\s+/).filter(Boolean).length,
          ttsProvider: cacheHit ? 'greeting-cache' : session.ttsWsSession ? 'cartesia-ws' : 'sarvam-bulbul-v3',
          configLoadMs,
        });
      });
      this.schedulePlaybackEndGuard(session, greetMark);
    } catch (err) {
      session.isAiSpeaking = false;
      console.warn('[TwilioStreamGateway] Initial greeting TTS failed:', (err as Error)?.message);
    }
  }

  public attach(server: http.Server) {
    if (this.wss) return;
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

    server.on('upgrade', (request, socket, head) => {
      const url = parseUpgradeUrl(request, socket);
      if (!url) return;
      if (url.pathname !== '/ws/v1/twilio-stream') {
        return;
      }

      if (this.draining) {
        socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
        socket.destroy();
        return;
      }

      this.wss?.handleUpgrade(request, socket, head, (ws) => {
        this.handleConnection(ws);
      });
    });

    console.log('[TwilioStreamGateway] Tier 3 Bi-directional Media Stream attached at /ws/v1/twilio-stream');
  }

  public close() {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }

  private handleConnection(ws: WebSocket) {
    this.activeSockets.add(ws);
    const session: TwilioStreamSession = {
      sessionId: crypto.randomUUID(),
      state: 'IDLE',
      streamSid: null,
      callSid: null,
      tenantId: null,
      isAiSpeaking: false,
      isProcessingTurn: false,
      activeTurnId: null,
      activeGenerationId: null,
      spokenChunksByMark: new Map(),
      confirmedSpokenText: [],
      playbackMarks: new Map(),
      isGeneratingResponse: false,
      deepgramWs: null,
      mulawChunks: [],
      silenceTimer: null,
      pendingContinuationTimer: null,
      pendingTranscriptBuffer: '',
      history: [],
      turnAbortController: null,
      bargeInFrames: 0,
      bargeInDetectedAt: null,
      callTraceId: generateTraceId(),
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
      confirmedMarksBySeq: new Map(),
      callerSilenceWatchdog: null,
      silencePromptCount: 0,
      lastCallerActivityAt: Date.now(),
      previousTurnEndedWithFiller: false,
      callStartedAt: Date.now(),
      concurrencySlotCallId: null,
      sttStream: null,
      sttProviderName: null,
      sttFailoverActive: false,
      recentSttAudioRing: [],
      sttNoInterimTimer: null,
      sttFirstSpeechFrameAt: null,
      sttFirstInterimRecorded: false,
      speculativeRagTimer: null,
      speculativeRag: null,
      ttsWsSession: null,
      waitingAudioLoop: null,
      waitingAudioActive: false,
      consecutiveFallbacks: 0,
      unclearSttCount: 0,
      turnCount: 0,
      lastVoicedFrameAt: null,
      streamStartedMonotonic: null,
    };

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          event: string;
          streamSid?: string;
          mark?: { name?: string };
          start?: {
            streamSid: string;
            callSid: string;
            accountSid?: string;
            customParameters?: Record<string, string>;
          };
          media?: { payload: string };
        };

        if (msg.event === 'start' && msg.start) {
          session.streamStartedMonotonic = performance.now();
          session.streamSid = msg.start.streamSid;
          session.callSid = msg.start.callSid;
          const params = msg.start.customParameters || {};
          session.tenantId = params.tenantId || null;
          session.agentId = params.agentId || undefined;
          session.agentName = params.agentName || undefined;
          session.greeting = params.greeting || undefined;
          session.callerPhone = params.callerPhone || undefined;

          if (!session.tenantId) {
            session.state = 'FAILED';
            voiceTelemetry.incrementCallFailed();
            console.warn('[TwilioStreamGateway] Rejecting stream without tenantId (fail-closed)');
            ws.close(1008, 'Missing tenantId');
            return;
          }

          const allowUnsignedDev =
            process.env.NODE_ENV !== 'production' &&
            (process.env.DEV_ALLOW_UNSIGNED_WS === 'true' || env.DEV_ALLOW_UNSIGNED_WS) &&
            !params.streamToken;

          if (!allowUnsignedDev) {
            const tokenCheck = await verifyAndConsumeStreamToken(params.streamToken, {
              callSid: msg.start.callSid,
              accountSid: msg.start.accountSid,
            });
            if (!tokenCheck.valid) {
              session.state = 'FAILED';
              voiceTelemetry.incrementCallFailed();
              console.warn('[TwilioStreamGateway] Rejecting stream start:', tokenCheck.reason);
              ws.close(1008, `Unauthorized stream: ${tokenCheck.reason}`);
              return;
            }
            if (tokenCheck.payload?.tenantId && tokenCheck.payload.tenantId !== params.tenantId) {
              session.state = 'FAILED';
              voiceTelemetry.incrementCallFailed();
              console.warn('[TwilioStreamGateway] Rejecting cross-tenant stream token');
              ws.close(1008, 'Tenant mismatch in stream token');
              return;
            }
          }

          if (!session.activeCallCounted) {
            session.activeCallCounted = true;
            voiceTelemetry.incrementActiveCall(session.tenantId);
          }
          const slotCallId = session.callSid || session.sessionId;
          const slot = await tenantIsolation.acquireCallSlot(session.tenantId, slotCallId);
          if (!slot.allowed) {
            session.state = 'FAILED';
            voiceTelemetry.incrementCallFailed();
            if (slot.spokenMessage) {
              try {
                const msgBuf = await this.synthesizeMulaw8k(slot.spokenMessage, 'priya');
                if (msgBuf.length > 0 && ws.readyState === WebSocket.OPEN) {
                  session.isAiSpeaking = true;
                  this.sendMulawFrames(ws, session, msgBuf);
                  session.isAiSpeaking = false;
                }
              } catch {}
            }
            ws.close(1013, slot.reason || 'Tenant quota exceeded');
            return;
          }
          session.concurrencySlotCallId = slotCallId;
          session.state = 'LISTENING';
          session.callStartedAt = Date.now();
          session.recorder = new StreamCallRecorder(session.callStartedAt);
          session.recordingPersisted = false;
          session.callSpan = voiceTelemetry.startSpan('voice.call', {
            traceId: session.callTraceId,
            tenantId: session.tenantId,
            sessionId: session.sessionId,
            callSid: session.callSid,
          });

          if (env.DEEPGRAM_API_KEY || env.ASSEMBLYAI_API_KEY || env.SARVAM_API_KEY) {
            this.connectStreamingStt(ws, session);
          }
          // Preload agent config & prewarm contextual fillers before Turn 1 starts
          if (session.tenantId) {
            void this.getCachedAgentConfig(session.tenantId, session.agentId);
          }

          void voiceSessionRegistry.registerSession({
            sessionId: session.sessionId,
            tenantId: session.tenantId,
            callSid: session.callSid,
            agentId: session.agentId,
            state: session.state,
            turnId: session.activeTurnId,
          });

          // Stream natural Indian greeting immediately; open Cartesia WS when Sarvam is absent/quota-paused or opted in via flag
          if (
            (process.env.VOICE_TTS_CARTESIA_WS_PRIMARY === 'true' ||
              !sarvamVoiceService.isConfigured() ||
              sarvamVoiceService.isQuotaPaused()) &&
            cartesiaService.isConfigured() &&
            !session.ttsWsSession &&
            process.env.NODE_ENV !== 'test'
          ) {
            session.ttsWsSession = cartesiaService.openWsStream();
          }
          void this.playInitialGreeting(ws, session);
          if (session.tenantId) {
            void faqService.warmTenantCache(session.tenantId).catch(() => {});
          }
          if (process.env.VOICE_SILENCE_WATCHDOG_ENABLED === 'true') {
            this.scheduleCallerSilenceWatchdog(ws, session);
          }
        } else if (msg.event === 'mark' && msg.mark?.name) {
          this.recordMarkConfirmation(session, msg.mark.name);
        } else if (msg.event === 'media' && msg.media?.payload) {
          if (session.mediaFirstPacketAt === undefined || session.mediaFirstPacketAt === null) {
            session.mediaFirstPacketAt = performance.now();
          }
          const audioBuf = Buffer.from(msg.media.payload, 'base64');
          session.recorder?.recordCallerMulaw(audioBuf);
          session.audioBytesInTurn += audioBuf.length;
          const energy = estimateMulawEnergy(audioBuf);
          const inEchoCooldown = Date.now() < (session.playbackCooldownUntil || 0);
          const bufferedVadThreshold = Number(process.env.VOICE_BUFFERED_VAD_ENERGY_THRESHOLD || 24);
          const activeThreshold = session.isAiSpeaking
            ? env.BARGE_IN_SPEAKING_ENERGY_THRESHOLD
            : bufferedVadThreshold;

          if (!session.isAiSpeaking && !inEchoCooldown && energy > activeThreshold) {
            session.lastCallerActivityAt = Date.now();
            session.lastVoicedFrameAt = performance.now();
            session.silencePromptCount = 0;
          }

          // Barge-In: require >= N consecutive 20ms frames AND (Deepgram SpeechStarted OR >=2 interim words)
          if (session.isAiSpeaking && energy > activeThreshold && session.streamSid) {
            if (session.bargeInDetectedAt === null) {
              session.bargeInDetectedAt = Date.now();
            }
            session.bargeInFrames += 1;
            if (
              shouldTriggerBargeIn({
                consecutiveFrames: session.bargeInFrames,
                deepgramSpeechStarted: session.deepgramSpeechStarted,
                interimTranscript: session.interimTranscript,
              })
            ) {
              const detectAt = session.bargeInDetectedAt || Date.now();
              const interruptedTurnId = session.activeTurnId;
              this.resetTurnStateOnInterrupt(session);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ event: 'clear', streamSid: session.streamSid }));
              }
              session.pendingInterruptCheck = { turnId: interruptedTurnId, triggeredAt: Date.now() };
              voiceTelemetry.incrementBargeIn();
              faqVoiceCoordinator.cancelTurn(
                session.callSid || session.sessionId,
                session.activeTurnId || undefined
              );
              const clearLatencyMs = Date.now() - detectAt;
              session.lastBargeInCancelMs = clearLatencyMs;
              console.log(
                JSON.stringify({
                  event: 'TwilioBargeIn',
                  traceId: session.callTraceId,
                  tenantId: session.tenantId,
                  sessionId: session.sessionId,
                  callSid: session.callSid,
                  turnId: interruptedTurnId,
                  bargeInClearMs: clearLatencyMs,
                })
              );
            }
          } else {
            if (session.bargeInFrames > 0 && session.bargeInFrames < env.BARGE_IN_CONSECUTIVE_FRAMES) {
              // Sub-threshold energy spike while bot is speaking: reset without interrupting
              session.bargeInFrames = 0;
              session.bargeInDetectedAt = null;
            } else {
              session.bargeInFrames = 0;
              session.bargeInDetectedAt = null;
            }
          }

          // Keep a 2-second rolling ring buffer only outside AI playback/echo cooldown
          if (!session.isAiSpeaking && !inEchoCooldown) {
            session.recentSttAudioRing.push(audioBuf);
            if (session.recentSttAudioRing.length > 100) {
              session.recentSttAudioRing.shift();
            }
          }

          if (session.sttStream && !session.sttFailoverActive) {
            if (!session.isAiSpeaking && !inEchoCooldown && energy > bufferedVadThreshold) {
              if (session.sttFirstSpeechFrameAt === null) {
                session.sttFirstSpeechFrameAt = Date.now();
              }
              if (!session.sttNoInterimTimer && !session.sttFirstInterimRecorded) {
                const sttTimeoutMs = Number(process.env.VOICE_STT_TIMEOUT_MS || 1500);
                session.sttNoInterimTimer = setTimeout(() => {
                  session.sttNoInterimTimer = null;
                  if (!session.sttFirstInterimRecorded && !session.sttFailoverActive) {
                    this.failoverSttToBuffered(
                      ws,
                      session,
                      voiceProviderRouter,
                      new Error('STT no-interim timeout')
                    );
                  }
                }, sttTimeoutMs);
                session.sttNoInterimTimer.unref?.();
              }
            }
            session.sttStream.send(audioBuf);
          } else if (session.isAiSpeaking || inEchoCooldown || session.isProcessingTurn) {
            // Suppress buffered STT capture while bot audio is playing or echoing back on phone line
            if (session.mulawChunks.length > 0) {
              session.mulawChunks = [];
            }
            if (session.silenceTimer) {
              clearTimeout(session.silenceTimer);
              session.silenceTimer = null;
            }
          } else {
            // Buffered VAD fallback using Sarvam STT / Groq Whisper
            const silenceMs = resolveBufferedSilenceMs(session.mulawChunks.length);
            if (energy > bufferedVadThreshold) {
              if (!session.vadSpeechStartAt) {
                session.vadSpeechStartAt = Date.now();
              }
              session.vadSpeechEndAt = null;
              session.mulawChunks.push(audioBuf);
              if (session.silenceTimer) {
                clearTimeout(session.silenceTimer);
                session.silenceTimer = null;
              }
            } else if (session.mulawChunks.length > 0 && !session.silenceTimer) {
              session.vadSpeechEndAt = Date.now();
              session.silenceTimer = setTimeout(() => {
                session.silenceTimer = null;
                session.endpointingDecision = 'flush';
                session.endpointingReason = `buffered_silence_${silenceMs}ms`;
                void this.flushBufferedFallbackTurn(ws, session);
              }, silenceMs);
            }
          }
        } else if (msg.event === 'stop') {
          this.cleanupSession(session);
        }
      } catch {
        // Ignore malformed frame
      }
    });

    ws.on('close', () => {
      this.activeSockets.delete(ws);
      this.cleanupSession(session);
    });

    ws.on('error', () => {
      this.activeSockets.delete(ws);
      this.cleanupSession(session);
    });
  }

  private classifySttFallbackReason(
    err?: Error
  ):
    | 'connect timeout'
    | 'auth failure'
    | 'protocol error'
    | 'audio-format error'
    | 'WS error'
    | 'breaker open'
    | 'concurrency limit' {
    const msg = (err?.message || '').toLowerCase();
    if (msg.includes('timeout')) return 'connect timeout';
    if (msg.includes('401') || msg.includes('403') || msg.includes('unauthorized') || msg.includes('auth')) {
      return 'auth failure';
    }
    if (msg.includes('encoding') || msg.includes('sample_rate') || msg.includes('audio') || msg.includes('format')) {
      return 'audio-format error';
    }
    if (msg.includes('protocol') || msg.includes('1002') || msg.includes('1003')) {
      return 'protocol error';
    }
    if (msg.includes('concurrency') || msg.includes('limit') || msg.includes('429')) {
      return 'concurrency limit';
    }
    if (msg.includes('breaker')) return 'breaker open';
    return 'WS error';
  }

  private warnSttBufferedFallbackOnce(
    session: TwilioStreamSession,
    reason: string
  ): void {
    if (session.sttFallbackWarned) return;
    session.sttFallbackWarned = true;
    console.warn(
      JSON.stringify({
        event: 'SttBufferedFallback',
        callSid: session.callSid,
        sessionId: session.sessionId,
        tenantId: session.tenantId,
        reason,
      })
    );
  }

  public failoverSttToBuffered(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    router: ProviderRouter,
    err: Error
  ): void {
    if (session.sttFailoverActive) return;
    session.sttFailoverActive = true;
    this.warnSttBufferedFallbackOnce(session, this.classifySttFallbackReason(err));
    if (session.sttNoInterimTimer) {
      clearTimeout(session.sttNoInterimTimer);
      session.sttNoInterimTimer = null;
    }
    if (session.sttProviderName) {
      router.recordSttStreamFailure(session.sttProviderName, err);
    }
    try {
      session.sttStream?.close();
    } catch {}
    session.sttStream = null;
    // Preserve last ~2s of audio frames only outside AI playback/echo cooldown
    if (
      session.recentSttAudioRing.length > 0 &&
      !session.isAiSpeaking &&
      Date.now() >= (session.playbackCooldownUntil || 0)
    ) {
      session.mulawChunks.push(...session.recentSttAudioRing);
      session.recentSttAudioRing = [];
      if (!session.silenceTimer) {
        const silenceMs = resolveBufferedSilenceMs(session.mulawChunks.length);
        session.silenceTimer = setTimeout(() => {
          session.silenceTimer = null;
          session.endpointingDecision = 'flush';
          session.endpointingReason = `failover_buffered_silence_${silenceMs}ms`;
          void this.flushBufferedFallbackTurn(twilioWs, session);
        }, silenceMs);
      }
    } else {
      session.recentSttAudioRing = [];
    }
  }

  public connectStreamingStt(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    router: ProviderRouter = voiceProviderRouter,
    excludeProviders: string[] = [],
    reconnectAttempt = 0
  ): boolean {
    const useStreamingPrimary = process.env.VOICE_STT_STREAMING_PRIMARY === 'true';
    const myGeneration = ((session as any).sttStreamGeneration = ((session as any).sttStreamGeneration || 0) + 1);
    const tConnStart = performance.now();
    let wsOpened = false;
    let disconnectHandled = false;
    let connectTimer: NodeJS.Timeout | null = null;
    let openedRef: { provider: string; session: SttStreamSession } | null = null;

    const handleDisconnect = (err: Error) => {
      if (disconnectHandled || (session as any).sttStreamGeneration !== myGeneration) return;
      disconnectHandled = true;
      if (connectTimer) {
        clearTimeout(connectTimer);
        connectTimer = null;
      }
      if (openedRef?.provider) {
        router.recordSttStreamFailure(openedRef.provider, err);
      }
      if (
        session.state !== 'COMPLETED' &&
        session.state !== 'FAILED' &&
        !session.sttFailoverActive &&
        twilioWs.readyState === WebSocket.OPEN
      ) {
        if (useStreamingPrimary && wsOpened && reconnectAttempt < 2) {
          const backoffMs = 250 * (reconnectAttempt + 1); // 250ms, 500ms
          try {
            openedRef?.session.close();
          } catch {}
          session.sttStream = null;
          const timer = setTimeout(() => {
            if (
              (session as any).sttStreamGeneration === myGeneration &&
              session.state !== 'COMPLETED' &&
              session.state !== 'FAILED' &&
              !session.sttFailoverActive &&
              twilioWs.readyState === WebSocket.OPEN
            ) {
              this.connectStreamingStt(twilioWs, session, router, excludeProviders, reconnectAttempt + 1);
            }
          }, backoffMs);
          timer.unref?.();
          return;
        }
        // Failover to next eligible streaming STT provider (Deepgram -> AssemblyAI -> Sarvam WS)
        if (openedRef?.provider && !excludeProviders.includes(openedRef.provider)) {
          try {
            openedRef.session.close();
          } catch {}
          session.sttStream = null;
          const nextExcluded = [...excludeProviders, openedRef.provider];
          const switched = this.connectStreamingStt(twilioWs, session, router, nextExcluded, 0);
          if (switched) return;
        }
      }
      this.failoverSttToBuffered(twilioWs, session, router, err);
    };

    const opened = router.openSttStream(
      {
        onOpen: () => {
          if ((session as any).sttStreamGeneration !== myGeneration) return;
          wsOpened = true;
          if (connectTimer) {
            clearTimeout(connectTimer);
            connectTimer = null;
          }
          session.sttConnectMs = Math.round((performance.now() - tConnStart) * 100) / 100;
        },
        onSpeechStarted: () => {
          if ((session as any).sttStreamGeneration !== myGeneration) return;
          session.deepgramSpeechStarted = true;
          session.deepgramSpeechStartedAt = Date.now();
          session.lastCallerActivityAt = Date.now();
          session.silencePromptCount = 0;
        },
        onError: (err: Error) => {
          handleDisconnect(err);
        },
        onClose: (code: number, reason: string) => {
          if ((session as any).sttStreamGeneration !== myGeneration) return;
          if (session.state !== 'COMPLETED' && !session.sttFailoverActive) {
            handleDisconnect(new Error(`STT stream closed unexpectedly (${code}: ${reason})`));
          }
        },
        onTranscript: (
          transcript: string,
          isFinal: boolean,
          speechFinal: boolean,
          durationSec?: number,
          meta?: { source?: 'transcript.final' | 'END_SPEECH_flush' }
        ) => {
        if ((session as any).sttStreamGeneration !== myGeneration) return;
        if (session.sttNoInterimTimer) {
          clearTimeout(session.sttNoInterimTimer);
          session.sttNoInterimTimer = null;
        }
        if (!session.sttFirstInterimRecorded && session.sttFirstSpeechFrameAt !== null) {
          session.sttFirstInterimRecorded = true;
          voiceTelemetry.observeHistogram(
            'stt_first_interim_ms',
            Date.now() - session.sttFirstSpeechFrameAt
          );
        }

        const utteranceDurationMs = durationSec
          ? Math.round(durationSec * 1000)
          : session.deepgramSpeechStartedAt
          ? Date.now() - session.deepgramSpeechStartedAt
          : 0;

        if (!speechFinal && !isFinal) {
          if (!session.sttPartialAt) {
            session.sttPartialAt = Date.now();
          }
          session.interimTranscript = transcript;
          const wordCount = transcript.split(/\s+/).filter(Boolean).length;
          if (wordCount >= 2 && session.tenantId) {
            faqVoiceCoordinator.onPartialTranscript(
              session.callSid || session.sessionId,
              session.activeTurnId || 'interim',
              session.tenantId,
              transcript,
              session.agentId
            );
            const speculativeCount = Number((session as any).speculativeRagTurnCount || 0);
            const shouldSpeculate =
              wordCount >= 4 &&
              speculativeCount < 2 &&
              session.speculativeRag?.query !== transcript &&
              classifyQuery(transcript) !== 'CHITCHAT';
            if (shouldSpeculate) {
              if (session.speculativeRagTimer) clearTimeout(session.speculativeRagTimer);
              const stableQuery = transcript;
              const tid = session.tenantId;
              session.speculativeRagTimer = setTimeout(() => {
                session.speculativeRagTimer = null;
                void Promise.all([
                  tenantIsolation.getTenantLimits(tid),
                  this.getCachedAgentConfig(tid, session.agentId),
                ]).then(([lim, agentCfg]) => {
                  if (!lim.speculativeRagEnabled) return;
                  (session as any).speculativeRagTurnCount =
                    Number((session as any).speculativeRagTurnCount || 0) + 1;
                  session.speculativeRag?.abortController.abort();
                  const ac = new AbortController();
                  const promise = knowledgeOrchestrator.prepareVoiceTurnContext(
                    toTwilioVoiceRequest({
                      tenantId: tid,
                      agentName: session.agentName || agentCfg?.name || 'Converiqo Voice Agent',
                      speechResult: sanitizeCallerSpeech(stableQuery).sanitized,
                      allowedDocumentIds: agentCfg?.allowedDocumentIds,
                      callerPhone: session.callerPhone,
                      history: session.history.slice(-8),
                      baseSystemPrompt: agentCfg?.systemPrompt || undefined,
                    }),
                    { ragTimeoutMs: lim.ragTimeoutMs }
                  );
                  session.speculativeRag = { query: stableQuery, abortController: ac, promise };
                });
              }, 250);
            }
          }
          return;
        }

        session.interimTranscript = '';
        session.deepgramSpeechStarted = false;
        (session as any).speculativeRagTurnCount = 0;

        if (session.pendingInterruptCheck) {
          if (!transcript || isBackchannelOnly(transcript, utteranceDurationMs)) {
            voiceTelemetry.incrementFalseBargeIn();
            console.log(
              JSON.stringify({
                event: 'TwilioFalseBargeIn',
                traceId: session.callTraceId,
                tenantId: session.tenantId,
                sessionId: session.sessionId,
                turnId: session.pendingInterruptCheck.turnId,
                emptyTranscript: !transcript,
              })
            );
          }
          session.pendingInterruptCheck = null;
        }

        if (!transcript) return;
        const noiseCheck = sanitizeAndFilterSttNoise(transcript);
        if (!noiseCheck.accepted) return;
        transcript = noiseCheck.cleaned;
        if (session.isAiSpeaking && isBackchannelOnly(transcript, utteranceDurationMs)) {
          return;
        }
        const normFinal = transcript.trim().toLowerCase();
        const nowMs = Date.now();
        session.sttFinalAt = nowMs;
        if (
          (session as any).lastFinalTranscriptNorm === normFinal &&
          nowMs - ((session as any).lastFinalTranscriptAt || 0) < 800
        ) {
          session.duplicateTurnCount = (session.duplicateTurnCount || 0) + 1;
          return;
        }
        (session as any).lastFinalTranscriptNorm = normFinal;
        (session as any).lastFinalTranscriptAt = nowMs;

        session.lastCallerActivityAt = Date.now();
        session.silencePromptCount = 0;

        const sttFinalLatencyMs = session.deepgramSpeechStartedAt
          ? Date.now() - session.deepgramSpeechStartedAt
          : null;
        session.deepgramSpeechStartedAt = null;
        if (sttFinalLatencyMs !== null) {
          session.sttFinalMs = sttFinalLatencyMs;
          console.log(
            JSON.stringify({
              event: 'TwilioSttTiming',
              traceId: session.callTraceId,
              tenantId: session.tenantId,
              sessionId: session.sessionId,
              speechEndToSttFinalMs: sttFinalLatencyMs,
            })
          );
        }

        const combined = session.pendingTranscriptBuffer
          ? `${session.pendingTranscriptBuffer} ${transcript}`.trim()
          : transcript;

        if (session.pendingContinuationTimer) {
          clearTimeout(session.pendingContinuationTimer);
          session.pendingContinuationTimer = null;
        }

        const ext = computeIncompleteUtteranceDelay({
          transcript: combined,
          speechFinal: Boolean(speechFinal),
          extensionCount: session.continuationExtensionCount,
          elapsedMs: session.continuationElapsedMs,
        });

        const speechEndMonotonic = performance.now();
        const sttFinalSource: SttFinalSourceType = meta?.source || 'transcript.final';
        if (ext.shouldExtend) {
          session.endpointingDecision = 'extend';
          session.endpointingReason = ext.reason;
          session.pendingTranscriptBuffer = combined;
          session.continuationExtensionCount += 1;
          session.continuationElapsedMs += ext.delayMs;
          session.pendingContinuationTimer = setTimeout(() => {
            const flushed = session.pendingTranscriptBuffer;
            session.pendingTranscriptBuffer = '';
            session.continuationExtensionCount = 0;
            session.continuationElapsedMs = 0;
            session.pendingContinuationTimer = null;
            session.endpointingDecision = 'flush_after_extension';
            session.endpointingReason = 'continuation_timer_expired';
            if (flushed) {
              void this.handleUserTranscriptTurn(twilioWs, session, flushed, speechEndMonotonic, sttFinalSource);
            }
          }, ext.delayMs);
          return;
        }

        session.endpointingDecision = 'flush';
        session.endpointingReason = ext.reason;
        session.pendingTranscriptBuffer = '';
        session.continuationExtensionCount = 0;
        session.continuationElapsedMs = 0;
        void this.handleUserTranscriptTurn(twilioWs, session, combined, speechEndMonotonic, sttFinalSource);
      },
    }, undefined, excludeProviders);

    openedRef = opened;
    if (opened) {
      session.sttProviderName = opened.provider;
      session.sttStream = opened.session;
      if (useStreamingPrimary) {
        const timeoutMs = Number(process.env.VOICE_STT_CONNECT_TIMEOUT_MS || 2500);
        connectTimer = setTimeout(() => {
          connectTimer = null;
          if (!wsOpened && session.state !== 'COMPLETED' && session.state !== 'FAILED') {
            session.sttLastFailureReason = 'connect timeout';
            router.recordSttStreamFailure(opened.provider, new Error(`STT connect timeout (${timeoutMs}ms)`));
            try {
              opened.session.close();
            } catch {}
            session.sttStream = null;
            const switched = this.connectStreamingStt(
              twilioWs,
              session,
              router,
              [...excludeProviders, opened.provider],
              0
            );
            if (!switched) {
              this.failoverSttToBuffered(twilioWs, session, router, new Error(`STT connect timeout (${timeoutMs}ms)`));
            }
          }
        }, timeoutMs);
        connectTimer.unref?.();
      }
      return true;
    } else {
      session.sttLastFailureReason = session.sttLastFailureReason || 'breaker open';
      this.failoverSttToBuffered(
        twilioWs,
        session,
        router,
        new Error(session.sttLastFailureReason)
      );
      return false;
    }
  }

  private async flushBufferedFallbackTurn(twilioWs: WebSocket, session: TwilioStreamSession) {
    if (
      session.mulawChunks.length < 20 ||
      session.isProcessingTurn ||
      session.isAiSpeaking ||
      Date.now() < (session.playbackCooldownUntil || 0)
    ) {
      session.mulawChunks = [];
      return;
    }
    const combined = Buffer.concat(session.mulawChunks);
    session.mulawChunks = [];

    const speechEndMonotonic = performance.now();
    try {
      const wav = wrapMulawAsWav(combined, 8000);
      const stt = await voiceProviderRouter.transcribeAudioWithFallback(wav, 'audio/wav', 'hi-IN');
      const rawTranscript = (stt.transcript || '').trim();
      const noiseCheck = sanitizeAndFilterSttNoise(rawTranscript);
      const cleanedTranscript = noiseCheck.accepted ? noiseCheck.cleaned : '';
      if (
        cleanedTranscript.length >= 2 &&
        /[a-zA-Z0-9\u0900-\u097F]/.test(cleanedTranscript) &&
        !session.isAiSpeaking &&
        !session.isProcessingTurn &&
        session.state !== 'COMPLETED' &&
        session.state !== 'FAILED'
      ) {
        session.unclearSttCount = 0;
        await this.handleUserTranscriptTurn(
          twilioWs,
          session,
          cleanedTranscript,
          speechEndMonotonic,
          'buffered-rest'
        );
      } else if (
        combined.length >= 1600 &&
        !session.isAiSpeaking &&
        !session.isProcessingTurn &&
        session.state !== 'COMPLETED' &&
        session.state !== 'FAILED'
      ) {
        session.unclearSttCount = (session.unclearSttCount || 0) + 1;
        const retryMsg =
          session.unclearSttCount >= 2
            ? 'Maaf kijiyega ji, network ki wajah se awaaz clear nahi aa rahi hai. Kya aap thoda clear bol sakte hain, ya main aapka callback schedule kar doon?'
            : 'Maaf kijiyega ji, aapki awaaz thodi kat rahi thi — kya aap ek baar phir se bol sakte hain?';
        const genId = `stt-retry-${Date.now()}`;
        session.activeGenerationId = genId;
        const buf = await this.synthesizeMulaw8k(retryMsg, 'priya', undefined, session.tenantId).catch(() =>
          Buffer.alloc(0)
        );
        if (buf.length > 0 && twilioWs.readyState === WebSocket.OPEN) {
          this.sendAndSchedulePlayback(twilioWs, session, buf, genId, `stt-retry:${genId}`);
        }
      }
    } catch (err) {
      console.warn('[TwilioStreamGateway] Buffered STT fallback failed:', (err as Error)?.message);
    }
  }

  public async handleUserTranscriptTurn(
    twilioWs: WebSocket,
    session: TwilioStreamSession,
    transcript: string,
    speechEndMonotonic?: number,
    sttFinalSource: SttFinalSourceType = 'buffered-rest'
  ) {
    if (
      !session.tenantId ||
      session.cleanedUp ||
      session.state === 'COMPLETED' ||
      session.state === 'FAILED'
    ) {
      return;
    }
    if (session.isProcessingTurn) {
      session.droppedTurnCount = (session.droppedTurnCount || 0) + 1;
      return;
    }
    const normalizedTurn = transcript.trim().toLowerCase();
    const nowMs = Date.now();
    // Deduplicate same-utterance STT callbacks only when no AI response completed in between,
    // so legitimate repeated questions after an AI reply are never dropped.
    const isSameUtteranceDuplicate =
      Boolean(normalizedTurn) &&
      session.lastProcessedTurnText === normalizedTurn &&
      Boolean(session.lastProcessedTurnAt) &&
      nowMs - (session.lastProcessedTurnAt || 0) < 1200 &&
      (!session.lastAiTurnCompletedAt ||
        session.lastAiTurnCompletedAt < (session.lastProcessedTurnAt || 0));
    if (isSameUtteranceDuplicate) {
      session.duplicateTurnCount = (session.duplicateTurnCount || 0) + 1;
      return;
    }
    session.lastProcessedTurnText = normalizedTurn;
    session.lastProcessedTurnAt = nowMs;
    session.isProcessingTurn = true;
    session.turnCount = (session.turnCount || 0) + 1;
    const tTurnStart = Date.now();
    let fillerBoundaryWaitMs = 0;
    let llmQueueWaitMs = 0;
    let firstFrameSentMonotonic: number | null = null;
    const traceId = session.callTraceId || generateTraceId();
    const turnId = `turn-${Date.now()}`;
    const generationId = `gen-${crypto.randomUUID().slice(0, 8)}`;
    const sttPath = session.sttFailoverActive || !session.sttStream ? 'buffered' : 'streaming';
    const endpointingMs =
      sttPath === 'streaming'
        ? session.sttProviderName === 'deepgram-nova-2'
          ? 250
          : null
        : Number(process.env.VOICE_BUFFERED_SILENCE_MS || 450);
    const tracer = new VoiceTurnTracer({
      traceId,
      tenantId: session.tenantId,
      sessionId: session.sessionId,
      callSid: session.callSid,
      callId: session.callSid,
      callSetupMs: session.callSetupMs ?? null,
      bargeInCancelMs: session.lastBargeInCancelMs ?? null,
      turnId,
      turnIndex: session.turnCount,
      sttPath,
      endpointingMs,
      sttConnectMs: session.sttConnectMs ?? null,
      speechEndMs: speechEndMonotonic,
      lastVoicedFrameAt: session.lastVoicedFrameAt,
    });
    tracer.mark('stt_final');
    tracer.setProviders({
      stt: session.sttProviderName || (session.sttFailoverActive ? 'buffered-rest' : 'unknown'),
    });
    tracer.setFlags({ sttFallbackFired: session.sttFailoverActive });
    tracer.setTranscriptDebug(transcript, sttFinalSource);
    const vadStart = session.vadSpeechStartAt ?? session.deepgramSpeechStartedAt ?? null;
    const vadEnd = session.vadSpeechEndAt ?? null;
    const sttFinalAt = session.sttFinalAt ?? nowMs;
    tracer.recordConversationObservability({
      audioStartMs: session.callStartedAt ?? null,
      audioEndMs: nowMs,
      vadSpeechStartMs: vadStart,
      vadSpeechEndMs: vadEnd,
      silenceDurationMs: vadEnd ? Math.max(0, nowMs - vadEnd) : null,
      sttPartialAtMs: session.sttPartialAt ?? null,
      sttFinalAtMs: sttFinalAt,
      sttFinalizationLatencyMs:
        session.sttFirstSpeechFrameAt != null
          ? Math.max(0, sttFinalAt - session.sttFirstSpeechFrameAt)
          : null,
      endpointingDecision: session.endpointingDecision ?? 'flush',
      endpointingReason: session.endpointingReason ?? sttFinalSource,
      historySize: session.history.length,
      droppedTurnCount: session.droppedTurnCount || 0,
      duplicateTurnCount: session.duplicateTurnCount || 0,
    });
    session.vadSpeechStartAt = null;
    session.vadSpeechEndAt = null;
    session.sttPartialAt = null;
    session.sttFinalAt = null;
    if (typeof session.sttConnectMs === 'number') {
      tracer.setProviderConnectMs('stt', session.sttConnectMs);
    }
    const spanAttrs = {
      traceId,
      tenantId: session.tenantId,
      sessionId: session.sessionId,
      callSid: session.callSid,
      turnId,
      generationId,
    };
    const turnSpan = voiceTelemetry.startSpan('voice.turn', spanAttrs, session.callSpan?.spanId);
    const sttSpan = voiceTelemetry.startSpan('stt', spanAttrs, turnSpan.spanId);
    if (session.sttFinalMs !== null) {
      voiceTelemetry.observeHistogram('stt_final_ms', session.sttFinalMs);
    }
    sttSpan.end({ sttFinalMs: session.sttFinalMs ?? 0 });
    const sttBytesForTurn = session.audioBytesInTurn;
    session.audioBytesInTurn = 0;

    session.activeTurnId = turnId;
    session.activeGenerationId = generationId;
    session.confirmedSpokenText = [];
    session.confirmedMarksBySeq.clear();
    session.spokenChunksByMark.clear();
    session.state = 'CLASSIFYING';
    const classifySpan = voiceTelemetry.startSpan('classify', spanAttrs, turnSpan.spanId);

    const fastClassify = classifyQueryFastPath(transcript, session.history);
    const shouldSkipFaqLookup = fastClassify.isSimpleChitchat;

    // Run FAQ fast-path lookup in parallel with agent config + tenant limits (eliminates sequential waterfall)
    const prewarmedSetupPromise = Promise.all([
      this.getCachedAgentConfig(session.tenantId, session.agentId),
      tenantIsolation.getTenantLimits(session.tenantId),
    ]);

    // P1-C: Speculative / Pre-warmed FAQ Fast-Path (< 50 ms first audio)
    if (!shouldSkipFaqLookup) {
      try {
        const faqDispatch = await faqVoiceCoordinator.onFinalTranscript(
          session.callSid || session.sessionId,
          turnId,
          session.tenantId,
          transcript,
          session.agentId
        );
        if (faqDispatch.matched && faqDispatch.answerText && session.streamSid) {
        tracer.mark('classify_done');
        tracer.setFlags({ faqHit: true });
        let mulawAudio = faqDispatch.prewarmedUlaw8000;
        if ((!mulawAudio || mulawAudio.length === 0) && isFaqAudioCacheEnabled()) {
          mulawAudio = await getCachedFaqAudio({
            tenantId: session.tenantId,
            answerText: faqDispatch.answerText,
            voiceId: 'priya',
            provider: 'sarvam-bulbul-v3',
          });
          if (mulawAudio && mulawAudio.length > 0) {
            tracer.setFlags({ faqAudioCacheHit: true });
            tracer.setProviders({ tts: 'faq-audio-cache' });
          }
        }
        if (!mulawAudio || mulawAudio.length === 0) {
          tracer.setFlags({ faqAudioCacheHit: false });
          tracer.mark('tts_request_sent');
          mulawAudio = await this.synthesizeMulaw8k(
            faqDispatch.answerText,
            'priya',
            undefined,
            session.tenantId
          );
          tracer.mark('tts_first_byte');
          tracer.setProviders({ tts: 'sarvam-bulbul-v3' });
          if (mulawAudio.length > 0) {
            if (isFaqAudioCacheEnabled()) {
              void setCachedFaqAudio(
                {
                  tenantId: session.tenantId,
                  answerText: faqDispatch.answerText,
                  voiceId: 'priya',
                  provider: 'sarvam-bulbul-v3',
                },
                mulawAudio
              );
            }
            if (faqDispatch.faqId && faqDispatch.version) {
              faqMemoryCache.setAudio(
                faqDispatch.faqId,
                faqDispatch.version,
                'ulaw_8000',
                mulawAudio
              );
            }
          }
        } else if (!faqDispatch.prewarmedUlaw8000 || faqDispatch.prewarmedUlaw8000.length === 0) {
          // already flagged faqAudioCacheHit: true above
        } else {
          tracer.setFlags({ faqAudioCacheHit: true });
          tracer.setProviders({ tts: 'faq-audio-cache' });
        }
        if (mulawAudio && mulawAudio.length > 0) {
          this.sendAndSchedulePlayback(twilioWs, session, mulawAudio, generationId, `faq:${generationId}`, () => {
            tracer.mark('first_frame_sent_to_twilio');
          });
          session.history.push({ role: 'user', content: transcript });
          session.history.push({ role: 'assistant', content: faqDispatch.answerText });
          session.lastAiTurnCompletedAt = Date.now();
          session.isProcessingTurn = false;
          classifySpan.end({ faqHit: true, firstAudioLatencyMs: faqDispatch.firstAudioLatencyMs });
          turnSpan.end({ faqHit: true });
          tracer.finalize(false);
          return;
        }
      }
      } catch {
        // Non-fatal: fall through to existing Hybrid RAG + Streaming TTS
      }
    }

    let tRagDone = tTurnStart;
    let tLlmFirstToken: number | null = null;
    let tTtsRequestSent: number | null = null;
    let tTtsFirstByte: number | null = null;
    let tFirstFrameSent: number | null = null;
    let chunkSequence = 0;

    const turnAbort = new AbortController();
    session.turnAbortController?.abort();
    session.turnAbortController = turnAbort;
    const turnTimeoutMs = Number(process.env.VOICE_TURN_TIMEOUT_MS || 12_000);
    const turnWatchdog = setTimeout(() => {
      if (!turnAbort.signal.aborted) {
        console.warn('[TwilioStreamGateway] Turn processing timeout; releasing turn lock', {
          generationId,
          turnId,
        });
        turnAbort.abort();
      }
      if (session.activeGenerationId === generationId) {
        session.isProcessingTurn = false;
        session.isGeneratingResponse = false;
        session.isAiSpeaking = false;
      }
    }, turnTimeoutMs);
    turnWatchdog.unref?.();

    try {
      const [agentCfg, tenantLimits] = await prewarmedSetupPromise;
      const effectiveAgentName = session.agentName || agentCfg?.name || session.agentId || 'Converiqo Voice Agent';

      const canStreamTts =
        (sarvamVoiceService.isConfigured() || cartesiaService.isConfigured()) &&
        Boolean(session.streamSid) &&
        twilioWs.readyState === WebSocket.OPEN;

      let replyText = '';
      let ragCacheHit = false;
      let classification = 'UNKNOWN';

      const speechGuard = sanitizeCallerSpeech(transcript);
      if (speechGuard.injectionDetected) {
        console.warn(
          JSON.stringify({
            event: 'VoicePromptInjectionFlagged',
            traceId,
            tenantId: session.tenantId,
            sessionId: session.sessionId,
            matchedPatterns: speechGuard.matchedPatterns,
          })
        );
      }

      const inputGuard = guardrailService.evaluateUserInput(speechGuard.sanitized, {
        channel: 'VOICE',
        language: /[\u0900-\u097F]|\b(kya|hai|hain|kaise|batao|bataiye|namaste|ji)\b/i.test(transcript)
          ? 'hindi'
          : 'english',
        sessionId: session.sessionId || session.callerPhone,
      });
      if (!inputGuard.allowed && inputGuard.safeRefusalReply) {
        console.warn(
          JSON.stringify({
            event: 'VoiceAudit',
            action: inputGuard.blockedReason === 'CRISIS' ? 'CRISIS_ALERT' : 'ABUSE_BLOCKED',
            traceId,
            tenantId: session.tenantId,
            sessionId: session.sessionId,
            reason: inputGuard.blockedReason,
            strike: inputGuard.abuseStrike,
            shouldTerminate: Boolean(inputGuard.shouldTerminate),
            timestamp: new Date().toISOString(),
          })
        );
        const refusalBuf = await this.synthesizeMulaw8k(
          inputGuard.safeRefusalReply,
          'priya',
          turnAbort.signal,
          session.tenantId
        ).catch(() => Buffer.alloc(0));
        if (refusalBuf.length > 0 && twilioWs.readyState === WebSocket.OPEN) {
          this.sendAndSchedulePlayback(twilioWs, session, refusalBuf, generationId, `refusal:${generationId}`);
        }
        if (inputGuard.shouldTerminate) {
          const closeDelayMs = Math.max(800, Math.ceil((refusalBuf.length / 8000) * 1000) + 400);
          setTimeout(() => {
            if (twilioWs.readyState === WebSocket.OPEN) {
              twilioWs.close(1000, 'Guardrail policy termination');
            }
            this.cleanupSession(session);
          }, closeDelayMs);
        }
        return;
      }

      const hurrySignal = detectCallerInHurry({
        transcript,
        audioDurationMs: sttBytesForTurn > 0 ? Math.round((sttBytesForTurn / 8000) * 1000) : null,
      });
      const effectiveSystemPrompt = buildVoicePersonaInstructions({
        basePrompt: agentCfg?.systemPrompt,
        inHurry: hurrySignal.inHurry,
      });

      const fillerContext: FillerContextType = classifyFillerContext(transcript);
      if (isHumanHandoffRequested(transcript) || (session.consecutiveFallbacks || 0) >= 2) {
        session.state = 'HANDOFF';
        const handoffText =
          'Bilkul ji, main aapki baat hamare senior executive se connect kar rahi hoon — kripya line par bane rahiye.';
        if (canStreamTts) {
          const handoffBuf = await this.synthesizeMulaw8k(
            handoffText,
            'priya',
            turnAbort.signal,
            session.tenantId
          ).catch(() => Buffer.alloc(0));
          if (handoffBuf.length > 0 && twilioWs.readyState === WebSocket.OPEN) {
            session.isAiSpeaking = true;
            this.sendMulawFrames(twilioWs, session, handoffBuf, generationId);
            this.startWaitingAmbience(twilioWs, session, 'hold_chime', generationId, turnAbort.signal);
          }
        }
        session.history.push({ role: 'user', content: transcript });
        session.history.push({ role: 'assistant', content: handoffText });
        if (session.callSid && session.tenantId) {
          void prisma.inboxConversation
            .updateMany({
              where: { tenantId: session.tenantId, channel: 'CALL', channelConversationId: session.callSid },
              data: { status: 'OPEN', isRead: false, unreadCount: { increment: 1 } },
            })
            .catch(() => {});
          void this.persistStreamTurn(session.tenantId, session.callSid, transcript, handoffText);
        }
        return;
      }

      if (
        canStreamTts &&
        this.canUseStreamingPipeline(
          tenantLimits.allowedProviders.llm,
          tenantLimits.allowedProviders.tts
        )
      ) {
        session.state = 'RETRIEVING_CONTEXT';
        session.isGeneratingResponse = true;
        const fillerSm = new TurnFillerStateMachine(generationId);
        session.fillerCoordinator = fillerSm;
        const useFillerV2 = process.env.VOICE_FILLER_POLICY_V2 === 'true';
        const isChitchatTurn = classifyQuery(transcript) === 'CHITCHAT';
        const fillerDelayMs = Number(process.env.VOICE_FILLER_AFTER_MS || 900);
        const ambienceAllowed = process.env.VOICE_HOLD_AMBIENCE_ENABLED === 'true';
        let fillerUsedInTurn = false;
        let typingTimer: NodeJS.Timeout | null = null;
        const fillerTimer = setTimeout(() => {
          fillerSm.recordFillerDecision();
          if (
            isChitchatTurn ||
            !fillerSm.canStartFiller() ||
            turnAbort.signal.aborted ||
            session.activeGenerationId !== generationId ||
            tLlmFirstToken !== null ||
            tFirstFrameSent !== null ||
            hurrySignal.inHurry ||
            !shouldPlayFiller({
              ragLatencyMs: 501,
              fillerUsedInTurn,
              previousTurnEndedWithFiller: session.previousTurnEndedWithFiller,
            })
          ) {
            return;
          }
          void fillerAudioCache
            .pickContextualFiller(
              agentCfg?.id || session.agentId || 'default',
              agentCfg?.voiceId || 'priya',
              fillerContext
            )
            .then(async (cachedBuf) => {
              let fillerBuf = cachedBuf;
              if (
                (!fillerBuf || fillerBuf.length === 0) &&
                fillerSm.canStartFiller() &&
                !turnAbort.signal.aborted &&
                tFirstFrameSent === null
              ) {
                const phrase =
                  (CONTEXTUAL_FILLER_PHRASES[fillerContext] && CONTEXTUAL_FILLER_PHRASES[fillerContext][0]) ||
                  'Abhi rukiye ji, main check karti hoon.';
                fillerBuf = await this.synthesizeMulaw8k(
                  phrase,
                  agentCfg?.voiceId || 'priya',
                  turnAbort.signal,
                  session.tenantId
                ).catch(() => Buffer.alloc(0));
              }
              if (
                fillerBuf &&
                fillerBuf.length > 0 &&
                fillerSm.canStartFiller() &&
                !turnAbort.signal.aborted &&
                tLlmFirstToken === null &&
                tFirstFrameSent === null &&
                session.activeGenerationId === generationId
              ) {
                const fillerDurMs = (fillerBuf.length / 8000) * 1000;
                const fillerMark = `filler:${generationId}`;
                if (!fillerSm.startFiller(fillerDurMs, fillerMark)) return;
                fillerUsedInTurn = true;
                session.previousTurnEndedWithFiller = true;
                session.fillerOnlyPlaying = true;
                session.isAiSpeaking = true;
                tracer.addFillerPlayedMs(fillerDurMs);
                this.sendMulawFrames(twilioWs, session, fillerBuf, generationId, fillerMark, undefined, {
                  kind: 'filler',
                });
                if (ambienceAllowed) {
                  typingTimer = setTimeout(() => {
                    if (
                      !turnAbort.signal.aborted &&
                      tFirstFrameSent === null &&
                      fillerSm.getState() === 'FILLER_PLAYING'
                    ) {
                      const ambStart = performance.now();
                      this.startWaitingAmbience(
                        twilioWs,
                        session,
                        fillerContext === 'SYSTEM_BUSY' ? 'hold_chime' : 'typing',
                        generationId,
                        turnAbort.signal
                      );
                      turnAbort.signal.addEventListener(
                        'abort',
                        () => tracer.addFillerPlayedMs(performance.now() - ambStart),
                        { once: true }
                      );
                    }
                  }, 900);
                  typingTimer.unref?.();
                }
              }
            })
            .catch(() => {});
        }, fillerDelayMs);

        const cancelWaitingTimers = () => {
          clearTimeout(fillerTimer);
          if (typingTimer) {
            clearTimeout(typingTimer);
            typingTimer = null;
          }
          if (turnAbort.signal.aborted) {
            fillerSm.cancel(session.bargeInDetectedAt ?? undefined);
          }
        };
        turnAbort.signal.addEventListener('abort', cancelWaitingTimers, { once: true });

        tracer.mark('classify_done');
        tracer.mark('classification_complete');
        tracer.mark('rag_start');
        let ctxPromise: Promise<Awaited<ReturnType<typeof knowledgeOrchestrator.prepareVoiceTurnContext>>>;
        if (
          tenantLimits.speculativeRagEnabled &&
          session.speculativeRag &&
          computeNormalizedEditDistance(session.speculativeRag.query, transcript) <= 0.35
        ) {
          ctxPromise = session.speculativeRag.promise;
          session.speculativeRag = null;
        } else {
          session.speculativeRag?.abortController.abort();
          session.speculativeRag = null;
          ctxPromise = knowledgeOrchestrator.prepareVoiceTurnContext(
            {
              ...toTwilioVoiceRequest({
                tenantId: session.tenantId,
                agentName: effectiveAgentName,
                speechResult: speechGuard.sanitized,
                allowedDocumentIds: agentCfg?.allowedDocumentIds,
                callerPhone: session.callerPhone,
                history: session.history.slice(-8),
                baseSystemPrompt: effectiveSystemPrompt,
              }),
              sessionId: session.sessionId,
            },
            { ragTimeoutMs: tenantLimits.ragTimeoutMs }
          );
        }

        const ctx = await ctxPromise;
        tracer.setRagSubTimings({
          embeddingMs: ctx.embeddingMs,
          vectorSearchMs: ctx.vectorSearchMs,
          rerankMs: ctx.rerankMs,
        });
        if (ctx.retrievalStages) {
          tracer.setRetrievalStages(ctx.retrievalStages);
        }
        tracer.mark('rag_done');
        tracer.mark('rag_context_complete');
        if (!fillerUsedInTurn) {
          session.previousTurnEndedWithFiller = false;
        }
        tRagDone = Date.now();
        ragCacheHit = ctx.ragCacheHit;
        classification = ctx.classification;

        if (turnAbort.signal.aborted || session.activeGenerationId !== generationId) {
          return;
        }

        session.state = 'GENERATING_RESPONSE';
        session.queuedPlaybackBytes = 0;
        session.activePlaybackMarkId = null;
        session.isAiSpeaking = true;
        let streamDrainChain = Promise.resolve();
        let clausesReceived = 0;
        let clausesAccepted = 0;
        let mainAudioBytesEnqueued = 0;
        let recoveryEmitted = false;

        const validCitationSet = new Set<number>(ctx.validCitationIds || []);
        const evidenceTexts = ctx.evidenceTexts || [];
        const preferredLang = ctx.preferredLanguage || 'hindi';

        const enqueueClauseTts = (clause: string) => {
          if (
            turnAbort.signal.aborted ||
            session.activeGenerationId !== generationId ||
            twilioWs.readyState !== WebSocket.OPEN
          ) {
            return;
          }
          clausesReceived += 1;
          const guarded = this.sanitizeStreamedTtsClause(clause, {
            preferredLanguage: preferredLang,
            validCitationIds: validCitationSet,
            evidenceTexts,
          });
          if (guarded.blocked || !guarded.text) {
            return;
          }
          clausesAccepted += 1;
          const safeClause = guarded.text;
          const seq = ++chunkSequence;
          const markId = `${turnId}:${generationId}:${seq}`;
          session.spokenChunksByMark.set(markId, safeClause);
          tracer.mark('first_clause_flushed');
          tracer.mark('tts_request_sent');
          if (tTtsRequestSent === null) tTtsRequestSent = Date.now();

          const voiceCfg = resolveProviderVoiceConfig(agentCfg?.voiceId, preferredLang);
          const synthPromise = (async () => {
            const activeWs =
              session.ttsWsSession?.isOpen()
                ? session.ttsWsSession
                : await this.ensureCartesiaWsSession(
                    session,
                    tenantLimits.allowedProviders.tts,
                    voiceCfg.cartesiaVoiceId,
                    turnAbort.signal
                  );
            return this.synthesizeMulaw8k(
              safeClause,
              voiceCfg.sarvamSpeaker,
              turnAbort.signal,
              session.tenantId,
              activeWs,
              `${turnId}:${generationId}:${seq}`,
              voiceCfg.languageCode
            );
          })()
            .then((buf) => {
              if (tTtsFirstByte === null && buf.length > 0) {
                tTtsFirstByte = Date.now();
                tracer.mark('tts_first_byte');
                tracer.setProviders({ tts: session.ttsWsSession ? 'cartesia-ws' : 'sarvam-bulbul-v3' });
              }
              return buf;
            })
            .catch(() => Buffer.alloc(0));

          streamDrainChain = streamDrainChain.then(async () => {
            const buf = await synthPromise;
            if (
              turnAbort.signal.aborted ||
              session.activeGenerationId !== generationId ||
              twilioWs.readyState !== WebSocket.OPEN ||
              buf.length === 0
            ) {
              return;
            }
            cancelWaitingTimers();
            this.preemptFillerForMainResponse(twilioWs, session, generationId, fillerSm);
            if (
              turnAbort.signal.aborted ||
              session.activeGenerationId !== generationId ||
              twilioWs.readyState !== WebSocket.OPEN
            ) {
              return;
            }
            session.state = 'PLAYING_AUDIO';
            session.fillerOnlyPlaying = false;
            session.isAiSpeaking = true;
            const sendRes = this.sendMulawFrames(
              twilioWs,
              session,
              buf,
              generationId,
              markId,
              () => {
                if (tFirstFrameSent === null) {
                  tFirstFrameSent = Date.now();
                  firstFrameSentMonotonic = performance.now();
                  tracer.mark('first_frame_sent_to_twilio');
                  cancelWaitingTimers();
                  if (session.waitingAudioActive) {
                    this.stopWaitingAudio(twilioWs, session, true);
                  }
                }
              },
              { kind: 'main', clauseIndex: seq }
            );
            mainAudioBytesEnqueued += sendRes.bytesSent;
          });
        };

        const llmBulkheadWaitStart = performance.now();
        const llmBulkhead = await tenantIsolation.acquireProviderBulkhead(session.tenantId, 'llm');
        llmQueueWaitMs = Math.max(0, performance.now() - llmBulkheadWaitStart);
        if (!llmBulkhead.acquired) {
          const holdBuf = await fillerAudioCache.pickContextualFiller(
            agentCfg?.id || session.agentId || 'default',
            agentCfg?.voiceId || 'priya',
            'SYSTEM_BUSY'
          );
          if (holdBuf && holdBuf.length > 0 && twilioWs.readyState === WebSocket.OPEN) {
            session.isAiSpeaking = true;
            this.sendMulawFrames(twilioWs, session, holdBuf, generationId);
          }
          this.startWaitingAmbience(twilioWs, session, 'hold_chime', generationId, turnAbort.signal);
          session.consecutiveFallbacks = (session.consecutiveFallbacks || 0) + 1;
        } else {
          try {
            tracer.mark('llm_request_sent');
            const llmRes = await voiceProviderRouter.streamLlmWithHedging(
              {
                userMessage: ctx.trimmedQuery,
                history: ctx.trimmedHistory,
                systemPrompt: ctx.systemPrompt,
                temperature: 0.4,
                maxTokens: 110,
              },
              {
                onFirstToken: () => {
                  if (tLlmFirstToken === null) {
                    tLlmFirstToken = Date.now();
                    tracer.mark('llm_first_token');
                  }
                },
                onSentence: (clause) => {
                  session.state = 'SYNTHESIZING_AUDIO';
                  enqueueClauseTts(clause);
                },
              },
              turnAbort.signal,
              tenantLimits.allowedProviders.llm
            );
            replyText = llmRes.reply;
            tracer.mark('llm_complete');
            tracer.setProviders({ llm: llmRes.provider });
            tracer.setFlags({ llmHedgeFired: llmRes.fallbackUsed });
            await streamDrainChain;
            if (
              mainAudioBytesEnqueued === 0 &&
              !recoveryEmitted &&
              !turnAbort.signal.aborted &&
              session.activeGenerationId === generationId &&
              twilioWs.readyState === WebSocket.OPEN &&
              (clausesReceived > 0 || Boolean(replyText))
            ) {
              recoveryEmitted = true;
              const recoveryText = this.buildContextPreservingRecovery(session, {
                preferredLanguage: preferredLang,
              });
              const voiceCfg = resolveProviderVoiceConfig(agentCfg?.voiceId, preferredLang);
              const recBuf = await this.synthesizeMulaw8k(
                recoveryText,
                voiceCfg.sarvamSpeaker,
                turnAbort.signal,
                session.tenantId,
                undefined,
                `${turnId}:${generationId}:recovery`,
                voiceCfg.languageCode
              ).catch(() => Buffer.alloc(0));
              if (
                recBuf.length > 0 &&
                !turnAbort.signal.aborted &&
                session.activeGenerationId === generationId &&
                twilioWs.readyState === WebSocket.OPEN
              ) {
                const recMark = `${turnId}:${generationId}:recovery`;
                session.spokenChunksByMark.set(recMark, recoveryText);
                session.state = 'PLAYING_AUDIO';
                session.fillerOnlyPlaying = false;
                session.isAiSpeaking = true;
                const recSend = this.sendMulawFrames(
                  twilioWs,
                  session,
                  recBuf,
                  generationId,
                  recMark,
                  undefined,
                  { kind: 'recovery' }
                );
                mainAudioBytesEnqueued += recSend.bytesSent;
                if (recSend.bytesSent > 0) {
                  replyText = recoveryText;
                }
              }
            }
          } catch (streamErr) {
            if (!turnAbort.signal.aborted) {
              console.warn('[TwilioStreamGateway] LLM stream fallback:', (streamErr as Error)?.message);
            }
          } finally {
            llmBulkhead.release();
          }
        }
        cancelWaitingTimers();
        session.isGeneratingResponse = false;
        if ((session.queuedPlaybackBytes || 0) > 0 && session.activePlaybackMarkId) {
          this.schedulePlaybackEndGuard(session, session.activePlaybackMarkId);
        } else {
          session.isAiSpeaking = false;
        }
      }

      if (!replyText && !turnAbort.signal.aborted && session.activeGenerationId === generationId) {
        session.state = 'RETRIEVING_CONTEXT';
        if (canStreamTts && !session.waitingAudioActive) {
          this.startWaitingAmbience(twilioWs, session, 'hold_chime', generationId, turnAbort.signal);
        }
        const orchRes = await knowledgeOrchestrator.respond(
          toTwilioVoiceRequest({
            tenantId: session.tenantId,
            agentName: effectiveAgentName,
            speechResult: transcript,
            allowedDocumentIds: agentCfg?.allowedDocumentIds,
            callerPhone: session.callerPhone,
            history: session.history.slice(-8),
            baseSystemPrompt: agentCfg?.systemPrompt || undefined,
          })
        );
        tRagDone = Date.now();
        replyText =
          orchRes.spokenReply ||
          orchRes.reply ||
          'Maaf kijiyega ji, abhi yeh detail system mein load nahi ho paayi — kya main aapke liye callback schedule kar doon?';

        if (canStreamTts && !turnAbort.signal.aborted && session.activeGenerationId === generationId) {
          this.stopWaitingAudio(twilioWs, session, true);
          const microChunks = splitIntoMicroChunks(replyText);
          if (microChunks.length > 0) {
            session.state = 'PLAYING_AUDIO';
            session.queuedPlaybackBytes = 0;
            session.activePlaybackMarkId = null;
            session.isAiSpeaking = true;
            const ttsPromises = microChunks.map((rawChunk, idx) => {
              const chunk = guardrailService.sanitizeAndVerifyOutput(rawChunk).sanitizedReply;
              const markId = `${turnId}:${generationId}:${idx + 1}`;
              session.spokenChunksByMark.set(markId, chunk);
              return {
                markId,
                promise: this.synthesizeMulaw8k(chunk, 'priya', turnAbort.signal).catch(() => Buffer.alloc(0)),
              };
            });
            for (const item of ttsPromises) {
              if (
                turnAbort.signal.aborted ||
                !session.isAiSpeaking ||
                session.activeGenerationId !== generationId ||
                twilioWs.readyState !== WebSocket.OPEN
              ) {
                break;
              }
              const mulawOut = await item.promise;
              if (
                turnAbort.signal.aborted ||
                !session.isAiSpeaking ||
                session.activeGenerationId !== generationId ||
                twilioWs.readyState !== WebSocket.OPEN
              ) {
                break;
              }
              if (mulawOut.length > 0) {
                if (tTtsFirstByte === null) {
                  tTtsFirstByte = Date.now();
                  tracer.mark('tts_first_byte');
                }
                this.sendMulawFrames(
                  twilioWs,
                  session,
                  mulawOut,
                  generationId,
                  item.markId,
                  () => {
                    if (tFirstFrameSent === null) {
                      tFirstFrameSent = Date.now();
                      tracer.mark('first_frame_sent_to_twilio');
                    }
                  },
                  { kind: 'main', clauseIndex: Number(item.markId.split(':').pop()) || undefined }
                );
              }
            }
            if ((session.queuedPlaybackBytes || 0) > 0 && session.activePlaybackMarkId) {
              this.schedulePlaybackEndGuard(session, session.activePlaybackMarkId);
            } else {
              session.isAiSpeaking = false;
            }
          }
        }
      }

      // Preserve ONLY confirmed spoken text when interrupted mid-turn (never unconfirmed chunks)
      const confirmedReply = this.finalizeTurnHistory(session, {
        generationId,
        userTranscript: transcript,
        aborted: turnAbort.signal.aborted,
        hadSentAudio: (session.queuedPlaybackBytes || 0) > 0,
      });
      const effectiveSpokenReply = confirmedReply || (turnAbort.signal.aborted ? '' : replyText);

      if (session.tenantId && !turnAbort.signal.aborted && effectiveSpokenReply) {
        void shadowMemoryService
          .updateShadowAsync({
            tenantId: session.tenantId,
            sessionKey: session.sessionId || session.callerPhone,
            userMessage: speechGuard.sanitized,
            assistantReply: effectiveSpokenReply,
            history: session.history,
          })
          .catch(() => {});
      }

      const firstAudioOutMs = tFirstFrameSent ? tFirstFrameSent - tTurnStart : null;
      const ragMs = tRagDone - tTurnStart;
      const llmTtftMs = tLlmFirstToken ? tLlmFirstToken - tRagDone : null;
      const ttsFirstByteMs =
        tTtsFirstByte && tTtsRequestSent ? Math.max(0, tTtsFirstByte - tTtsRequestSent) : null;
      const turnTotalMs = Date.now() - tTurnStart;
      tracer.mark('turn_complete');
      const twilioPlaybackMarkAckDurationMs =
        firstFrameSentMonotonic !== null &&
        typeof session.lastMarkConfirmedAt === 'number' &&
        session.lastMarkConfirmedAt >= firstFrameSentMonotonic
          ? Math.round((session.lastMarkConfirmedAt - firstFrameSentMonotonic) * 100) / 100
          : null;
      const queuedBytes = session.queuedPlaybackBytes || 0;
      const audioPacketDurationMs =
        queuedBytes > 0 ? Math.ceil((queuedBytes / 8000) * 1000) : 0;
      tracer.recordExtendedVoiceMetrics({
        firstAudioFrameSentMs: firstAudioOutMs,
        twilioMarkPlaybackCompletedMs: twilioPlaybackMarkAckDurationMs,
        ttsConnectionReadyMs: session.ttsConnectionReadyMs ?? null,
        queueWaitMs: Math.round((llmQueueWaitMs + fillerBoundaryWaitMs) * 100) / 100,
        audioPacketDurationMs,
      });
      if (session.fillerCoordinator?.generationId === generationId) {
        if (!turnAbort.signal.aborted) {
          session.fillerCoordinator.complete();
        }
        const fObs = session.fillerCoordinator.getObservability();
        tracer.recordStreamingTtsMetrics({
          fillerDecisionMs: fObs.fillerDecisionMs,
          fillerFirstAudioMs: fObs.fillerFirstAudioMs,
          fillerPlaybackStartMs: fObs.fillerPlaybackStartMs,
          fillerPlaybackCompleteMs: fObs.fillerPlaybackCompleteMs,
          mainResponseReadyMs: fObs.mainResponseReadyMs,
          mainTtsFirstByteMs: ttsFirstByteMs,
          firstAudioFrameSentMs: firstAudioOutMs,
          twilioPlaybackMarkAckMs: twilioPlaybackMarkAckDurationMs,
          cancellationLatencyMs: fObs.cancellationLatencyMs,
          staleAudioPacketCount: session.staleAudioPacketCount || 0,
        });
      }

      classifySpan.end({ classification });
      const ragSpan = voiceTelemetry.startSpan('rag', spanAttrs, turnSpan.spanId);
      ragSpan.end({ ragCacheHit, ragMs });
      if (llmTtftMs !== null) {
        const llmSpan = voiceTelemetry.startSpan('llm_ttft', spanAttrs, turnSpan.spanId);
        llmSpan.end({ llmTtftMs });
      }
      if (ttsFirstByteMs !== null) {
        const ttsSpan = voiceTelemetry.startSpan('tts_first_byte', spanAttrs, turnSpan.spanId);
        ttsSpan.end({ ttsFirstByteMs });
      }
      if (firstAudioOutMs !== null) {
        const audioOutSpan = voiceTelemetry.startSpan('first_audio_out', spanAttrs, turnSpan.spanId);
        audioOutSpan.end({ firstAudioOutMs });
        recordTurnLatencySample(firstAudioOutMs);
      }

      voiceTelemetry.observeHistogram('rag_ms', ragMs);
      voiceTelemetry.observeHistogram('llm_ttft_ms', llmTtftMs);
      voiceTelemetry.observeHistogram('tts_first_byte_ms', ttsFirstByteMs);
      voiceTelemetry.observeHistogram('voice_first_audio_out_ms', firstAudioOutMs);
      voiceTelemetry.observeHistogram('voice_turn_total_ms', turnTotalMs);

      const sttSeconds = sttBytesForTurn > 0 ? Math.round((sttBytesForTurn / 8000) * 1000) / 1000 : 0;
      const turnCost = voiceTelemetry.recordTurnCost({
        callSid: session.callSid || session.sessionId,
        tenantId: session.tenantId,
        turnId,
        sttSeconds,
        llmInputTokens: estimateTokens(transcript),
        llmOutputTokens: estimateTokens(effectiveSpokenReply),
        ttsChars: effectiveSpokenReply.length,
      });
      void tenantIsolation.recordUsage({
        tenantId: session.tenantId,
        sttSeconds,
        llmInputTokens: estimateTokens(transcript),
        llmOutputTokens: estimateTokens(effectiveSpokenReply),
        ttsChars: effectiveSpokenReply.length,
      });

      turnSpan.end({
        classification,
        ragCacheHit,
        firstAudioOutMs,
        turnTotalMs,
        aborted: turnAbort.signal.aborted,
      });

      // Structured JSON telemetry with PII redaction
      console.log(
        voiceTelemetry.buildStructuredTurnLog({
          traceId,
          tenantId: session.tenantId,
          sessionId: session.sessionId,
          callSid: session.callSid,
          callerPhone: session.callerPhone,
          turnId,
          generationId,
          transcript,
          replyText: effectiveSpokenReply,
          classification,
          ragCacheHit,
          ragMs,
          llmTtftMs,
          ttsFirstByteMs,
          firstAudioOutMs,
          turnTotalMs,
          aborted: turnAbort.signal.aborted,
          cost: turnCost,
        })
      );
      tracer.finalize(turnAbort.signal.aborted);

      // Persist turn to Inbox asynchronously
      if (session.callSid && session.tenantId && effectiveSpokenReply) {
        session.consecutiveFallbacks = 0;
        void this.persistStreamTurn(session.tenantId, session.callSid, transcript, effectiveSpokenReply);
      }
    } catch (err) {
      if (!turnAbort.signal.aborted) {
        session.consecutiveFallbacks = (session.consecutiveFallbacks || 0) + 1;
        this.stopWaitingAudio(twilioWs, session, true);
        session.state = 'FAILED';
        voiceTelemetry.incrementCallFailed();
        classifySpan.end(undefined, err);
        turnSpan.end(undefined, err);
        console.warn('[TwilioStreamGateway] Turn error:', (err as Error)?.message);
        const apology =
          'Maaf kijiyega ji, abhi system mein thoda technical issue aa raha hai — kya aap ek baar phir se bol sakte hain?';
        try {
          const buf = await this.synthesizeMulaw8k(apology, 'priya', undefined, session.tenantId);
          if (buf.length > 0 && twilioWs.readyState === WebSocket.OPEN) {
            session.isAiSpeaking = true;
            this.sendMulawFrames(twilioWs, session, buf, generationId);
            session.isAiSpeaking = false;
          }
        } catch {}
      } else {
        classifySpan.end({ aborted: true });
        turnSpan.end({ aborted: true });
      }
    } finally {
      clearTimeout(turnWatchdog);
      if (!turnAbort.signal.aborted) {
        session.lastAiTurnCompletedAt = Date.now();
      }
      tracer.finalize(turnAbort.signal.aborted);
      if ((session.state as VoiceSessionState) !== 'HANDOFF') {
        this.stopWaitingAudio(twilioWs, session, false);
      }
      if (session.turnAbortController === turnAbort) {
        session.turnAbortController = null;
      }
      if (session.activeGenerationId === generationId) {
        session.isGeneratingResponse = false;
        if (!session.activePlaybackMarkId && !session.playbackEndTimer) {
          session.isAiSpeaking = false;
        }
        session.isProcessingTurn = false;
        if (
          (session.state as VoiceSessionState) !== 'FAILED' &&
          (session.state as VoiceSessionState) !== 'COMPLETED' &&
          !session.isAiSpeaking
        ) {
          session.state = 'LISTENING';
        }
      }
    }
  }

  private async persistStreamTurn(
    tenantId: string,
    callSid: string,
    userText: string,
    aiReply: string
  ) {
    try {
      const conv = await prisma.inboxConversation.findFirst({
        where: { tenantId, channel: 'CALL', channelConversationId: callSid },
      });
      if (!conv) return;

      const makeKey = (suffix: string) =>
        crypto.createHash('sha256').update(`${tenantId}:${callSid}:${suffix}:${Date.now()}`).digest('hex');

      const safeUserText = redactPiiForStorage(userText);
      const safeAiReply = redactPiiForStorage(aiReply);

      await prisma.inboxActivity.createMany({
        data: [
          {
            tenantId,
            conversationId: conv.id,
            channel: 'CALL',
            activityType: 'CALL_TRANSCRIPT',
            direction: 'INBOUND',
            senderType: 'CUSTOMER',
            body: safeUserText,
            idempotencyKey: makeKey('in'),
          },
          {
            tenantId,
            conversationId: conv.id,
            channel: 'CALL',
            activityType: 'CALL_TRANSCRIPT',
            direction: 'OUTBOUND',
            senderType: 'BOT',
            body: safeAiReply,
            idempotencyKey: makeKey('out'),
          },
        ],
        skipDuplicates: true,
      });

      inboxGateway.broadcastToTenant(tenantId, 'inbox:activity_created', {
        conversationId: conv.id,
        channel: 'CALL',
        callSid,
      });
    } catch {}
  }

  public recordMarkConfirmation(session: TwilioStreamSession, markName: string): boolean {
    session.lastMarkConfirmedAt = performance.now();
    this.prunePlaybackMarks(session);
    const meta = session.playbackMarks?.get(markName);

    if (meta) {
      if (meta.status === 'cleared' || meta.status === 'played') {
        session.playbackMarks?.delete(markName);
        return false; // Late acknowledgement for cleared/already-played mark
      }
      if (meta.generationId && session.activeGenerationId && meta.generationId !== session.activeGenerationId) {
        session.playbackMarks?.delete(markName);
        return false; // Stale generation mark
      }
      meta.status = 'played';
      session.playbackMarks?.delete(markName);

      if (meta.kind === 'filler') {
        session.fillerOnlyPlaying = false;
        if (session.fillerCoordinator?.getFillerMarkId() === markName) {
          session.fillerCoordinator.markFillerPlaybackComplete();
        }
        const keepActive =
          Boolean(session.isGeneratingResponse) ||
          this.hasPendingMainMarks(session, meta.generationId);
        if (!keepActive && session.activePlaybackMarkId === markName) {
          this.finishAiPlayback(session);
        }
        return true;
      }

      const keepMainActive =
        Boolean(session.isGeneratingResponse) ||
        this.hasPendingMainMarks(session, meta.generationId);
      if (session.activePlaybackMarkId === markName && !keepMainActive) {
        this.finishAiPlayback(session);
      }
    } else {
      const isFillerMark =
        session.fillerCoordinator?.getFillerMarkId() === markName || markName.startsWith('filler:');
      if (isFillerMark) {
        session.fillerOnlyPlaying = false;
        if (session.fillerCoordinator?.getFillerMarkId() === markName) {
          session.fillerCoordinator.markFillerPlaybackComplete();
        }
        const keepActive =
          Boolean(session.isGeneratingResponse) ||
          this.hasPendingMainMarks(session, session.activeGenerationId);
        if (!keepActive && session.activePlaybackMarkId === markName) {
          this.finishAiPlayback(session);
        }
        return true;
      }
      if (session.activePlaybackMarkId && markName === session.activePlaybackMarkId) {
        this.finishAiPlayback(session);
        if (!session.spokenChunksByMark.has(markName)) {
          return true;
        }
      }
    }

    const parts = markName.split(':');
    const markGenId = parts.length >= 2 ? parts[1] : null;
    const seqNum = parts.length >= 3 ? Number(parts[2]) : NaN;
    if (markGenId && session.activeGenerationId && markGenId !== session.activeGenerationId) {
      return false; // Ignore late/stale mark from previous generation
    }
    const heardText = session.spokenChunksByMark.get(markName);
    if (!heardText) return Boolean(meta);
    session.spokenChunksByMark.delete(markName);
    if (Number.isFinite(seqNum)) {
      session.confirmedMarksBySeq.set(seqNum, heardText);
      session.confirmedSpokenText = Array.from(session.confirmedMarksBySeq.entries())
        .sort((a, b) => a[0] - b[0])
        .map((e) => e[1]);
    } else {
      session.confirmedSpokenText.push(heardText);
    }
    if (
      session.pendingHistoryTurn &&
      (!markGenId || session.pendingHistoryTurn.generationId === markGenId)
    ) {
      const idx = session.pendingHistoryTurn.assistantIdx;
      const confirmedNow = this.getOrderedConfirmedText(session);
      if (confirmedNow && session.history[idx]?.role === 'assistant') {
        session.history[idx].content = confirmedNow;
      }
      if (confirmedNow && session.tenantId) {
        void shadowMemoryService
          .recordAssistantTurn(
            session.tenantId,
            session.sessionId || session.callerPhone,
            confirmedNow,
            session.activeTurnId
          )
          .catch(() => {});
      }
    }
    return true;
  }

  public getOrderedConfirmedText(session: TwilioStreamSession): string {
    if (session.confirmedMarksBySeq.size > 0) {
      return Array.from(session.confirmedMarksBySeq.entries())
        .sort((a, b) => a[0] - b[0])
        .map((e) => e[1])
        .join(' ');
    }
    return (session.confirmedSpokenText || []).join(' ');
  }

  /**
   * Pre-TTS Streaming Output Rail (VR-003): sanitizes streamed LLM clauses for secrets,
   * prompt leaks, invalid [ID:n] citations, ungrounded prices, and Hindi grammar before TTS.
   */
  public sanitizeStreamedTtsClause(
    clause: string,
    opts?: {
      preferredLanguage?: 'hindi' | 'english';
      validCitationIds?: Set<number>;
      evidenceTexts?: string[];
    }
  ): { text: string; blocked: boolean; reason?: string } {
    const lang = opts?.preferredLanguage || 'hindi';
    const raw = String(clause || '').trim();
    if (!raw) return { text: '', blocked: false, reason: 'empty_input' };

    const grammarClause = lang === 'english' ? raw : enforceFemaleHindiGrammar(raw);
    const outputGuard = guardrailService.sanitizeAndVerifyOutput(grammarClause, {
      validCitationIds: opts?.validCitationIds,
      language: lang,
    });
    const text = outputGuard.sanitizedReply;
    let blocked = outputGuard.redactedFlags.length > 0;

    const numCheck = verifyNumericGrounding(text, opts?.evidenceTexts || []);
    if (!numCheck.grounded) {
      return { text: '', blocked: true, reason: 'ungrounded_price' };
    }

    const finalClause = sanitizeTtsOutputOrFallback(text, lang, lang, { allowFallback: false }).trim();
    if (!finalClause) {
      return { text: '', blocked: true, reason: 'output_rail_blocked' };
    }
    return { text: finalClause, blocked };
  }

  public buildContextPreservingRecovery(
    session: TwilioStreamSession,
    opts?: {
      preferredLanguage?: 'hindi' | 'english';
      activeItems?: string[];
    }
  ): string {
    const lang = opts?.preferredLanguage || 'hindi';
    const items = (opts?.activeItems || []).filter(Boolean);
    let activeItem = items.length > 0 ? items[items.length - 1] : '';
    if (!activeItem && Array.isArray(session.history) && session.history.length > 0) {
      const recentUserText = [...session.history]
        .reverse()
        .slice(0, 6)
        .filter((h) => h.role === 'user')
        .map((h) => h.content)
        .join(' ');
      const match = recentUserText.match(
        /\b(chicken\s*thali|non[-\s]?veg\s*thali|veg\s*thali|biryani|chicken\s*curry|paneer|dal\s*makhani|thali)\b/i
      );
      if (match) {
        activeItem = match[1].trim();
      }
    }

    if (activeItem) {
      return lang === 'hindi'
        ? `${activeItem} ke baare mein main abhi confirm nahi kar paa rahi hoon — kya aap chahenge ki main isse dobara check karoon?`
        : `I could not confirm the details for ${activeItem} right now — would you like me to check that again?`;
    }
    return lang === 'hindi'
      ? 'Maaf kijiyega ji, yeh detail abhi confirm nahi ho paayi — kya aap ek baar phir bata denge?'
      : 'I could not confirm that detail right now — could you please repeat what you needed?';
  }

  public finalizeTurnHistory(
    session: TwilioStreamSession,
    params: {
      generationId: string;
      userTranscript: string;
      aborted: boolean;
      hadSentAudio: boolean;
    }
  ): string {
    const confirmed = this.getOrderedConfirmedText(session);
    session.history.push({ role: 'user', content: params.userTranscript });
    if (confirmed) {
      session.history.push({ role: 'assistant', content: confirmed });
      const assistantIdx = session.history.length - 1;
      session.pendingHistoryTurn =
        !params.aborted && this.hasPendingMainMarks(session, params.generationId)
          ? { generationId: params.generationId, assistantIdx }
          : null;
      return confirmed;
    }
    if (params.aborted) {
      session.history.push({ role: 'assistant', content: '[interrupted_partial]' });
      session.pendingHistoryTurn = null;
      return '[interrupted_partial]';
    }
    if (params.hadSentAudio && this.hasPendingMainMarks(session, params.generationId)) {
      session.history.push({ role: 'assistant', content: '[playback_pending]' });
      session.pendingHistoryTurn = {
        generationId: params.generationId,
        assistantIdx: session.history.length - 1,
      };
      return '';
    }
    session.pendingHistoryTurn = null;
    return '';
  }

  public resetTurnStateOnInterrupt(session: TwilioStreamSession): {
    interruptedPartialText: string;
    interruptedPartial: boolean;
  } {
    session.state = 'INTERRUPTED';
    this.clearPendingPlaybackMarks(session);
    const partialText = this.getOrderedConfirmedText(session);
    const wasSpeaking = session.isAiSpeaking || session.isProcessingTurn;

    session.isAiSpeaking = false;
    session.isProcessingTurn = false;
    session.isGeneratingResponse = false;
    session.fillerOnlyPlaying = false;
    session.pendingHistoryTurn = null;
    if (session.playbackEndTimer) {
      clearTimeout(session.playbackEndTimer);
      session.playbackEndTimer = null;
    }
    session.activePlaybackMarkId = null;
    session.queuedPlaybackBytes = 0;
    session.playbackCooldownUntil = 0;
    session.bargeInFrames = 0;
    session.bargeInDetectedAt = null;
    session.fillerCoordinator?.cancel(session.bargeInDetectedAt ?? undefined);
    if (session.ttsWsSession && session.activeTurnId && session.activeGenerationId) {
      session.ttsWsSession.cancelContext(`${session.activeTurnId}:${session.activeGenerationId}`);
    }
    if (session.speculativeRagTimer) {
      clearTimeout(session.speculativeRagTimer);
      session.speculativeRagTimer = null;
    }
    session.speculativeRag?.abortController.abort();
    session.speculativeRag = null;
    session.activeGenerationId = null;
    session.isProcessingTurn = false;
    session.fillerCoordinator?.cancel();
    session.turnAbortController?.abort();
    session.turnAbortController = null;

    if (session.pendingContinuationTimer) {
      clearTimeout(session.pendingContinuationTimer);
      session.pendingContinuationTimer = null;
    }
    session.pendingTranscriptBuffer = '';
    session.continuationExtensionCount = 0;
    session.continuationElapsedMs = 0;
    session.interimTranscript = '';
    session.deepgramSpeechStarted = false;

    session.confirmedSpokenText = [];
    session.confirmedMarksBySeq.clear();
    session.spokenChunksByMark.clear();
    session.state = 'LISTENING';

    return {
      interruptedPartialText: partialText,
      interruptedPartial: wasSpeaking,
    };
  }

  private scheduleCallerSilenceWatchdog(twilioWs: WebSocket, session: TwilioStreamSession) {
    if (session.callerSilenceWatchdog) {
      clearTimeout(session.callerSilenceWatchdog);
      session.callerSilenceWatchdog = null;
    }
    if (process.env.VOICE_SILENCE_WATCHDOG_ENABLED !== 'true') {
      return;
    }
    const timeoutMs = env.CALLER_SILENCE_TIMEOUT_MS || 7000;
    session.callerSilenceWatchdog = setTimeout(async () => {
      session.callerSilenceWatchdog = null;
      if (
        twilioWs.readyState !== WebSocket.OPEN ||
        session.state === 'COMPLETED' ||
        session.state === 'FAILED'
      ) {
        return;
      }
      if (session.isAiSpeaking || session.isProcessingTurn) {
        this.scheduleCallerSilenceWatchdog(twilioWs, session);
        return;
      }
      await this.handleCallerSilenceTimeout(twilioWs, session);
    }, timeoutMs);
    session.callerSilenceWatchdog.unref?.();
  }

  public async handleCallerSilenceTimeout(twilioWs: WebSocket, session: TwilioStreamSession) {
    session.silencePromptCount += 1;
    if (session.silencePromptCount === 1) {
      const promptText = 'Kya aap line par hain? Main aapki baat sun rahi hoon.';
      try {
        const buf = await this.synthesizeMulaw8k(promptText, 'priya');
        if (buf.length > 0 && twilioWs.readyState === WebSocket.OPEN) {
          const genId = `silence-${Date.now()}`;
          session.activeGenerationId = genId;
          this.sendAndSchedulePlayback(twilioWs, session, buf, genId, genId);
        }
      } catch {}
      this.scheduleCallerSilenceWatchdog(twilioWs, session);
      return;
    }

    // Second silence: polite closing and end call
    const closingText = 'Lagta hai abhi baat nahi ho pa rahi hai. Dhanyavaad, phir baat karte hain.';
    try {
      const buf = await this.synthesizeMulaw8k(closingText, 'priya');
      if (buf.length > 0 && twilioWs.readyState === WebSocket.OPEN) {
        const genId = `silence-close-${Date.now()}`;
        session.activeGenerationId = genId;
        session.isAiSpeaking = true;
        this.sendMulawFrames(twilioWs, session, buf, genId);
        session.isAiSpeaking = false;
      }
    } catch {}
    if (twilioWs.readyState === WebSocket.OPEN) {
      twilioWs.close(1000, 'Caller silence timeout');
    }
    this.cleanupSession(session);
  }

  private cleanupSession(session: TwilioStreamSession) {
    if (session.cleanedUp) return;
    session.cleanedUp = true;
    if (session.waitingAudioLoop) {
      session.waitingAudioLoop.stop();
      session.waitingAudioLoop = null;
    }
    session.waitingAudioActive = false;
    if (session.playbackEndTimer) {
      clearTimeout(session.playbackEndTimer);
      session.playbackEndTimer = null;
    }
    session.activePlaybackMarkId = null;
    session.queuedPlaybackBytes = 0;
    if (session.callerSilenceWatchdog) {
      clearTimeout(session.callerSilenceWatchdog);
      session.callerSilenceWatchdog = null;
    }
    session.state = 'COMPLETED';
    session.isAiSpeaking = false;
    if (!session.recordingPersisted) {
      session.recordingPersisted = true;
      void this.persistStreamRecordingFallback(session);
    }
    if (session.ttsWsSession && session.activeTurnId && session.activeGenerationId) {
      session.ttsWsSession.cancelContext(`${session.activeTurnId}:${session.activeGenerationId}`);
    }
    if (session.speculativeRagTimer) {
      clearTimeout(session.speculativeRagTimer);
      session.speculativeRagTimer = null;
    }
    session.speculativeRag?.abortController.abort();
    session.speculativeRag = null;
    session.activeGenerationId = null;
    session.isProcessingTurn = false;
    session.isGeneratingResponse = false;
    session.fillerOnlyPlaying = false;
    session.pendingHistoryTurn = null;
    session.playbackMarks?.clear();
    session.spokenChunksByMark.clear();
    session.fillerCoordinator?.cancel();
    session.turnAbortController?.abort();
    session.turnAbortController = null;
    if (session.activeCallCounted && session.tenantId) {
      session.activeCallCounted = false;
      voiceTelemetry.decrementActiveCall(session.tenantId);
      const callSeconds = Math.max(1, Math.round((Date.now() - session.callStartedAt) / 1000));
      void tenantIsolation.recordUsage({
        tenantId: session.tenantId,
        calls: 1,
        callSeconds,
      });
      if (session.callSid) {
        const callSid = session.callSid;
        void prisma.inboxConversation
          .findFirst({
            where: { channel: 'CALL', channelConversationId: callSid },
            select: { id: true, metadata: true },
          })
          .then((conv) => {
            if (!conv) return;
            const prevMeta =
              conv.metadata && typeof conv.metadata === 'object'
                ? (conv.metadata as Record<string, unknown>)
                : {};
            const existingDur = Number(prevMeta.durationSeconds || 0);
            const finalDur = existingDur > 0 ? existingDur : callSeconds;
            return prisma.inboxConversation.update({
              where: { id: conv.id },
              data: {
                status: 'RESOLVED',
                metadata: {
                  ...prevMeta,
                  callSid,
                  status: 'completed',
                  durationSeconds: finalDur,
                },
              },
            });
          })
          .catch(() => {});
      }
    }
    if (session.concurrencySlotCallId && session.tenantId) {
      const slotId = session.concurrencySlotCallId;
      session.concurrencySlotCallId = null;
      void tenantIsolation.releaseCallSlot(session.tenantId, slotId);
    }
    const callCost = voiceTelemetry.popCallCost(session.callSid || session.sessionId);
    if (callCost) {
      console.log(
        JSON.stringify({
          event: 'VoiceCallCostSummary',
          traceId: session.callTraceId,
          ...callCost,
        })
      );
    }
    session.callSpan?.end({
      callSid: session.callSid,
      turns: callCost?.turns ?? 0,
      estimatedCostUsd: callCost?.estimatedCostUsd ?? 0,
    });
    session.callSpan = null;
    void voiceSessionRegistry.removeSession(session.sessionId);
    if (session.pendingContinuationTimer) {
      clearTimeout(session.pendingContinuationTimer);
      session.pendingContinuationTimer = null;
    }
    if (session.silenceTimer) {
      clearTimeout(session.silenceTimer);
      session.silenceTimer = null;
    }
    if (session.sttNoInterimTimer) {
      clearTimeout(session.sttNoInterimTimer);
      session.sttNoInterimTimer = null;
    }
    if (session.ttsWsSession) {
      session.ttsWsSession.close();
      session.ttsWsSession = null;
    }
    if (session.sttStream) {
      try {
        session.sttStream.close();
      } catch {}
      session.sttStream = null;
    }
    if (session.deepgramWs) {
      try {
        session.deepgramWs.close();
      } catch {}
      session.deepgramWs = null;
    }
  }

  private async persistStreamRecordingFallback(session: TwilioStreamSession): Promise<void> {
    if (!session.callSid || !session.tenantId || !session.recorder?.hasMeaningfulAudio()) {
      return;
    }
    try {
      const wavBuf = session.recorder.buildMixedWav();
      if (wavBuf.length <= 44) return;
      const uploadRes = await recordingStorageService.uploadStreamRecording({
        tenantId: session.tenantId,
        callSid: session.callSid,
        audioBuffer: wavBuf,
        mimeType: 'audio/wav',
      });
      await recordingStorageService.syncCallRecordingMetadata({
        tenantId: session.tenantId,
        callSid: session.callSid,
        uploadRes,
        recordingDurationSec: session.recorder.getEstimatedDurationSeconds(),
        source: 'stream-mix',
        skipIfTwilioExists: true,
      });
    } catch (err) {
      console.warn('[TwilioStreamGateway] Failed to persist stream recording fallback:', err);
    }
  }
}

export const twilioStreamGateway = new TwilioStreamGateway();
