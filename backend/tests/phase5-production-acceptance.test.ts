import http from 'http';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';

// In-memory transactional store simulating PostgreSQL commit/rollback for outbox & leads
const { memoryOutbox, memoryLeads } = vi.hoisted(() => ({
  memoryOutbox: [] as any[],
  memoryLeads: [] as any[],
}));

vi.mock('../src/config/redis', () => ({
  getOrCreateSharedRedisClient: vi.fn(() => null),
  isRedisHealthy: vi.fn(async () => false),
  closeAllOwnedRedisClients: vi.fn(async () => {}),
  closeSharedRedisClient: vi.fn(async () => {}),
}));

vi.mock('../src/config/database', () => {
  const createDelegate = (rows: any[]) => ({
    create: vi.fn(async ({ data }: any) => {
      const row = {
        id: data.id || `row-${rows.length + 1}-${Date.now()}`,
        createdAt: new Date(),
        ...data,
      };
      rows.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: any) => {
      const idx = rows.findIndex((r) => r.id === where.id);
      if (idx === -1) throw new Error('Row not found');
      rows[idx] = { ...rows[idx], ...data };
      return rows[idx];
    }),
    findMany: vi.fn(async ({ where, take }: any) => {
      let filtered = rows.filter((r) => {
        if (where?.entityType && r.entityType !== where.entityType) return false;
        if (where?.newState && r.newState !== where.newState) return false;
        if (where?.tenantId && r.tenantId !== where.tenantId) return false;
        return true;
      });
      if (take) filtered = filtered.slice(0, take);
      return filtered;
    }),
    count: vi.fn(async ({ where }: any) => {
      return rows.filter((r) => {
        if (where?.entityType && r.entityType !== where.entityType) return false;
        if (where?.newState && r.newState !== where.newState) return false;
        return true;
      }).length;
    }),
  });

  const prismaMock: any = {
    $connect: vi.fn(async () => {}),
    $disconnect: vi.fn(async () => {}),
    entityJourneyEvent: createDelegate(memoryOutbox),
    lead: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async ({ data }: any) => {
        const row = { id: `lead-${memoryLeads.length + 1}`, ...data };
        memoryLeads.push(row);
        return row;
      }),
    },
    leadActivity: {
      create: vi.fn(async ({ data }: any) => ({ id: 'act-1', ...data })),
    },
    $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const outboxSnapshot = memoryOutbox.map((r) => ({ ...r }));
      const leadsSnapshot = memoryLeads.map((r) => ({ ...r }));
      const tx = {
        entityJourneyEvent: createDelegate(memoryOutbox),
        lead: prismaMock.lead,
        leadActivity: prismaMock.leadActivity,
      };
      try {
        return await cb(tx);
      } catch (err) {
        // Simulate full PostgreSQL transaction rollback
        memoryOutbox.length = 0;
        memoryOutbox.push(...outboxSnapshot);
        memoryLeads.length = 0;
        memoryLeads.push(...leadsSnapshot);
        throw err;
      }
    }),
  };

  return { prisma: prismaMock };
});

import { inboxGateway } from '../src/modules/inbox/inbox.gateway';
import { crmEventBus, CrmEventName, CrmEntityType } from '../src/modules/crm/events/crm-event-bus';
import { crmOutboxService } from '../src/modules/crm/events/crm-outbox.service';
import { crmOutboxWorker } from '../src/modules/crm/events/crm-outbox.worker';
import { LeadService } from '../src/modules/crm/leads/lead.service';
import { prisma } from '../src/config/database';

function connectWs(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const timer = setTimeout(() => reject(new Error('WS connect timeout')), 5000);
    ws.once('open', () => {
      clearTimeout(timer);
      resolve(ws);
    });
    ws.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(2));
}

describe('Phase 5 — Production Readiness, Real TCP WebSocket Load & Acceptance', () => {
  let server: http.Server;
  let wsBaseUrl: string;

  beforeAll(async () => {
    server = http.createServer((_req, res) => {
      res.writeHead(200);
      res.end('ok');
    });
    inboxGateway.attach(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as { port: number };
    wsBaseUrl = `ws://127.0.0.1:${addr.port}/ws/v1/inbox`;
  });

  afterEach(async () => {
    await crmOutboxWorker.stop();
    crmEventBus.resetForTest();
    memoryOutbox.length = 0;
    memoryLeads.length = 0;
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    inboxGateway.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('rejects expired and reused WebSocket tickets over real TCP handshake', async () => {
    const expiredTicket = inboxGateway.createTicket('tenant-a', 'user-a', -1);
    await expect(connectWs(`${wsBaseUrl}?ticket=${expiredTicket}`)).rejects.toThrow();

    const validTicket = inboxGateway.createTicket('tenant-a', 'user-a', 60);
    const ws1 = await connectWs(`${wsBaseUrl}?ticket=${validTicket}`);
    expect(ws1.readyState).toBe(WebSocket.OPEN);

    // Single-use ticket must be rejected on replay
    await expect(connectWs(`${wsBaseUrl}?ticket=${validTicket}`)).rejects.toThrow();
    ws1.close();
  });

  it('delivers all 14 CRM module events to 2 users in Tenant A with 0 leakage to Tenant B over real WS', async () => {
    const tA1 = inboxGateway.createTicket('tenant-a', 'user-a1', 60);
    const tA2 = inboxGateway.createTicket('tenant-a', 'user-a2', 60);
    const tB1 = inboxGateway.createTicket('tenant-b', 'user-b1', 60);

    const [wsA1, wsA2, wsB1] = await Promise.all([
      connectWs(`${wsBaseUrl}?ticket=${tA1}`),
      connectWs(`${wsBaseUrl}?ticket=${tA2}`),
      connectWs(`${wsBaseUrl}?ticket=${tB1}`),
    ]);

    const recvA1: any[] = [];
    const recvA2: any[] = [];
    const recvB1: any[] = [];

    wsA1.on('message', (raw) => recvA1.push(JSON.parse(raw.toString())));
    wsA2.on('message', (raw) => recvA2.push(JSON.parse(raw.toString())));
    wsB1.on('message', (raw) => recvB1.push(JSON.parse(raw.toString())));

    const moduleEvents: Array<{ event: CrmEventName; entityType: CrmEntityType; entityId: string }> = [
      { event: 'crm.lead.created', entityType: 'lead', entityId: 'lead-1' },
      { event: 'crm.lead.updated', entityType: 'lead', entityId: 'lead-1' },
      { event: 'crm.contact.updated', entityType: 'contact', entityId: 'contact-1' },
      { event: 'crm.deal.updated', entityType: 'deal', entityId: 'deal-1' },
      { event: 'crm.task.created', entityType: 'task', entityId: 'task-1' },
      { event: 'crm.task.updated', entityType: 'task', entityId: 'task-1' },
      { event: 'crm.followup.scheduled', entityType: 'followup', entityId: 'fu-1' },
      { event: 'crm.followup.updated', entityType: 'followup', entityId: 'fu-1' },
      { event: 'crm.appointment.scheduled', entityType: 'appointment', entityId: 'appt-1' },
      { event: 'crm.order.created', entityType: 'order', entityId: 'ord-1' },
      { event: 'crm.order.updated', entityType: 'order', entityId: 'ord-1' },
      { event: 'crm.invoice.created', entityType: 'invoice', entityId: 'inv-1' },
      { event: 'crm.inbox.activity_created', entityType: 'conversation', entityId: 'conv-1' },
    ];

    for (const item of moduleEvents) {
      crmEventBus.publish({
        tenantId: 'tenant-a',
        event: item.event,
        entityId: item.entityId,
        entityType: item.entityType,
        data: { status: 'OK', phone: '+919999999999', email: 'secret@example.com' },
      });
    }

    await new Promise((r) => setTimeout(r, 100));

    // All 13 module events + automatic crm.dashboard.metrics_updated triggers -> > 13 events
    const namesA1 = recvA1.filter((m) => m.type === 'crm:event').map((m) => m.data.event);
    const namesA2 = recvA2.filter((m) => m.type === 'crm:event').map((m) => m.data.event);

    for (const item of moduleEvents) {
      expect(namesA1).toContain(item.event);
      expect(namesA2).toContain(item.event);
    }
    expect(namesA1).toContain('crm.dashboard.metrics_updated');
    // PII stripped before WS broadcast
    expect(recvA1.every((m) => !m.data?.data?.phone && !m.data?.data?.email)).toBe(true);
    // Tenant B receives zero Tenant A events
    expect(recvB1.length).toBe(0);

    wsA1.close();
    wsA2.close();
    wsB1.close();
  });

  it('guarantees zero outbox records and zero WS events on DB transaction rollback', async () => {
    const tA1 = inboxGateway.createTicket('tenant-rollback', 'user-rb', 60);
    const ws = await connectWs(`${wsBaseUrl}?ticket=${tA1}`);
    const received: any[] = [];
    ws.on('message', (raw) => received.push(JSON.parse(raw.toString())));

    // Force leadActivity.create inside $transaction to fail -> triggers rollback
    vi.spyOn(prisma.leadActivity, 'create').mockRejectedValueOnce(new Error('Simulated DB constraint failure'));

    const leadService = new LeadService();
    await expect(
      leadService.createLead('tenant-rollback', {
        firstName: 'Rollback',
        phone: '+919876500001',
        source: 'Web',
      } as any)
    ).rejects.toThrow('Simulated DB constraint failure');

    await new Promise((r) => setTimeout(r, 50));
    expect(memoryOutbox.length).toBe(0);
    expect(memoryLeads.length).toBe(0);
    expect(received.length).toBe(0);

    ws.close();
  });

  it('recovers pending outbox events on worker startup, enforces concurrency lock, and tracks observability metrics', async () => {
    const tObs = inboxGateway.createTicket('tenant-obs', 'user-obs-1', 60);
    const ws1 = await connectWs(`${wsBaseUrl}?ticket=${tObs}`);
    const received: any[] = [];
    ws1.on('message', (raw) => received.push(JSON.parse(raw.toString())));

    // Simulate crash after DB commit before immediate publish by writing directly to outbox
    await crmOutboxService.recordInTransaction(prisma, {
      tenantId: 'tenant-obs',
      event: 'crm.order.created',
      entityId: 'ord-crash-1',
      entityType: 'order',
      data: { status: 'Processing' },
    });
    expect((await crmOutboxService.getCounts()).pendingCount).toBe(1);

    // Concurrent flush lock test: invoke two flushes simultaneously
    const [r1, r2] = await Promise.all([crmOutboxWorker.runOnce(50), crmOutboxWorker.runOnce(50)]);
    expect(r1.skipped || r2.skipped).toBe(true);
    expect(r1.published + r2.published).toBe(1);

    await new Promise((r) => setTimeout(r, 50));
    expect(received.some((m) => m.data?.entityId === 'ord-crash-1')).toBe(true);

    // Simulate offline & reconnect
    ws1.close();
    await new Promise((r) => setTimeout(r, 30));
    const tObs2 = inboxGateway.createTicket('tenant-obs', 'user-obs-1', 60);
    const ws2 = await connectWs(`${wsBaseUrl}?ticket=${tObs2}`);

    const wsStats = inboxGateway.getConnectionStats();
    const busMetrics = crmEventBus.getMetrics();
    const workerHealth = await crmOutboxWorker.getHealth();

    expect(wsStats.reconnectCount).toBeGreaterThanOrEqual(1);
    expect(busMetrics.eventsPublished).toBeGreaterThanOrEqual(1);
    expect(workerHealth.pendingCount).toBe(0);
    expect(workerHealth.deadLetterCount).toBe(0);

    ws2.close();
  });

  it('runs real loopback TCP WebSocket load test across 50, 100, 250, and 500 concurrent sockets', async () => {
    const tiers = [50, 100, 250, 500];
    const results: any[] = [];

    for (const count of tiers) {
      const memBefore = process.memoryUsage().heapUsed;
      const cpuBefore = process.cpuUsage();
      const tConnectStart = performance.now();

      const sockets: WebSocket[] = [];
      const latencies: number[] = [];
      let receivedCount = 0;

      // Connect all N sockets in batches of 50 to avoid OS SYN backlog spikes
      for (let offset = 0; offset < count; offset += 50) {
        const batchSize = Math.min(50, count - offset);
        const batch = await Promise.all(
          Array.from({ length: batchSize }, (_, i) => {
            const idx = offset + i;
            const tenantId = `load-tenant-${idx % 10}`;
            const ticket = inboxGateway.createTicket(tenantId, `load-user-${idx}`, 120);
            return connectWs(`${wsBaseUrl}?ticket=${ticket}`);
          })
        );
        for (const ws of batch) {
          ws.on('message', (raw) => {
            const parsed = JSON.parse(raw.toString());
            if (parsed.type === 'crm:event' && parsed.data?.data?.sentAtMs) {
              latencies.push(performance.now() - Number(parsed.data.data.sentAtMs));
              receivedCount += 1;
            }
          });
          sockets.push(ws);
        }
      }

      const connectTimeMs = Number((performance.now() - tConnectStart).toFixed(2));
      const tPubStart = performance.now();

      // Publish 1 event per tenant (10 tenants -> every connected socket should receive exactly 1 event)
      for (let t = 0; t < 10; t++) {
        crmEventBus.publish({
          tenantId: `load-tenant-${t}`,
          event: 'crm.lead.updated',
          entityId: `lead-load-${t}`,
          entityType: 'lead',
          data: { sentAtMs: performance.now(), status: 'QUALIFIED' },
        });
      }
      const publishLatencyMs = Number((performance.now() - tPubStart).toFixed(2));

      // Wait until all N sockets receive their event (max 3s)
      const deadline = Date.now() + 3000;
      while (receivedCount < count && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 15));
      }

      latencies.sort((a, b) => a - b);
      const memDeltaMb = Number(((process.memoryUsage().heapUsed - memBefore) / 1024 / 1024).toFixed(2));
      const cpuDelta = process.cpuUsage(cpuBefore);
      const cpuMs = Number(((cpuDelta.user + cpuDelta.system) / 1000).toFixed(2));

      results.push({
        concurrentUsers: count,
        connectTimeMs,
        publishLatencyMs,
        e2eP50Ms: percentile(latencies, 50),
        e2eP95Ms: percentile(latencies, 95),
        e2eP99Ms: percentile(latencies, 99),
        expectedDeliveries: count,
        actualDeliveries: receivedCount,
        missedEvents: count - receivedCount,
        duplicateEvents: Math.max(0, receivedCount - count),
        heapDeltaMb: memDeltaMb,
        cpuTimeMs: cpuMs,
      });

      expect(receivedCount).toBe(count);

      await Promise.all(
        sockets.map(
          (ws) =>
            new Promise<void>((resolve) => {
              if (ws.readyState === WebSocket.CLOSED) return resolve();
              ws.once('close', () => resolve());
              ws.close();
            })
        )
      );
    }

    console.info('[PHASE5_WS_LOAD_BENCHMARK]', JSON.stringify(results));
    expect(results.length).toBe(4);
  }, 30_000);
});
