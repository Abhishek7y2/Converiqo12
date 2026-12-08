import crypto from 'crypto';
import { z } from 'zod';
import { getOrCreateSharedRedisClient } from '../../../config/redis';
import { inboxGateway } from '../../inbox/inbox.gateway';

export type CrmEntityType =
  | 'lead'
  | 'contact'
  | 'organization'
  | 'deal'
  | 'task'
  | 'followup'
  | 'appointment'
  | 'order'
  | 'invoice'
  | 'reminder'
  | 'conversation';

export type CrmEventName =
  | 'crm.lead.created'
  | 'crm.lead.updated'
  | 'crm.contact.updated'
  | 'crm.deal.updated'
  | 'crm.task.created'
  | 'crm.task.updated'
  | 'crm.followup.scheduled'
  | 'crm.followup.updated'
  | 'crm.appointment.scheduled'
  | 'crm.order.created'
  | 'crm.order.updated'
  | 'crm.invoice.created'
  | 'crm.reminder.sent'
  | 'crm.reminder.failed'
  | 'crm.inbox.activity_created'
  | 'crm.dashboard.metrics_updated';

export const CrmRealtimeEventSchema = z.object({
  eventId: z.string().min(1),
  event: z.string().min(3),
  version: z.literal(1),
  sequence: z.number().int().nonnegative().optional(),
  tenantId: z.string().min(1),
  entityId: z.string().min(1),
  entityType: z.enum([
    'lead',
    'contact',
    'organization',
    'deal',
    'task',
    'followup',
    'appointment',
    'order',
    'invoice',
    'reminder',
    'conversation',
    'dashboard',
  ]),
  timestamp: z.string().datetime({ offset: true }),
  data: z.record(z.string(), z.unknown()),
});

export interface CrmRealtimeEvent {
  eventId: string;
  event: CrmEventName;
  version: 1;
  sequence?: number;
  tenantId: string;
  entityId: string;
  entityType: CrmEntityType | 'dashboard';
  timestamp: string;
  data: Record<string, unknown>;
}

const CRM_REDIS_CHANNEL = 'converiqo:crm:events';
const DEDUPE_TTL_MS = 5 * 60_000;
const MAX_DEDUPE_ENTRIES = 2000;

const SENSITIVE_KEYS = new Set([
  'phone',
  'mobile',
  'customerPhone',
  'whatsappNumber',
  'email',
  'customerEmail',
  'password',
  'token',
  'secret',
  'transcript',
  'rawBody',
]);

function sanitizeEventData(data: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (SENSITIVE_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

class CrmEventBus {
  private readonly instanceId = `crm-${crypto.randomUUID().slice(0, 8)}`;
  private readonly seenEvents = new Map<string, number>();
  private readonly tenantSequences = new Map<string, number>();
  private redisSubscribed = false;
  private localSubscribers = new Set<(ev: CrmRealtimeEvent) => void>();
  private eventsPublished = 0;
  private eventsFailed = 0;
  private redisPublishFailures = 0;
  private lastDeliveryLatencyMs = 0;

  private nextSequence(tenantId: string): number {
    const next = (this.tenantSequences.get(tenantId) || 0) + 1;
    this.tenantSequences.set(tenantId, next);
    return next;
  }

  public subscribeLocal(listener: (ev: CrmRealtimeEvent) => void): () => void {
    this.localSubscribers.add(listener);
    return () => {
      this.localSubscribers.delete(listener);
    };
  }

  public initRedisDistribution(): void {
    if (this.redisSubscribed) return;
    const sub = getOrCreateSharedRedisClient('pubsub-sub');
    if (!sub) return;
    this.redisSubscribed = true;

    const doSubscribe = () => {
      void Promise.resolve(sub.subscribe(CRM_REDIS_CHANNEL)).catch(() => {});
    };

    if (sub.status === 'ready') {
      doSubscribe();
    } else {
      sub.on('ready', doSubscribe);
    }

    sub.on('message', (channel: string, raw: string) => {
      if (channel !== CRM_REDIS_CHANNEL) return;
      try {
        const msg = JSON.parse(raw) as { origin?: string; payload?: CrmRealtimeEvent };
        if (!msg?.payload || msg.origin === this.instanceId) return;
        const parsed = CrmRealtimeEventSchema.safeParse(msg.payload);
        if (!parsed.success) return;
        this.deliverLocally(msg.payload);
      } catch {
        // Ignore malformed pub/sub message
      }
    });
  }

  private isDuplicate(dedupeKey: string, now = Date.now()): boolean {
    const existing = this.seenEvents.get(dedupeKey);
    if (existing && now - existing < DEDUPE_TTL_MS) {
      return true;
    }
    this.seenEvents.set(dedupeKey, now);
    if (this.seenEvents.size > MAX_DEDUPE_ENTRIES) {
      for (const [k, ts] of this.seenEvents.entries()) {
        if (now - ts >= DEDUPE_TTL_MS || this.seenEvents.size > MAX_DEDUPE_ENTRIES) {
          this.seenEvents.delete(k);
        }
      }
    }
    return false;
  }

  private deliverLocally(event: CrmRealtimeEvent): void {
    if (this.isDuplicate(event.eventId)) return;
    inboxGateway.broadcastCrmEvent(event.tenantId, event);
    for (const listener of this.localSubscribers) {
      try {
        listener(event);
      } catch {}
    }
  }

  /**
   * Validates, deduplicates, strips sensitive PII, logs, and publishes a tenant-scoped CRM event.
   * Call strictly AFTER the underlying database commit succeeds.
   */
  public publish(input: {
    tenantId: string;
    event: CrmEventName;
    entityId: string;
    entityType: CrmEntityType | 'dashboard';
    data?: Record<string, unknown>;
    dedupeKey?: string;
  }): CrmRealtimeEvent | null {
    if (!input.tenantId || !input.entityId) return null;

    const dedupeToken = input.dedupeKey
      ? `${input.tenantId}:${input.event}:${input.dedupeKey}`
      : null;
    if (dedupeToken && this.isDuplicate(dedupeToken)) {
      return null;
    }

    const payload: CrmRealtimeEvent = {
      eventId: crypto.randomUUID(),
      event: input.event,
      version: 1,
      sequence: this.nextSequence(input.tenantId),
      tenantId: input.tenantId,
      entityId: input.entityId,
      entityType: input.entityType,
      timestamp: new Date().toISOString(),
      data: sanitizeEventData(input.data || {}),
    };

    const validated = CrmRealtimeEventSchema.safeParse(payload);
    if (!validated.success) {
      this.eventsFailed += 1;
      console.warn('[CrmEventBus] Rejected invalid CRM event payload', validated.error.flatten());
      return null;
    }

    console.info(
      JSON.stringify({
        event: 'CrmRealtimeEventPublished',
        eventId: payload.eventId,
        crmEvent: payload.event,
        sequence: payload.sequence,
        tenantId: payload.tenantId,
        entityType: payload.entityType,
        entityId: payload.entityId,
        timestamp: payload.timestamp,
      })
    );

    const startMs = performance.now();
    this.deliverLocally(payload);
    this.lastDeliveryLatencyMs = Number((performance.now() - startMs).toFixed(3));
    this.eventsPublished += 1;

    const pub = getOrCreateSharedRedisClient('pubsub-pub');
    if (pub) {
      void Promise.resolve(
        pub.publish(
          CRM_REDIS_CHANNEL,
          JSON.stringify({ origin: this.instanceId, payload })
        )
      ).catch(() => {
        this.redisPublishFailures += 1;
      });
    }

    // Emit dashboard metrics invalidation event for metric-affecting operations
    if (
      input.event !== 'crm.dashboard.metrics_updated' &&
      [
        'crm.lead.created',
        'crm.lead.updated',
        'crm.deal.updated',
        'crm.task.created',
        'crm.task.updated',
        'crm.followup.scheduled',
        'crm.followup.updated',
        'crm.order.created',
        'crm.invoice.created',
      ].includes(input.event)
    ) {
      this.publish({
        tenantId: input.tenantId,
        event: 'crm.dashboard.metrics_updated',
        entityId: input.tenantId,
        entityType: 'dashboard',
        data: { triggerEvent: input.event, triggerEntityId: input.entityId },
      });
    }

    return payload;
  }

  public getMetrics() {
    return {
      eventsPublished: this.eventsPublished,
      eventsFailed: this.eventsFailed,
      redisPublishFailures: this.redisPublishFailures,
      lastDeliveryLatencyMs: this.lastDeliveryLatencyMs,
    };
  }

  public resetForTest(): void {
    this.seenEvents.clear();
    this.tenantSequences.clear();
    this.eventsPublished = 0;
    this.eventsFailed = 0;
    this.redisPublishFailures = 0;
    this.lastDeliveryLatencyMs = 0;
  }
}

export const crmEventBus = new CrmEventBus();
