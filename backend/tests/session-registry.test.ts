import { describe, it, expect, beforeEach } from 'vitest';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { LayeredCacheStore, publishCacheInvalidation } from '../src/modules/voice/session/cache-store';
import { VoiceSessionRegistry } from '../src/modules/voice/session/session-registry';
import { twilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';

describe('Phase 2 — Redis Session Store, LayeredCacheStore, Janitor & Health Probes', () => {
  beforeEach(() => {
    (prisma.inboxConversation.findFirst as any) = async () => ({ id: 'conv-1' });
    (prisma.inboxActivity.create as any) = async ({ data }: any) => ({ id: 'act-1', ...data });
  });

  it('manages session lifecycle (register -> update -> get -> remove)', async () => {
    const reg = new VoiceSessionRegistry({ sessionTtlMs: 5000, heartbeatIntervalMs: 1000 });
    const created = await reg.registerSession({
      sessionId: 'sess-life-1',
      tenantId: 'tenant-1',
      callSid: 'CA-111',
      agentId: 'agent-1',
      state: 'LISTENING',
    });
    expect(created.sessionId).toBe('sess-life-1');
    expect(reg.getActiveCount()).toBe(1);

    const updated = await reg.updateSession('sess-life-1', {
      state: 'PLAYING_AUDIO',
      turnId: 'turn-1',
    });
    expect(updated?.state).toBe('PLAYING_AUDIO');
    expect(updated?.turnId).toBe('turn-1');

    await reg.removeSession('sess-life-1');
    expect(reg.getActiveCount()).toBe(0);
    reg.stopJanitor();
  });

  it('cleans up expired heartbeat sessions in janitor and records failure in DB', async () => {
    let loggedFailure = false;
    (prisma.inboxActivity.create as any) = async ({ data }: any) => {
      if (data?.metadata?.status === 'FAILED') loggedFailure = true;
      return { id: 'act-fail', ...data };
    };

    const reg = new VoiceSessionRegistry({ sessionTtlMs: 20, heartbeatIntervalMs: 5000 });
    await reg.registerSession({
      sessionId: 'sess-exp-1',
      tenantId: 'tenant-1',
      callSid: 'CA-EXPIRED',
      state: 'GENERATING_RESPONSE',
    });

    await new Promise((r) => setTimeout(r, 35));
    const cleaned = await reg.runJanitorCycle();
    expect(cleaned).toBe(1);
    expect(reg.getActiveCount()).toBe(0);
    expect(loggedFailure).toBe(true);
    reg.stopJanitor();
  });

  it('invalidates L1 cache across LayeredCacheStore instances via pub/sub event', async () => {
    const cache = new LayeredCacheStore<{ name: string }>({ namespace: 'voice:agent' });
    await cache.set('tenantA:agent1', { name: 'Anshika' }, 60_000);
    expect((await cache.get('tenantA:agent1'))?.name).toBe('Anshika');

    publishCacheInvalidation('voice:agent:tenantA:agent1');
    expect(cache.getSyncL1('tenantA:agent1')).toBeNull();
  });

  it('exposes /health/live (200) and /health/ready (200 when healthy, 503 when draining)', async () => {
    (prisma.$queryRaw as any) = async () => [{ '?column?': 1 }];
    const app = buildApp();
    await app.ready();

    const liveRes = await app.inject({ method: 'GET', url: '/health/live' });
    expect(liveRes.statusCode).toBe(200);

    const readyRes = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(readyRes.statusCode).toBe(200);
    const readyBody = JSON.parse(readyRes.body);
    expect(readyBody.checks.redis).toBe('UP');
    expect(readyBody.checks.voiceProviders).toBeDefined();

    await twilioStreamGateway.beginDrain(10);
    expect(twilioStreamGateway.isDraining()).toBe(true);

    const drainingRes = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(drainingRes.statusCode).toBe(503);
    expect(JSON.parse(drainingRes.body).status).toBe('draining');

    // Restore gateway non-draining state for subsequent tests
    (twilioStreamGateway as any).draining = false;
    await app.close();
  });
});
