import { prisma } from '../../config/database';
import { bumpTenantKbVersion, getRedisJson, setRedisJson } from '../../config/redis';
import { faqMemoryCache } from './faq.cache';
import { faqMetrics } from './faq.metrics';

export const FAQ_INVALIDATION_CHANNEL = 'faq:invalidate';

export interface FaqInvalidationEvent {
  eventId: string;
  tenantId: string;
  faqId: string;
  eventType: 'FAQ_UPDATED' | 'FAQ_DELETED';
  timestamp: number;
}

/**
 * L2 Redis FAQ exact-match cache helpers (reuses existing config/redis.ts).
 * Gracefully degrades to null on Redis unavailability.
 */
export async function getL2CachedFaq<T>(
  tenantId: string,
  normalizedQuery: string,
  agentId?: string | null
): Promise<T | null> {
  const scope = agentId ? `${agentId}` : 'global';
  const key = `faq:l2:${tenantId}:${scope}:${normalizedQuery}`;
  return getRedisJson<T>(key);
}

export async function setL2CachedFaq(
  tenantId: string,
  normalizedQuery: string,
  value: unknown,
  agentId?: string | null,
  ttlSeconds = 300
): Promise<void> {
  const scope = agentId ? `${agentId}` : 'global';
  const key = `faq:l2:${tenantId}:${scope}:${normalizedQuery}`;
  await setRedisJson(key, value, ttlSeconds);
}

/**
 * In-process + cross-instance invalidation handler.
 * Idempotent: tracks recently processed eventIds to avoid duplicate work.
 */
export class FaqOutboxProcessor {
  private processedEventIds = new Set<string>();
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;

  public handleInvalidationEvent(event: FaqInvalidationEvent): boolean {
    if (!event?.eventId || this.processedEventIds.has(event.eventId)) {
      return false;
    }
    this.processedEventIds.add(event.eventId);
    if (this.processedEventIds.size > 5000) {
      const first = this.processedEventIds.values().next().value;
      if (first) this.processedEventIds.delete(first);
    }

    faqMemoryCache.invalidateTenant(event.tenantId);
    return true;
  }

  /**
   * Processes pending faq_outbox rows with idempotency and retry safety.
   */
  public async processPendingOutbox(limit = 50): Promise<number> {
    if (this.isProcessing) return 0;
    this.isProcessing = true;
    let processed = 0;

    try {
      const pending = await prisma.faqOutbox.findMany({
        where: { processedAt: null },
        orderBy: { createdAt: 'asc' },
        take: limit,
      });
      faqMetrics.setGauge('faq_outbox_pending_events', pending.length);

      for (const row of pending) {
        try {
          const event: FaqInvalidationEvent = {
            eventId: row.id,
            tenantId: row.tenantId,
            faqId: row.faqId,
            eventType: (row.eventType as 'FAQ_UPDATED' | 'FAQ_DELETED') || 'FAQ_UPDATED',
            timestamp: row.createdAt.getTime(),
          };

          this.handleInvalidationEvent(event);
          await bumpTenantKbVersion(row.tenantId).catch(() => {});

          await prisma.faqOutbox.update({
            where: { id: row.id },
            data: { processedAt: new Date() },
          });
          processed++;
        } catch {
          faqMetrics.inc('faq_outbox_retry_total');
          // Leave processedAt = null so next poll retries automatically
        }
      }
    } finally {
      this.isProcessing = false;
    }

    return processed;
  }

  public start(intervalMs = 5000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.processPendingOutbox().catch(() => {});
    }, intervalMs);
    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const faqOutboxProcessor = new FaqOutboxProcessor();
