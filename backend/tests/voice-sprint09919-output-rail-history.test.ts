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
import { sanitizeTtsOutputOrFallback } from '../src/modules/ai-orchestrator/citation-validator';

function createSession(overrides: Partial<TwilioStreamSession> = {}): TwilioStreamSession {
  return {
    sessionId: 'sess-s09919',
    state: 'GENERATING_RESPONSE',
    streamSid: 'MZ9919',
    callSid: 'CA9919',
    tenantId: 'tenant-test-01',
    isAiSpeaking: true,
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
    callTraceId: 'trace-s09919',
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
    pendingHistoryTurn: null,
    turnCount: 1,
    lastVoicedFrameAt: null,
    streamStartedMonotonic: performance.now(),
    ...overrides,
  };
}

function createMockWs() {
  const sent: any[] = [];
  return {
    readyState: WebSocket.OPEN,
    send: vi.fn((payload: string) => sent.push(JSON.parse(payload))),
    sent,
  } as any;
}

describe('Sprint 09.9.19 — Output Rail, Fallback Deduplication & Conversation History', () => {
  it('1. Two blocked streamed clauses produce zero generic fallback repetitions while non-streaming preserves fallback', () => {
    const c1 = twilioStreamGateway.sanitizeStreamedTtsClause('Item SKU-9999-AB hai', {
      preferredLanguage: 'hindi',
      evidenceTexts: ['Menu item'],
    });
    const c2 = twilioStreamGateway.sanitizeStreamedTtsClause('Price ₹8888 hai', {
      preferredLanguage: 'hindi',
      evidenceTexts: ['Chicken Thali'],
    });

    expect(c1.blocked).toBe(true);
    expect(c1.text).toBe('');
    expect(c2.blocked).toBe(true);
    expect(c2.text).toBe('');

    // Non-streaming default behavior remains intact
    const nonStreamingFallback = sanitizeTtsOutputOrFallback('SKU-9999-AB', 'hindi', 'hindi');
    expect(nonStreamingFallback).toContain('madad ke liye taiyaar hoon');
  });

  it('2. Valid clause followed by blocked clause preserves valid response without duplicate fallback', () => {
    const valid = twilioStreamGateway.sanitizeStreamedTtsClause(
      'Chicken thali mein chicken curry, rice aur roti milti hai.',
      { preferredLanguage: 'hindi', evidenceTexts: ['Chicken thali includes chicken curry, rice, roti'] }
    );
    const blocked = twilioStreamGateway.sanitizeStreamedTtsClause('Code ABC-1234-XYZ', {
      preferredLanguage: 'hindi',
      evidenceTexts: ['Chicken thali'],
    });

    expect(valid.blocked).toBe(false);
    expect(valid.text).toContain('Chicken thali');
    expect(blocked.blocked).toBe(true);
    expect(blocked.text).toBe('');
  });

  it('3. Recovery retains active order context instead of generic welcome reset', () => {
    const session = createSession({
      history: [{ role: 'user', content: 'Mujhe chicken thali ka price batayein.' }],
    });
    const recoveryHindi = twilioStreamGateway.buildContextPreservingRecovery(session, {
      preferredLanguage: 'hindi',
    });
    expect(recoveryHindi.toLowerCase()).toContain('chicken thali');
    expect(recoveryHindi).not.toContain('main aapki madad ke liye taiyaar hoon');

    const recoveryWithExplicitItem = twilioStreamGateway.buildContextPreservingRecovery(
      createSession(),
      { preferredLanguage: 'english', activeItems: ['Veg Biryani'] }
    );
    expect(recoveryWithExplicitItem).toContain('Veg Biryani');
  });

  it('4. Partial playback commits only acknowledged clauses and updates history asynchronously on mark ack', () => {
    const ws = createMockWs();
    const session = createSession({ isGeneratingResponse: false });
    session.spokenChunksByMark.set('turn-1:gen-1:1', 'Chicken thali available hai.');
    session.spokenChunksByMark.set('turn-1:gen-1:2', 'Iska price 250 rupaye hai.');

    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x44),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x44),
      'gen-1',
      'turn-1:gen-1:2',
      undefined,
      { kind: 'main', clauseIndex: 2 }
    );

    // Before marks return, finalizeTurnHistory marks playback pending rather than fabricating unplayed text
    twilioStreamGateway.finalizeTurnHistory(session, {
      generationId: 'gen-1',
      userTranscript: 'Chicken thali ka price kya hai?',
      aborted: false,
      hadSentAudio: true,
    });
    expect(session.history[1].content).toBe('[playback_pending]');

    // Clause 1 acknowledged by Twilio -> history updates to Clause 1 only
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:1')).toBe(true);
    expect(session.history[1].content).toBe('Chicken thali available hai.');
    expect(session.history[1].content).not.toContain('250 rupaye');
  });

  it('5. Twilio clear excludes pending/unheard clauses from confirmed history and ignores late marks', () => {
    const ws = createMockWs();
    const session = createSession({ isGeneratingResponse: false });
    session.spokenChunksByMark.set('turn-1:gen-1:1', 'Played clause.');
    session.spokenChunksByMark.set('turn-1:gen-1:2', 'Unheard cleared clause.');

    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x44),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(320, 0x44),
      'gen-1',
      'turn-1:gen-1:2',
      undefined,
      { kind: 'main', clauseIndex: 2 }
    );

    // Clause 1 played, then caller barges in before Clause 2
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:1')).toBe(true);
    const interrupted = twilioStreamGateway.resetTurnStateOnInterrupt(session);
    expect(interrupted.interruptedPartialText).toBe('Played clause.');

    // Late mark arrives for cleared Clause 2 -> must be ignored
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:2')).toBe(false);
    expect(twilioStreamGateway.getOrderedConfirmedText(session)).not.toContain('Unheard cleared clause');
  });

  it('6. Late duplicate marks do not duplicate confirmed text', () => {
    const ws = createMockWs();
    const session = createSession({ isGeneratingResponse: false });
    session.spokenChunksByMark.set('turn-1:gen-1:1', 'Namaste ji.');
    (twilioStreamGateway as any).sendMulawFrames(
      ws,
      session,
      Buffer.alloc(160, 0x44),
      'gen-1',
      'turn-1:gen-1:1',
      undefined,
      { kind: 'main', clauseIndex: 1 }
    );

    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:1')).toBe(true);
    expect(twilioStreamGateway.recordMarkConfirmation(session, 'turn-1:gen-1:1')).toBe(false);
    expect(twilioStreamGateway.getOrderedConfirmedText(session)).toBe('Namaste ji.');
  });

  it('7. Interrupted generation without acknowledged clauses records [interrupted_partial] and never commits unplayed text', () => {
    const session = createSession();
    const res = twilioStreamGateway.finalizeTurnHistory(session, {
      generationId: 'gen-1',
      userTranscript: 'Okhla Phase 1',
      aborted: true,
      hadSentAudio: false,
    });
    expect(res).toBe('[interrupted_partial]');
    expect(session.history).toEqual([
      { role: 'user', content: 'Okhla Phase 1' },
      { role: 'assistant', content: '[interrupted_partial]' },
    ]);
  });

  it('8. Playback mark registry enforces bounded retention (<= 128 entries)', () => {
    const ws = createMockWs();
    const session = createSession();
    for (let i = 1; i <= 150; i++) {
      (twilioStreamGateway as any).sendMulawFrames(
        ws,
        session,
        Buffer.alloc(160, 0x44),
        'gen-1',
        `turn-1:gen-1:${i}`,
        undefined,
        { kind: 'main', clauseIndex: i }
      );
    }
    expect((session.playbackMarks?.size || 0) <= 128).toBe(true);
  });
});
