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

import { toPlaygroundRequest } from '../src/modules/ai-orchestrator/channel-adapters';
import { ShadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';
import { resolveRedisClientTimeouts } from '../src/config/redis';
import { consumeAtomicToolIdempotencyKey } from '../src/modules/voice/security/voice-security';

describe('Sprint 09.9.3 — Playground State Synchronization, Latency & Redis Reliability', () => {
  it('1 & 2. Playground multi-turn quantity preservation & chicken question during pending samosa order', async () => {
    const req1 = toPlaygroundRequest({
      tenantId: 'staging-annapurna-demo',
      message: 'I want to order 200 samosas',
      sessionId: 'plg-sess-1',
    });
    expect(req1.channel).toBe('PLAYGROUND');
    expect(req1.sessionId).toBe('plg-sess-1');

    const shadow = new ShadowMemoryService();
    const s1 = await shadow.updateShadowAsync({
      tenantId: req1.tenantId,
      sessionKey: req1.sessionId,
      userMessage: req1.query,
      assistantReply: 'Checking 200 samosas.',
    });
    expect(s1?.items).toContain('Samosa');
    expect(s1?.quantityAmount).toBe(200);

    const s2 = await shadow.updateShadowAsync({
      tenantId: req1.tenantId,
      sessionKey: req1.sessionId,
      userMessage: 'What chicken items do you have?',
      assistantReply: 'Chicken Seekh Kebab and Chicken Samosa.',
    });
    expect(s2?.items).toContain('Samosa');
    expect(s2?.quantityAmount).toBe(200);
    expect(s2?.confirmed).toBe(false);
  });

  it('3. Playground session and tenant isolation prevents cross-session/cross-tenant state leakage', async () => {
    const shadow = new ShadowMemoryService();
    await shadow.updateShadowAsync({
      tenantId: 'tenant-A',
      sessionKey: 'shared-sess',
      userMessage: 'Order 200 samosas',
      assistantReply: 'Noted 200 samosas.',
    });

    const tenantB = await shadow.getState('tenant-B', 'shared-sess');
    const otherSessionA = await shadow.getState('tenant-A', 'other-sess');
    expect(tenantB).toBeNull();
    expect(otherSessionA).toBeNull();
  });

  it('4 & 5. Filler skipped when main response is ready & cancelled immediately on barge-in', () => {
    const smFast = new TurnFillerStateMachine('plg-fast');
    smFast.markMainResponseReady();
    expect(smFast.canStartFiller()).toBe(false);
    expect(smFast.startFiller(900, 'plg-filler:0')).toBe(false);

    const smBarge = new TurnFillerStateMachine('plg-barge');
    expect(smBarge.startFiller(900, 'plg-filler:0')).toBe(true);
    smBarge.cancel();
    expect(smBarge.getState()).toBe('CANCELLED');
    expect(smBarge.canStartFiller()).toBe(false);
  });

  it('6. Redis timeout configuration distinguishes local vs remote Redis Cloud without blind overrides', () => {
    const local = resolveRedisClientTimeouts('redis://127.0.0.1:6381');
    expect(local.isLocal).toBe(true);
    expect(local.connectTimeout).toBe(2000);
    expect(local.commandTimeout).toBe(2000);

    const remote = resolveRedisClientTimeouts(
      'redis://default:pass@candlelit-rub-calm-27435.db.redis.io:17438'
    );
    expect(remote.isLocal).toBe(false);
    expect(remote.connectTimeout).toBe(5000);
    expect(remote.commandTimeout).toBe(5000);
  });

  it('7. Redis unavailable preserves fail-closed behavior for sensitive operations', async () => {
    const res = await consumeAtomicToolIdempotencyKey({
      tenantId: 'staging-annapurna-demo',
      toolName: 'order_create',
      idempotencyKey: 'idem-s0993-unavailable',
      failClosedOnRedisUnavailable: true,
    });
    expect(res.accepted).toBe(false);
    expect(res.backend).toBe('unavailable');
  });
});
