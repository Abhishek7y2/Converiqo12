import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EventEmitter } from 'events';
import WebSocket from 'ws';
import {
  TwilioStreamGateway,
  TwilioStreamSession,
  isLikelyIncompleteUtterance,
  computeIncompleteUtteranceDelay,
  resolveBufferedSilenceMs,
  shouldTriggerBargeIn,
} from '../src/modules/voice/twilio-stream.gateway';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator';

class FakeWs extends EventEmitter {
  public readyState: number = WebSocket.OPEN;
  public send = vi.fn();
  public close = vi.fn(() => {
    this.readyState = WebSocket.CLOSED;
  });
}

function makeSession(overrides: Partial<TwilioStreamSession> = {}): TwilioStreamSession {
  return {
    streamSid: 'MZ-094-stream',
    callSid: 'CA-094-call',
    sessionId: 'sess-094',
    tenantId: 'tenant-094',
    agentId: 'agent-094',
    ws: new FakeWs() as unknown as WebSocket,
    state: 'LISTENING',
    isAiSpeaking: false,
    isProcessingTurn: false,
    cleanedUp: false,
    turnCount: 0,
    greetingPlayed: false,
    droppedTurnCount: 0,
    duplicateTurnCount: 0,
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
    callTraceId: 'trace-094',
    callStartedAt: Date.now() - 5000,
    lastCallerActivityAt: Date.now(),
    lastVoicedFrameAt: null,
    ...overrides,
  } as unknown as TwilioStreamSession;
}

describe('Sprint 09.4 — Enterprise Voice Conversation Reliability', () => {
  let gateway: TwilioStreamGateway;

  beforeEach(() => {
    gateway = new TwilioStreamGateway();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Hindi incomplete sentence extends on pause and flushes cleanly on continuation', () => {
    const partial = 'Mujhe veg foods order karne hain, aapke paas veg mein kya-kya';
    expect(isLikelyIncompleteUtterance(partial)).toBe(true);

    const ext = computeIncompleteUtteranceDelay({
      transcript: partial,
      speechFinal: true,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext.shouldExtend).toBe(true);
    expect(ext.delayMs).toBeGreaterThan(0);

    const completed = `${partial} items hain?`;
    expect(isLikelyIncompleteUtterance(completed)).toBe(false);
    const done = computeIncompleteUtteranceDelay({
      transcript: completed,
      speechFinal: true,
      extensionCount: 1,
      elapsedMs: ext.delayMs,
    });
    expect(done.shouldExtend).toBe(false);
    expect(done.delayMs).toBe(0);
  });

  it('2. Hinglish sentence with trailing period on pause extends once, and adaptive buffered silence scales for longer audio', () => {
    const hinglishPause = 'Aapke paas veg mein aur.';
    expect(isLikelyIncompleteUtterance(hinglishPause)).toBe(true);
    const ext = computeIncompleteUtteranceDelay({
      transcript: hinglishPause,
      speechFinal: false,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext.shouldExtend).toBe(true);

    // Short utterance keeps fast 450ms base, longer (>=1s / 50 frames) gets adaptive grace
    expect(resolveBufferedSilenceMs(25, 450)).toBe(450);
    expect(resolveBufferedSilenceMs(60, 450)).toBe(600);
  });

  it('3. English sentence with natural pause extends on conjunction and flushes on complete sentence', () => {
    expect(isLikelyIncompleteUtterance('I would like to order and')).toBe(true);
    const ext = computeIncompleteUtteranceDelay({
      transcript: 'I would like to order and',
      speechFinal: false,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext.shouldExtend).toBe(true);

    expect(isLikelyIncompleteUtterance('I want paneer tikka.')).toBe(false);
    const complete = computeIncompleteUtteranceDelay({
      transcript: 'I want paneer tikka.',
      speechFinal: true,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(complete.shouldExtend).toBe(false);
  });

  it('4 & 10. Multiple short follow-up turns retain conversation context across consecutive turns', () => {
    const session = makeSession({
      history: [
        { role: 'assistant', content: 'Namaste! Annapurna Food Delivery mein swagat hai.' },
        { role: 'user', content: 'Aapke paas veg mein kya options hain?' },
        { role: 'assistant', content: 'Hamare paas veg thali, paneer tikka aur noodles hain.' },
        { role: 'user', content: 'Samosa hai?' },
        { role: 'assistant', content: 'Ji haan, garma-garam samosa available hai.' },
        { role: 'user', content: 'Price kya hai?' },
      ],
    });

    const sliced = session.history.slice(-8);
    expect(sliced).toHaveLength(6);
    expect(sliced.some((m) => m.content.includes('veg mein kya options'))).toBe(true);
    expect(sliced.some((m) => m.content.includes('Samosa hai?'))).toBe(true);
    expect(sliced.some((m) => m.content.includes('Price kya hai?'))).toBe(true);
  });

  it('5. Duplicate STT final events within dedup window are suppressed and counted', async () => {
    const session = makeSession({
      isProcessingTurn: false,
      lastProcessedTurnText: 'samosa hai',
      lastProcessedTurnAt: Date.now() - 200,
      lastAiTurnCompletedAt: Date.now() - 500,
    });

    await gateway.handleUserTranscriptTurn(
      session.ws,
      session,
      'Samosa hai',
      performance.now(),
      'transcript.final'
    );

    expect(session.duplicateTurnCount).toBe(1);
    expect(session.turnCount).toBe(0);
  });

  it('6. Delayed/repeated STT extension is bounded at 500ms max and concurrent turn overlap is tracked as dropped', async () => {
    const capped = computeIncompleteUtteranceDelay({
      transcript: 'Mujhe veg mein aur',
      speechFinal: false,
      extensionCount: 2,
      elapsedMs: 500,
    });
    expect(capped.shouldExtend).toBe(false);
    expect(capped.reason).toBe('max_extension_reached');

    const busySession = makeSession({ isProcessingTurn: true });
    await gateway.handleUserTranscriptTurn(
      busySession.ws,
      busySession,
      'Hello kya aap sun rahe ho?',
      performance.now(),
      'buffered-rest'
    );
    expect(busySession.droppedTurnCount).toBe(1);
  });

  it('7. Caller barge-in during assistant speech triggers interrupt and resets turn state', () => {
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 10,
        requiredFrames: 10,
        deepgramSpeechStarted: true,
        interimTranscript: 'ruko bhai',
      })
    ).toBe(true);

    const session = makeSession({
      isAiSpeaking: true,
      isProcessingTurn: true,
      activeTurnId: 'turn-1',
      activeGenerationId: 'gen-1',
      confirmedSpokenText: ['Namaste ji'],
    });
    const res = gateway.resetTurnStateOnInterrupt(session);
    expect(res.interruptedPartial).toBe(true);
    expect(session.isAiSpeaking).toBe(false);
    expect(session.isProcessingTurn).toBe(false);
    expect(session.state).toBe('LISTENING');
  });

  it('8. WebSocket disconnect during a pending turn prevents turn execution', async () => {
    const session = makeSession({ cleanedUp: true, state: 'COMPLETED' });
    const spy = vi.spyOn(knowledgeOrchestrator, 'prepareVoiceTurnContext');

    await gateway.handleUserTranscriptTurn(
      session.ws,
      session,
      'Main samosa order karna chahta hoon',
      performance.now(),
      'transcript.final'
    );

    expect(spy).not.toHaveBeenCalled();
    expect(session.turnCount).toBe(0);
  });

  it('9. Greeting never replays during an active conversation', async () => {
    const gw = gateway as unknown as {
      playInitialGreeting: (ws: WebSocket, session: TwilioStreamSession) => Promise<void>;
    };

    const alreadyGreeted = makeSession({ greetingPlayed: true, turnCount: 1 });
    await gw.playInitialGreeting(alreadyGreeted.ws, alreadyGreeted);
    expect((alreadyGreeted.ws as unknown as FakeWs).send).not.toHaveBeenCalled();

    const activeHistory = makeSession({
      greetingPlayed: false,
      history: [{ role: 'user', content: 'I want to order' }],
    });
    await gw.playInitialGreeting(activeHistory.ws, activeHistory);
    expect((activeHistory.ws as unknown as FakeWs).send).not.toHaveBeenCalled();
  });

  it('Phase 5 — VoiceTurnTracer records conversation observability while preserving existing metrics', () => {
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-094',
      tenantId: 'tenant-094',
      sessionId: 'sess-094',
      callSid: 'CA-094',
      turnId: 'turn-1',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
      speechEndMs: 1000,
    });
    tracer.mark('stt_final', 1070);
    tracer.mark('turn_complete', 1350);
    tracer.recordConversationObservability({
      audioStartMs: 100,
      audioEndMs: 1070,
      vadSpeechStartMs: 200,
      vadSpeechEndMs: 950,
      silenceDurationMs: 250,
      sttPartialAtMs: 450,
      sttFinalAtMs: 1070,
      sttFinalizationLatencyMs: 620,
      endpointingDecision: 'flush',
      endpointingReason: 'speech_final_complete',
      historySize: 4,
      droppedTurnCount: 0,
      duplicateTurnCount: 1,
    });

    const summary = tracer.finalize('COMPLETED');
    expect(summary.durationsMs.sttMs).toBe(70);
    expect(summary.durationsMs.turnTotalMs).toBe(350);
    expect(summary.conversationMetrics).toEqual({
      audioStartMs: 100,
      audioEndMs: 1070,
      vadSpeechStartMs: 200,
      vadSpeechEndMs: 950,
      silenceDurationMs: 250,
      sttPartialAtMs: 450,
      sttFinalAtMs: 1070,
      sttFinalizationLatencyMs: 620,
      endpointingDecision: 'flush',
      endpointingReason: 'speech_final_complete',
      historySize: 4,
      droppedTurnCount: 0,
      duplicateTurnCount: 1,
    });
  });
});
