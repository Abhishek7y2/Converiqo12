import { beforeEach, describe, expect, it, vi } from 'vitest';

const { ordersStore, outboxStore, publishedEvents } = vi.hoisted(() => ({
  ordersStore: [] as any[],
  outboxStore: [] as any[],
  publishedEvents: [] as any[],
}));

vi.mock('../src/config/redis', () => ({
  getOrCreateSharedRedisClient: vi.fn(() => null),
  isRedisHealthy: vi.fn(async () => false),
  closeAllOwnedRedisClients: vi.fn(async () => {}),
  closeSharedRedisClient: vi.fn(async () => {}),
}));

vi.mock('../src/modules/crm/events/crm-event-bus', () => ({
  crmEventBus: {
    publish: vi.fn((ev: any) => {
      publishedEvents.push(ev);
      return { eventId: `ev-${publishedEvents.length}`, ...ev };
    }),
  },
}));

vi.mock('../src/config/database', () => {
  const orderDelegate = {
    findFirst: vi.fn(async ({ where }: any) => {
      const matches = ordersStore.filter((o) => {
        if (where?.tenantId && o.tenantId !== where.tenantId) return false;
        if (where?.idempotencyKey !== undefined && o.idempotencyKey !== where.idempotencyKey) {
          return false;
        }
        return true;
      });
      return matches[matches.length - 1] || null;
    }),
    count: vi.fn(async ({ where }: any) => {
      return ordersStore.filter((o) => !where?.tenantId || o.tenantId === where.tenantId).length;
    }),
    create: vi.fn(async ({ data }: any) => {
      if (
        data.idempotencyKey &&
        ordersStore.some(
          (o) => o.tenantId === data.tenantId && o.idempotencyKey === data.idempotencyKey
        )
      ) {
        const err: any = new Error('Unique constraint failed on the fields: (`tenantId`,`idempotencyKey`)');
        err.code = 'P2002';
        throw err;
      }
      const row = {
        id: `ord-${ordersStore.length + 1}`,
        createdAt: new Date(),
        orderDate: new Date(),
        ...data,
      };
      ordersStore.push(row);
      return row;
    }),
  };

  const outboxDelegate = {
    create: vi.fn(async ({ data }: any) => {
      const row = { id: `outbox-${outboxStore.length + 1}`, ...data };
      outboxStore.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: any) => {
      const idx = outboxStore.findIndex((r) => r.id === where.id);
      if (idx !== -1) outboxStore[idx] = { ...outboxStore[idx], ...data };
      return outboxStore[idx] || { id: where.id, ...data };
    }),
  };

  const prismaMock: any = {
    order: orderDelegate,
    invoice: { findFirst: vi.fn(async () => null) },
    entityJourneyEvent: outboxDelegate,
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const txOrders: any[] = [];
      const txOutbox: any[] = [];
      const tx = {
        order: {
          ...orderDelegate,
          create: vi.fn(async (args: any) => {
            const row = await orderDelegate.create(args);
            txOrders.push(row.id);
            return row;
          }),
        },
        invoice: prismaMock.invoice,
        entityJourneyEvent: {
          ...outboxDelegate,
          create: vi.fn(async (args: any) => {
            const row = await outboxDelegate.create(args);
            txOutbox.push(row.id);
            return row;
          }),
        },
      };
      try {
        return await cb(tx);
      } catch (err) {
        for (const id of txOrders) {
          const idx = ordersStore.findIndex((r) => r.id === id);
          if (idx !== -1) ordersStore.splice(idx, 1);
        }
        for (const id of txOutbox) {
          const idx = outboxStore.findIndex((r) => r.id === id);
          if (idx !== -1) outboxStore.splice(idx, 1);
        }
        throw err;
      }
    }),
  };

  return { prisma: prismaMock };
});

import { FinanceService } from '../src/modules/finance/finance.service';
import { prisma } from '../src/config/database';

describe('FinanceService.createOrder — Field Mapping & Order-Level Idempotency', () => {
  const service = new FinanceService();

  beforeEach(() => {
    ordersStore.length = 0;
    outboxStore.length = 0;
    publishedEvents.length = 0;
    vi.clearAllMocks();
  });

  it('persists deliveryAddress, deliveryMode, and idempotencyKey on normal order creation', async () => {
    const res = await service.createOrder('tenant-a', {
      customerName: 'Asha Rao',
      itemsSummary: 'Enterprise Plan',
      itemCount: 1,
      totalAmount: 5000,
      status: 'Processing',
      deliveryAddress: '42 MG Road, Bengaluru',
      deliveryMode: 'EXPRESS',
      idempotencyKey: 'key-1',
    });

    expect(res.deliveryAddress).toBe('42 MG Road, Bengaluru');
    expect(res.deliveryMode).toBe('EXPRESS');
    expect(res.idempotencyKey).toBe('key-1');
    expect(ordersStore).toHaveLength(1);
    expect(outboxStore).toHaveLength(1);
    expect(publishedEvents).toHaveLength(1);
  });

  it('returns existing order on same-key duplicate request without duplicate DB/outbox/event', async () => {
    const first = await service.createOrder('tenant-a', {
      customerName: 'Asha Rao',
      itemsSummary: 'Enterprise Plan',
      itemCount: 1,
      totalAmount: 5000,
      status: 'Processing',
      deliveryAddress: '42 MG Road, Bengaluru',
      deliveryMode: 'STANDARD',
      idempotencyKey: 'dup-key',
    });

    const second = await service.createOrder('tenant-a', {
      customerName: 'Asha Rao',
      itemsSummary: 'Enterprise Plan',
      itemCount: 1,
      totalAmount: 5000,
      status: 'Processing',
      deliveryAddress: '42 MG Road, Bengaluru',
      deliveryMode: 'STANDARD',
      idempotencyKey: 'dup-key',
    });

    expect(second.id).toBe(first.id);
    expect(second.orderNumber).toBe(first.orderNumber);
    expect(ordersStore).toHaveLength(1);
    expect(outboxStore).toHaveLength(1);
    expect(publishedEvents).toHaveLength(1);
  });

  it('creates separate orders for different idempotency keys and allows same key across different tenants', async () => {
    const a1 = await service.createOrder('tenant-a', {
      customerName: 'User A1',
      itemsSummary: 'Item 1',
      itemCount: 1,
      totalAmount: 100,
      status: 'Processing',
      idempotencyKey: 'shared-key',
    });
    const a2 = await service.createOrder('tenant-a', {
      customerName: 'User A2',
      itemsSummary: 'Item 2',
      itemCount: 1,
      totalAmount: 200,
      status: 'Processing',
      idempotencyKey: 'different-key',
    });
    const b1 = await service.createOrder('tenant-b', {
      customerName: 'User B1',
      itemsSummary: 'Item 3',
      itemCount: 1,
      totalAmount: 300,
      status: 'Processing',
      idempotencyKey: 'shared-key',
    });

    expect(a1.id).not.toBe(a2.id);
    expect(b1.id).not.toBe(a1.id);
    expect(ordersStore).toHaveLength(3);
    expect(outboxStore).toHaveLength(3);
    expect(publishedEvents).toHaveLength(3);
  });

  it('handles concurrent duplicate requests via P2002 conflict recovery without duplicate order or event', async () => {
    // Simulate race condition where pre-check findFirst returns null for both concurrent callers
    const origFindFirst = prisma.order.findFirst as any;
    let idempCheckCalls = 0;
    vi.spyOn(prisma.order, 'findFirst').mockImplementation((async (args: any) => {
      if (args?.where?.idempotencyKey && idempCheckCalls < 4) {
        idempCheckCalls += 1;
        return null;
      }
      return origFindFirst(args);
    }) as any);

    const payload = {
      customerName: 'Concurrent User',
      itemsSummary: 'Race Item',
      itemCount: 1,
      totalAmount: 999,
      status: 'Processing' as const,
      deliveryAddress: '100 Race St',
      deliveryMode: 'EXPRESS',
      idempotencyKey: 'race-key',
    };

    const [r1, r2] = await Promise.all([
      service.createOrder('tenant-a', payload),
      service.createOrder('tenant-a', payload),
    ]);

    expect(r1.id).toBe(r2.id);
    expect(ordersStore).toHaveLength(1);
    expect(outboxStore).toHaveLength(1);
    expect(publishedEvents).toHaveLength(1);
  });

  it('rolls back order and outbox cleanly on transaction failure with zero CRM events emitted', async () => {
    vi.spyOn(prisma.entityJourneyEvent, 'create').mockRejectedValueOnce(
      new Error('Simulated outbox failure')
    );

    await expect(
      service.createOrder('tenant-a', {
        customerName: 'Rollback User',
        itemsSummary: 'Fail Item',
        itemCount: 1,
        totalAmount: 500,
        status: 'Processing',
        idempotencyKey: 'rollback-key',
      })
    ).rejects.toThrow('Simulated outbox failure');

    expect(ordersStore).toHaveLength(0);
    expect(outboxStore).toHaveLength(0);
    expect(publishedEvents).toHaveLength(0);
  });
});
