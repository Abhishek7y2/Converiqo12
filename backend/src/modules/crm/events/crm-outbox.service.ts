import crypto from 'crypto';
import { prisma } from '../../../config/database';
import { crmEventBus, CrmEntityType, CrmEventName } from './crm-event-bus';

export type OutboxStatus = 'PENDING_PUBLISH' | 'PUBLISHED' | 'DEAD_LETTER';

export interface OutboxRecordInput {
  tenantId: string;
  event: CrmEventName;
  entityId: string;
  entityType: CrmEntityType;
  data?: Record<string, unknown>;
  idempotencyKey?: string;
}

const MAX_OUTBOX_RETRIES = 3;

export class CrmOutboxService {
  /**
   * Persists a durable outbox record inside the caller's Prisma transaction (or root prisma),
   * preventing database/event split-brain.
   */
  public async recordInTransaction(
    tx: any,
    input: OutboxRecordInput
  ): Promise<{ id: string; idempotencyKey: string }> {
    const idempotencyKey =
      input.idempotencyKey ||
      crypto
        .createHash('sha256')
        .update(`${input.tenantId}:${input.event}:${input.entityId}:${Date.now()}`)
        .digest('hex')
        .slice(0, 64);

    if (typeof tx?.entityJourneyEvent?.create !== 'function') {
      return { id: `noop-${idempotencyKey.slice(0, 8)}`, idempotencyKey };
    }

    const created = await tx.entityJourneyEvent.create({
      data: {
        tenantId: input.tenantId,
        entityType: 'CRM_OUTBOX',
        entityId: input.entityId,
        eventType: input.event,
        newState: 'PENDING_PUBLISH',
        description: `Outbox event ${input.event} for ${input.entityType}:${input.entityId}`,
        idempotencyKey,
        metadata: JSON.stringify({
          entityType: input.entityType,
          data: input.data || {},
          retryCount: 0,
          nextRetryAt: new Date().toISOString(),
        }),
      },
    });

    return { id: created.id, idempotencyKey };
  }

  /**
   * Flushes pending outbox records in FIFO order per creation time, with retry + dead-letter handling.
   */
  public async flushPending(
    limit = 50,
    publisher: (ev: OutboxRecordInput) => unknown = (ev) => crmEventBus.publish(ev)
  ): Promise<{ published: number; retried: number; deadLettered: number }> {
    const pending = await prisma.entityJourneyEvent.findMany({
      where: {
        entityType: 'CRM_OUTBOX',
        newState: 'PENDING_PUBLISH',
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    const summary = { published: 0, retried: 0, deadLettered: 0 };
    const now = Date.now();

    for (const row of pending) {
      let meta: Record<string, any> = {};
      if (row.metadata) {
        try {
          meta = JSON.parse(row.metadata);
        } catch {
          meta = {};
        }
      }

      if (meta.nextRetryAt && new Date(meta.nextRetryAt).getTime() > now) {
        continue;
      }

      try {
        const res = await publisher({
          tenantId: row.tenantId,
          event: row.eventType as CrmEventName,
          entityId: row.entityId,
          entityType: (meta.entityType || 'lead') as CrmEntityType,
          data: meta.data || {},
          idempotencyKey: row.idempotencyKey || row.id,
          dedupeKey: row.idempotencyKey || row.id,
        } as OutboxRecordInput & { dedupeKey: string });

        if (!res) {
          throw new Error('Outbox event publication returned null');
        }

        await prisma.entityJourneyEvent.update({
          where: { id: row.id },
          data: {
            newState: 'PUBLISHED',
            metadata: JSON.stringify({
              ...meta,
              publishedAt: new Date().toISOString(),
            }),
          },
        });
        summary.published += 1;
      } catch (err: any) {
        const nextRetry = Number(meta.retryCount || 0) + 1;
        const isDead = nextRetry >= MAX_OUTBOX_RETRIES;
        const backoffMs = Math.min(60_000, 1000 * Math.pow(2, nextRetry));
        await prisma.entityJourneyEvent.update({
          where: { id: row.id },
          data: {
            newState: isDead ? 'DEAD_LETTER' : 'PENDING_PUBLISH',
            metadata: JSON.stringify({
              ...meta,
              retryCount: nextRetry,
              lastError: err?.message || 'Publish failed',
              nextRetryAt: new Date(now + backoffMs).toISOString(),
              ...(isDead ? { deadLetteredAt: new Date().toISOString() } : {}),
            }),
          },
        });
        if (isDead) summary.deadLettered += 1;
        else summary.retried += 1;
      }
    }

    return summary;
  }

  public publishNow(
    outbox: { id: string; idempotencyKey: string },
    input: OutboxRecordInput
  ): void {
    const published = crmEventBus.publish({
      ...input,
      dedupeKey: outbox.idempotencyKey,
    });
    if (published) {
      void this.markPublished(outbox.id);
    }
  }

  public async markPublished(outboxId: string): Promise<void> {
    if (!outboxId || outboxId.startsWith('noop-')) return;
    if (typeof prisma?.entityJourneyEvent?.update !== 'function') return;
    try {
      await prisma.entityJourneyEvent.update({
        where: { id: outboxId },
        data: { newState: 'PUBLISHED' },
      });
    } catch {
      // Non-fatal: outbox worker will reconcile idempotently on next tick
    }
  }

  public async getCounts(): Promise<{ pendingCount: number; deadLetterCount: number }> {
    if (typeof prisma?.entityJourneyEvent?.count !== 'function') {
      return { pendingCount: 0, deadLetterCount: 0 };
    }
    const [pendingCount, deadLetterCount] = await Promise.all([
      prisma.entityJourneyEvent.count({
        where: { entityType: 'CRM_OUTBOX', newState: 'PENDING_PUBLISH' },
      }),
      prisma.entityJourneyEvent.count({
        where: { entityType: 'CRM_OUTBOX', newState: 'DEAD_LETTER' },
      }),
    ]);
    return { pendingCount, deadLetterCount };
  }

  public async getDeadLetterEvents(tenantId: string, limit = 50) {
    return prisma.entityJourneyEvent.findMany({
      where: {
        tenantId,
        entityType: 'CRM_OUTBOX',
        newState: 'DEAD_LETTER',
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}

export const crmOutboxService = new CrmOutboxService();
