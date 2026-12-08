import crypto from 'crypto';
import IORedis from 'ioredis';
import { prisma } from '../../../config/database';
import { getRedisJson, setRedisJson } from '../../../config/redis';
import { tenantIsolation } from '../tenancy/tenant-isolation';

export interface VoiceSessionRecord {
  sessionId: string;
  instanceId: string;
  tenantId: string;
  callSid: string | null;
  agentId?: string;
  state: string;
  turnId: string | null;
  startedAt: number;
  heartbeat: number;
  expiresAt: number;
}

export interface RedisScanClientLike {
  scan(cursor: string, ...args: any[]): Promise<[string, string[]]>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<unknown>;
}

export interface SessionRegistryOptions {
  instanceId?: string;
  sessionTtlMs?: number;
  heartbeatIntervalMs?: number;
  redisClient?: RedisScanClientLike;
}

/**
 * Multi-instance Voice Session Registry:
 * Key format: voice:session:{sessionId}
 * Falls back cleanly to in-memory Map when REDIS_URL / Upstash is unconfigured.
 */
export class VoiceSessionRegistry {
  public readonly instanceId: string;
  private readonly sessionTtlMs: number;
  private readonly heartbeatIntervalMs: number;
  private readonly localSessions = new Map<string, VoiceSessionRecord>();
  private readonly heartbeatTimers = new Map<string, NodeJS.Timeout>();
  private janitorTimer: NodeJS.Timeout | null = null;
  private redisClient: RedisScanClientLike | null = null;

  constructor(opts?: SessionRegistryOptions) {
    this.instanceId = opts?.instanceId || `inst-${crypto.randomUUID().slice(0, 8)}`;
    this.sessionTtlMs = opts?.sessionTtlMs ?? 30_000;
    this.heartbeatIntervalMs = opts?.heartbeatIntervalMs ?? 5_000;
    if (opts?.redisClient) {
      this.redisClient = opts.redisClient;
    } else if (process.env.REDIS_URL && process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
      try {
        const { getOrCreateSharedRedisClient } = require('../../../config/redis');
        this.redisClient = getOrCreateSharedRedisClient('cache');
      } catch {
        this.redisClient = null;
      }
    }
  }

  private redisKey(sessionId: string): string {
    return `voice:session:${sessionId}`;
  }

  public async registerSession(input: {
    sessionId: string;
    tenantId: string;
    callSid: string | null;
    agentId?: string;
    state: string;
    turnId?: string | null;
  }): Promise<VoiceSessionRecord> {
    const now = Date.now();
    const record: VoiceSessionRecord = {
      sessionId: input.sessionId,
      instanceId: this.instanceId,
      tenantId: input.tenantId,
      callSid: input.callSid,
      agentId: input.agentId,
      state: input.state,
      turnId: input.turnId ?? null,
      startedAt: now,
      heartbeat: now,
      expiresAt: now + this.sessionTtlMs,
    };

    this.localSessions.set(input.sessionId, record);
    await setRedisJson(this.redisKey(input.sessionId), record, Math.ceil(this.sessionTtlMs / 1000));
    this.startHeartbeat(input.sessionId);
    return record;
  }

  public async updateSession(
    sessionId: string,
    patch: Partial<Pick<VoiceSessionRecord, 'state' | 'turnId' | 'callSid'>>
  ): Promise<VoiceSessionRecord | null> {
    const existing =
      this.localSessions.get(sessionId) ||
      (await getRedisJson<VoiceSessionRecord>(this.redisKey(sessionId)));
    if (!existing) return null;

    const now = Date.now();
    const updated: VoiceSessionRecord = {
      ...existing,
      ...patch,
      heartbeat: now,
      expiresAt: now + this.sessionTtlMs,
    };
    this.localSessions.set(sessionId, updated);
    await setRedisJson(this.redisKey(sessionId), updated, Math.ceil(this.sessionTtlMs / 1000));
    return updated;
  }

  public async getSession(sessionId: string): Promise<VoiceSessionRecord | null> {
    const local = this.localSessions.get(sessionId);
    if (local) return local;
    return getRedisJson<VoiceSessionRecord>(this.redisKey(sessionId));
  }

  public async removeSession(sessionId: string): Promise<void> {
    this.stopHeartbeat(sessionId);
    const existing = this.localSessions.get(sessionId);
    this.localSessions.delete(sessionId);
    if (existing) {
      // Mark expired immediately in Redis so other instances never treat it as crashed
      await setRedisJson(
        this.redisKey(sessionId),
        { ...existing, state: 'COMPLETED', expiresAt: Date.now() },
        5
      );
    }
  }

  private startHeartbeat(sessionId: string): void {
    this.stopHeartbeat(sessionId);
    const timer = setInterval(() => {
      const current = this.localSessions.get(sessionId);
      if (!current || current.state === 'COMPLETED' || current.state === 'FAILED') {
        this.stopHeartbeat(sessionId);
        return;
      }
      void this.updateSession(sessionId, {});
    }, this.heartbeatIntervalMs);
    timer.unref?.();
    this.heartbeatTimers.set(sessionId, timer);
  }

  private stopHeartbeat(sessionId: string): void {
    const timer = this.heartbeatTimers.get(sessionId);
    if (timer) {
      clearInterval(timer);
      this.heartbeatTimers.delete(sessionId);
    }
  }

  public getActiveCount(): number {
    return this.localSessions.size;
  }

  private async markOrphanedSessionFailed(rec: VoiceSessionRecord): Promise<void> {
    if (rec.tenantId) {
      await tenantIsolation.releaseCallSlotIdempotent(rec.tenantId, rec.callSid || rec.sessionId);
    }
    if (rec.callSid && rec.tenantId) {
      try {
        const conv = await prisma.inboxConversation.findFirst({
          where: { tenantId: rec.tenantId, channel: 'CALL', channelConversationId: rec.callSid },
          select: { id: true },
        });
        if (conv) {
          await prisma.inboxActivity.create({
            data: {
              tenantId: rec.tenantId,
              conversationId: conv.id,
              channel: 'CALL',
              activityType: 'SYSTEM',
              direction: 'INBOUND',
              senderType: 'SYSTEM',
              body: `Call marked FAILED by session janitor (heartbeat expired on ${rec.instanceId})`,
              metadata: {
                callSid: rec.callSid,
                sessionId: rec.sessionId,
                stateAtExpiry: rec.state,
                status: 'FAILED',
              },
            },
          });
        }
      } catch {
        // Best-effort DB cleanup
      }
    }
  }

  /**
   * Janitor: cleans local + Redis (cursor SCAN, never KEYS) sessions whose heartbeat expired
   * and marks orphaned calls as FAILED in PostgreSQL + releases tenant concurrency slot idempotently.
   */
  public async runJanitorCycle(now = Date.now()): Promise<number> {
    let cleaned = 0;
    for (const [sessionId, rec] of this.localSessions.entries()) {
      if (rec.expiresAt <= now && rec.state !== 'COMPLETED') {
        this.stopHeartbeat(sessionId);
        this.localSessions.delete(sessionId);
        cleaned++;
        await this.markOrphanedSessionFailed(rec);
      }
    }

    if (this.redisClient) {
      try {
        let cursor = '0';
        do {
          const [nextCursor, keys] = await this.redisClient.scan(
            cursor,
            'MATCH',
            'voice:session:*',
            'COUNT',
            100
          );
          cursor = nextCursor;
          for (const key of keys) {
            const raw = await this.redisClient.get(key);
            if (!raw) continue;
            try {
              const rec = JSON.parse(raw) as VoiceSessionRecord;
              if (rec.expiresAt <= now && rec.state !== 'COMPLETED') {
                await this.redisClient.del(key);
                cleaned++;
                await this.markOrphanedSessionFailed(rec);
              }
            } catch {
              // Ignore malformed Redis value
            }
          }
        } while (cursor !== '0');
      } catch {
        // Non-fatal: Redis unavailable during janitor scan
      }
    }

    return cleaned;
  }

  public startJanitor(intervalMs = 15_000): void {
    if (this.janitorTimer) return;
    this.janitorTimer = setInterval(() => {
      void this.runJanitorCycle();
    }, intervalMs);
    this.janitorTimer.unref?.();
  }

  public stopJanitor(): void {
    if (this.janitorTimer) {
      clearInterval(this.janitorTimer);
      this.janitorTimer = null;
    }
    for (const id of Array.from(this.heartbeatTimers.keys())) {
      this.stopHeartbeat(id);
    }
  }
}

export const voiceSessionRegistry = new VoiceSessionRegistry();
