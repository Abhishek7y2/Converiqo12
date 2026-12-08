import { describe, it, expect, beforeEach, vi } from 'vitest';
import WebSocket from 'ws';

const state = vi.hoisted(() => ({
  leads: new Map<string, any>(),
  deals: new Map<string, any>(),
  tasks: new Map<string, any>(),
  followUps: new Map<string, any>(),
  orders: new Map<string, any>(),
  seq: 1,
}));

vi.mock('../src/config/database', () => {
  const txMock: any = {
    lead: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async ({ data }: any) => {
        const id = `lead-${state.seq++}`;
        const rec = { id, createdAt: new Date(), ...data };
        state.leads.set(id, rec);
        return rec;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const rec = state.leads.get(where.id);
        Object.assign(rec, data);
        return rec;
      }),
    },
    leadActivity: { create: vi.fn(async () => ({ id: 'act-1' })) },
    task: {
      count: vi.fn(async () => 0),
      create: vi.fn(async ({ data }: any) => {
        const id = `task-${state.seq++}`;
        const rec = { id, createdAt: new Date(), dueDate: new Date(), ...data };
        state.tasks.set(id, rec);
        return rec;
      }),
    },
    reminderJob: { create: vi.fn(async () => ({ id: 'rem-1' })) },
    followUp: {
      create: vi.fn(async ({ data }: any) => {
        const id = `fu-${state.seq++}`;
        const rec = { id, createdAt: new Date(), ...data };
        state.followUps.set(id, rec);
        return rec;
      }),
    },
    order: {
      findFirst: vi.fn(async () => null),
      count: vi.fn(async () => 0),
      create: vi.fn(async ({ data }: any) => {
        const id = `ord-${state.seq++}`;
        const rec = { id, orderDate: new Date(), createdAt: new Date(), ...data };
        state.orders.set(id, rec);
        return rec;
      }),
    },
    entityJourneyEvent: { create: vi.fn(async () => ({ id: 'je-1' })) },
  };
  return {
    prisma: {
      ...txMock,
      $transaction: vi.fn(async (fn: any) => fn(txMock)),
      order: {
        ...txMock.order,
        findFirst: vi.fn(async ({ where }: any) => state.orders.get(where.id) || null),
        update: vi.fn(async ({ where, data }: any) => {
          const rec = state.orders.get(where.id);
          Object.assign(rec, data);
          return rec;
        }),
      },
      lead: {
        ...txMock.lead,
        findFirst: vi.fn(async ({ where }: any) => {
          if (where?.id) return state.leads.get(where.id) || null;
          return null;
        }),
      },
    },
  };
});

vi.mock('../src/modules/crm/journey/entity-transition.service', () => ({
  entityTransitionService: {
    transitionLead: vi.fn(async (_t: string, leadId: string, input: any) => {
      const rec = state.leads.get(leadId) || { id: leadId };
      rec.status = input.targetState;
      rec.subStatus = input.subStatus || null;
      return { lead: rec, event: { id: 'ev-1' } };
    }),
    transitionDeal: vi.fn(async (_t: string, dealId: string, input: any) => {
      return {
        deal: { id: dealId, stageId: input.targetState, status: 'OPEN' },
      };
    }),
  },
}));

import { crmEventBus } from '../src/modules/crm/events/crm-event-bus';
import { inboxGateway } from '../src/modules/inbox/inbox.gateway';
import { leadService } from '../src/modules/crm/leads/lead.service';
import { pipelineService } from '../src/modules/crm/pipelines/pipeline.service';
import { operationsService } from '../src/modules/crm/operations/operations.service';
import { financeService } from '../src/modules/finance/finance.service';
import { CrmRealtimeClient } from '../../Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/services/crmRealtimeClient';

describe('Phase 3 — Multi-User CRM Real-Time Synchronization & Frontend Client', () => {
  let userBClient: CrmRealtimeClient;
  let tenantCClient: CrmRealtimeClient;
  let userBEvents: any[];
  let tenantCEvents: any[];

  beforeEach(() => {
    state.leads.clear();
    state.deals.clear();
    state.tasks.clear();
    state.followUps.clear();
    state.orders.clear();
    crmEventBus.resetForTest();

    userBClient = new CrmRealtimeClient();
    tenantCClient = new CrmRealtimeClient();
    userBEvents = [];
    tenantCEvents = [];

    userBClient.subscribe(['*'], (ev) => userBEvents.push(ev));
    tenantCClient.subscribe(['*'], (ev) => tenantCEvents.push(ev));

    // Attach mock WebSockets for User B (tenant-1) and Tenant C (tenant-2) into InboxGateway
    const clientsMap = (inboxGateway as any).tenantClients as Map<string, Set<any>>;
    clientsMap.set(
      'tenant-1',
      new Set([
        {
          readyState: WebSocket.OPEN,
          tenantId: 'tenant-1',
          send: (raw: string) => userBClient.handleRawMessage(raw),
        },
      ])
    );
    clientsMap.set(
      'tenant-2',
      new Set([
        {
          readyState: WebSocket.OPEN,
          tenantId: 'tenant-2',
          send: (raw: string) => tenantCClient.handleRawMessage(raw),
        },
      ])
    );
  });

  it('1. User A creates & updates a lead -> User B receives crm.lead.created and crm.lead.updated; Tenant C gets nothing', async () => {
    const created = await leadService.createLead('tenant-1', {
      name: 'User A Lead',
      phone: '+919811112222',
      source: 'MANUAL',
    } as any);

    await leadService.updateLead('tenant-1', created.lead.id, { status: 'QUALIFIED' });

    expect(userBEvents.map((e) => e.event)).toEqual([
      'crm.lead.created',
      'crm.dashboard.metrics_updated',
      'crm.lead.updated',
      'crm.dashboard.metrics_updated',
    ]);
    expect(userBEvents[0].entityId).toBe(created.lead.id);
    expect(tenantCEvents.length).toBe(0);
  });

  it('2. User A moves a deal -> User B Kanban receives crm.deal.updated', async () => {
    await pipelineService.updateDealStage('tenant-1', 'deal-101', {
      targetStageId: 'stage-negotiation',
      expectedVersion: 1,
    } as any);

    expect(userBEvents.map((e) => e.event)).toEqual([
      'crm.deal.updated',
      'crm.dashboard.metrics_updated',
    ]);
    expect(userBEvents[0].entityId).toBe('deal-101');
    expect(tenantCEvents.length).toBe(0);
  });

  it('3. User A creates a task & schedules a follow-up -> User B receives crm.task.created and crm.followup.scheduled', async () => {
    await operationsService.createTask('tenant-1', {
      title: 'Call back VIP',
      priority: 'HIGH',
      status: 'NOT_STARTED',
      dueDate: new Date('2026-12-09T10:00:00Z'),
    } as any);

    await operationsService.createFollowUp('tenant-1', {
      title: 'Price confirmation',
      type: 'CALL',
      status: 'PLANNED',
      scheduledAt: new Date('2026-12-09T11:00:00Z'),
    } as any);

    expect(userBEvents.map((e) => e.event)).toEqual([
      'crm.task.created',
      'crm.dashboard.metrics_updated',
      'crm.followup.scheduled',
      'crm.dashboard.metrics_updated',
    ]);
    expect(tenantCEvents.length).toBe(0);
  });

  it('4. User A creates & updates an order -> User B receives crm.order.created and crm.order.updated', async () => {
    const ord = await financeService.createOrder('tenant-1', {
      customerName: 'Rohan',
      itemsSummary: 'CRM Pro',
      totalAmount: 5000,
    } as any);

    await financeService.updateOrderStatus('tenant-1', ord.id, {
      status: 'Shipped',
    } as any);

    expect(userBEvents.map((e) => e.event)).toEqual([
      'crm.order.created',
      'crm.dashboard.metrics_updated',
      'crm.order.updated',
    ]);
    expect(tenantCEvents.length).toBe(0);
  });

  it('5. CrmRealtimeClient deduplicates repeated eventIds and rejects invalid payloads', () => {
    const client = new CrmRealtimeClient();
    const hits: any[] = [];
    const unsub = client.subscribe(['crm.lead.updated'], (ev) => hits.push(ev));

    const validMsg = JSON.stringify({
      type: 'crm:event',
      tenantId: 'tenant-1',
      timestamp: new Date().toISOString(),
      data: {
        eventId: 'ev-unique-1',
        event: 'crm.lead.updated',
        version: 1,
        tenantId: 'tenant-1',
        entityId: 'lead-1',
        entityType: 'lead',
        timestamp: new Date().toISOString(),
        data: { status: 'QUALIFIED' },
      },
    });

    expect(client.handleRawMessage(validMsg)).toBe(true);
    expect(client.handleRawMessage(validMsg)).toBe(false); // deduplicated
    expect(client.handleRawMessage(JSON.stringify({ type: 'crm:event', data: { bad: true } }))).toBe(false);
    expect(hits.length).toBe(1);

    unsub();
    client.resetForTest();
  });
});
