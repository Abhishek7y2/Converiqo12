import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

const { redisState } = vi.hoisted(() => ({
  redisState: { client: null as any },
}));

vi.mock('../src/config/redis', () => ({
  getOrCreateSharedRedisClient: vi.fn(() => redisState.client),
  isRedisHealthy: vi.fn(async () => !!redisState.client),
  closeAllOwnedRedisClients: vi.fn(async () => {}),
  closeSharedRedisClient: vi.fn(async () => {}),
}));

import { authenticate } from '../src/middleware/authMiddleware';
import { jwtRevocationService } from '../src/modules/auth/jwt-revocation.service';
import { env } from '../src/config/env';

function makeReq(token?: string): any {
  return {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  };
}

describe('JWT Session Revocation & AuthMiddleware Security', () => {
  const origNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jwtRevocationService.clearForTest();
    redisState.client = null;
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env.NODE_ENV = origNodeEnv;
    vi.restoreAllMocks();
  });

  it('accepts valid unexpired non-revoked access token', async () => {
    const token = jwt.sign(
      { userId: 'u1', email: 'u1@test.local', tenantId: 't1', type: 'access', jti: 'jti-1', issuedAtMs: Date.now() },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    const req = makeReq(token);
    await authenticate(req, {} as any);
    expect(req.user?.userId).toBe('u1');
  });

  it('rejects expired token, invalid signature, and wrong token type', async () => {
    const expired = jwt.sign(
      { userId: 'u1', email: 'u1@test.local', type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '-10s' }
    );
    const wrongSig = jwt.sign(
      { userId: 'u1', email: 'u1@test.local', type: 'access' },
      'wrong-secret-0123456789'
    );
    const wrongType = jwt.sign(
      { userId: 'u1', email: 'u1@test.local', type: 'refresh' },
      env.JWT_ACCESS_SECRET
    );

    await expect(authenticate(makeReq(expired), {} as any)).rejects.toThrow(/expired/i);
    await expect(authenticate(makeReq(wrongSig), {} as any)).rejects.toThrow(/Invalid/i);
    await expect(authenticate(makeReq(wrongType), {} as any)).rejects.toThrow(/Invalid/i);
  });

  it('rejects revoked unexpired token immediately after logout', async () => {
    const token = jwt.sign(
      { userId: 'u1', email: 'u1@test.local', tenantId: 't1', type: 'access', jti: 'jti-rev', issuedAtMs: Date.now() },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    await authenticate(makeReq(token), {} as any);

    await jwtRevocationService.revokeAccessToken(token, jwt.decode(token) as any);
    await expect(authenticate(makeReq(token), {} as any)).rejects.toThrow(/revoked/i);
  });

  it('revokes all prior user sessions via revokeAllUserSessions while allowing newer logins', async () => {
    const oldToken = jwt.sign(
      { userId: 'u2', email: 'u2@test.local', type: 'access', jti: 'old', issuedAtMs: Date.now() - 1000 },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );

    await jwtRevocationService.revokeAllUserSessions('u2');
    await expect(authenticate(makeReq(oldToken), {} as any)).rejects.toThrow(/revoked/i);

    const newToken = jwt.sign(
      { userId: 'u2', email: 'u2@test.local', type: 'access', jti: 'new', issuedAtMs: Date.now() + 50 },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    const req = makeReq(newToken);
    await authenticate(req, {} as any);
    expect(req.user?.userId).toBe('u2');
  });

  it('fails closed in production when Redis revocation store is unavailable', async () => {
    process.env.NODE_ENV = 'production';
    redisState.client = null;
    const token = jwt.sign(
      { userId: 'u3', email: 'u3@test.local', type: 'access', jti: 'jti-3', issuedAtMs: Date.now() },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );
    await expect(authenticate(makeReq(token), {} as any)).rejects.toThrow(/unavailable/i);
  });
});
