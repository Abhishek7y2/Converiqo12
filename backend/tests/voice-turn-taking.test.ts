import { describe, it, expect, vi, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import {
  TwilioStreamGateway,
  TwilioStreamSession,
  computeIncompleteUtteranceDelay,
  isBackchannelOnly,
  shouldTriggerBargeIn,
} from '../src/modules/voice/twilio-stream.gateway';

function createMockSession(overrides: Partial<TwilioStreamSession> = {}): TwilioStreamSession {
  return {
    sessionId: 'sess-test-1',
    state: 'LISTENING',
    streamSid: 'MZ123',
    callSid: 'CA123',
    tenantId: 'tenant-1',
    isAiSpeaking: false,
    isProcessingTurn: false,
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
    turnAbortController: null,
    bargeInFrames: 0,
    bargeInDetectedAt: null,
    callTraceId: 'trace-1',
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
    ...overrides,
  };
}

describe('Prompt 6: Turn-Taking, Barge-In, Endpointing & Silence Handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('drops Turn 1 frames after interrupt so Turn 2 receives zero frames from Turn 1', () => {
    const gw = new TwilioStreamGateway();
    const sentPayloads: string[] = [];
    const mockWs = {
      readyState: WebSocket.OPEN,
      send: (data: string) => sentPayloads.push(data),
    } as unknown as WebSocket;

    const abort1 = new AbortController();
    const session = createMockSession({
      isAiSpeaking: true,
      isProcessingTurn: true,
      activeTurnId: 'turn-1',
      activeGenerationId: 'gen-1',
      turnAbortController: abort1,
      pendingTranscriptBuffer: 'leftover',
      continuationExtensionCount: 1,
      continuationElapsedMs: 250,
    });

    // Interrupt Turn 1 -> resets state to LISTENING
    gw.resetTurnStateOnInterrupt(session);
    expect(abort1.signal.aborted).toBe(true);
    expect(session.state).toBe('LISTENING');
    expect(session.activeGenerationId).toBeNull();
    expect(session.pendingTranscriptBuffer).toBe('');
    expect(session.continuationExtensionCount).toBe(0);

    // Start Turn 2 with new generationId
    session.activeTurnId = 'turn-2';
    session.activeGenerationId = 'gen-2';
    session.isAiSpeaking = true;

    // Attempt to send stale Turn 1 audio frames ('gen-1') -> must send ZERO frames
    (gw as any).sendMulawFrames(mockWs, session, Buffer.alloc(320, 0x7f), 'gen-1', 'turn-1:gen-1:1');
    expect(sentPayloads.length).toBe(0);

    // Sending Turn 2 frames ('gen-2') succeeds
    (gw as any).sendMulawFrames(mockWs, session, Buffer.alloc(160, 0x7f), 'gen-2', 'turn-2:gen-2:1');
    expect(sentPayloads.length).toBeGreaterThan(0);
  });

  it('ignores short backchannels and requires >=10 frames + SpeechStarted or >=2 interim words for barge-in', () => {
    for (const word of ['haan', 'hmm', 'achha', 'ji', 'ok']) {
      expect(isBackchannelOnly(word, 400)).toBe(true);
      expect(
        shouldTriggerBargeIn({
          consecutiveFrames: 12,
          deepgramSpeechStarted: true,
          interimTranscript: word,
        })
      ).toBe(false);
    }

    // Backchannel >= 1000ms is NOT ignored
    expect(isBackchannelOnly('haan', 1200)).toBe(false);

    // Fewer than 10 consecutive frames never interrupts
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 9,
        deepgramSpeechStarted: true,
        interimTranscript: 'ruko ek minute',
      })
    ).toBe(false);

    // >= 10 frames without SpeechStarted and < 2 interim words does not interrupt
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 10,
        deepgramSpeechStarted: false,
        interimTranscript: 'hello',
      })
    ).toBe(false);

    // >= 10 frames AND >= 2 interim words DOES interrupt
    expect(
      shouldTriggerBargeIn({
        consecutiveFrames: 10,
        deepgramSpeechStarted: false,
        interimTranscript: 'ruko please',
      })
    ).toBe(true);
  });

  it('caps incomplete utterance continuation at 500ms total and at most 2 extensions per turn', () => {
    const ext1 = computeIncompleteUtteranceDelay({
      transcript: 'mera naam',
      speechFinal: false,
      extensionCount: 0,
      elapsedMs: 0,
    });
    expect(ext1).toEqual({ shouldExtend: true, delayMs: 250 });

    const ext2 = computeIncompleteUtteranceDelay({
      transcript: 'mera naam rahul aur',
      speechFinal: false,
      extensionCount: 1,
      elapsedMs: 250,
    });
    expect(ext2).toEqual({ shouldExtend: true, delayMs: 250 });

    // 3rd extension is capped even if utterance still looks incomplete
    const ext3 = computeIncompleteUtteranceDelay({
      transcript: 'mera naam rahul aur main',
      speechFinal: false,
      extensionCount: 2,
      elapsedMs: 500,
    });
    expect(ext3).toEqual({ shouldExtend: false, delayMs: 0 });
  });

  it('handles out-of-order and missing mark events without leaking unconfirmed or stale text', () => {
    const gw = new TwilioStreamGateway();
    const session = createMockSession({
      activeTurnId: 'turn-1',
      activeGenerationId: 'gen-1',
      isAiSpeaking: true,
    });

    session.spokenChunksByMark.set('turn-1:gen-1:1', 'Namaste');
    session.spokenChunksByMark.set('turn-1:gen-1:2', 'aap kaise hain');
    session.spokenChunksByMark.set('turn-1:gen-1:3', 'unheard future chunk');

    // Out-of-order marks: seq 2 arrives before seq 1; seq 3 never arrives (missing)
    expect(gw.recordMarkConfirmation(session, 'turn-1:gen-1:2')).toBe(true);
    expect(gw.recordMarkConfirmation(session, 'turn-1:gen-1:1')).toBe(true);
    // Stale mark from old generation is rejected
    expect(gw.recordMarkConfirmation(session, 'turn-1:gen-old:1')).toBe(false);

    const ordered = gw.getOrderedConfirmedText(session);
    expect(ordered).toBe('Namaste aap kaise hain');
    expect(ordered).not.toContain('unheard future chunk');

    // Missing all marks -> confirmed text is empty
    const noMarkSession = createMockSession({ activeGenerationId: 'gen-2' });
    noMarkSession.spokenChunksByMark.set('turn-2:gen-2:1', 'Never confirmed');
    expect(gw.getOrderedConfirmedText(noMarkSession)).toBe('');
  });

  it('prompts caller on first 7s silence and closes call politely on second silence', async () => {
    const gw = new TwilioStreamGateway();
    vi.spyOn(gw as any, 'synthesizeMulaw8k').mockResolvedValue(Buffer.alloc(160, 0x7f));
    const sendSpy = vi.fn();
    const closeSpy = vi.fn();
    const mockWs = {
      readyState: WebSocket.OPEN,
      send: sendSpy,
      close: closeSpy,
    } as unknown as WebSocket;

    const session = createMockSession();

    // First 7s silence -> short prompt, call stays open
    await gw.handleCallerSilenceTimeout(mockWs, session);
    expect(session.silencePromptCount).toBe(1);
    expect(closeSpy).not.toHaveBeenCalled();
    expect(sendSpy).toHaveBeenCalled();

    // Second 7s silence -> polite closing + end call
    await gw.handleCallerSilenceTimeout(mockWs, session);
    expect(session.silencePromptCount).toBe(2);
    expect(closeSpy).toHaveBeenCalledWith(1000, 'Caller silence timeout');
    expect(session.state).toBe('COMPLETED');
  });

  it('keeps isAiSpeaking=true across playback until matching Twilio mark arrives and suppresses echo chunks', async () => {
    const gw = new TwilioStreamGateway();
    vi.spyOn(gw as any, 'getCachedAgentConfig').mockResolvedValue(null);
    vi.spyOn(gw as any, 'synthesizeMulaw8k').mockResolvedValue(Buffer.alloc(3200, 0x10)); // 400ms audio
    const sent: any[] = [];
    const mockWs = {
      readyState: WebSocket.OPEN,
      send: (raw: string) => sent.push(JSON.parse(raw)),
    } as unknown as WebSocket;

    const session = createMockSession({ mulawChunks: [Buffer.alloc(160, 0x10)] });
    await (gw as any).playInitialGreeting(mockWs, session);

    // Must remain speaking until Twilio acknowledges playback mark
    expect(session.isAiSpeaking).toBe(true);
    expect(session.activePlaybackMarkId).toBeTruthy();

    const markMsg = sent.find((m) => m.event === 'mark');
    expect(markMsg?.mark?.name).toBe(session.activePlaybackMarkId);

    // Arrival of Twilio mark clears isAiSpeaking, sets cooldown, and discards echo chunks
    expect(gw.recordMarkConfirmation(session, markMsg.mark.name)).toBe(true);
    expect(session.isAiSpeaking).toBe(false);
    expect(session.mulawChunks.length).toBe(0);
    expect((session.playbackCooldownUntil || 0) > Date.now()).toBe(true);
    (gw as any).cleanupSession(session);
  });

  it('does not auto-schedule unsolicited silence prompts by default (wait for user response)', () => {
    const prev = process.env.VOICE_SILENCE_WATCHDOG_ENABLED;
    delete process.env.VOICE_SILENCE_WATCHDOG_ENABLED;

    const gw = new TwilioStreamGateway();
    const mockWs = { readyState: WebSocket.OPEN, send: vi.fn(), close: vi.fn() } as unknown as WebSocket;
    const session = createMockSession();

    (gw as any).scheduleCallerSilenceWatchdog(mockWs, session);
    expect(session.callerSilenceWatchdog).toBeNull();

    if (prev !== undefined) process.env.VOICE_SILENCE_WATCHDOG_ENABLED = prev;
  });
});
