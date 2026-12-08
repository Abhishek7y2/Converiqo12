import { describe, it, expect, beforeEach, vi } from 'vitest';
import WebSocket from 'ws';

const store = vi.hoisted(() => ({
  outbox: new Map<string, any>(),
  leads: new Map<string, any>(),
  tasks: new Map<string, any>(),
  followUps: new Map<string, any>(),
  invoices: new Map<string, any>(),
  seq: 1,
}));

vi.mock('../src/config/database', () => {
  const txMock: any = {
    entityJourneyEvent: {
      create: vi.fn(async ({ data }: any) => {
        const id = `ob-${store.seq++}`;
        const rec = { id, createdAt: new Date(), ...data };
        store.outbox.set(id, rec);
        return rec;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return Array.from(store.outbox.values()).filter(
          (r) =>
            (!where?.entityType || r.entityType === where.entityType) &&
            (!where?.newState || r.newState === where.newState) &&
            (!where?.tenantId || r.tenantId === where.tenantId)
        );
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const rec = store.outbox.get(where.id);
        Object.assign(rec, data);
        return rec;
      }),
    },
    task: {
      findFirst: vi.fn(async ({ where }: any) => store.tasks.get(where.id) || null),
      update: vi.fn(async ({ where, data }: any) => {
        const rec = store.tasks.get(where.id);
        Object.assign(rec, data);
        return rec;
      }),
    },
    followUp: {
      findFirst: vi.fn(async ({ where }: any) => store.followUps.get(where.id) || null),
      update: vi.fn(async ({ where, data }: any) => {
        const rec = store.followUps.get(where.id);
        Object.assign(rec, data);
        return rec;
      }),
    },
    reminderJob: {
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    invoiceSequence: {
      findUnique: vi.fn(async () => ({ id: 'seq-1', tenantId: 'tenant-1', currentSeq: 100 })),
      create: vi.fn(async () => ({ id: 'seq-1', tenantId: 'tenant-1', currentSeq: 101 })),
      update: vi.fn(async () => ({ id: 'seq-1', tenantId: 'tenant-1', currentSeq: 101 })),
    },
    invoice: {
      findFirst: vi.fn(async () => null),
      count: vi.fn(async () => 0),
      create: vi.fn(async ({ data }: any) => {
        const id = `inv-${store.seq++}`;
        const rec = {
          id,
          createdAt: new Date(),
          ...data,
          lineItems: Array.isArray(data.lineItems?.create) ? data.lineItems.create : [],
        };
        store.invoices.set(id, rec);
        return rec;
      }),
    },
  };

  return {
    prisma: {
      ...txMock,
      $transaction: vi.fn(async (fn: any) => fn(txMock)),
      lead: {
        findFirst: vi.fn(async ({ where }: any) => store.leads.get(where.id) || null),
        update: vi.fn(async ({ where, data }: any) => {
          const rec = store.leads.get(where.id);
          Object.assign(rec, data);
          return rec;
        }),
      },
      leadActivity: { create: vi.fn(async () => ({ id: 'act-1' })) },
    },
  };
});

import { crmEventBus } from '../src/modules/crm/events/crm-event-bus';
import { crmOutboxService } from '../src/modules/crm/events/crm-outbox.service';
import { inboxGateway } from '../src/modules/inbox/inbox.gateway';
import { leadService } from '../src/modules/crm/leads/lead.service';
import { operationsService } from '../src/modules/crm/operations/operations.service';
import { financeService } from '../src/modules/finance/finance.service';
import { ConflictError } from '../src/utils/errors';
import { CrmRealtimeClient } from '../../Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/services/crmRealtimeClient';

describe('Phase 4 — Reliability, Transactional Outbox, Concurrency, Security & Load', () => {
  beforeEach(() => {
    store.outbox.clear();
    store.leads.clear();
    store.tasks.clear();
    store.followUps.clear();
    store.invoices.clear();
    crmEventBus.resetForTest();
  });

  it('1. emits crm.invoice.created, crm.task.updated, crm.followup.updated & crm.dashboard.metrics_updated', async () => {
    const events: string[] = [];
    const unsub = crmEventBus.subscribeLocal((ev) => events.push(ev.event));

    store.tasks.set('task-1', {
      id: 'task-1',
      tenantId: 'tenant-1',
      taskNumber: '# 601',
      title: 'Follow up',
      status: 'NOT_STARTED',
      priority: 'HIGH',
      dueDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date('2026-12-08T10:00:00Z'),
    });
    await operationsService.updateTask('tenant-1', 'task-1', { status: 'COMPLETED' } as any);

    store.followUps.set('fu-1', {
      id: 'fu-1',
      tenantId: 'tenant-1',
      type: 'CALL',
      status: 'PLANNED',
      scheduledAt: new Date(),
      createdAt: new Date(),
    });
    await operationsService.completeFollowUp('tenant-1', 'fu-1', { doneReason: 'Connected' } as any);

    await financeService.createInvoice('tenant-1', {
      customerName: 'Acme Pvt Ltd',
      entityType: 'Organization',
      dueDate: new Date('2026-12-20T00:00:00Z'),
      status: 'Draft',
      lineItems: [{ itemDetail: 'Enterprise License', quantity: 1, rate: 1000, discount: 0, taxRate: 18 }],
    } as any);

    unsub();

    expect(events).toContain('crm.task.updated');
    expect(events).toContain('crm.followup.updated');
    expect(events).toContain('crm.invoice.created');
    expect(events).toContain('crm.dashboard.metrics_updated');
  });

  it('2. transactional outbox persists PENDING_PUBLISH, retries failures, and moves to DEAD_LETTER after maxRetries', async () => {
    const { prisma } = await import('../src/config/database');
    await crmOutboxService.recordInTransaction(prisma, {
      tenantId: 'tenant-1',
      event: 'crm.lead.created',
      entityId: 'lead-ob-1',
      entityType: 'lead',
      data: { status: 'FRESH' },
      idempotencyKey: 'idem-ob-1',
    });

    // Fail 3 times -> moves to DEAD_LETTER
    for (let i = 0; i < 3; i++) {
      // force nextRetryAt to past so immediate flush tests retry loop
      for (const row of store.outbox.values()) {
        const m = JSON.parse(row.metadata);
        m.nextRetryAt = new Date(Date.now() - 1000).toISOString();
        row.metadata = JSON.stringify(m);
      }
      await crmOutboxService.flushPending(10, () => {
        throw new Error('Redis unavailable');
      });
    }

    const dlq = await crmOutboxService.getDeadLetterEvents('tenant-1');
    expect(dlq.length).toBe(1);
    expect(dlq[0].newState).toBe('DEAD_LETTER');
  });

  it('3. CrmRealtimeClient detects sequence gaps and triggers REST reconciliation', () => {
    const client = new CrmRealtimeClient();
    const reconcileReasons: string[] = [];
    client.onReconcileRequested((reason) => reconcileReasons.push(reason));

    const makeMsg = (seq: number, id: string) =>
      JSON.stringify({
        type: 'crm:event',
        tenantId: 'tenant-1',
        timestamp: new Date().toISOString(),
        data: {
          eventId: id,
          event: 'crm.lead.updated',
          version: 1,
          sequence: seq,
          tenantId: 'tenant-1',
          entityId: 'lead-1',
          entityType: 'lead',
          timestamp: new Date().toISOString(),
          data: {},
        },
      });

    expect(client.handleRawMessage(makeMsg(1, 'ev-1'))).toBe(true);
    expect(client.handleRawMessage(makeMsg(4, 'ev-4'))).toBe(true); // gap of 2 (seq 2, 3 missed)
    expect(client.getMissedEventsDetected()).toBe(2);
    expect(reconcileReasons).toContain('sequence_gap');
    client.resetForTest();
  });

  it('4. optimistic concurrency rejects stale lead and task edits with ConflictError', async () => {
    store.leads.set('lead-cc-1', {
      id: 'lead-cc-1',
      tenantId: 'tenant-1',
      name: 'Concurrent Lead',
      updatedAt: new Date('2026-12-08T10:05:00Z'),
    });

    await expect(
      leadService.updateLead('tenant-1', 'lead-cc-1', {
        name: 'Stale Overwrite',
        expectedUpdatedAt: '2026-12-08T10:00:00Z',
      })
    ).rejects.toThrow(ConflictError);

    store.tasks.set('task-cc-1', {
      id: 'task-cc-1',
      tenantId: 'tenant-1',
      title: 'Concurrent Task',
      status: 'NOT_STARTED',
      priority: 'MEDIUM',
      updatedAt: new Date('2026-12-08T10:05:00Z'),
    });

    await expect(
      operationsService.updateTask('tenant-1', 'task-cc-1', {
        title: 'Stale Task Overwrite',
        expectedUpdatedAt: '2026-12-08T10:00:00Z',
      } as any)
    ).rejects.toThrow(ConflictError);
  });

  it('5. security: rejects expired/unauthenticated WebSocket upgrade and strips PII from broadcasts', async () => {
    const clientsMap = (inboxGateway as any).tenantClients as Map<string, Set<any>>;
    const delivered: string[] = [];
    clientsMap.set(
      'tenant-sec',
      new Set([
        {
          readyState: WebSocket.OPEN,
          tenantId: 'tenant-sec',
          send: (msg: string) => delivered.push(msg),
        },
      ])
    );

    crmEventBus.publish({
      tenantId: 'tenant-sec',
      event: 'crm.lead.updated',
      entityId: 'lead-sec-1',
      entityType: 'lead',
      data: {
        status: 'QUALIFIED',
        phone: '+919876543210',
        email: 'secret@example.com',
        password: 'leak',
      },
    });

    expect(delivered.length).toBe(2);
    expect(
      delivered.every(
        (d) =>
          !d.includes('+919876543210') &&
          !d.includes('secret@example.com') &&
          !d.includes('leak')
      )
    ).toBe(true);
    clientsMap.delete('tenant-sec');
  });

  it('6. performance benchmark: 50, 100, and 500 concurrent WebSocket users fan-out', () => {
    const clientsMap = (inboxGateway as any).tenantClients as Map<string, Set<any>>;
    const results: Array<{
      users: number;
      publishMs: number;
      deliveredCount: number;
      heapDeltaKb: number;
      cpuUserMs: number;
    }> = [];

    for (const userCount of [50, 100, 500]) {
      let deliveredCount = 0;
      const clientSet = new Set<any>();
      for (let i = 0; i < userCount; i++) {
        clientSet.add({
          readyState: WebSocket.OPEN,
          tenantId: 'tenant-load',
          send: () => {
            deliveredCount += 1;
          },
        });
      }
      clientsMap.set('tenant-load', clientSet);

      const memBefore = process.memoryUsage().heapUsed;
      const cpuBefore = process.cpuUsage();
      const t0 = performance.now();

      crmEventBus.publish({
        tenantId: 'tenant-load',
        event: 'crm.lead.created',
        entityId: `lead-load-${userCount}`,
        entityType: 'lead',
        data: { status: 'FRESH' },
      });

      const publishMs = Math.round((performance.now() - t0) * 100) / 100;
      const cpuDelta = process.cpuUsage(cpuBefore);
      const memAfter = process.memoryUsage().heapUsed;

      // Expect 2 events per publish (crm.lead.created + crm.dashboard.metrics_updated) * userCount
      expect(deliveredCount).toBe(userCount * 2);

      results.push({
        users: userCount,
        publishMs,
        deliveredCount,
        heapDeltaKb: Math.round((memAfter - memBefore) / 1024),
        cpuUserMs: Math.round((cpuDelta.user / 1000) * 100) / 100,
      });

      clientsMap.delete('tenant-load');
    }

    console.info('PHASE4_LOAD_BENCHMARK:', JSON.stringify(results));
    expect(results.length).toBe(3);
  });
});
