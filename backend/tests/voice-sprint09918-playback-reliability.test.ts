import { describe, it, expect, vi } from 'vitest';
import WebSocket from 'ws';

vi.hoisted(async () => {
  const fs = await import('fs');
  const path = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = path.resolve(process.cwd(), '.env.staging');
  if (fs.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
});

import {
  twilioStreamGateway,
  type TwilioStreamSession,
} from '../src/modules/voice/twilio-stream.gateway';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';

function createTestSession(overrides: Partial<TwilioStreamSession> = {}): TwilioStreamSession {
  return {
    sessionId: 'sess-s09918',
    state: 'GENERATING_RESPONSE',
    streamSid: 'MZ1234567890',
    callSid: 'CA1234567890',
    tenantId: 'tenant-test-01',
    isAiSpeaking: false,
    isProcessingTurn: true,
    activeTurnId: 'turn-1',
    activeGenerationId: 'gen-1',
    spokenChunksByMark: new Map(),
    confirmedSpokenText: [],
    deepgramWs: null,
    mulawChunks: [],
    silenceTimer: null,
    pendingContinuationTimer: null,
    pendingTranscriptBuffer: '',
    history: [],
    turnAbortController: new AbortController(),
    bargeInFrames: 0,
    bargeInDetectedAt: null,
    callTraceId: 'trace-s09918',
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
    queuedPlaybackBytes: 0,
    activePlaybackMarkId: null,
    fillerOnlyPlaying: false,
    isGeneratingResponse: true,
    playbackMarks: new Map(),
    turnCount: 1,
    lastVoicedFrameAt: null,
    streamStartedMonotonic: performance.now(),
    ...overrides,
  };
}

function createMockWs(open = true) {
  const sent: any[] = [];
  const ws: any = {
    readyState: open ? WebSocket.OPEN : WebSocket.CLOSED,
    send: vi.fn((payload: string) => {
      sent.push(JSON.parse(payload));
    }),
    close: vi.fn(() => {
      ws.readyState = WebSocket.CLOSED;
    }),
    sent,
  };
  return ws;
}

describe('Sprint 09.9.18 — Generation-Scoped Twilio Playback Reliability', () => {
  it('1. Filler mark arrives before main response without cancelling active generation', () => {
    const ws = createMockWs();
    const fillerSm = new TurnFillerStateMachine('gen-1');
    const session = createTestSession({ fillerCoordinator: fillerSm });
    const fillerBuf = Buffer.alloc(320, 0x7f);
    const fillerMark = 'filler:gen-1';
    fillerSm.startFiller(40, fillerMark);
    session.fillerOnlyPlaying = true;

    const fillerSend = (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      fillerBuf,
      'gen-1',
      fillerMark,
      undefined,
      { kind: 'filler' }
    );
    expect(fillerSend.bytesSent).toBe(320);
    expect(fillerSend.markSent).toBe(true);
    expect(session.playbackMarks?.get(fillerMark)?.kind).toBe('filler');

    const acked = twilioStreamGateway.recordMarkConfirmation(session, fillerMark);
    expect(acked).toBe(true);
    expect(session.isGeneratingResponse).toBe(true);
    expect(session.activeGenerationId).toBe('gen-1');

    // Main response arrives after filler ack and must still send all frames
    const mainBuf = Buffer.alloc(480, 0x55);
    const mainSend = (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      mainBuf,
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );
    expect(mainSend.bytesSent).toBe(480);
    expect(mainSend.markSent).toBe(true);
  });

  it('2. Filler mark arriving while main generation is active does not clear isAiSpeaking or queued bytes', () => {
    const ws = createMockWs();
    const fillerSm = new TurnFillerStateMachine('gen-1');
    const session = createTestSession({ fillerCoordinator: fillerSm, isGeneratingResponse: true });
    fillerSm.startFiller(100, 'filler:gen-1');
    session.fillerOnlyPlaying = true;

    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x7f),
      'gen-1',
      'filler:gen-1',
      undefined,
      { kind: 'filler' }
    );
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x33),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );

    expect(twilioStreamGateway.recordMarkConfirmation(session, 'filler:gen-1')).toBe(true);
    expect(session.isAiSpeaking).toBe(true);
    expect(session.queuedPlaybackBytes).toBe(640);
    expect(session.playbackMarks?.has('turn-1:gen-1:1')).toBe(true);
  });

  it('3. Main clause arriving 1200ms after filler starts still transmits when isAiSpeaking was cleared', () => {
    const ws = createMockWs();
    const session = createTestSession({
      isAiSpeaking: false, // Simulates prior filler completion
      isGeneratingResponse: true,
    });
    const mainBuf = Buffer.alloc(640, 0x22);
    const res = (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      mainBuf,
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );
    expect(res.bytesSent).toBe(640);
    expect(res.markSent).toBe(true);
    expect(session.isAiSpeaking).toBe(true);
    expect(ws.sent.filter((m: any) => m.event === 'media')).toHaveLength(4);
  });

  it('4. Multiple main clauses are sent in order and acknowledged into ordered confirmedSpokenText', () => {
    const ws = createMockWs();
    const session = createTestSession({ isGeneratingResponse: true });
    const clauses = [
      { mark: 'turn-1:gen-1:1', text: 'Chicken thali ka price', idx: 1 },
      { mark: 'turn-1:gen-1:2', text: 'do sau pachaas rupaye hai.', idx: 2 },
    ];
    for (const c of clauses) {
      session.spokenChunksByMark.set(c.mark, c.text);
      const res = (twilioStreamGateway as any).sendMulawFrames(
        ws,
        session,
        Buffer.alloc(320, 0x44),
        'gen-1',
        c.mark,
        undefined,
        { kind: 'main', clauseIndex: c.idx }
      );
      expect(res.bytesSent).toBe(320);
      expect(res.markSent).toBe(true);
    }

    session.isGeneratingResponse = false;
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:1')).toBe(true);
    expect(session.isAiSpeaking).toBe(true); // Clause 2 still pending
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:2')).toBe(true);
    expect(session.isAiSpeaking).toBe(false); // All main marks resolved
    expect(twilioStreamGateway.getOrderedConfirmedText(session)).toBe(
      'Chicken thali ka price do sau pachaas rupaye hai.'
    );
  });

  it('5. Main generation remains valid after filler completion via finishAiPlayback guard', () => {
    const session = createTestSession({
      isAiSpeaking: true,
      fillerOnlyPlaying: true,
      isGeneratingResponse: true,
      queuedPlaybackBytes: 320,
    });
    (twilioStreamGateway as any).finishAiPlayback(session);
    expect(session.fillerOnlyPlaying).toBe(false);
    expect(session.isAiSpeaking).toBe(true);
    expect(session.queuedPlaybackBytes).toBe(320);
  });

  it('6. Barge-in clears pending main marks and removes unplayed spoken chunks', () => {
    const ws = createMockWs();
    const session = createTestSession({ isGeneratingResponse: true });
    session.spokenChunksByMark.set('turn-1:gen-1:1', 'Unheard main clause');
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x11),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );

    twilioStreamGateway.resetTurnStateOnInterrupt(session);
    expect(session.playbackMarks?.get('turn-1:gen-1:1')?.status).toBe('cleared');
    expect(session.spokenChunksByMark.has('turn-1:gen-1:1')).toBe(false);
    expect(session.isGeneratingResponse).toBe(false);
    expect(session.isAiSpeaking).toBe(false);
  });

  it('7. Twilio returning late marks after clear treats them as cleared, not played', () => {
    const ws = createMockWs();
    const session = createTestSession({ isGeneratingResponse: true });
    session.spokenChunksByMark.set('turn-1:gen-1:1', 'Cleared clause text');
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x11),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );

    twilioStreamGateway.resetTurnStateOnInterrupt(session);
    const lateAck = twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:1');
    expect(lateAck).toBe(false);
    expect(session.confirmedSpokenText).toHaveLength(0);
    expect(session.playbackMarks?.has('turn-1:gen-1:1')).toBe(false);
  });

  it('8. Stale generation sends zero frames and records zero marks', () => {
    const ws = createMockWs();
    const session = createTestSession({ activeGenerationId: 'gen-2' });
    const res = (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(480, 0x55),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );
    expect(res.bytesSent).toBe(0);
    expect(res.markSent).toBe(false);
    expect(ws.sent).toHaveLength(0);
    expect(session.staleAudioPacketCount).toBe(1);
    expect(session.playbackMarks?.size).toBe(0);
  });

  it('9. Partial and zero frame transmission update queuedPlaybackBytes accurately without orphan marks', () => {
    // Case A: Partial send (WS closes after 2 frames = 320 bytes out of 640 bytes)
    const partialWs: any = {
      readyState: WebSocket.OPEN,
      calls: 0,
      send: vi.fn(() => {
        partialWs.calls += 1;
        if (partialWs.calls === 2) {
          partialWs.readyState = WebSocket.CLOSED;
        }
      }),
    };
    const partialSession = createTestSession();
    const partialRes = (twilioStreamGateway as any).sendMulawFrames(
      partialWs,
      partialSession,
      Buffer.alloc(640, 0x44),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );
    expect(partialRes.bytesSent).toBe(320);
    expect(partialRes.markSent).toBe(false);
    expect(partialSession.queuedPlaybackBytes).toBe(320);
    expect(partialSession.playbackMarks?.size).toBe(0);

    // Case B: Zero frame send (closed WS)
    const closedWs = createMockWs(false);
    const zeroSession = createTestSession();
    const zeroRes = (twilioStreamGateway as any).sendMulawFrames(
      closedWs,
      zeroSession,
      Buffer.alloc(320, 0x44),
      'gen-1',
      'turn-1:gen-1:2',
      undefined,
      { kind: 'main', clauseIndex: 2 }
    );
    expect(zeroRes.bytesSent).toBe(0);
    expect(zeroRes.markSent).toBe(false);
    expect(zeroSession.queuedPlaybackBytes).toBe(0);
    expect(zeroSession.playbackMarks?.size).toBe(0);
  });

  it('10. Disconnect cleanup clears the playback registry and spokenChunksByMark', () => {
    const ws = createMockWs();
    const session = createTestSession({ isGeneratingResponse: true });
    session.spokenChunksByMark.set('turn-1:gen-1:1', 'Pending clause');
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x44),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );
    expect(session.playbackMarks?.size).toBe(1);

    (twilioStreamGateway as any).cleanupSession(session);
    expect(session.playbackMarks?.size).toBe(0);
    expect(session.spokenChunksByMark.size).toBe(0);
    expect(session.isGeneratingResponse).toBe(false);
    expect(session.activeGenerationId).toBeNull();
  });
});
