import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EventEmitter } from 'events';
import WebSocket from 'ws';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';
import {
  TwilioStreamGateway,
  TwilioStreamSession,
} from '../src/modules/voice/twilio-stream.gateway';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';
import { voiceProviderRouter } from '../src/modules/voice/providers/adapters';

class FakeWs extends EventEmitter {
  public readyState: number;
  constructor(state: number = WebSocket.OPEN) {
    super();
    this.readyState = state;
  }
  public send = vi.fn();
  public close = vi.fn(() => {
    this.readyState = WebSocket.CLOSED;
  });
}

function makeSession(overrides: Partial<TwilioStreamSession> = {}): TwilioStreamSession {
  return {
    streamSid: 'MZ-096-stream',
    callSid: 'CA-096-call',
    sessionId: 'sess-096',
    tenantId: 'tenant-096',
    agentId: 'agent-096',
    ws: new FakeWs(WebSocket.OPEN) as unknown as WebSocket,
    state: 'PLAYING_AUDIO',
    isAiSpeaking: true,
    isProcessingTurn: true,
    cleanedUp: false,
    activeTurnId: 'turn-096',
    activeGenerationId: 'gen-096-new',
    confirmedSpokenText: [],
    spokenChunksByMark: new Map(),
    confirmedMarksBySeq: new Map(),
    queuedPlaybackBytes: 0,
    staleAudioPacketCount: 0,
    bargeInFrames: 0,
    bargeInDetectedAt: null,
    history: [],
    mulawChunks: [],
    recentSttAudioRing: [],
    turnCount: 1,
    callTraceId: 'trace-096',
    callStartedAt: Date.now(),
    lastCallerActivityAt: Date.now(),
    lastVoicedFrameAt: null,
    ...overrides,
  } as unknown as TwilioStreamSession;
}

describe('Sprint 09.6 — Enterprise Streaming TTS & Natural Conversation', () => {
  let gateway: TwilioStreamGateway;

  beforeEach(() => {
    gateway = new TwilioStreamGateway();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Fast response skips filler when main response is ready before filler starts', () => {
    const sm = new TurnFillerStateMachine('gen-fast', performance.now());
    sm.markMainResponseReady();
    expect(sm.getState()).toBe('MAIN_RESPONSE_READY');
    expect(sm.canStartFiller()).toBe(false);
    expect(sm.startFiller(800, 'filler:gen-fast')).toBe(false);
    expect(sm.getObservability().fillerPlaybackStartMs).toBeNull();
  });

  it('2 & 3. Slow response plays filler and completes cleanly before main response', async () => {
    const sm = new TurnFillerStateMachine('gen-slow', performance.now());
    sm.recordFillerDecision();
    expect(sm.canStartFiller()).toBe(true);
    expect(sm.startFiller(750, 'filler:gen-slow')).toBe(true);
    expect(sm.getState()).toBe('FILLER_PLAYING');

    sm.markFillerPlaybackComplete();
    sm.markMainResponseReady();
    await sm.waitForFillerBoundary();
    expect(sm.getState()).toBe('MAIN_RESPONSE_PLAYING');
    sm.complete();
    expect(sm.getState()).toBe('COMPLETED');
    expect(sm.getObservability().fillerPlaybackCompleteMs).not.toBeNull();
  });

  it('4. Main response ready while filler is playing waits for filler boundary without cutting mid-word', async () => {
    const sm = new TurnFillerStateMachine('gen-wait', performance.now());
    sm.startFiller(500, 'filler:gen-wait');
    sm.markMainResponseReady();
    expect(sm.getState()).toBe('FILLER_PLAYING');

    const ac = new AbortController();
    let resolved = false;
    const waitP = sm.waitForFillerBoundary(ac.signal, 2000).then(() => {
      resolved = true;
    });

    await new Promise((r) => setTimeout(r, 20));
    expect(resolved).toBe(false);

    // Simulate Twilio mark acknowledgement for filler completion
    sm.markFillerPlaybackComplete();
    await waitP;
    expect(resolved).toBe(true);
    expect(sm.getState()).toBe('MAIN_RESPONSE_PLAYING');
  });

  it('5. Caller barge-in during filler immediately cancels wait and records cancellation latency', async () => {
    const sm = new TurnFillerStateMachine('gen-barge-filler', performance.now());
    sm.startFiller(1500, 'filler:gen-barge-filler');
    const ac = new AbortController();
    const waitP = sm.waitForFillerBoundary(ac.signal, 2000);

    const tInterrupt = performance.now();
    sm.cancel(tInterrupt);
    ac.abort();
    await waitP;

    expect(sm.getState()).toBe('CANCELLED');
    expect(sm.getObservability().cancellationLatencyMs).not.toBeNull();
  });

  it('6. Caller barge-in during main TTS cancels fillerCoordinator and resets turn state', () => {
    const sm = new TurnFillerStateMachine('gen-main-barge', performance.now());
    sm.markMainResponseReady();
    const abortCtrl = new AbortController();
    const session = makeSession({
      activeGenerationId: 'gen-main-barge',
      fillerCoordinator: sm,
      turnAbortController: abortCtrl,
      bargeInDetectedAt: performance.now(),
      confirmedSpokenText: ['Veg thali uplabdh hai'],
    });

    const res = gateway.resetTurnStateOnInterrupt(session);
    expect(res.interruptedPartial).toBe(true);
    expect(sm.getState()).toBe('CANCELLED');
    expect(abortCtrl.signal.aborted).toBe(true);
    expect(session.isAiSpeaking).toBe(false);
    expect(session.activeGenerationId).toBeNull();
  });

  it('7 & 8. TTS provider failure and fallback keep streaming pipeline operational via Cartesia', () => {
    vi.spyOn(voiceProviderRouter, 'getHealthSnapshot').mockReturnValue({
      generatedAt: new Date().toISOString(),
      providers: [
        { provider: 'groq', stage: 'llm', operational: true, circuitState: 'CLOSED', quotaPaused: false, consecutiveFailures: 0 },
        { provider: 'sarvam', stage: 'tts', operational: false, circuitState: 'OPEN', quotaPaused: true, consecutiveFailures: 3 },
        { provider: 'cartesia-sonic', stage: 'tts', operational: true, circuitState: 'CLOSED', quotaPaused: false, consecutiveFailures: 0 },
      ],
    } as ReturnType<typeof voiceProviderRouter.getHealthSnapshot>);

    expect(gateway.canUseStreamingPipeline(['groq'], ['sarvam', 'cartesia-sonic'])).toBe(true);
  });

  it('9. WebSocket disconnect during playback stops frame transmission immediately', () => {
    const closedWs = new FakeWs(WebSocket.CLOSED);
    const session = makeSession({ ws: closedWs as unknown as WebSocket });
    const gw = gateway as unknown as {
      sendMulawFrames: (
        ws: WebSocket,
        session: TwilioStreamSession,
        buf: Buffer,
        genId?: string
      ) => void;
    };

    gw.sendMulawFrames(closedWs as unknown as WebSocket, session, Buffer.alloc(640), 'gen-096-new');
    expect(closedWs.send).not.toHaveBeenCalled();
  });

  it('10. Stale callback after cancellation rejects audio frames and ignores late marks', () => {
    const ws = new FakeWs(WebSocket.OPEN);
    const session = makeSession({
      ws: ws as unknown as WebSocket,
      activeGenerationId: 'gen-current',
    });
    const gw = gateway as unknown as {
      sendMulawFrames: (
        ws: WebSocket,
        session: TwilioStreamSession,
        buf: Buffer,
        genId?: string
      ) => void;
    };

    gw.sendMulawFrames(ws as unknown as WebSocket, session, Buffer.alloc(320), 'gen-stale-old');
    expect(ws.send).not.toHaveBeenCalled();
    expect(session.staleAudioPacketCount).toBe(1);

    const markAccepted = gateway.recordMarkConfirmation(session, 'chunk:gen-stale-old:1');
    expect(markAccepted).toBe(false);
  });

  it('11. Two concurrent voice sessions maintain isolated filler state machines', async () => {
    const sm1 = new TurnFillerStateMachine('gen-s1', performance.now());
    const sm2 = new TurnFillerStateMachine('gen-s2', performance.now());

    sm1.startFiller(600, 'filler:gen-s1');
    sm2.markMainResponseReady();

    expect(sm1.getState()).toBe('FILLER_PLAYING');
    expect(sm2.getState()).toBe('MAIN_RESPONSE_READY');

    sm1.cancel(performance.now());
    expect(sm1.getState()).toBe('CANCELLED');
    expect(sm2.getState()).toBe('MAIN_RESPONSE_READY');
  });

  it('12 & Phase 5. Orders out-of-order audio marks by sequence and records streamingTtsMetrics', () => {
    const session = makeSession({ activeGenerationId: 'gen-seq' });
    session.spokenChunksByMark.set('chunk:gen-seq:2', 'aur Samosa ₹40 ka hai.');
    session.spokenChunksByMark.set('chunk:gen-seq:1', 'Paneer Tikka ₹220');

    expect(gateway.recordMarkConfirmation(session, 'chunk:gen-seq:2')).toBe(true);
    expect(gateway.recordMarkConfirmation(session, 'chunk:gen-seq:1')).toBe(true);
    expect(gateway.getOrderedConfirmedText(session)).toBe('Paneer Tikka ₹220 aur Samosa ₹40 ka hai.');

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-096',
      tenantId: 'tenant-096',
      sessionId: 'sess-096',
      callSid: 'CA-096',
      turnId: 'turn-096',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
      speechEndMs: 1000,
    });
    tracer.recordStreamingTtsMetrics({
      fillerDecisionMs: 700,
      fillerFirstAudioMs: 710,
      fillerPlaybackStartMs: 710,
      fillerPlaybackCompleteMs: 1200,
      mainResponseReadyMs: 950,
      mainTtsFirstByteMs: 120,
      firstAudioFrameSentMs: 1205,
      twilioPlaybackMarkAckMs: 1800,
      cancellationLatencyMs: null,
      staleAudioPacketCount: 0,
    });

    const summary = tracer.finalize('COMPLETED');
    expect(summary.streamingTtsMetrics).toEqual({
      fillerDecisionMs: 700,
      fillerFirstAudioMs: 710,
      fillerPlaybackStartMs: 710,
      fillerPlaybackCompleteMs: 1200,
      mainResponseReadyMs: 950,
      mainTtsFirstByteMs: 120,
      firstAudioFrameSentMs: 1205,
      twilioPlaybackMarkAckMs: 1800,
      cancellationLatencyMs: null,
      staleAudioPacketCount: 0,
    });
  });
});
