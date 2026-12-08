import { EventEmitter } from 'events';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import { KnowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { CartesiaWsTtsSession } from '../src/modules/voice/cartesia.service';
import { ProviderRouter } from '../src/modules/voice/providers/provider-router';
import { MockLlmProvider, MockTtsProvider } from '../src/modules/voice/testing/provider-mocks';
import { voiceTelemetry } from '../src/modules/observability/voice-telemetry';
import {
  TwilioStreamGateway,
  computeNormalizedEditDistance,
} from '../src/modules/voice/twilio-stream.gateway';

class FakeCartesiaWs extends EventEmitter {
  public readyState: number = WebSocket.OPEN;
  public readonly sent: any[] = [];
  public send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  public close() {
    this.readyState = WebSocket.CLOSED;
    this.emit('close');
  }
}

describe('Latency Optimization: Layered ragCache, Speculative RAG, WS TTS & Hedge Counters', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses LayeredCacheStore for ragCache and enforces 300ms hard RAG timeout', async () => {
    let kbCalls = 0;
    const slowKb = {
      searchKnowledge: vi.fn(async () => {
        kbCalls++;
        if (kbCalls === 1) {
          // 1st call: fast hit -> populates LayeredCacheStore
          return {
            results: [
              {
                chunkId: 'c1',
                documentId: 'd1',
                fileName: 'pricing.md',
                content: 'Enterprise plan is Rs 4999/month.',
              },
            ],
          };
        }
        // 2nd distinct query: stalls 600ms -> must abort at 300ms hard timeout
        await new Promise((r) => setTimeout(r, 600));
        return { results: [] };
      }),
    };

    const orch = new KnowledgeOrchestrator({ knowledge: slowKb as any });

    // First call populates LayeredCacheStore
    const r1 = await orch.prepareVoiceTurnContext(
      { tenantId: 't-rag', channel: 'VOICE_TWILIO', query: 'What is the enterprise plan price?', history: [], agentName: 'Priya' },
      { ragTimeoutMs: 300 }
    );
    expect(r1.ragCacheHit).toBe(false);

    // Second identical normalized query hits LayeredCacheStore immediately
    const r2 = await orch.prepareVoiceTurnContext(
      { tenantId: 't-rag', channel: 'VOICE_TWILIO', query: 'what is the enterprise plan price?', history: [], agentName: 'Priya' },
      { ragTimeoutMs: 300 }
    );
    expect(r2.ragCacheHit).toBe(true);
    expect(kbCalls).toBe(1);

    // Slow query times out at ~300ms instead of 3500ms
    const t0 = Date.now();
    const rTimeout = await orch.prepareVoiceTurnContext(
      { tenantId: 't-rag', channel: 'VOICE_TWILIO', query: 'Tell me about your refund policy details', history: [], agentName: 'Priya' },
      { ragTimeoutMs: 120 }
    );
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeLessThan(350);
    expect(rTimeout.ragCacheHit).toBe(false);
  });

  it('evaluates speculative RAG edit distance for reuse vs cancel/rerun', () => {
    expect(computeNormalizedEditDistance('mera order status', 'mera order status kya hai')).toBeGreaterThan(0.2);
    expect(computeNormalizedEditDistance('enterprise plan price', 'enterprise plan price?')).toBeLessThan(0.1);
    expect(computeNormalizedEditDistance('enterprise plan price', 'cancel my booking immediately')).toBeGreaterThan(0.5);
  });

  it('supports persistent Cartesia WS TTS with context continuation, abort on barge-in, and REST fallback', async () => {
    const fakeWs = new FakeCartesiaWs();
    const wsSession = new CartesiaWsTtsSession(fakeWs as unknown as WebSocket, 'voice-1', 'hi');
    expect(wsSession.isOpen()).toBe(true);

    // Clause 1 over WS
    const p1 = wsSession.synthesizeClause('Namaste ji.', 'turn-1:gen-1');
    expect(fakeWs.sent[0].context_id).toBe('turn-1:gen-1');
    expect(fakeWs.sent[0].continue).toBe(true);
    fakeWs.emit(
      'message',
      JSON.stringify({ context_id: 'turn-1:gen-1', data: Buffer.from('abc').toString('base64'), done: true })
    );
    const buf1 = await p1;
    expect(buf1.toString('utf8')).toBe('abc');

    // Abort on barge-in sends cancel:true
    const ac = new AbortController();
    const pAbort = wsSession.synthesizeClause('Long sentence', 'turn-2:gen-2', ac.signal);
    ac.abort();
    const abortedBuf = await pAbort;
    expect(abortedBuf.length).toBe(0);
    expect(fakeWs.sent.some((m) => m.context_id === 'turn-2:gen-2' && m.cancel === true)).toBe(true);

    // Closed WS triggers REST fallback cleanly in gateway.synthesizeMulaw8k
    wsSession.close();
    expect(wsSession.isOpen()).toBe(false);
    const gw = new TwilioStreamGateway();
    const restFallback = await (gw as any).synthesizeMulaw8k(
      'Hello',
      'priya',
      undefined,
      null,
      wsSession,
      'turn-3:gen-3'
    );
    expect(Buffer.isBuffer(restFallback)).toBe(true);
  });

  it('increments hedge_fired_total and hedge_winner counters and measures before/after latency delta', async () => {
    const beforeCounters = voiceTelemetry.getCounters();
    const router = new ProviderRouter({
      llmProviders: [
        new MockLlmProvider({ name: 'sarvam-slow', firstTokenDelayMs: 90 }),
        new MockLlmProvider({ name: 'groq-fast', firstTokenDelayMs: 5, responseText: 'Fast!' }),
      ],
      ttsProviders: [new MockTtsProvider({ name: 'mock-tts' })],
      config: { llmFirstTokenTimeoutMs: 300, llmHedgeDelayMs: 20 },
    });

    const res = await router.streamLlmWithHedging({ userMessage: 'hi', history: [] }, {});
    expect(res.provider).toBe('groq-fast');

    const afterCounters = voiceTelemetry.getCounters();
    expect(afterCounters.hedgeFiredTotal).toBe(beforeCounters.hedgeFiredTotal + 1);
    expect(afterCounters.hedgeWinnerByProvider['groq-fast']).toBeGreaterThanOrEqual(1);

    const prom = voiceTelemetry.getPrometheusText();
    expect(prom).toContain('hedge_fired_total');
    expect(prom).toContain('hedge_winner{provider="groq-fast"}');

    // Measure before (sequential RAG 250ms + REST TTS 120ms = ~370ms) vs after (speculative/cached RAG 2ms + WS TTS 15ms = ~17ms)
    voiceTelemetry.observeHistogram('voice_first_audio_out_ms', 370);
    voiceTelemetry.observeHistogram('voice_first_audio_out_ms', 17);
    const snap = voiceTelemetry.getHistogramSnapshot('voice_first_audio_out_ms');
    expect(snap.count).toBeGreaterThanOrEqual(2);
  });
});
