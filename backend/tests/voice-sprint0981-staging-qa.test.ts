import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EventEmitter } from 'events';
import WebSocket from 'ws';
import { getVoiceQueuePrefix } from '../src/modules/voice/queues/voice-queues';
import {
  consumeAtomicToolIdempotencyKey,
  getVoiceEnvScope,
  resetToolIdempotencyForTest,
} from '../src/modules/voice/security/voice-security';
import {
  TwilioStreamGateway,
  TwilioStreamSession,
  computeIncompleteUtteranceDelay,
} from '../src/modules/voice/twilio-stream.gateway';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';
import { KnowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { KnowledgeService } from '../src/modules/knowledge/knowledge.service';
import { memoryVectorCache } from '../src/modules/knowledge/vector-store/memory-vector-cache';
import { voiceProviderRouter } from '../src/modules/voice/providers/adapters';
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

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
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
    greetingPlayed: true,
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

describe('Sprint 09.8.1 — Staging Readiness & Local Mocked Pipeline QA', () => {
  const origAppEnv = process.env.APP_ENV;
  let gateway: TwilioStreamGateway;

  beforeEach(() => {
    resetToolIdempotencyForTest();
    gateway = new TwilioStreamGateway();
  });

  afterEach(() => {
    process.env.APP_ENV = origAppEnv;
    vi.restoreAllMocks();
  });

  it('Phase 1 — Environment-isolated BullMQ prefix and atomic Redis/memory tool idempotency', async () => {
    process.env.APP_ENV = 'staging';
    expect(getVoiceEnvScope()).toBe('staging');
    expect(getVoiceQueuePrefix()).toBe('converiqo:staging');

    // Atomic Redis mock (simulating multi-instance NX semantics)
    const store = new Set<string>();
    const fakeRedis = {
      status: 'ready',
      set: vi.fn(async (key: string, _val: string, _px: string, _ttl: number, _nx: string) => {
        if (store.has(key)) return null;
        store.add(key);
        return 'OK';
      }),
    };
    vi.spyOn(redisCfg, 'getSharedRedisClient').mockResolvedValue(fakeRedis as never);

    const r1 = await consumeAtomicToolIdempotencyKey({
      tenantId: 'tenant-A',
      toolName: 'create_order',
      idempotencyKey: 'idem-001',
    });
    const r2 = await consumeAtomicToolIdempotencyKey({
      tenantId: 'tenant-A',
      toolName: 'create_order',
      idempotencyKey: 'idem-001',
    });
    const rOtherTenant = await consumeAtomicToolIdempotencyKey({
      tenantId: 'tenant-B',
      toolName: 'create_order',
      idempotencyKey: 'idem-001',
    });

    expect(r1).toEqual({ accepted: true, backend: 'redis' });
    expect(r2).toEqual({ accepted: false, backend: 'redis' });
    expect(rOtherTenant).toEqual({ accepted: true, backend: 'redis' });
  });

  it('Phase 3 — Mocked E2E pipeline: Orchestrator -> RAG -> Filler/TTS -> Twilio media frames + barge-in', async () => {
    vi.spyOn(memoryVectorCache, 'getSmallKbForCag').mockResolvedValue(null);
    const mockKb = {
      searchKnowledge: vi.fn().mockResolvedValue({
        results: [
          {
            chunkId: 'chk-1',
            documentId: 'doc-1',
            fileName: 'annapurna_veg_menu.pdf',
            category: 'Customer Menu',
            content: 'Veg Thali ₹190, Paneer Tikka ₹220, Punjabi Samosa ₹40.',
            denseSimilarity: 0.81,
            rrfScore: 0.035,
          },
          {
            chunkId: 'chk-int',
            documentId: 'doc-int',
            fileName: 'internal_bill_order_api.md',
            category: 'Internal API',
            metadata: { audience: 'internal' },
            content: 'Bot: Bill API returns exact subtotal.',
            denseSimilarity: 0.79,
            rrfScore: 0.031,
          },
        ],
        retrievalStages: { embeddingMs: 2, vectorSearchMs: 3, rerankMs: 0 },
      }),
    } as unknown as KnowledgeService;

    const orch = new KnowledgeOrchestrator({ knowledge: mockKb });
    const ctx = await orch.prepareVoiceTurnContext(
      {
        tenantId: 'staging-annapurna-demo',
        channel: 'VOICE',
        query: 'Veg mein kya options hain?',
        history: [],
        agentName: 'Priya',
      },
      { ragTimeoutMs: 5000 }
    );

    expect(ctx.lowConfidence).toBe(false);
    expect(ctx.evidenceTexts).toHaveLength(1);
    expect(ctx.evidenceTexts[0]).toContain('Punjabi Samosa ₹40');

    // Incomplete utterance extends cleanly
    expect(
      computeIncompleteUtteranceDelay({
        transcript: 'Aapke paas veg mein kya-kya',
        speechFinal: true,
        extensionCount: 0,
        elapsedMs: 0,
      }).shouldExtend
    ).toBe(true);

    // Provider fallback remains operational
    vi.spyOn(voiceProviderRouter, 'getHealthSnapshot').mockReturnValue({
      generatedAt: new Date().toISOString(),
      providers: [
        { provider: 'groq', stage: 'llm', operational: true, circuitState: 'CLOSED', quotaPaused: false, consecutiveFailures: 0 },
        { provider: 'cartesia-sonic', stage: 'tts', operational: true, circuitState: 'CLOSED', quotaPaused: false, consecutiveFailures: 0 },
      ],
    } as ReturnType<typeof voiceProviderRouter.getHealthSnapshot>);
    expect(gateway.canUseStreamingPipeline(['groq'], ['cartesia-sonic'])).toBe(true);

    // Media frame emission + stale generation rejection
    const ws = new FakeWs();
    const session = makeSession('e2e-1', 'staging-annapurna-demo', ws);
    session.isAiSpeaking = true;
    session.activeGenerationId = 'gen-active';
    const gw = gateway as unknown as {
      sendMulawFrames: (
        ws: WebSocket,
        session: TwilioStreamSession,
        buf: Buffer,
        genId?: string,
        markId?: string
      ) => void;
    };
    gw.sendMulawFrames(ws as unknown as WebSocket, session, Buffer.alloc(320), 'gen-active', 'm1');
    expect(ws.frames.length).toBe(3); // 2 media frames + 1 mark frame

    gw.sendMulawFrames(ws as unknown as WebSocket, session, Buffer.alloc(160), 'gen-stale', 'm0');
    expect(session.staleAudioPacketCount).toBe(1);
  });

  it('Phase 4 & 5 — Controlled local mocked concurrency (1, 5, 10 sessions) with latency percentiles & cleanup', async () => {
    const runMockedBatch = async (concurrency: number) => {
      const turnLatencies: number[] = [];
      let droppedTurns = 0;
      let stalePackets = 0;

      await Promise.all(
        Array.from({ length: concurrency }, async (_, idx) => {
          const ws = new FakeWs();
          const tenantId = `tenant-conc-${idx % 3}`;
          const session = makeSession(`c${concurrency}-${idx}`, tenantId, ws);
          const tracer = new VoiceTurnTracer({
            traceId: `trace-${concurrency}-${idx}`,
            tenantId,
            sessionId: session.sessionId,
            callSid: session.callSid,
            turnId: 'turn-1',
            turnIndex: 1,
            sttPath: 'streaming',
            endpointingMs: 250,
            speechEndMs: performance.now() - 5,
          });
          const sm = new TurnFillerStateMachine(`gen-${idx}`);
          const t0 = performance.now();

          tracer.mark('stt_final');
          tracer.mark('rag_start');
          tracer.mark('rag_done');
          tracer.mark('llm_request_sent');
          tracer.mark('llm_first_token');
          sm.markMainResponseReady();
          await sm.waitForFillerBoundary();
          tracer.mark('tts_request_sent');
          tracer.mark('tts_first_byte');

          session.isAiSpeaking = true;
          session.activeGenerationId = `gen-${idx}`;
          const gw = gateway as unknown as {
            sendMulawFrames: (ws: WebSocket, s: TwilioStreamSession, b: Buffer, g?: string) => void;
          };
          gw.sendMulawFrames(ws as unknown as WebSocket, session, Buffer.alloc(160), `gen-${idx}`);
          tracer.mark('first_frame_sent_to_twilio');
          tracer.recordExtendedVoiceMetrics({
            ttsConnectionReadyMs: 1.5,
            firstAudioFrameSentMs: Math.round((performance.now() - t0) * 100) / 100,
            twilioMarkPlaybackCompletedMs: null,
          });
          sm.complete();
          tracer.mark('turn_complete');
          const summary = tracer.finalize('COMPLETED');
          turnLatencies.push(summary?.durationsMs.turnTotalMs ?? 0);
          droppedTurns += session.droppedTurnCount || 0;
          stalePackets += session.staleAudioPacketCount || 0;
          gateway.cleanupSession(session);
        })
      );

      const sorted = [...turnLatencies].sort((a, b) => a - b);
      return {
        concurrency,
        p50: percentile(sorted, 50),
        p95: percentile(sorted, 95),
        p99: percentile(sorted, 99),
        droppedTurns,
        stalePackets,
      };
    };

    const m1 = await runMockedBatch(1);
    const m5 = await runMockedBatch(5);
    const m10 = await runMockedBatch(10);

    expect(m1.droppedTurns).toBe(0);
    expect(m5.droppedTurns).toBe(0);
    expect(m10.droppedTurns).toBe(0);
    expect(m10.stalePackets).toBe(0);
    expect(m10.p99).toBeLessThan(200);
    console.log(JSON.stringify({ mockedLocalConcurrencyMetrics: { m1, m5, m10 } }));
  });
});
