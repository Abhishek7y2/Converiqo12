import { CircuitBreaker, CircuitBreakerConfig } from './circuit-breaker';
import { voiceTelemetry } from '../../observability/voice-telemetry';
import { sarvamVoiceService } from '../sarvam.service';
import { env } from '../../../config/env';
import {
  LlmProvider,
  LlmStreamCallbacks,
  LlmStreamRequest,
  ProviderCallTelemetry,
  ProviderHealthEntry,
  ProviderHealthSnapshot,
  ReadinessFlag,
  SttProvider,
  SttStreamHandlers,
  SttStreamSession,
  TtsProvider,
  TtsSynthesisOptions,
  VoiceStage,
} from './provider.types';

export interface ProviderRouterConfig {
  sttTimeoutMs: number;
  llmFirstTokenTimeoutMs: number;
  llmHedgeDelayMs: number;
  ttsFirstByteTimeoutMs: number;
  breaker?: Partial<CircuitBreakerConfig>;
  onTelemetry?: (event: ProviderCallTelemetry) => void;
}

const DEFAULT_ROUTER_CONFIG: ProviderRouterConfig = {
  sttTimeoutMs: 1500,
  llmFirstTokenTimeoutMs: 1000,
  llmHedgeDelayMs: 750,
  ttsFirstByteTimeoutMs: 800,
};

function linkAbortSignals(parent: AbortSignal | undefined, child: AbortController): () => void {
  if (!parent) return () => {};
  if (parent.aborted) {
    child.abort();
    return () => {};
  }
  const onAbort = () => child.abort();
  parent.addEventListener('abort', onAbort, { once: true });
  return () => parent.removeEventListener('abort', onAbort);
}

/**
 * Orchestrates Voice AI providers with per-stage timeouts, circuit breakers,
 * LLM first-token hedging, and full AbortSignal cancellation propagation.
 */
export class ProviderRouter {
  private readonly cfg: ProviderRouterConfig;
  private readonly breakers = new Map<string, CircuitBreaker>();
  private readonly sttProviders: SttProvider[];
  private readonly llmProviders: LlmProvider[];
  private readonly ttsProviders: TtsProvider[];

  constructor(deps: {
    sttProviders?: SttProvider[];
    llmProviders: LlmProvider[];
    ttsProviders: TtsProvider[];
    config?: Partial<ProviderRouterConfig>;
  }) {
    this.sttProviders = deps.sttProviders || [];
    this.llmProviders = deps.llmProviders;
    this.ttsProviders = deps.ttsProviders;
    this.cfg = { ...DEFAULT_ROUTER_CONFIG, ...deps.config };
  }

  private getBreaker(stage: VoiceStage, name: string): CircuitBreaker {
    const key = `${stage}:${name}`;
    let b = this.breakers.get(key);
    if (!b) {
      b = new CircuitBreaker(this.cfg.breaker);
      this.breakers.set(key, b);
    }
    return b;
  }

  private emit(ev: ProviderCallTelemetry): void {
    if (ev.fallbackUsed) {
      voiceTelemetry.incrementProviderFallback();
    }
    this.cfg.onTelemetry?.(ev);
  }

  private probeCache = new Map<
    string,
    {
      authenticated: ReadinessFlag;
      reachable: ReadinessFlag;
      quotaAvailable: ReadinessFlag;
      checkedAt: number;
    }
  >();
  private static readonly PROBE_CACHE_TTL_MS = 60_000;
  private static readonly PROBE_TIMEOUT_MS = 2_000;

  private buildHealthEntry(
    stage: VoiceStage,
    provider: { name: string; isConfigured(): boolean }
  ): ProviderHealthEntry {
    const b = this.getBreaker(stage, provider.name);
    const configured = provider.isConfigured();
    const breakerState = b.getState();
    const lastError = b.lastError;

    if (!configured) {
      return {
        provider: provider.name,
        stage,
        configured: false,
        authenticated: false,
        reachable: false,
        quotaAvailable: false,
        operational: false,
        breakerState,
        failuresInWindow: b.getFailuresInWindow(),
        lastError,
        lastFailureAt: b.lastFailureAt,
      };
    }

    const nameLower = provider.name.toLowerCase();
    const errLower = (lastError || '').toLowerCase();
    const isSarvam = nameLower.includes('sarvam');
    const sarvamQuotaPaused = isSarvam && sarvamVoiceService.isQuotaPaused();

    const hasQuotaErr =
      sarvamQuotaPaused ||
      errLower.includes('402') ||
      errLower.includes('insufficient_quota') ||
      errLower.includes('quota');
    const hasAuthErr =
      errLower.includes('401') ||
      errLower.includes('403') ||
      errLower.includes('unauthorized') ||
      errLower.includes('invalid api key') ||
      errLower.includes('invalid_api_key');
    const hasReachErr =
      errLower.includes('econnrefused') ||
      errLower.includes('etimedout') ||
      errLower.includes('enotfound') ||
      errLower.includes('fetch failed') ||
      errLower.includes('timeout');

    const cached = this.probeCache.get(nameLower);
    const isCacheFresh =
      cached !== undefined && Date.now() - cached.checkedAt < ProviderRouter.PROBE_CACHE_TTL_MS;

    const authenticated: ReadinessFlag = hasAuthErr
      ? false
      : isCacheFresh
        ? cached.authenticated
        : 'unknown';
    const reachable: ReadinessFlag = hasReachErr
      ? false
      : isCacheFresh
        ? cached.reachable
        : 'unknown';
    const quotaAvailable: ReadinessFlag = hasQuotaErr
      ? false
      : isCacheFresh
        ? cached.quotaAvailable
        : 'unknown';

    const operational =
      configured &&
      breakerState !== 'OPEN' &&
      authenticated !== false &&
      reachable !== false &&
      quotaAvailable !== false;

    return {
      provider: provider.name,
      stage,
      configured,
      authenticated,
      reachable,
      quotaAvailable,
      operational,
      breakerState,
      failuresInWindow: b.getFailuresInWindow(),
      lastError,
      lastFailureAt: b.lastFailureAt,
    };
  }

  public async probeProviders(force = false): Promise<ProviderHealthSnapshot> {
    const uniqueNames = new Set<string>();
    for (const p of [...this.sttProviders, ...this.llmProviders, ...this.ttsProviders]) {
      if (p.isConfigured()) {
        uniqueNames.add(p.name.toLowerCase());
      }
    }

    const probeOne = async (nameLower: string): Promise<void> => {
      const existing = this.probeCache.get(nameLower);
      if (!force && existing && Date.now() - existing.checkedAt < ProviderRouter.PROBE_CACHE_TTL_MS) {
        return;
      }

      if (nameLower.includes('sarvam')) {
        const quotaPaused = sarvamVoiceService.isQuotaPaused();
        this.probeCache.set(nameLower, {
          authenticated: 'unknown',
          reachable: 'unknown',
          quotaAvailable: quotaPaused ? false : 'unknown',
          checkedAt: Date.now(),
        });
        return;
      }

      let url = '';
      const headers: Record<string, string> = {};
      if (nameLower.includes('groq') && env.GROQ_API_KEY) {
        url = 'https://api.groq.com/openai/v1/models';
        headers['Authorization'] = `Bearer ${env.GROQ_API_KEY}`;
      } else if (nameLower.includes('gemini') && env.GEMINI_API_KEY) {
        url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
      } else if (nameLower.includes('deepgram') && env.DEEPGRAM_API_KEY) {
        url = 'https://api.deepgram.com/v1/projects';
        headers['Authorization'] = `Token ${env.DEEPGRAM_API_KEY}`;
      } else if (nameLower.includes('assemblyai') && env.ASSEMBLYAI_API_KEY) {
        url = 'https://api.assemblyai.com/v2/transcript?limit=1';
        headers['Authorization'] = env.ASSEMBLYAI_API_KEY;
      } else if (nameLower.includes('cartesia') && env.CARTESIA_API_KEY) {
        url = 'https://api.cartesia.ai/voices';
        headers['X-API-Key'] = env.CARTESIA_API_KEY;
        headers['Cartesia-Version'] = '2024-06-10';
      } else if (nameLower.includes('openai') && env.OPENAI_API_KEY) {
        url = 'https://api.openai.com/v1/models';
        headers['Authorization'] = `Bearer ${env.OPENAI_API_KEY}`;
      } else {
        return;
      }

      try {
        const res = await fetch(url, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(ProviderRouter.PROBE_TIMEOUT_MS),
        });
        const authenticated: ReadinessFlag = res.status === 401 || res.status === 403 ? false : true;
        const quotaAvailable: ReadinessFlag = res.status === 402 || res.status === 429 ? false : true;
        this.probeCache.set(nameLower, {
          authenticated,
          reachable: true,
          quotaAvailable,
          checkedAt: Date.now(),
        });
      } catch {
        this.probeCache.set(nameLower, {
          authenticated: 'unknown',
          reachable: false,
          quotaAvailable: 'unknown',
          checkedAt: Date.now(),
        });
      }
    };

    await Promise.all(Array.from(uniqueNames).map((name) => probeOne(name)));
    return this.getHealthSnapshot();
  }

  public getHealthSnapshot(): ProviderHealthSnapshot {
    const entries: ProviderHealthEntry[] = [
      ...this.sttProviders.map((p) => this.buildHealthEntry('stt', p)),
      ...this.llmProviders.map((p) => this.buildHealthEntry('llm', p)),
      ...this.ttsProviders.map((p) => this.buildHealthEntry('tts', p)),
    ];
    const anyLlmUp = entries.some((e) => e.stage === 'llm' && e.operational);
    const anyTtsUp = entries.some((e) => e.stage === 'tts' && e.operational);
    return {
      timestamp: new Date().toISOString(),
      healthy: anyLlmUp && anyTtsUp,
      providers: entries,
    };
  }

  /**
   * Transcribes buffered audio using eligible batch STT providers with timeout & circuit breaker failover.
   */
  public async transcribeAudioWithFallback(
    audioBuffer: Buffer,
    mimeType = 'audio/wav',
    languageCode = 'hi-IN',
    signal?: AbortSignal
  ): Promise<{ transcript: string; sttMs: number; languageCode: string; provider: string; fallbackUsed: boolean }> {
    const eligible = this.sttProviders.filter(
      (p) =>
        p.isConfigured() &&
        typeof p.transcribeAudio === 'function' &&
        this.getBreaker('stt', p.name).canExecute()
    );
    if (eligible.length === 0) {
      throw new Error('No eligible batch STT providers available');
    }

    let lastErr: unknown;
    for (let i = 0; i < eligible.length; i++) {
      if (signal?.aborted) throw new Error('STT transcription aborted');
      const provider = eligible[i];
      const fallbackUsed = i > 0;
      const breaker = this.getBreaker('stt', provider.name);
      const localAbort = new AbortController();
      const unlink = linkAbortSignals(signal, localAbort);
      const start = Date.now();
      let timer: NodeJS.Timeout | undefined;

      try {
        const timeoutPromise = new Promise<never>((_res, rej) => {
          timer = setTimeout(() => {
            localAbort.abort();
            rej(new Error(`${provider.name} STT timeout after ${this.cfg.sttTimeoutMs}ms`));
          }, this.cfg.sttTimeoutMs);
        });

        const res = await Promise.race([
          provider.transcribeAudio!(audioBuffer, mimeType, languageCode, localAbort.signal),
          timeoutPromise,
        ]);
        breaker.recordSuccess();
        this.emit({
          stage: 'stt',
          provider: provider.name,
          latencyMs: Date.now() - start,
          outcome: 'success',
          fallbackUsed,
        });
        return { ...res, provider: provider.name, fallbackUsed };
      } catch (err: any) {
        lastErr = err;
        const aborted = Boolean(signal?.aborted);
        if (!aborted) breaker.recordFailure(err?.message);
        this.emit({
          stage: 'stt',
          provider: provider.name,
          latencyMs: Date.now() - start,
          outcome: aborted ? 'aborted' : err?.message?.includes('timeout') ? 'timeout' : 'error',
          fallbackUsed,
          error: err?.message,
        });
        if (aborted) throw err;
      } finally {
        if (timer) clearTimeout(timer);
        unlink();
      }
    }

    throw lastErr instanceof Error ? lastErr : new Error('All STT providers failed');
  }

  public openSttStream(
    handlers: SttStreamHandlers,
    allowedProviders?: string[],
    excludeProviders?: string[]
  ): { provider: string; session: SttStreamSession } | null {
    const excluded = new Set(excludeProviders || []);
    const eligible = this.sttProviders.filter(
      (p) =>
        typeof p.openStream === 'function' &&
        p.isConfigured() &&
        !excluded.has(p.name) &&
        (!allowedProviders || allowedProviders.length === 0 || allowedProviders.includes(p.name)) &&
        this.getBreaker('stt', p.name).canExecute()
    );
    if (process.env.VOICE_STT_STREAMING_PRIMARY === 'true') {
      eligible.sort((a, b) => {
        if (a.name === 'sarvam-saaras-ws') return -1;
        if (b.name === 'sarvam-saaras-ws') return 1;
        return 0;
      });
    }
    const provider = eligible[0];
    if (!provider || !provider.openStream) return null;
    const session = provider.openStream(handlers);
    return { provider: provider.name, session };
  }

  public recordSttStreamFailure(providerName: string, err: Error): void {
    const breaker = this.getBreaker('stt', providerName);
    breaker.recordFailure(err.message);
    this.emit({
      stage: 'stt',
      provider: providerName,
      latencyMs: 0,
      outcome: 'error',
      fallbackUsed: false,
      error: err.message,
    });
  }

  /**
   * Executes streaming LLM with hedging: if primary yields no first token within `llmHedgeDelayMs`,
   * the secondary eligible provider starts in parallel and the first token winner aborts the loser.
   */
  public async streamLlmWithHedging(
    req: LlmStreamRequest,
    callbacks: LlmStreamCallbacks,
    signal?: AbortSignal,
    allowedProviders?: string[]
  ): Promise<{ reply: string; llmMs: number; model: string; provider: string; fallbackUsed: boolean }> {
    const eligible = this.llmProviders.filter(
      (p) =>
        p.isConfigured() &&
        (!allowedProviders || allowedProviders.length === 0 || allowedProviders.includes(p.name)) &&
        this.getBreaker('llm', p.name).canExecute()
    );
    if (eligible.length === 0) {
      throw new Error('No eligible LLM providers available (all unconfigured or circuit OPEN)');
    }

    const primary = eligible[0];
    const secondary = eligible[1];

    // Single provider path (no hedge candidate available)
    if (!secondary) {
      const res = await this.runSingleLlm(primary, req, callbacks, signal, false, false);
      return { ...res, provider: primary.name, fallbackUsed: false };
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      let winner: 'primary' | 'secondary' | null = null;
      const primaryAbort = new AbortController();
      const secondaryAbort = new AbortController();
      const unlinkPrimary = linkAbortSignals(signal, primaryAbort);
      const unlinkSecondary = linkAbortSignals(signal, secondaryAbort);

      let hedgeTimer: NodeJS.Timeout | undefined;
      let secondaryStarted = false;
      let activeCount = 1;

      const cleanupAll = () => {
        if (hedgeTimer) clearTimeout(hedgeTimer);
        unlinkPrimary();
        unlinkSecondary();
      };

      const makeAttemptCallbacks = (tag: 'primary' | 'secondary'): LlmStreamCallbacks => ({
        onFirstToken: () => {
          if (winner === null && !settled) {
            winner = tag;
            if (hedgeTimer) clearTimeout(hedgeTimer);
            if (tag === 'primary') {
              secondaryAbort.abort();
            } else {
              primaryAbort.abort();
            }
            callbacks.onFirstToken?.();
          }
        },
        onToken: async (tok) => {
          if (winner === null) {
            winner = tag;
            if (hedgeTimer) clearTimeout(hedgeTimer);
            if (tag === 'primary') secondaryAbort.abort();
            else primaryAbort.abort();
          }
          if (winner === tag) {
            await callbacks.onToken?.(tok);
          }
        },
        onSentence: async (clause) => {
          if (winner === tag) {
            await callbacks.onSentence?.(clause);
          }
        },
      });

      const launchSecondary = () => {
        if (secondaryStarted || winner !== null || settled || signal?.aborted) return;
        secondaryStarted = true;
        voiceTelemetry.incrementHedgeFired();
        activeCount++;
        this.runSingleLlm(
          secondary,
          req,
          makeAttemptCallbacks('secondary'),
          secondaryAbort.signal,
          true,
          true
        )
          .then((res) => {
            if (!settled && (winner === 'secondary' || winner === null)) {
              settled = true;
              primaryAbort.abort();
              cleanupAll();
              voiceTelemetry.incrementHedgeWinner(secondary.name);
              resolve({ ...res, provider: secondary.name, fallbackUsed: true });
            }
          })
          .catch((err) => {
            activeCount--;
            if (!settled && activeCount === 0) {
              settled = true;
              cleanupAll();
              reject(err);
            }
          });
      };

      hedgeTimer = setTimeout(launchSecondary, this.cfg.llmHedgeDelayMs);

      this.runSingleLlm(
        primary,
        req,
        makeAttemptCallbacks('primary'),
        primaryAbort.signal,
        false,
        false
      )
        .then((res) => {
          if (!settled && (winner === 'primary' || winner === null)) {
            settled = true;
            secondaryAbort.abort();
            cleanupAll();
            if (secondaryStarted) {
              voiceTelemetry.incrementHedgeWinner(primary.name);
            }
            resolve({ ...res, provider: primary.name, fallbackUsed: false });
          }
        })
        .catch((err) => {
          activeCount--;
          if (signal?.aborted) {
            if (!settled) {
              settled = true;
              cleanupAll();
              reject(err);
            }
            return;
          }
          if (!secondaryStarted && !settled) {
            launchSecondary();
            return;
          }
          if (!settled && activeCount === 0) {
            settled = true;
            cleanupAll();
            reject(err);
          }
        });
    });
  }

  private async runSingleLlm(
    provider: LlmProvider,
    req: LlmStreamRequest,
    callbacks: LlmStreamCallbacks,
    signal: AbortSignal | undefined,
    fallbackUsed: boolean,
    hedged: boolean
  ): Promise<{ reply: string; llmMs: number; model: string }> {
    const start = Date.now();
    const breaker = this.getBreaker('llm', provider.name);
    const localAbort = new AbortController();
    const unlink = linkAbortSignals(signal, localAbort);

    let firstTokenReceived = false;
    let ttftTimer: NodeJS.Timeout | undefined;

    const ttftPromise = new Promise<never>((_res, rej) => {
      ttftTimer = setTimeout(() => {
        if (!firstTokenReceived) {
          localAbort.abort();
          rej(new Error(`${provider.name} TTFT timeout after ${this.cfg.llmFirstTokenTimeoutMs}ms`));
        }
      }, this.cfg.llmFirstTokenTimeoutMs);
    });

    const wrappedCallbacks: LlmStreamCallbacks = {
      onFirstToken: () => {
        if (!firstTokenReceived) {
          firstTokenReceived = true;
          if (ttftTimer) clearTimeout(ttftTimer);
        }
        callbacks.onFirstToken?.();
      },
      onToken: async (tok) => {
        if (!firstTokenReceived) {
          firstTokenReceived = true;
          if (ttftTimer) clearTimeout(ttftTimer);
        }
        await callbacks.onToken?.(tok);
      },
      onSentence: callbacks.onSentence,
    };

    try {
      const res = await Promise.race([
        provider.streamReply(req, wrappedCallbacks, localAbort.signal),
        ttftPromise,
      ]);
      breaker.recordSuccess();
      this.emit({
        stage: 'llm',
        provider: provider.name,
        latencyMs: Date.now() - start,
        outcome: 'success',
        fallbackUsed,
        hedged,
      });
      return res;
    } catch (err: any) {
      const aborted = Boolean(signal?.aborted);
      if (!aborted) {
        breaker.recordFailure(err?.message);
      }
      this.emit({
        stage: 'llm',
        provider: provider.name,
        latencyMs: Date.now() - start,
        outcome: aborted ? 'aborted' : err?.message?.includes('timeout') ? 'timeout' : 'error',
        fallbackUsed,
        hedged,
        error: err?.message,
      });
      throw err;
    } finally {
      if (ttftTimer) clearTimeout(ttftTimer);
      unlink();
    }
  }

  /**
   * Synthesizes 8kHz mu-law audio using eligible TTS providers with timeout & circuit breaker failover.
   */
  private exhaustedTtsProviders = new Set<string>();

  public async synthesizeMulaw8kWithFallback(
    text: string,
    options?: TtsSynthesisOptions,
    signal?: AbortSignal,
    allowedProviders?: string[]
  ): Promise<{ audio: Buffer; provider: string; fallbackUsed: boolean }> {
    const configured = this.ttsProviders.filter(
      (p) =>
        p.isConfigured() &&
        !this.exhaustedTtsProviders.has(p.name) &&
        (!allowedProviders || allowedProviders.length === 0 || allowedProviders.includes(p.name))
    );
    let eligible = configured.filter((p) => this.getBreaker('tts', p.name).canExecute());
    if (eligible.length === 0 && configured.length > 0) {
      // Never leave a live call completely silent if all non-exhausted breakers tripped transiently;
      // probe the primary configured provider once.
      eligible = [configured[0]];
    }
    if (eligible.length === 0) {
      throw new Error('No eligible TTS providers available');
    }

    let lastErr: unknown;
    for (let i = 0; i < eligible.length; i++) {
      if (signal?.aborted) {
        throw new Error('TTS synthesis aborted');
      }
      const provider = eligible[i];
      const fallbackUsed = i > 0;
      const breaker = this.getBreaker('tts', provider.name);
      const localAbort = new AbortController();
      const unlink = linkAbortSignals(signal, localAbort);
      const start = Date.now();
      let timer: NodeJS.Timeout | undefined;

      try {
        const timeoutPromise = new Promise<never>((_res, rej) => {
          timer = setTimeout(() => {
            localAbort.abort();
            rej(new Error(`${provider.name} TTS timeout after ${this.cfg.ttsFirstByteTimeoutMs}ms`));
          }, this.cfg.ttsFirstByteTimeoutMs);
        });

        const audio = await Promise.race([
          provider.synthesizeMulaw8k(text, options, localAbort.signal),
          timeoutPromise,
        ]);
        breaker.recordSuccess();
        this.emit({
          stage: 'tts',
          provider: provider.name,
          latencyMs: Date.now() - start,
          outcome: 'success',
          fallbackUsed,
        });
        return { audio, provider: provider.name, fallbackUsed };
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || '');
        if (/credit_balance_exhausted|insufficient_quota/i.test(msg)) {
          this.exhaustedTtsProviders.add(provider.name);
        }
        const aborted = Boolean(signal?.aborted);
        if (!aborted) {
          breaker.recordFailure(err?.message);
        }
        this.emit({
          stage: 'tts',
          provider: provider.name,
          latencyMs: Date.now() - start,
          outcome: aborted ? 'aborted' : err?.message?.includes('timeout') ? 'timeout' : 'error',
          fallbackUsed,
          error: err?.message,
        });
        if (aborted) throw err;
      } finally {
        if (timer) clearTimeout(timer);
        unlink();
      }
    }

    throw lastErr instanceof Error ? lastErr : new Error('All TTS providers failed');
  }
}
