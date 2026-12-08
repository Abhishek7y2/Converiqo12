import { describe, it, expect, vi } from 'vitest';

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

import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';
import { twilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';
import { resolveRedisClientTimeouts } from '../src/config/redis';
import { consumeAtomicToolIdempotencyKey } from '../src/modules/voice/security/voice-security';
import { ShadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';

describe('Sprint 09.9.4 — Twilio PSTN Critical Path Latency & Reliability Audit', () => {
  it('1. Slow RAG with fast filler synthesis coordinates cleanly via TurnFillerStateMachine', async () => {
    const sm = new TurnFillerStateMachine('gen-slow-rag');
    expect(sm.canStartFiller()).toBe(true);
    expect(sm.startFiller(50, 'filler:gen-slow-rag')).toBe(true);
    expect(sm.getState()).toBe('FILLER_PLAYING');
    sm.markFillerPlaybackComplete();
    sm.markMainResponseReady();
    await sm.waitForFillerBoundary();
    sm.complete();
    expect(sm.getState()).toBe('COMPLETED');
  });

  it('2. Fast LLM response before filler timer prevents filler from playing', () => {
    const sm = new TurnFillerStateMachine('gen-fast-llm');
    sm.markMainResponseReady();
    expect(sm.canStartFiller()).toBe(false);
    expect(sm.startFiller(600, 'filler:gen-fast-llm')).toBe(false);
    expect(sm.getState()).toBe('MAIN_RESPONSE_READY');
  });

  it('3. Slow TTS synthesis aborts immediately when AbortSignal fires', async () => {
    const ac = new AbortController();
    ac.abort();
    const buf = await (twilioStreamGateway as any).synthesizeMulaw8k(
      'Namaste ji, test message',
      'priya',
      ac.signal,
      'staging-annapurna-demo',
      null,
      null,
      'hi-IN',
      ['sarvam-bulbul-v3']
    );
    expect(buf).toEqual(Buffer.alloc(0));
  });

  it('4 & 6. Barge-in during TTS cancels active work and rejects stale turn frames', () => {
    const sent: string[] = [];
    const fakeWs = { readyState: 1, send: (p: string) => sent.push(p) } as any;
    const ac = new AbortController();
    const sm = new TurnFillerStateMachine('gen-old-tts');
    const session: any = {
      sessionId: 'sess-0994-barge',
      tenantId: 'staging-annapurna-demo',
      streamSid: 'MZ-0994',
      state: 'PLAYING_AUDIO',
      isAiSpeaking: true,
      isProcessingTurn: true,
      activeGenerationId: 'gen-old-tts',
      turnAbortController: ac,
      fillerCoordinator: sm,
      history: [],
      confirmedSpokenText: [],
      confirmedMarksBySeq: new Map(),
      spokenChunksByMark: new Map(),
      lastMarkConfirmedSeq: -1,
    };

    (twilioStreamGateway as any).resetTurnStateOnInterrupt(session);
    expect(ac.signal.aborted).toBe(true);
    expect(sm.getState()).toBe('CANCELLED');
    expect(session.activeGenerationId).not.toBe('gen-old-tts');

    (twilioStreamGateway as any).sendMulawFrames(fakeWs, session, Buffer.alloc(320, 0xff), 'gen-old-tts');
    expect(sent.length).toBe(0);
    expect(session.staleAudioPacketCount).toBe(1);
  });

  it('5. Disconnect during synthesis aborts turn, cancels filler, and resets processing state', () => {
    const ac = new AbortController();
    const sm = new TurnFillerStateMachine('gen-disc');
    const session: any = {
      sessionId: 'sess-0994-disc',
      tenantId: 'staging-annapurna-demo',
      streamSid: 'MZ-0994-disc',
      state: 'GENERATING_RESPONSE',
      isAiSpeaking: true,
      isProcessingTurn: true,
      activeGenerationId: 'gen-disc',
      turnAbortController: ac,
      fillerCoordinator: sm,
      history: [],
      confirmedSpokenText: [],
      confirmedMarksBySeq: new Map(),
      spokenChunksByMark: new Map(),
      lastMarkConfirmedSeq: -1,
      callStartedAt: Date.now(),
    };

    (twilioStreamGateway as any).cleanupSession(session);
    expect(session.cleanedUp).toBe(true);
    expect(ac.signal.aborted).toBe(true);
    expect(sm.getState()).toBe('CANCELLED');
    expect(session.isProcessingTurn).toBe(false);
    expect(session.activeGenerationId).toBeNull();
  });

  it('7. Redis timeout separation & fail-closed behavior when Redis is unavailable', async () => {
    const local = resolveRedisClientTimeouts('redis://127.0.0.1:6381');
    const remote = resolveRedisClientTimeouts('redis://default:pw@candlelit-rub-calm-27435.db.redis.io:17438');
    expect(local.commandTimeout).toBe(2000);
    expect(remote.commandTimeout).toBe(5000);

    const idem = await consumeAtomicToolIdempotencyKey({
      tenantId: 'staging-annapurna-demo',
      toolName: 'order_create',
      idempotencyKey: 'idem-0994',
      failClosedOnRedisUnavailable: true,
    });
    expect(idem.accepted).toBe(false);
    expect(idem.backend).toBe('unavailable');
  });

  it('8. Tenant and session isolation across ShadowMemoryService', async () => {
    const shadow = new ShadowMemoryService();
    await shadow.updateShadowAsync({
      tenantId: 'tenant-1',
      sessionKey: 'call-1',
      userMessage: 'Order 200 samosas',
      assistantReply: 'Checking 200 samosas.',
    });
    expect(await shadow.getState('tenant-2', 'call-1')).toBeNull();
    expect(await shadow.getState('tenant-1', 'call-2')).toBeNull();
  });
});
