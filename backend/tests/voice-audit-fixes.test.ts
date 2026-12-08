import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { recordingStorageService } from '../src/modules/voice/recording-storage.service';
import { LayeredCacheStore } from '../src/modules/voice/session/cache-store';
import {
  issueStreamToken,
  verifyAndConsumeStreamToken,
} from '../src/modules/voice/security/voice-security';
import { TwilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';
import { FakeTwilioWsClient } from '../src/modules/voice/testing/replay-harness';

function makeAccessToken(tenantId: string, userId = 'user-1'): string {
  return jwt.sign(
    { userId, tenantId, email: 'test@converiqo.ai', roles: ['ADMIN'], type: 'access' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' }
  );
}

describe('TDD Audit Fixes: F-01, F-02 & streamToken Replay', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDevAllow = process.env.DEV_ALLOW_UNSIGNED_WS;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    process.env.DEV_ALLOW_UNSIGNED_WS = originalDevAllow;
  });

  it('F-01: enforces auth + tenant prefix on GET /api/v1/voice/recordings/stream (401/403/206)', async () => {
    const app = buildApp();
    vi.spyOn(prisma.tenantMembership, 'findUnique').mockResolvedValue({
      id: 'mem-1',
      tenantId: 'tenant-a',
      userId: 'user-1',
      status: 'ACTIVE',
      isOwner: true,
      tenant: { id: 'tenant-a', name: 'Tenant A', slug: 'tenant-a', status: 'ACTIVE' },
      membershipRoles: [],
    } as any);
    vi.spyOn(recordingStorageService, 'getRecordingFile').mockResolvedValue({
      buffer: Buffer.from('0123456789abcdef'),
      contentType: 'audio/mpeg',
      filename: 'RE1.mp3',
    });

    // 1) No token -> 401
    const noAuth = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/recordings/stream?key=tenants/tenant-a/call-recordings/CA1/RE1.mp3',
    });
    expect(noAuth.statusCode).toBe(401);

    const tokenA = makeAccessToken('tenant-a');

    // 2) Tenant A requesting Tenant B key -> 403
    const crossTenant = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/recordings/stream?key=tenants/tenant-b/call-recordings/CA1/RE1.mp3',
      headers: { Authorization: `Bearer ${tokenA}`, 'X-Tenant-ID': 'tenant-a' },
    });
    expect(crossTenant.statusCode).toBe(403);

    // 3) Traversal / encoded variants -> 403
    for (const badKey of [
      'tenants/tenant-a/../tenant-b/x.mp3',
      'tenants/tenant-a/%2e%2e/tenant-b/x.mp3',
      'tenants/tenant-a/%252e%252e/tenant-b/x.mp3',
      'tenants/tenant-a//..//tenant-b/x.mp3',
    ]) {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/voice/recordings/stream?key=${encodeURIComponent(badKey)}`,
        headers: { Authorization: `Bearer ${tokenA}`, 'X-Tenant-ID': 'tenant-a' },
      });
      expect(res.statusCode).toBe(403);
    }

    // 4) Valid own key with Range -> 206
    const okRange = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/recordings/stream?key=tenants/tenant-a/call-recordings/CA1/RE1.mp3',
      headers: {
        Authorization: `Bearer ${tokenA}`,
        'X-Tenant-ID': 'tenant-a',
        Range: 'bytes=0-3',
      },
    });
    expect(okRange.statusCode).toBe(206);
    expect(okRange.rawPayload.toString('utf8')).toBe('0123');
    await app.close();
  });

  it('F-02: invalidates L1 across two LayeredCacheStore instances via Redis Pub/Sub ignoring own origin', async () => {
    const subscribers = new Map<string, Set<(ch: string, msg: string) => void>>();
    const makeFakeRedis = () => ({
      publish: async (channel: string, msg: string) => {
        const subs = subscribers.get(channel);
        if (subs) {
          for (const cb of subs) cb(channel, msg);
        }
        return subs?.size ?? 0;
      },
      subscribe: async (channel: string) => {
        if (!subscribers.has(channel)) subscribers.set(channel, new Set());
        return 1;
      },
      on: (event: string, cb: (ch: string, msg: string) => void) => {
        if (event === 'message') {
          if (!subscribers.has('cache:invalidate')) subscribers.set('cache:invalidate', new Set());
          subscribers.get('cache:invalidate')!.add(cb);
        }
      },
    });

    const pub = makeFakeRedis();
    const sub1 = makeFakeRedis();
    const sub2 = makeFakeRedis();

    const store1 = new LayeredCacheStore<{ name: string }>({
      namespace: 'voice:agent',
      originInstanceId: 'inst-1',
      pubSub: { publisher: pub as any, subscriber: sub1 as any },
    });
    const store2 = new LayeredCacheStore<{ name: string }>({
      namespace: 'voice:agent',
      originInstanceId: 'inst-2',
      pubSub: { publisher: pub as any, subscriber: sub2 as any },
    });

    await store1.set('tenant-1:agent-1', { name: 'Old Name' }, 60_000);
    await store2.set('tenant-1:agent-1', { name: 'Old Name' }, 60_000);

    // store1 deletes -> store2's L1 must be evicted via Pub/Sub
    await store1.del('tenant-1:agent-1');
    expect(store1.getSyncL1('tenant-1:agent-1')).toBeNull();
    expect(store2.getSyncL1('tenant-1:agent-1')).toBeNull();
  });

  it('Token replay: enforces one-time jti consumption and rejects missing streamToken in production', async () => {
    const token = issueStreamToken({
      callSid: 'CA_REPLAY_1',
      accountSid: 'AC_REPLAY_1',
      tenantId: 'tenant-1',
      ttlMs: 60_000,
    });

    const first = await verifyAndConsumeStreamToken(token, {
      callSid: 'CA_REPLAY_1',
      accountSid: 'AC_REPLAY_1',
    });
    expect(first.valid).toBe(true);

    // Replay of same token must fail
    const replay = await verifyAndConsumeStreamToken(token, {
      callSid: 'CA_REPLAY_1',
      accountSid: 'AC_REPLAY_1',
    });
    expect(replay.valid).toBe(false);

    // Expired rejected
    const expired = issueStreamToken({
      callSid: 'CA_EXP',
      accountSid: 'AC_EXP',
      tenantId: 'tenant-1',
      ttlMs: -500,
    });
    expect(
      (await verifyAndConsumeStreamToken(expired, { callSid: 'CA_EXP', accountSid: 'AC_EXP' })).valid
    ).toBe(false);

    // Wrong callSid / accountSid rejected
    const t2 = issueStreamToken({ callSid: 'CA_X', accountSid: 'AC_X', tenantId: 't1' });
    expect(
      (await verifyAndConsumeStreamToken(t2, { callSid: 'CA_WRONG', accountSid: 'AC_X' })).valid
    ).toBe(false);
    expect(
      (await verifyAndConsumeStreamToken(t2, { callSid: 'CA_X', accountSid: 'AC_WRONG' })).valid
    ).toBe(false);

    // Missing streamToken on WS start rejected even when DEV_ALLOW_UNSIGNED_WS=true if NODE_ENV=production
    process.env.NODE_ENV = 'production';
    process.env.DEV_ALLOW_UNSIGNED_WS = 'true';
    const gw = new TwilioStreamGateway();
    const ws = new FakeTwilioWsClient();
    (gw as any).handleConnection(ws);
    ws.emitStart({
      streamSid: 'MZ_NO_TOK',
      callSid: 'CA_NO_TOK',
      accountSid: 'AC_NO_TOK',
      tenantId: 'tenant-1',
    });
    await new Promise((r) => setTimeout(r, 30));
    expect(ws.closedCode).toBe(1008);
  });
});
