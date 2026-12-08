import crypto from 'crypto';
import {
  getOrCreateSharedRedisClient,
  getRedisJson,
  setRedisJson,
} from '../../../config/redis';

export interface CacheStore<T> {
  get(key: string): Promise<T | null>;
  set(key: string, value: T, ttlMs: number): Promise<void>;
  del(key: string): Promise<void>;
}

interface L1Entry<T> {
  value: T;
  expiresAt: number;
}

export interface PubSubClientLike {
  publish(channel: string, message: string): Promise<unknown>;
}

export interface SubClientLike {
  subscribe(channel: string): Promise<unknown>;
  on(event: string, listener: (...args: any[]) => void): unknown;
}

const CACHE_INVALIDATE_CHANNEL = 'cache:invalidate';

type InvalidationListener = (key: string) => void;
const localInvalidationListeners = new Set<InvalidationListener>();

export function onCacheInvalidation(listener: InvalidationListener): () => void {
  localInvalidationListeners.add(listener);
  return () => {
    localInvalidationListeners.delete(listener);
  };
}

export function publishCacheInvalidation(key: string): void {
  for (const listener of localInvalidationListeners) {
    try {
      listener(key);
    } catch {}
  }
}

/**
 * Two-tier CacheStore:
 * - L1: Fast bounded in-memory Map (0ms hot-path reads)
 * - L2: Redis JSON store + Redis Pub/Sub cross-instance invalidation
 */
export class LayeredCacheStore<T> implements CacheStore<T> {
  private readonly l1 = new Map<string, L1Entry<T>>();
  private readonly namespace: string;
  private readonly maxL1Entries: number;
  private readonly serializeBuffer: boolean;
  public readonly originInstanceId: string;
  private publisher: PubSubClientLike | null = null;
  private subscriber: SubClientLike | null = null;

  constructor(options: {
    namespace: string;
    maxL1Entries?: number;
    serializeBuffer?: boolean;
    originInstanceId?: string;
    pubSub?: { publisher: PubSubClientLike; subscriber: SubClientLike };
  }) {
    this.namespace = options.namespace;
    this.maxL1Entries = options.maxL1Entries ?? 200;
    this.serializeBuffer = Boolean(options.serializeBuffer);
    this.originInstanceId = options.originInstanceId || `inst-${crypto.randomUUID().slice(0, 8)}`;

    onCacheInvalidation((invalidatedKey) => {
      this.evictLocal(invalidatedKey);
    });

    if (options.pubSub) {
      this.attachPubSub(options.pubSub.publisher, options.pubSub.subscriber);
    } else if (process.env.REDIS_URL && process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
      try {
        const pub = getOrCreateSharedRedisClient('pubsub-pub');
        const sub = getOrCreateSharedRedisClient('pubsub-sub');
        if (pub && sub) {
          this.attachPubSub(pub, sub);
        }
      } catch {
        // Fallback to in-process invalidation
      }
    }
  }

  private attachPubSub(publisher: PubSubClientLike, subscriber: SubClientLike): void {
    this.publisher = publisher;
    this.subscriber = subscriber;

    const doSubscribe = () => {
      void Promise.resolve(subscriber.subscribe(CACHE_INVALIDATE_CHANNEL)).catch(() => {});
    };

    subscriber.on('ready', doSubscribe);
    subscriber.on('reconnecting', doSubscribe);
    subscriber.on('message', (channel: string, rawMsg: string) => {
      if (channel !== CACHE_INVALIDATE_CHANNEL) return;
      try {
        const parsed = JSON.parse(rawMsg) as { key?: string; originInstanceId?: string };
        if (!parsed.key || parsed.originInstanceId === this.originInstanceId) {
          return; // Ignore own invalidation messages
        }
        this.evictLocal(parsed.key);
      } catch {}
    });

    doSubscribe();
  }

  private evictLocal(invalidatedKey: string): void {
    if (invalidatedKey === '*' || invalidatedKey.startsWith(`${this.namespace}:`)) {
      const rawKey = invalidatedKey === '*' ? '*' : invalidatedKey.slice(this.namespace.length + 1);
      if (rawKey === '*') {
        this.l1.clear();
      } else {
        this.l1.delete(rawKey);
      }
    }
  }

  public getSyncL1(key: string): T | null {
    const entry = this.l1.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.l1.delete(key);
      return null;
    }
    return entry.value;
  }

  public async get(key: string): Promise<T | null> {
    const local = this.getSyncL1(key);
    if (local !== null) return local;

    const l2Key = `${this.namespace}:${key}`;
    const remote = await getRedisJson<unknown>(l2Key);
    if (remote === null || remote === undefined) return null;

    let decoded: T;
    if (this.serializeBuffer && typeof remote === 'string') {
      decoded = Buffer.from(remote, 'base64') as unknown as T;
    } else {
      decoded = remote as T;
    }
    this.setL1(key, decoded, 30_000);
    return decoded;
  }

  public async set(key: string, value: T, ttlMs: number): Promise<void> {
    this.setL1(key, value, ttlMs);
    const l2Key = `${this.namespace}:${key}`;
    const payload =
      this.serializeBuffer && Buffer.isBuffer(value) ? value.toString('base64') : value;
    await setRedisJson(l2Key, payload, Math.max(1, Math.ceil(ttlMs / 1000)));
  }

  public async del(key: string): Promise<void> {
    this.l1.delete(key);
    const fullKey = `${this.namespace}:${key}`;
    publishCacheInvalidation(fullKey);
    if (this.publisher) {
      await Promise.resolve(
        this.publisher.publish(
          CACHE_INVALIDATE_CHANNEL,
          JSON.stringify({ key: fullKey, originInstanceId: this.originInstanceId })
        )
      ).catch(() => {});
    }
  }

  private setL1(key: string, value: T, ttlMs: number): void {
    if (this.l1.size >= this.maxL1Entries) {
      const oldestKey = this.l1.keys().next().value;
      if (oldestKey !== undefined) this.l1.delete(oldestKey);
    }
    this.l1.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }
}
