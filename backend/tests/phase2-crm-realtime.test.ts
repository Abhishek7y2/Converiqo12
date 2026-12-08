import { describe, it, expect, beforeEach, vi } from 'vitest';
import WebSocket from 'ws';

const mockStore = vi.hoisted(() => ({
  reminders: new Map<string, any>(),
  conversations: new Map<string, any>(),
  activities: [] as any[],
  leads: new Map<string, any>(),
}));

vi.mock('../src/config/database', () => ({
  prisma: {
    reminderJob: {
      findMany: vi.fn(async ({ where }: any) => {
        return Array.from(mockStore.reminders.values()).filter((r) => {
          if (where?.status && r.status !== where.status) return false;
          if (where?.tenantId && r.tenantId !== where.tenantId) return false;
          if (where?.id?.in && !where.id.in.includes(r.id)) return false;
          return true;
        });
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const r of mockStore.reminders.values()) {
          if (where?.id?.in?.includes(r.id) && r.status === where.status) {
            Object.assign(r, data);
            count += 1;
          }
        }
        return { count };
      }),
      findUnique: vi.fn(async ({ where }: any) => mockStore.reminders.get(where.id) || null),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = mockStore.reminders.get(where.id);
        if (!existing) throw new Error('Not found');
        Object.assign(existing, data);
        return existing;
      }),
    },
    inboxConversation: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const c of mockStore.conversations.values()) {
          if (c.channelConversationId === where.channelConversationId) return c;
        }
        return null;
      }),
    },
    inboxActivity: {
      create: vi.fn(async ({ data }: any) => {
        const rec = { id: `act-${mockStore.activities.length + 1}`, timestamp: new Date(), ...data };
        mockStore.activities.push(rec);
        return rec;
      }),
    },
    lead: {
      findMany: vi.fn(async ({ where }: any) => {
        return Array.from(mockStore.leads.values()).filter(
          (l) => !where?.tenantId || l.tenantId === where.tenantId
        );
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const l = mockStore.leads.get(where.id);
        if (!l) throw new Error('Lead not found');
        Object.assign(l, data);
        return l;
      }),
    },
  },
}));

vi.mock('../src/modules/voice/queues/voice-queues', () => ({
  voiceQueues: {
    enqueueCrmSync: vi.fn(async () => ({ enqueued: true })),
  },
}));

import { buildApp } from '../src/app';
import { crmEventBus } from '../src/modules/crm/events/crm-event-bus';
import { inboxGateway } from '../src/modules/inbox/inbox.gateway';
import { operationsService } from '../src/modules/crm/operations/operations.service';
import {
  reminderDeliveryRegistry,
  reminderWorker,
} from '../src/modules/crm/operations/reminder.worker';
import {
  followUpEventBridge,
  followUpSchedulerWorker,
} from '../src/modules/voice-followup';
import {
  processPostCallAnalysis,
  processCrmSync,
} from '../src/modules/voice/queues/voice-workers';

describe('Phase 2 — Enterprise CRM Real-Time Backend Infrastructure', () => {
  beforeEach(() => {
    mockStore.reminders.clear();
    mockStore.conversations.clear();
    mockStore.activities = [];
    mockStore.leads.clear();
    crmEventBus.resetForTest();
    reminderDeliveryRegistry.resetForTest();
    followUpEventBridge.stop();
  });

  it('1. registers voiceFollowupRoutes on buildApp() at /api/v1/voice-followup', async () => {
    const app = buildApp();
    await app.ready();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/voice-followup/schedule',
      payload: {},
    });
    // Route is registered and protected by authenticate (401 without Bearer token)
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it('2. initializes followUpEventBridge idempotently and cleans up on stop', () => {
    expect(followUpEventBridge.isSubscribed()).toBe(false);
    followUpEventBridge.start();
    followUpEventBridge.start(); // idempotent second call
    expect(followUpEventBridge.isSubscribed()).toBe(true);
    followUpEventBridge.stop();
    expect(followUpEventBridge.isSubscribed()).toBe(false);
  });

  it('3. starts and gracefully stops followUpSchedulerWorker and reminderWorker', async () => {
    followUpSchedulerWorker.start();
    reminderWorker.start(60_000);
    expect(reminderWorker.isRunning()).toBe(true);
    await followUpSchedulerWorker.stop();
    await reminderWorker.stop();
    expect(reminderWorker.isRunning()).toBe(false);
  });

  it('4. processes IN_APP reminder via provider confirmation (PENDING -> CLAIMED -> SENT)', async () => {
    const remId = 'rem-1';
    mockStore.reminders.set(remId, {
      id: remId,
      tenantId: 'tenant-A',
      channel: 'IN_APP',
      status: 'PENDING',
      scheduledFor: new Date(Date.now() - 1000),
      retryCount: 0,
      maxRetries: 3,
    });

    const received: any[] = [];
    const unsub = crmEventBus.subscribeLocal((ev) => received.push(ev));

    const dispatched = await reminderWorker.pollAndDispatchDueReminders(10);
    unsub();

    expect(dispatched).toBe(1);
    expect(mockStore.reminders.get(remId).status).toBe('SENT');
    expect(mockStore.reminders.get(remId).sentAt).toBeInstanceOf(Date);
    expect(received.length).toBe(1);
    expect(received[0].event).toBe('crm.reminder.sent');
  });

  it('5. failed reminder delivery never marks SENT, retries with backoff, and marks FAILED at maxRetries', async () => {
    const remId = 'rem-fail-1';
    mockStore.reminders.set(remId, {
      id: remId,
      tenantId: 'tenant-A',
      channel: 'EMAIL', // No external EMAIL provider registered in sandbox
      status: 'PENDING',
      scheduledFor: new Date(Date.now() - 1000),
      retryCount: 0,
      maxRetries: 2,
    });

    const r1 = await operationsService.processReminder(remId, 'worker-1', 'tenant-A');
    expect(r1.success).toBe(false);
    expect(mockStore.reminders.get(remId).status).toBe('PENDING');
    expect(mockStore.reminders.get(remId).retryCount).toBe(1);
    expect(mockStore.reminders.get(remId).lastError).toContain('No delivery provider');

    const r2 = await operationsService.processReminder(remId, 'worker-1', 'tenant-A');
    expect(r2.success).toBe(false);
    expect(mockStore.reminders.get(remId).status).toBe('FAILED');
    expect(mockStore.reminders.get(remId).retryCount).toBe(2);
  });

  it('6. prevents duplicate reminder delivery via idempotency key', async () => {
    const remId = 'rem-dup-1';
    mockStore.reminders.set(remId, {
      id: remId,
      tenantId: 'tenant-A',
      channel: 'IN_APP',
      status: 'PENDING',
      scheduledFor: new Date('2026-12-08T10:00:00Z'),
      retryCount: 0,
      maxRetries: 3,
    });

    const first = await operationsService.processReminder(remId, 'worker-1', 'tenant-A');
    expect(first.success).toBe(true);

    // Reset status artificially to test idempotency registry guard
    mockStore.reminders.get(remId).status = 'PENDING';
    const second = await operationsService.processReminder(remId, 'worker-1', 'tenant-A');
    expect((second as any).duplicatePrevented).toBe(true);
  });

  it('7. voice-workers broadcasts inbox:activity_created and crm.lead.updated without PII', async () => {
    mockStore.conversations.set('conv-1', {
      id: 'conv-1',
      tenantId: 'tenant-voice',
      channel: 'CALL',
      channelConversationId: 'CA-VOICE-1',
      activities: [{ senderType: 'CUSTOMER', body: 'Hello' }],
    });
    mockStore.leads.set('lead-1', {
      id: 'lead-1',
      tenantId: 'tenant-voice',
      metadata: JSON.stringify({ callSid: 'CA-VOICE-1' }),
    });

    const events: any[] = [];
    const unsub = crmEventBus.subscribeLocal((ev) => events.push(ev));

    await processPostCallAnalysis({ callSid: 'CA-VOICE-1', tenantId: 'tenant-voice' });
    await processCrmSync({
      tenantId: 'tenant-voice',
      callSid: 'CA-VOICE-1',
      summary: 'Interested in demo',
      sentiment: 'POSITIVE',
      outcome: 'INTERESTED',
      nextAction: 'Follow up',
    });
    unsub();

    expect(events.map((e) => e.event)).toEqual([
      'crm.inbox.activity_created',
      'crm.lead.updated',
      'crm.dashboard.metrics_updated',
    ]);
    expect(events[1].data.phone).toBeUndefined();
    expect(events[1].data.email).toBeUndefined();
  });

  it('8 & 10. InboxGateway enforces strict tenant isolation when delivering crm:event over WebSocket', () => {
    const sentA: string[] = [];
    const sentB: string[] = [];

    const clientA: any = {
      readyState: WebSocket.OPEN,
      tenantId: 'tenant-A',
      send: (msg: string) => sentA.push(msg),
    };
    const clientB: any = {
      readyState: WebSocket.OPEN,
      tenantId: 'tenant-B',
      send: (msg: string) => sentB.push(msg),
    };

    const clientsMap = (inboxGateway as any).tenantClients as Map<string, Set<any>>;
    clientsMap.set('tenant-A', new Set([clientA]));
    clientsMap.set('tenant-B', new Set([clientB]));

    crmEventBus.publish({
      tenantId: 'tenant-A',
      event: 'crm.lead.updated',
      entityId: 'lead-99',
      entityType: 'lead',
      data: {
        status: 'QUALIFIED',
        phone: '+919999999999', // must be stripped
      },
    });

    expect(sentA.length).toBe(2);
    expect(sentB.length).toBe(0);

    const parsed = JSON.parse(sentA[0]);
    expect(parsed.type).toBe('crm:event');
    expect(parsed.tenantId).toBe('tenant-A');
    expect(parsed.data.event).toBe('crm.lead.updated');
    expect(parsed.data.data.phone).toBeUndefined();

    clientsMap.delete('tenant-A');
    clientsMap.delete('tenant-B');
  });

  it('9. crmEventBus continues local WebSocket delivery when Redis is unavailable', () => {
    crmEventBus.initRedisDistribution();
    const received: any[] = [];
    const unsub = crmEventBus.subscribeLocal((ev) => received.push(ev));
    crmEventBus.publish({
      tenantId: 'tenant-local',
      event: 'crm.task.created',
      entityId: 'task-1',
      entityType: 'task',
      data: { title: 'Call customer' },
    });
    unsub();
    expect(received.length).toBe(2);
    expect(received[0].eventId).toBeDefined();
  });
});
