import IORedis from 'ioredis';
import { prisma } from '../../../config/database';

export interface TenantVoiceLimits {
  tenantId: string;
  maxConcurrentCalls: number;
  callsPerMinute: number;
  monthlyMinutesQuota: number;
  allowedProviders: {
    stt: string[];
    llm: string[];
    tts: string[];
  };
  maxConcurrentLlm: number;
  maxConcurrentTts: number;
  speculativeRagEnabled: boolean;
  ragTimeoutMs: number;
}

export interface DailyTenantUsage {
  tenantId: string;
  date: string; // YYYY-MM-DD
  calls: number;
  minutes: number;
  sttSeconds: number;
  llmInputTokens: number;
  llmOutputTokens: number;
  ttsChars: number;
}

export type LimitRejectReason =
  | 'CONCURRENCY_LIMIT'
  | 'RATE_LIMIT'
  | 'MONTHLY_QUOTA_EXCEEDED'
  | 'PROVIDER_NOT_ALLOWED';

export interface AcquireSlotResult {
  allowed: boolean;
  reason?: LimitRejectReason;
  message?: string;
  spokenMessage?: string;
  currentConcurrent?: number;
}

const DEFAULT_LIMITS: Omit<TenantVoiceLimits, 'tenantId'> = {
  maxConcurrentCalls: Number(process.env.DEFAULT_MAX_CONCURRENT_CALLS || 10),
  callsPerMinute: Number(process.env.DEFAULT_CALLS_PER_MINUTE || 30),
  monthlyMinutesQuota: Number(process.env.DEFAULT_MONTHLY_MINUTES_QUOTA || 1000),
  allowedProviders: {
    stt: ['deepgram-nova-2', 'assemblyai', 'sarvam-saaras-ws', 'sarvam-saarika', 'groq-whisper-v3-turbo'],
    llm: ['sarvam-105b', 'groq-llama-70b', 'gemini-flash'],
    tts: ['sarvam-bulbul-v3', 'cartesia-sonic', 'openai-tts'],
  },
  maxConcurrentLlm: Number(process.env.DEFAULT_TENANT_MAX_LLM || 8),
  maxConcurrentTts: Number(process.env.DEFAULT_TENANT_MAX_TTS || 8),
  speculativeRagEnabled: process.env.VOICE_SPECULATIVE_RAG_ENABLED !== 'false',
  ragTimeoutMs: Number(process.env.VOICE_RAG_TIMEOUT_MS || 2500),
};

export class TenantIsolationService {
  private redis: IORedis | null = null;
  private readonly limitsCache = new Map<string, { data: TenantVoiceLimits; expiresAt: number }>();

  // In-memory fallback counters & active call sets (for dev/test or Redis outage)
  private readonly memConcurrent = new Map<string, number>();
  private readonly memActiveCallIds = new Map<string, Set<string>>();
  private readonly memReleasedSlots = new Set<string>();
  private readonly memRpm = new Map<string, { count: number; expiresAt: number }>();
  private readonly memMonthlyMinutes = new Map<string, number>();
  private readonly memDailyUsage = new Map<string, DailyTenantUsage>();

  // Fair-scheduling bulkheads per tenant
  private readonly activeLlmByTenant = new Map<string, number>();
  private readonly activeTtsByTenant = new Map<string, number>();

  constructor(opts?: { redisClient?: IORedis | null }) {
    if (opts?.redisClient !== undefined) {
      this.redis = opts.redisClient;
    } else if (process.env.REDIS_URL && process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
      try {
        const { getOrCreateSharedRedisClient } = require('../../../config/redis');
        const shared = getOrCreateSharedRedisClient('cache') as IORedis | null;
        this.redis = shared;
        if (this.redis) {
          this.redis.on('error', () => {
            this.redisBackoffUntil = Date.now() + 60_000;
          });
        }
      } catch {
        this.redis = null;
      }
    }
  }

  private redisBackoffUntil = 0;

  private getActiveRedis(): IORedis | null {
    if (!this.redis || Date.now() < this.redisBackoffUntil) return null;
    return this.redis;
  }

  private markRedisDown(err?: unknown): void {
    this.redisBackoffUntil = Date.now() + 60_000;
    console.warn(
      '[TenantIsolation] Redis unavailable, failing over to in-memory counters:',
      err instanceof Error ? err.message : String(err || 'unknown')
    );
  }

  public setTenantLimits(
    tenantId: string,
    partial: Partial<Omit<TenantVoiceLimits, 'tenantId'>>
  ): TenantVoiceLimits {
    const merged: TenantVoiceLimits = {
      tenantId,
      maxConcurrentCalls: partial.maxConcurrentCalls ?? DEFAULT_LIMITS.maxConcurrentCalls,
      callsPerMinute: partial.callsPerMinute ?? DEFAULT_LIMITS.callsPerMinute,
      monthlyMinutesQuota: partial.monthlyMinutesQuota ?? DEFAULT_LIMITS.monthlyMinutesQuota,
      allowedProviders: partial.allowedProviders ?? DEFAULT_LIMITS.allowedProviders,
      maxConcurrentLlm: partial.maxConcurrentLlm ?? DEFAULT_LIMITS.maxConcurrentLlm,
      maxConcurrentTts: partial.maxConcurrentTts ?? DEFAULT_LIMITS.maxConcurrentTts,
      speculativeRagEnabled: partial.speculativeRagEnabled ?? DEFAULT_LIMITS.speculativeRagEnabled,
      ragTimeoutMs: partial.ragTimeoutMs ?? DEFAULT_LIMITS.ragTimeoutMs,
    };
    this.limitsCache.set(tenantId, { data: merged, expiresAt: Date.now() + 60_000 });
    return merged;
  }

  public async getTenantLimits(tenantId: string): Promise<TenantVoiceLimits> {
    const cached = this.limitsCache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    // Best-effort lookup from PostgreSQL admin_configs if available
    if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
      try {
        const rows = await prisma.$queryRawUnsafe<Array<{ payload_json: string }>>(
          `SELECT payload_json FROM admin_configs WHERE tenant_id = $1 AND namespace = 'voice_tenant_limits' LIMIT 1`,
          tenantId
        );
        if (rows[0]?.payload_json) {
          const parsed = JSON.parse(rows[0].payload_json) as Partial<TenantVoiceLimits>;
          return this.setTenantLimits(tenantId, parsed);
        }
      } catch {
        // Table may not exist yet; use defaults
      }
    }

    return this.setTenantLimits(tenantId, {});
  }

  private getMonthKey(tenantId: string): string {
    const ym = new Date().toISOString().slice(0, 7);
    return `${tenantId}:${ym}`;
  }

  private getDayKey(tenantId: string): { key: string; date: string } {
    const date = new Date().toISOString().slice(0, 10);
    return { key: `${tenantId}:${date}`, date };
  }

  public async acquireCallSlot(tenantId: string, callId: string): Promise<AcquireSlotResult> {
    const limits = await this.getTenantLimits(tenantId);

    // 1) Check monthly minutes quota
    const usedMinutes = await this.getMonthlyMinutes(tenantId);
    if (usedMinutes >= limits.monthlyMinutesQuota) {
      return {
        allowed: false,
        reason: 'MONTHLY_QUOTA_EXCEEDED',
        message: `Monthly voice minutes quota (${limits.monthlyMinutesQuota} min) exceeded for tenant ${tenantId}`,
        spokenMessage: 'Aapka monthly voice quota poora ho chuka hai. Kripya support se sampark karein.',
      };
    }

    // 2) Check callsPerMinute (atomic INCR with 90s TTL, fallback to memory on Redis failure)
    const minuteBucket = Math.floor(Date.now() / 60_000);
    const rpmKey = `voice:rpm:${tenantId}:${minuteBucket}`;
    let rpmCount = 0;
    const redis = this.getActiveRedis();
    let usedRedisRpm = false;
    if (redis) {
      try {
        rpmCount = await redis.incr(rpmKey);
        if (rpmCount === 1) await redis.expire(rpmKey, 90);
        usedRedisRpm = true;
      } catch (err) {
        this.markRedisDown(err);
      }
    }
    if (!usedRedisRpm) {
      if (this.memRpm.size >= 1000) {
        const now = Date.now();
        for (const [k, v] of this.memRpm.entries()) {
          if (v.expiresAt < now) this.memRpm.delete(k);
        }
      }
      const entry = this.memRpm.get(rpmKey);
      if (!entry || entry.expiresAt < Date.now()) {
        rpmCount = 1;
        this.memRpm.set(rpmKey, { count: 1, expiresAt: Date.now() + 90_000 });
      } else {
        entry.count += 1;
        rpmCount = entry.count;
      }
    }
    if (rpmCount > limits.callsPerMinute) {
      return {
        allowed: false,
        reason: 'RATE_LIMIT',
        message: `Calls per minute limit (${limits.callsPerMinute}/min) exceeded for tenant ${tenantId}`,
        spokenMessage: 'Abhi call traffic zyada hai, kripya ek minute baad dobara call karein.',
      };
    }

    // 3) Idempotent check if this callId already holds a slot
    let activeSet = this.memActiveCallIds.get(tenantId);
    if (!activeSet) {
      activeSet = new Set();
      this.memActiveCallIds.set(tenantId, activeSet);
    }
    if (activeSet.has(callId)) {
      return { allowed: true, currentConcurrent: activeSet.size };
    }

    // 4) Atomic concurrent call INCR with 1h safety TTL (fallback to memory on Redis failure)
    this.memReleasedSlots.delete(`${tenantId}:${callId}`);
    const concKey = `voice:concurrent:${tenantId}`;
    let current = 0;
    const concRedis = this.getActiveRedis();
    let usedRedisConc = false;
    if (concRedis) {
      try {
        current = await concRedis.incr(concKey);
        await concRedis.expire(concKey, 3600);
        usedRedisConc = true;
        if (current > limits.maxConcurrentCalls) {
          await concRedis.decr(concKey).catch(() => {});
          return {
            allowed: false,
            reason: 'CONCURRENCY_LIMIT',
            message: `Max concurrent calls (${limits.maxConcurrentCalls}) reached for tenant ${tenantId}`,
            spokenMessage: 'Abhi sabhi lines busy hain, kripya thodi der baad call karein.',
            currentConcurrent: current - 1,
          };
        }
      } catch (err) {
        this.markRedisDown(err);
      }
    }
    if (!usedRedisConc) {
      current = (this.memConcurrent.get(tenantId) || 0) + 1;
      if (current > limits.maxConcurrentCalls) {
        return {
          allowed: false,
          reason: 'CONCURRENCY_LIMIT',
          message: `Max concurrent calls (${limits.maxConcurrentCalls}) reached for tenant ${tenantId}`,
          spokenMessage: 'Abhi sabhi lines busy hain, kripya thodi der baad call karein.',
          currentConcurrent: current - 1,
        };
      }
      this.memConcurrent.set(tenantId, current);
    }

    activeSet.add(callId);
    return { allowed: true, currentConcurrent: current };
  }

  public async releaseCallSlotIdempotent(tenantId: string, callId: string): Promise<boolean> {
    if (!tenantId || !callId) return false;
    const guardKey = `${tenantId}:${callId}`;

    const redis = this.getActiveRedis();
    if (redis) {
      try {
        const acquired = await redis.set(`voice:slot_released:${guardKey}`, '1', 'EX', 3600, 'NX');
        if (acquired !== 'OK') {
          return false; // Already released on another instance or path
        }
        const concKey = `voice:concurrent:${tenantId}`;
        const next = await redis.decr(concKey);
        if (next < 0) await redis.set(concKey, '0', 'EX', 3600);
        this.memActiveCallIds.get(tenantId)?.delete(callId);
        return true;
      } catch (err) {
        this.markRedisDown(err);
      }
    }

    if (this.memReleasedSlots.has(guardKey)) {
      return false;
    }
    const activeSet = this.memActiveCallIds.get(tenantId);
    if (!activeSet || !activeSet.has(callId)) {
      return false;
    }
    if (this.memReleasedSlots.size >= 2000) {
      const oldest = this.memReleasedSlots.values().next().value;
      if (oldest) this.memReleasedSlots.delete(oldest);
    }
    this.memReleasedSlots.add(guardKey);
    activeSet.delete(callId);
    const cur = this.memConcurrent.get(tenantId) || 0;
    this.memConcurrent.set(tenantId, Math.max(0, cur - 1));
    return true;
  }

  public async releaseCallSlot(tenantId: string, callId: string): Promise<void> {
    await this.releaseCallSlotIdempotent(tenantId, callId);
  }

  public getConcurrentCount(tenantId: string): number {
    return this.memConcurrent.get(tenantId) || 0;
  }

  public async isProviderAllowed(
    tenantId: string,
    stage: 'stt' | 'llm' | 'tts',
    providerName: string
  ): Promise<boolean> {
    const limits = await this.getTenantLimits(tenantId);
    const list = limits.allowedProviders[stage];
    return !list || list.length === 0 || list.includes(providerName);
  }

  /**
   * Fair-scheduling bulkhead per tenant for LLM & TTS concurrency.
   */
  public async acquireProviderBulkhead(
    tenantId: string,
    stage: 'llm' | 'tts'
  ): Promise<{ acquired: boolean; release: () => void }> {
    const limits = await this.getTenantLimits(tenantId);
    const map = stage === 'llm' ? this.activeLlmByTenant : this.activeTtsByTenant;
    const cap = stage === 'llm' ? limits.maxConcurrentLlm : limits.maxConcurrentTts;
    const cur = map.get(tenantId) || 0;
    if (cur >= cap) {
      return { acquired: false, release: () => {} };
    }
    map.set(tenantId, cur + 1);
    let released = false;
    return {
      acquired: true,
      release: () => {
        if (released) return;
        released = true;
        map.set(tenantId, Math.max(0, (map.get(tenantId) || 1) - 1));
      },
    };
  }

  public async recordUsage(input: {
    tenantId: string;
    calls?: number;
    callSeconds?: number;
    sttSeconds?: number;
    llmInputTokens?: number;
    llmOutputTokens?: number;
    ttsChars?: number;
  }): Promise<DailyTenantUsage> {
    const { key, date } = this.getDayKey(input.tenantId);
    const existing = this.memDailyUsage.get(key) || {
      tenantId: input.tenantId,
      date,
      calls: 0,
      minutes: 0,
      sttSeconds: 0,
      llmInputTokens: 0,
      llmOutputTokens: 0,
      ttsChars: 0,
    };

    const addMinutes = input.callSeconds ? Math.round((input.callSeconds / 60) * 1000) / 1000 : 0;
    existing.calls += input.calls || 0;
    existing.minutes = Math.round((existing.minutes + addMinutes) * 1000) / 1000;
    existing.sttSeconds = Math.round((existing.sttSeconds + (input.sttSeconds || 0)) * 1000) / 1000;
    existing.llmInputTokens += input.llmInputTokens || 0;
    existing.llmOutputTokens += input.llmOutputTokens || 0;
    existing.ttsChars += input.ttsChars || 0;
    this.memDailyUsage.set(key, existing);

    if (addMinutes > 0) {
      const mKey = this.getMonthKey(input.tenantId);
      const redis = this.getActiveRedis();
      let usedRedis = false;
      if (redis) {
        try {
          await redis.incrbyfloat(`voice:quota:month:${mKey}`, addMinutes);
          await redis.expire(`voice:quota:month:${mKey}`, 35 * 24 * 3600);
          usedRedis = true;
        } catch (err) {
          this.markRedisDown(err);
        }
      }
      if (!usedRedis) {
        this.memMonthlyMinutes.set(mKey, (this.memMonthlyMinutes.get(mKey) || 0) + addMinutes);
      }
    }

    return { ...existing };
  }

  public async getMonthlyMinutes(tenantId: string): Promise<number> {
    const mKey = this.getMonthKey(tenantId);
    const redis = this.getActiveRedis();
    if (redis) {
      try {
        const val = await redis.get(`voice:quota:month:${mKey}`);
        return val ? Number(val) : 0;
      } catch (err) {
        this.markRedisDown(err);
      }
    }
    return this.memMonthlyMinutes.get(mKey) || 0;
  }

  public setMonthlyMinutesForTest(tenantId: string, minutes: number): void {
    this.memMonthlyMinutes.set(this.getMonthKey(tenantId), minutes);
  }

  public async getUsageReport(tenantId?: string): Promise<{
    daily: DailyTenantUsage[];
    monthlyMinutes: Record<string, number>;
  }> {
    const daily = Array.from(this.memDailyUsage.values()).filter(
      (u) => !tenantId || u.tenantId === tenantId
    );
    const monthlyMinutes: Record<string, number> = {};
    if (tenantId) {
      monthlyMinutes[tenantId] = await this.getMonthlyMinutes(tenantId);
    } else {
      for (const [k, v] of this.memMonthlyMinutes.entries()) {
        monthlyMinutes[k.split(':')[0]] = v;
      }
    }
    return { daily, monthlyMinutes };
  }
}

export const tenantIsolation = new TenantIsolationService();
