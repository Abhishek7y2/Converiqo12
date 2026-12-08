import crypto from 'crypto';
import { getOrCreateSharedRedisClient } from '../../config/redis';
import { UnauthorizedError } from '../../utils/errors';

const JTI_PREFIX = 'auth:revoked:jti:';
const TOK_PREFIX = 'auth:revoked:tok:';
const USER_PREFIX = 'auth:revoked:user:';
const MAX_LOCAL_ENTRIES = 10_000;

export class JwtRevocationService {
  // Non-production fallback store when Redis is intentionally absent (e.g. unit tests)
  private localStore = new Map<string, { value: string; expiresAtMs: number }>();

  private isProductionFailClosed(): boolean {
    return process.env.NODE_ENV === 'production';
  }

  private getRedis() {
    return getOrCreateSharedRedisClient('cache');
  }

  private tokenHash(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private setLocal(key: string, value: string, ttlSeconds: number): void {
    if (this.localStore.size >= MAX_LOCAL_ENTRIES) {
      const now = Date.now();
      for (const [k, v] of this.localStore.entries()) {
        if (v.expiresAtMs <= now || this.localStore.size >= MAX_LOCAL_ENTRIES) {
          this.localStore.delete(k);
        }
      }
    }
    this.localStore.set(key, { value, expiresAtMs: Date.now() + Math.max(1, ttlSeconds) * 1000 });
  }

  private getLocal(key: string): string | null {
    const entry = this.localStore.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAtMs) {
      this.localStore.delete(key);
      return null;
    }
    return entry.value;
  }

  public async revokeAccessToken(
    rawToken: string,
    decoded?: { jti?: string; exp?: number }
  ): Promise<void> {
    if (!rawToken) return;
    const nowSec = Math.floor(Date.now() / 1000);
    const ttlSeconds = Math.max(60, (decoded?.exp || nowSec + 900) - nowSec);
    const tokKey = `${TOK_PREFIX}${this.tokenHash(rawToken)}`;
    const jtiKey = decoded?.jti ? `${JTI_PREFIX}${decoded.jti}` : null;

    this.setLocal(tokKey, '1', ttlSeconds);
    if (jtiKey) this.setLocal(jtiKey, '1', ttlSeconds);

    const redis = this.getRedis();
    if (!redis) {
      if (this.isProductionFailClosed()) {
        throw new UnauthorizedError('Session revocation store unavailable');
      }
      return;
    }

    try {
      await redis.set(tokKey, '1', 'EX', ttlSeconds);
      if (jtiKey) {
        await redis.set(jtiKey, '1', 'EX', ttlSeconds);
      }
    } catch {
      if (this.isProductionFailClosed()) {
        throw new UnauthorizedError('Session revocation store unavailable');
      }
    }
  }

  public async revokeAllUserSessions(userId: string, ttlSeconds = 7 * 86400): Promise<void> {
    if (!userId) return;
    const key = `${USER_PREFIX}${userId}`;
    const revokedAtMs = String(Date.now());
    this.setLocal(key, revokedAtMs, ttlSeconds);

    const redis = this.getRedis();
    if (!redis) {
      if (this.isProductionFailClosed()) {
        throw new UnauthorizedError('Session revocation store unavailable');
      }
      return;
    }

    try {
      await redis.set(key, revokedAtMs, 'EX', ttlSeconds);
    } catch {
      if (this.isProductionFailClosed()) {
        throw new UnauthorizedError('Session revocation store unavailable');
      }
    }
  }

  public async assertNotRevoked(
    rawToken: string,
    decoded: { jti?: string; userId?: string; iat?: number; issuedAtMs?: number }
  ): Promise<void> {
    const tokKey = `${TOK_PREFIX}${this.tokenHash(rawToken)}`;
    const jtiKey = decoded.jti ? `${JTI_PREFIX}${decoded.jti}` : null;
    const userKey = decoded.userId ? `${USER_PREFIX}${decoded.userId}` : null;

    // 1. Check local fallback first (covers immediate non-prod / unit-test revocations)
    if (this.getLocal(tokKey) || (jtiKey && this.getLocal(jtiKey))) {
      throw new UnauthorizedError('Access token has been revoked. Please sign in again.');
    }
    if (userKey) {
      const localRevokedAt = this.getLocal(userKey);
      if (localRevokedAt) {
        const tokenTimeMs =
          typeof decoded.issuedAtMs === 'number'
            ? decoded.issuedAtMs
            : (decoded.iat || 0) * 1000;
        if (tokenTimeMs <= Number(localRevokedAt)) {
          throw new UnauthorizedError('Session has been revoked. Please sign in again.');
        }
      }
    }

    // 2. Check Redis (mandatory fail-closed in production)
    const redis = this.getRedis();
    if (!redis) {
      if (this.isProductionFailClosed()) {
        throw new UnauthorizedError('Session verification unavailable. Please retry.');
      }
      return;
    }

    let values: Array<string | null>;
    try {
      const keys = [tokKey, ...(jtiKey ? [jtiKey] : []), ...(userKey ? [userKey] : [])];
      values = await redis.mget(...keys);
    } catch {
      if (this.isProductionFailClosed()) {
        throw new UnauthorizedError('Session verification unavailable. Please retry.');
      }
      return;
    }

    let idx = 0;
    const tokVal = values[idx++];
    const jtiVal = jtiKey ? values[idx++] : null;
    const userVal = userKey ? values[idx++] : null;

    if (tokVal || jtiVal) {
      throw new UnauthorizedError('Access token has been revoked. Please sign in again.');
    }

    if (userVal) {
      const tokenTimeMs =
        typeof decoded.issuedAtMs === 'number'
          ? decoded.issuedAtMs
          : (decoded.iat || 0) * 1000;
      if (tokenTimeMs <= Number(userVal)) {
        throw new UnauthorizedError('Session has been revoked. Please sign in again.');
      }
    }
  }

  public clearForTest(): void {
    this.localStore.clear();
  }
}

export const jwtRevocationService = new JwtRevocationService();
