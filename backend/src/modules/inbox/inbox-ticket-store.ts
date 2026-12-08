import crypto from 'crypto';
import Redis from 'ioredis';
import { env } from '../../config/env';
import { ServiceUnavailableError } from '../../utils/errors';

export interface ConnectionTicket {
  tenantId: string;
  userId: string;
  expiresAt: number;
}

export class InboxTicketStore {
  private localMap = new Map<string, ConnectionTicket>();
  private redis: Redis | null = null;
  private redisConnected = false;

  constructor() {
    this.initRedis();
  }

  private initRedis() {
    if (env.REDIS_URL || (env.REDIS_HOST && env.NODE_ENV !== 'test')) {
      try {
        const opts: any = env.REDIS_URL || {
          host: env.REDIS_HOST,
          port: env.REDIS_PORT,
          password: env.REDIS_PASSWORD || undefined,
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
        };
        this.redis = new Redis(opts);
        this.redis.on('connect', () => {
          this.redisConnected = true;
        });
        this.redis.on('error', () => {
          this.redisConnected = false;
        });
        this.redis.connect().catch(() => {
          this.redisConnected = false;
        });
      } catch {
        this.redisConnected = false;
      }
    }
  }

  /**
   * Returns current Redis connection status.
   */
  public isRedisConnected(): boolean {
    return !!(this.redis && this.redisConnected);
  }

  /**
   * Sets the Redis connection state flag (primarily for testing failure injection).
   */
  public setRedisConnected(connected: boolean): void {
    this.redisConnected = connected;
  }

  /**
   * Allows test suites or custom runners to inject a Redis client test double.
   */
  public setRedisClient(client: Redis | null): void {
    this.redis = client;
    this.redisConnected = !!client;
  }

  /**
   * Generates a single-use 64-character connection ticket.
   * Stored with explicit TTL in Redis (or in-memory local map for dev/test).
   * In production (NODE_ENV === 'production'), fails closed with 503 if Redis is disconnected.
   */
  public createTicket(tenantId: string, userId: string, ttlSeconds: number = 60): string {
    const isProd = process.env.NODE_ENV === 'production' || env.NODE_ENV === 'production';
    if (isProd && (!this.redis || !this.redisConnected)) {
      throw new ServiceUnavailableError(
        'Shared Redis ticket store unavailable in production cluster',
        'SERVICE_UNAVAILABLE'
      );
    }

    const ticketId = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + ttlSeconds * 1000;
    const ticketData: ConnectionTicket = { tenantId, userId, expiresAt };

    if (!isProd) {
      this.localMap.set(ticketId, ticketData);
    }

    if (this.redis && this.redisConnected) {
      this.redis
        .set(`ws:inbox:ticket:${ticketId}`, JSON.stringify(ticketData), 'EX', Math.max(1, ttlSeconds))
        .catch(() => {});
    }

    return ticketId;
  }

  /**
   * Async variant that guarantees Redis persistence before returning.
   */
  public async createTicketAsync(tenantId: string, userId: string, ttlSeconds: number = 60): Promise<string> {
    const isProd = process.env.NODE_ENV === 'production' || env.NODE_ENV === 'production';
    if (isProd && (!this.redis || !this.redisConnected)) {
      throw new ServiceUnavailableError(
        'Shared Redis ticket store unavailable in production cluster',
        'SERVICE_UNAVAILABLE'
      );
    }

    const ticketId = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + ttlSeconds * 1000;
    const ticketData: ConnectionTicket = { tenantId, userId, expiresAt };

    if (!isProd) {
      this.localMap.set(ticketId, ticketData);
    }

    if (this.redis && this.redisConnected) {
      await this.redis.set(`ws:inbox:ticket:${ticketId}`, JSON.stringify(ticketData), 'EX', Math.max(1, ttlSeconds));
    }

    return ticketId;
  }

  /**
   * Atomically consumes a ticket.
   * If ticket does not exist, has expired, or was already consumed, returns null.
   * In production, fails closed (returns null) if Redis is unavailable; does not fall back to process memory.
   */
  public async consumeTicket(ticketId: string): Promise<ConnectionTicket | null> {
    const isProd = process.env.NODE_ENV === 'production' || env.NODE_ENV === 'production';

    // 1. Try Redis atomic consumption if connected
    if (this.redis && this.redisConnected) {
      try {
        let raw: string | null = null;
        if (typeof (this.redis as any).getdel === 'function') {
          raw = await (this.redis as any).getdel(`ws:inbox:ticket:${ticketId}`);
        } else {
          const lua = `
            local val = redis.call('GET', KEYS[1])
            if val then
              redis.call('DEL', KEYS[1])
            end
            return val
          `;
          raw = (await this.redis.eval(lua, 1, `ws:inbox:ticket:${ticketId}`)) as string | null;
        }

        if (raw) {
          this.localMap.delete(ticketId);
          const parsed = JSON.parse(raw) as ConnectionTicket;
          if (Date.now() > parsed.expiresAt) return null;
          return parsed;
        }
      } catch {
        if (isProd) {
          // In production, do not fall back to local map on Redis communication error
          return null;
        }
        // Fall back to local map on Redis failure only in development / test
      }
    }

    // In production, if Redis is down or ticket was not in Redis, fail closed
    if (isProd) {
      return null;
    }

    // 2. Consume from local map (allowed only in test / development)
    const ticket = this.localMap.get(ticketId);
    if (!ticket) {
      return null;
    }

    this.localMap.delete(ticketId); // Atomic single-use consumption

    if (Date.now() > ticket.expiresAt) {
      return null;
    }

    return ticket;
  }

  public pruneExpired(): void {
    const now = Date.now();
    for (const [id, ticket] of this.localMap.entries()) {
      if (now > ticket.expiresAt) {
        this.localMap.delete(id);
      }
    }
  }

  public clear(): void {
    this.localMap.clear();
  }
}

export const inboxTicketStore = new InboxTicketStore();
