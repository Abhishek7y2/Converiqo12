import { env } from './env';

function getUpstashRestConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token || env.NODE_ENV === 'test' || process.env.VITEST) {
    return null;
  }
  return { url: url.replace(/\/+$/, ''), token };
}

async function runUpstashCommand<T = unknown>(command: Array<string | number>): Promise<T | null> {
  const cfg = getUpstashRestConfig();
  if (!cfg) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 800);

  try {
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: T };
    return data.result ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getTenantKbVersion(tenantId: string): Promise<string> {
  const ver = await runUpstashCommand<string | number>(['GET', `kb:ver:${tenantId}`]);
  return ver !== null && ver !== undefined ? String(ver) : '1';
}

export async function bumpTenantKbVersion(tenantId: string): Promise<void> {
  await runUpstashCommand(['INCR', `kb:ver:${tenantId}`]);
}

export async function getRedisJson<T>(key: string): Promise<T | null> {
  const raw = await runUpstashCommand<string>(['GET', key]);
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setRedisJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  try {
    const serialized = JSON.stringify(value);
    await runUpstashCommand(['SET', key, serialized, 'EX', ttlSeconds]);
  } catch {
    // Non-fatal cache write error
  }
}

type RedisClientLike = {
  status?: string;
  connect: () => Promise<void>;
  ping: () => Promise<string>;
  get: (key: string) => Promise<string | null>;
  set: (...args: any[]) => Promise<unknown>;
  del: (...args: any[]) => Promise<number>;
  scan: (...args: any[]) => Promise<[string, string[]]>;
  publish?: (channel: string, message: string) => Promise<unknown>;
  subscribe?: (channel: string) => Promise<unknown>;
  quit: () => Promise<unknown>;
  disconnect: () => void;
  on: (event: string, listener: (...args: any[]) => void) => unknown;
};

export type RedisClientRole =
  | 'cache'
  | 'pubsub-pub'
  | 'pubsub-sub'
  | 'bullmq-producer'
  | 'bullmq-worker';

export interface RedisConnectionMetrics {
  activeConnections: number;
  connectionCreationCount: number;
  reconnectCount: number;
  commandTimeouts: number;
  errorsByRole: Record<string, number>;
  cacheHits: number;
  cacheMisses: number;
  cacheBypasses: number;
  cacheCircuitOpen: boolean;
}

let sharedRedisClient: RedisClientLike | null = null;
let sharedRedisInitFailedUntil = 0;

const sharedRoleClients = new Map<string, RedisClientLike>();
const ownedClients = new Set<RedisClientLike>();
let cacheCircuitOpenUntil = 0;
let consecutiveCacheFailures = 0;

const redisMetrics: RedisConnectionMetrics = {
  activeConnections: 0,
  connectionCreationCount: 0,
  reconnectCount: 0,
  commandTimeouts: 0,
  errorsByRole: {},
  cacheHits: 0,
  cacheMisses: 0,
  cacheBypasses: 0,
  cacheCircuitOpen: false,
};

export function getRedisConnectionMetrics(): RedisConnectionMetrics {
  return {
    ...redisMetrics,
    errorsByRole: { ...redisMetrics.errorsByRole },
    cacheCircuitOpen: Date.now() < cacheCircuitOpenUntil,
  };
}

export function resetRedisConnectionMetricsForTest(): void {
  redisMetrics.activeConnections = 0;
  redisMetrics.connectionCreationCount = 0;
  redisMetrics.reconnectCount = 0;
  redisMetrics.commandTimeouts = 0;
  redisMetrics.errorsByRole = {};
  redisMetrics.cacheHits = 0;
  redisMetrics.cacheMisses = 0;
  redisMetrics.cacheBypasses = 0;
  cacheCircuitOpenUntil = 0;
  consecutiveCacheFailures = 0;
}

export function recordRedisCacheMetric(kind: 'hit' | 'miss' | 'bypass'): void {
  if (kind === 'hit') redisMetrics.cacheHits += 1;
  else if (kind === 'miss') redisMetrics.cacheMisses += 1;
  else redisMetrics.cacheBypasses += 1;
}

function attachDiagnosticListeners(client: RedisClientLike, role: string): void {
  let countedActive = false;
  client.on('connect', () => {
    if (!countedActive) {
      countedActive = true;
      redisMetrics.activeConnections += 1;
    }
  });
  client.on('reconnecting', () => {
    redisMetrics.reconnectCount += 1;
  });
  client.on('close', () => {
    if (countedActive) {
      countedActive = false;
      redisMetrics.activeConnections = Math.max(0, redisMetrics.activeConnections - 1);
    }
  });
  client.on('error', (err: unknown) => {
    redisMetrics.errorsByRole[role] = (redisMetrics.errorsByRole[role] || 0) + 1;
    const msg = err instanceof Error ? err.message : String(err || '');
    if (/timed out/i.test(msg)) {
      redisMetrics.commandTimeouts += 1;
    }
  });
}

export function resolveRedisClientTimeouts(redisUrl?: string): {
  isLocal: boolean;
  connectTimeout: number;
  commandTimeout: number;
} {
  const isLocal = /127\.0\.0\.1|localhost/i.test(redisUrl || '');
  const envConnect = Number(process.env.REDIS_CONNECT_TIMEOUT_MS);
  const envCommand = Number(process.env.REDIS_COMMAND_TIMEOUT_MS);
  return {
    isLocal,
    connectTimeout:
      Number.isFinite(envConnect) && envConnect > 0 ? envConnect : isLocal ? 2000 : 5000,
    commandTimeout:
      Number.isFinite(envCommand) && envCommand > 0 ? envCommand : isLocal ? 2000 : 5000,
  };
}

/**
 * Central Redis client factory for shared non-blocking roles ('cache', 'pubsub-pub', 'pubsub-sub', 'bullmq-producer').
 * Preserves maxRetriesPerRequest: null for BullMQ producers and bounded fail-fast settings for cache clients.
 */
export function getOrCreateSharedRedisClient(
  role: Exclude<RedisClientRole, 'bullmq-worker'>
): any | null {
  if (!process.env.REDIS_URL || env.NODE_ENV === 'test' || process.env.VITEST) {
    return null;
  }
  const existing = sharedRoleClients.get(role);
  if (existing) {
    return existing;
  }

  try {
    // Synchronous require avoids async races during module initialization
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('ioredis');
    const RedisCtor = mod.default ?? mod;
    const timeouts = resolveRedisClientTimeouts(process.env.REDIS_URL);
    const isBullMq = role === 'bullmq-producer';
    const isSub = role === 'pubsub-sub';

    const client = new RedisCtor(process.env.REDIS_URL, {
      connectionName: `converiqo:${role}`,
      maxRetriesPerRequest: isBullMq ? null : 1,
      enableReadyCheck: !isBullMq,
      enableOfflineQueue: isBullMq || isSub ? true : false,
      connectTimeout: timeouts.connectTimeout,
      commandTimeout: isBullMq ? Math.max(timeouts.commandTimeout, 3000) : Math.min(timeouts.commandTimeout, 2000),
      retryStrategy: (times: number) => (times > 5 ? Math.min(times * 1000, 10_000) : Math.min(times * 250, 2000)),
    });

    redisMetrics.connectionCreationCount += 1;
    attachDiagnosticListeners(client, role);
    sharedRoleClients.set(role, client);
    ownedClients.add(client);
    return client;
  } catch {
    redisMetrics.errorsByRole[role] = (redisMetrics.errorsByRole[role] || 0) + 1;
    return null;
  }
}

/**
 * Dedicated Redis connection factory for blocking BullMQ Workers / QueueEvents.
 */
export function createDedicatedRedisConnection(workerName: string): any | null {
  if (!process.env.REDIS_URL || env.NODE_ENV === 'test' || process.env.VITEST) {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('ioredis');
    const RedisCtor = mod.default ?? mod;
    const client = new RedisCtor(process.env.REDIS_URL, {
      connectionName: `converiqo:bullmq-worker:${workerName}`,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });
    redisMetrics.connectionCreationCount += 1;
    attachDiagnosticListeners(client, `bullmq-worker:${workerName}`);
    ownedClients.add(client);
    return client;
  } catch {
    redisMetrics.errorsByRole[`bullmq-worker:${workerName}`] =
      (redisMetrics.errorsByRole[`bullmq-worker:${workerName}`] || 0) + 1;
    return null;
  }
}

/**
 * Executes a non-critical cache operation with a short circuit-breaker cooldown.
 * Never use this for authentication, tenant isolation, authorization, or rate limiting.
 */
export async function runNonCriticalCacheOp<T>(
  op: () => Promise<T>,
  fallbackValue: T
): Promise<{ value: T; bypassed: boolean }> {
  if (Date.now() < cacheCircuitOpenUntil) {
    redisMetrics.cacheBypasses += 1;
    return { value: fallbackValue, bypassed: true };
  }
  try {
    const value = await op();
    consecutiveCacheFailures = 0;
    return { value, bypassed: false };
  } catch (err) {
    consecutiveCacheFailures += 1;
    const msg = err instanceof Error ? err.message : String(err || '');
    if (/timed out/i.test(msg)) {
      redisMetrics.commandTimeouts += 1;
    }
    if (consecutiveCacheFailures >= 2) {
      cacheCircuitOpenUntil = Date.now() + 15_000;
    }
    redisMetrics.cacheBypasses += 1;
    return { value: fallbackValue, bypassed: true };
  }
}

/**
 * Returns a single shared IORedis client for lightweight key/value and readiness checks.
 * Avoids opening duplicate TCP connections across modules or per /ready probe.
 */
export async function getSharedRedisClient(): Promise<RedisClientLike | null> {
  if (!process.env.REDIS_URL || env.NODE_ENV === 'test' || process.env.VITEST) {
    return null;
  }
  if (sharedRedisClient) {
    return sharedRedisClient;
  }
  if (Date.now() < sharedRedisInitFailedUntil) {
    return null;
  }
  try {
    const mod = await import('ioredis');
    const RedisCtor = (mod as any).default ?? mod;
    const timeouts = resolveRedisClientTimeouts(process.env.REDIS_URL);
    const client: RedisClientLike = new RedisCtor(process.env.REDIS_URL, {
      connectionName: 'converiqo:shared-readiness',
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: timeouts.connectTimeout,
      commandTimeout: timeouts.commandTimeout,
      enableOfflineQueue: false,
      retryStrategy: (times: number) => (times > 2 ? null : Math.min(times * 500, 2000)),
    });
    redisMetrics.connectionCreationCount += 1;
    attachDiagnosticListeners(client, 'shared-readiness');
    client.on('error', () => {
      sharedRedisInitFailedUntil = Date.now() + 30_000;
    });
    sharedRedisClient = client;
    ownedClients.add(client);
    return client;
  } catch {
    sharedRedisInitFailedUntil = Date.now() + 30_000;
    return null;
  }
}

export async function closeSharedRedisClient(): Promise<void> {
  if (!sharedRedisClient) return;
  const client = sharedRedisClient;
  sharedRedisClient = null;
  ownedClients.delete(client);
  try {
    await client.quit();
  } catch {
    try {
      client.disconnect();
    } catch {}
  }
}

export async function closeAllOwnedRedisClients(): Promise<void> {
  const clients = Array.from(ownedClients);
  ownedClients.clear();
  sharedRoleClients.clear();
  sharedRedisClient = null;
  await Promise.all(
    clients.map(async (client) => {
      try {
        await client.quit();
      } catch {
        try {
          client.disconnect();
        } catch {}
      }
    })
  );
  redisMetrics.activeConnections = 0;
}

export async function isRedisHealthy(): Promise<boolean> {
  if (env.NODE_ENV === 'test' || process.env.VITEST) {
    return true;
  }
  const cfg = getUpstashRestConfig();
  if (!cfg && !process.env.REDIS_URL) {
    // Local / test fallback mode without Redis configured
    return true;
  }
  if (cfg) {
    const res = await runUpstashCommand<string>(['PING']);
    return res === 'PONG';
  }
  if (process.env.REDIS_URL) {
    const client = await getSharedRedisClient();
    if (!client) return false;
    try {
      if (client.status === 'wait') {
        await client.connect();
      }
      const pong = await client.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }
  return true;
}
