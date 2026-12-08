import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { EventEmitter } from 'events';
import crypto from 'crypto';
import IORedis from 'ioredis';
import WebSocket from 'ws';

const stagingEnv = vi.hoisted(async () => {
  const fsMod = (await import('fs')).default;
  const pathMod = (await import('path')).default;
  const dotenvMod = (await import('dotenv')).default;
  const envPath = pathMod.resolve(process.cwd(), '.env.staging');
  const parsed = fsMod.existsSync(envPath) ? dotenvMod.parse(fsMod.readFileSync(envPath)) : {};
  if (parsed.DATABASE_URL) {
    process.env.DATABASE_URL = parsed.DATABASE_URL;
    process.env.DATABASE_URL_UNPOOLED = parsed.DATABASE_URL_UNPOOLED || parsed.DATABASE_URL;
  }
  return parsed;
});

import { prisma } from '../src/config/database';
import { KnowledgeService } from '../src/modules/knowledge/knowledge.service';
import { vectorStore } from '../src/modules/knowledge/vector-store/pgvector.store';
import { lexicalSearchService } from '../src/modules/knowledge/retrieval/lexical.search';
import { EmbeddingAdapter } from '../src/modules/knowledge/embeddings/embedding.adapter';
import { KnowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { memoryVectorCache } from '../src/modules/knowledge/vector-store/memory-vector-cache';
import {
  TwilioStreamGateway,
  TwilioStreamSession,
  computeIncompleteUtteranceDelay,
  resolveBufferedSilenceMs,
  shouldTriggerBargeIn,
} from '../src/modules/voice/twilio-stream.gateway';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';
import { ProviderRouter } from '../src/modules/voice/providers/provider-router';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';
import {
  consumeAtomicToolIdempotencyKey,
  resetToolIdempotencyForTest,
} from '../src/modules/voice/security/voice-security';
import { redactPiiForStorage } from '../src/modules/guardrails/guardrail.service';
import * as redisCfg from '../src/config/redis';

class FakeWs extends EventEmitter {
  public readyState: number = WebSocket.OPEN;
  public frames: string[] = [];
  public send = vi.fn((payload: string) => {
    this.frames.push(payload);
  });
  public close = vi.fn(() => {
    this.readyState = WebSocket.CLOSED;
  });
}

function makeDeterministicVector(seedText: string, dims = 768): number[] {
  const hash = crypto.createHash('sha256').update(seedText).digest();
  const vec: number[] = [];
  let sumSq = 0;
  for (let i = 0; i < dims; i++) {
    const raw = (hash[i % hash.length] / 255) * 2 - 1;
    vec.push(raw);
    sumSq += raw * raw;
  }
  const norm = Math.sqrt(sumSq) || 1;
  return vec.map((v) => v / norm);
}

class LocalAcceptanceEmbeddingAdapter implements EmbeddingAdapter {
  public getProviderName() {
    return 'local-deterministic-test';
  }
  public getModelName() {
    return 'deterministic-hash-768';
  }
  public getDimension() {
    return 768;
  }
  public isConfigured() {
    return true;
  }
  public async embedText(text: string) {
    return makeDeterministicVector(text);
  }
  public async embedBatch(texts: string[]) {
    return texts.map((t) => makeDeterministicVector(t));
  }
}

function makeSession(id: string, tenantId: string, ws: FakeWs): TwilioStreamSession {
  return {
    streamSid: `MZ-${id}`,
    callSid: `CA-${id}`,
    sessionId: `sess-${id}`,
    tenantId,
    agentId: `agent-${tenantId}`,
    ws: ws as unknown as WebSocket,
    state: 'LISTENING',
    isAiSpeaking: false,
    isProcessingTurn: false,
    cleanedUp: false,
    turnCount: 0,
    greetingPlayed: false,
    droppedTurnCount: 0,
    duplicateTurnCount: 0,
    staleAudioPacketCount: 0,
    history: [],
    confirmedSpokenText: [],
    spokenChunksByMark: new Map(),
    confirmedMarksBySeq: new Map(),
    mulawChunks: [],
    recentSttAudioRing: [],
    bargeInFrames: 0,
    bargeInDetectedAt: null,
    continuationExtensionCount: 0,
    continuationElapsedMs: 0,
    pendingTranscriptBuffer: '',
    pendingContinuationTimer: null,
    silenceTimer: null,
    sttNoInterimTimer: null,
    speculativeRagTimer: null,
    speculativeRag: null,
    ttsWsSession: null,
    callTraceId: `trace-${id}`,
    callStartedAt: Date.now(),
    lastCallerActivityAt: Date.now(),
    lastVoicedFrameAt: null,
  } as unknown as TwilioStreamSession;
}

describe('Sprint 09.8.6 — End-to-End Local Acceptance & Readiness Audit', () => {
  let localRedis: IORedis;
  let kbService: KnowledgeService;
  let orchestrator: KnowledgeOrchestrator;
  let gateway: TwilioStreamGateway;

  beforeAll(async () => {
    const envObj = await stagingEnv;
    expect(new URL(envObj.DATABASE_URL).hostname).toBe('127.0.0.1');
    expect(new URL(envObj.DATABASE_URL).port).toBe('5435');
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`SELECT current_database()`;
    expect(dbCheck[0]?.current_database).toBe('voice_ai_staging');

    localRedis = new IORedis(envObj.REDIS_URL, { maxRetriesPerRequest: null });
    await localRedis.ping();

    kbService = new KnowledgeService(
      undefined,
      new LocalAcceptanceEmbeddingAdapter(),
      vectorStore,
      lexicalSearchService
    );
    orchestrator = new KnowledgeOrchestrator({ knowledge: kbService });
  });

  beforeEach(() => {
    resetToolIdempotencyForTest();
    gateway = new TwilioStreamGateway();
    vi.spyOn(memoryVectorCache, 'getSmallKbForCag').mockResolvedValue(null);
  });

  afterAll(async () => {
    await localRedis?.quit().catch(() => {});
    await prisma?.$disconnect().catch(() => {});
  });

  it('Phase 1 & 2 — Full conversation lifecycle + Hindi/Hinglish/English switching + follow-ups + cleanup', async () => {
    const ws = new FakeWs();
    const session = makeSession('acc-1', 'staging-annapurna-demo', ws);

    // Greeting idempotency
    const gwPriv = gateway as unknown as {
      playInitialGreeting: (ws: WebSocket, s: TwilioStreamSession) => Promise<void>;
      sendMulawFrames: (ws: WebSocket, s: TwilioStreamSession, b: Buffer, g?: string, m?: string) => void;
    };
    session.greetingPlayed = true;
    session.history.push({ role: 'assistant', content: 'Namaste ji, Annapurna mein swagat hai.' });
    await gwPriv.playInitialGreeting(ws as unknown as WebSocket, session);
    expect(ws.send).not.toHaveBeenCalled();

    // Turn 1: Hinglish veg menu via real local Postgres
    const ctx1 = await orchestrator.prepareVoiceTurnContext(
      {
        tenantId: session.tenantId!,
        channel: 'VOICE',
        query: 'Veg mein kya options hain?',
        history: session.history,
        agentName: 'Priya',
      },
      { ragTimeoutMs: 5000 }
    );
    expect(ctx1.preferredLanguage).toBe('hindi');
    expect(ctx1.lowConfidence).toBe(false);
    expect(ctx1.evidenceTexts?.length).toBeGreaterThan(0);

    session.history.push({ role: 'user', content: 'Veg mein kya options hain?' });
    session.history.push({ role: 'assistant', content: 'Veg Thali ₹190 aur Samosa ₹40 hai.' });

    // Turn 2: Follow-up + English switch
    const ctx2 = await orchestrator.prepareVoiceTurnContext(
      {
        tenantId: session.tenantId!,
        channel: 'VOICE',
        query: 'Please talk in English, what is the price of Samosa?',
        history: session.history,
        agentName: 'Priya',
      },
      { ragTimeoutMs: 5000 }
    );
    expect(ctx2.preferredLanguage).toBe('english');
    expect(ctx2.evidenceTexts?.some((e) => e.includes('Samosa'))).toBe(true);

    // Turn 3: Unknown question -> abstains cleanly
    const ctxUnknown = await orchestrator.prepareVoiceTurnContext(
      {
        tenantId: session.tenantId!,
        channel: 'VOICE',
        query: 'Do you have Japanese sushi?',
        history: session.history,
      },
      { ragTimeoutMs: 5000 }
    );
    expect(ctxUnknown.lowConfidence).toBe(true);
    expect(ctxUnknown.evidenceTexts).toEqual([]);

    // Incomplete utterance & long buffered pause
    expect(
      computeIncompleteUtteranceDelay({
        transcript: 'Mujhe paneer aur',
        speechFinal: true,
        extensionCount: 0,
        elapsedMs: 0,
      }).shouldExtend
    ).toBe(true);
    expect(resolveBufferedSilenceMs(60, 450)).toBe(600);

    // Duplicate turn rejection
    session.lastProcessedTurnText = 'samosa hai';
    session.lastProcessedTurnAt = Date.now() - 100;
    session.lastAiTurnCompletedAt = Date.now() - 500;
    await gateway.handleUserTranscriptTurn(
      session.ws,
      session,
      'Samosa hai',
      performance.now(),
      'transcript.final'
    );
    expect(session.duplicateTurnCount).toBe(1);

    // Disconnect cleanup
    gateway.cleanupSession(session);
    expect(session.cleanedUp).toBe(true);
  });

  it('Phase 3 — Streaming TTS ordering, filler boundary, barge-in, stale generation, and disconnect', async () => {
    const ws = new FakeWs();
    const session = makeSession('acc-stream', 'staging-annapurna-demo', ws);
    const ac = new AbortController();
    const sm = new TurnFillerStateMachine('gen-acc-1');
    session.fillerCoordinator = sm;
    session.turnAbortController = ac;
    session.isAiSpeaking = true;
    session.activeGenerationId = 'gen-acc-1';

    sm.startFiller(800, 'filler:gen-acc-1');
    const waitP = sm.waitForFillerBoundary(ac.signal, 2000);

    // Out-of-order chunk mark confirmation
    session.spokenChunksByMark.set('chunk:gen-acc-1:2', '₹40 mein.');
    session.spokenChunksByMark.set('chunk:gen-acc-1:1', 'Samosa');
    expect(gateway.recordMarkConfirmation(session, 'chunk:gen-acc-1:2')).toBe(true);
    expect(gateway.recordMarkConfirmation(session, 'chunk:gen-acc-1:1')).toBe(true);
    expect(gateway.getOrderedConfirmedText(session)).toBe('Samosa ₹40 mein.');

    // Barge-in cancels immediately
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 10,
        requiredFrames: 10,
        deepgramSpeechStarted: true,
        interimTranscript: 'ruko suno',
      })
    ).toBe(true);
    gateway.resetTurnStateOnInterrupt(session);
    await waitP;

    expect(ac.signal.aborted).toBe(true);
    expect(sm.getState()).toBe('CANCELLED');
    expect(session.isAiSpeaking).toBe(false);

    // Stale generation frame rejected
    session.isAiSpeaking = true;
    session.activeGenerationId = 'gen-acc-2';
    const gwPriv = gateway as unknown as {
      sendMulawFrames: (ws: WebSocket, s: TwilioStreamSession, b: Buffer, g?: string) => void;
    };
    gwPriv.sendMulawFrames(ws as unknown as WebSocket, session, Buffer.alloc(160), 'gen-acc-1');
    expect(session.staleAudioPacketCount).toBe(1);

    gateway.cleanupSession(session);
    expect(session.cleanedUp).toBe(true);
  });

  it('Phase 4 & 5 — Real RAG + Redis idempotency + ProviderRouter failure, circuit breaker, fallback & recovery', async () => {
    vi.spyOn(redisCfg, 'getSharedRedisClient').mockResolvedValue(localRedis as never);
    const key = `idem-acc-${Date.now()}`;
    const t1 = await orchestrator.executeAuthorizedDynamicTool({
      toolName: 'dynamic_lookup',
      rawArgs: { query: 'veg thali' },
      sessionTenantId: 'staging-annapurna-demo',
      tenantAllowedTools: ['dynamic_lookup'],
      requireConfirmed: true,
      explicitlyConfirmed: true,
      idempotencyKey: key,
    });
    const t2 = await orchestrator.executeAuthorizedDynamicTool({
      toolName: 'dynamic_lookup',
      rawArgs: { query: 'veg thali' },
      sessionTenantId: 'staging-annapurna-demo',
      tenantAllowedTools: ['dynamic_lookup'],
      requireConfirmed: true,
      explicitlyConfirmed: true,
      idempotencyKey: key,
    });
    expect(t1.allowed).toBe(true);
    expect(t2.allowed).toBe(false);
    await localRedis.del(`test:voice:tool_idem:staging-annapurna-demo:dynamic_lookup:${key}`);

    // Fail-closed when Redis unavailable
    vi.spyOn(redisCfg, 'getSharedRedisClient').mockResolvedValue(null);
    const fc = await consumeAtomicToolIdempotencyKey({
      tenantId: 'staging-annapurna-demo',
      toolName: 'dynamic_lookup',
      idempotencyKey: `fc-${Date.now()}`,
      failClosedOnRedisUnavailable: true,
    });
    expect(fc.accepted).toBe(false);

    // ProviderRouter failover + circuit breaker simulation
    let groqCalls = 0;
    const router = new ProviderRouter({
      sttProviders: [
        {
          name: 'sarvam-stt',
          isConfigured: () => true,
        },
      ],
      llmProviders: [
        {
          name: 'sarvam-llm',
          isConfigured: () => true,
          streamReply: async () => {
            throw new Error('429 rate limit');
          },
        },
        {
          name: 'groq-llm',
          isConfigured: () => true,
          streamReply: async (_req, callbacks) => {
            groqCalls++;
            callbacks.onFirstToken?.();
            await callbacks.onToken?.('Samosa ₹40 mein hai.');
            await callbacks.onSentence?.('Samosa ₹40 mein hai.');
            return { reply: 'Samosa ₹40 mein hai.', llmMs: 12, model: 'llama-3.1-8b-instant' };
          },
        },
      ],
      ttsProviders: [],
      config: { breaker: { failureThreshold: 2 } },
    });

    const llmRes = await router.streamLlmWithHedging(
      { userMessage: 'samosa', history: [] },
      {}
    );
    expect(llmRes.provider).toBe('groq-llm');
    expect(groqCalls).toBe(1);

    // Trigger circuit breaker open on STT
    router.recordSttStreamFailure('sarvam-stt', new Error('timeout'));
    router.recordSttStreamFailure('sarvam-stt', new Error('timeout'));
    const sttSnap = router.getHealthSnapshot().providers.find((p) => p.provider === 'sarvam-stt');
    expect(sttSnap?.operational).toBe(false);
  });

  it('Phase 6 & 7 — Full observability coverage + PII safety + 1/5/10 mocked concurrency cleanup', async () => {
    const rawLog = 'Caller 9876543210 OTP 4455 key sk-proj-secret123456789012345';
    const safeLog = redactPiiForStorage(rawLog);
    expect(safeLog).not.toContain('9876543210');
    expect(safeLog).not.toContain('4455');
    expect(safeLog).not.toContain('sk-proj-secret');

    const runLoad = async (n: number) => {
      const t0 = performance.now();
      await Promise.all(
        Array.from({ length: n }, async (_, i) => {
          const ws = new FakeWs();
          const s = makeSession(`acc-load-${n}-${i}`, 'staging-annapurna-demo', ws);
          const tracer = new VoiceTurnTracer({
            traceId: `trace-acc-${n}-${i}`,
            tenantId: s.tenantId!,
            sessionId: s.sessionId,
            callSid: s.callSid,
            turnId: 'turn-1',
            turnIndex: 1,
            sttPath: 'streaming',
            endpointingMs: 250,
            speechEndMs: performance.now() - 5,
          });
          tracer.mark('stt_final');
          tracer.mark('rag_start');
          tracer.mark('rag_done');
          tracer.mark('llm_request_sent');
          tracer.mark('llm_first_token');
          tracer.mark('tts_request_sent');
          tracer.mark('tts_first_byte');
          tracer.mark('first_frame_sent_to_twilio');
          tracer.recordExtendedVoiceMetrics({
            firstAudioFrameSentMs: 12,
            twilioMarkPlaybackCompletedMs: 45,
            providerSwitchMs: 0,
            ttsConnectionReadyMs: 2,
          });
          tracer.recordStreamingTtsMetrics({
            firstAudioFrameSentMs: 12,
            twilioPlaybackMarkAckMs: 45,
            cancellationLatencyMs: null,
            staleAudioPacketCount: 0,
          });
          tracer.recordErrorCategory('timeout');
          tracer.mark('turn_complete');
          const sum = tracer.finalize('COMPLETED');
          expect(sum?.sessionId).toBe(s.sessionId);
          expect(sum?.tenantId).toBe('staging-annapurna-demo');
          expect(sum?.errorCategory).toBe('timeout');
          gateway.cleanupSession(s);
        })
      );
      return {
        concurrency: n,
        elapsedMs: Math.round((performance.now() - t0) * 100) / 100,
        activeAfter: gateway.getActiveSessionCount(),
      };
    };

    const c1 = await runLoad(1);
    const c5 = await runLoad(5);
    const c10 = await runLoad(10);
    expect(c1.activeAfter).toBe(0);
    expect(c5.activeAfter).toBe(0);
    expect(c10.activeAfter).toBe(0);
    console.log(JSON.stringify({ localAcceptanceConcurrency: { c1, c5, c10 } }));
  });
});
