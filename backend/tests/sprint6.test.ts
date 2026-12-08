import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { FastifyInstance } from 'fastify';

describe('Sprint 6: Commercial Finance (Products, Inventory, Quotations, GST Invoices, Orders, Payments & Wallet)', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let mockAuditLogs: any[] = [];
  let adminTokenA: string;
  let viewerTokenA: string;
  let staffTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();
    mockAuditLogs = [];

    (prisma as any).auditLog = {
      create: async (args: any) => {
        const item = { id: `audit-${Date.now()}-${Math.random()}`, ...args.data, createdAt: new Date() };
        mockAuditLogs.push(item);
        return item;
      },
      findMany: async () => mockAuditLogs,
    };

    // 1. Mock prisma.user
    (prisma.user.findUnique as any) = async (args: any) => {
      const email = args?.where?.email;
      const id = args?.where?.id;
      const user = email
        ? mockStore.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
        : id
        ? mockStore.users.find((u) => u.id === id)
        : null;

      if (!user) return null;

      const membershipFilter = args?.include?.memberships?.where;
      let memberships = user.memberships || [];
      if (membershipFilter?.status) {
        memberships = memberships.filter((m: any) => m.status === membershipFilter.status);
      }

      return {
        ...user,
        memberships,
      };
    };

    (prisma.user.update as any) = async (args: any) => {
      const user = mockStore.users.find((u) => u.id === args?.where?.id);
      if (user && args?.data) {
        Object.assign(user, args.data);
      }
      return user;
    };

    // 2. Mock prisma.tenant
    (prisma.tenant.findUnique as any) = async (args: any) => {
      const id = args?.where?.id;
      return mockStore.tenants.find((t) => t.id === id) || null;
    };

    // 2.5 Mock prisma.tenantMembership
    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      return (
        mockStore.tenantMemberships.find(
          (m) => m.tenantId === tenantId && m.userId === userId
        ) || null
      );
    };

    (prisma.tenantMembership.findFirst as any) = async (args: any) => {
      const { tenantId, userId, status } = args?.where || {};
      const m = mockStore.tenantMemberships.find((mem) => {
        if (tenantId && mem.tenantId !== tenantId) return false;
        if (userId && mem.userId !== userId) return false;
        if (status && mem.status !== status) return false;
        return true;
      });
      if (!m) return null;
      const user = mockStore.users.find((u) => u.id === m.userId);
      return { ...m, user };
    };

    // 2.5 Mock prisma.refreshTokenSession
    (prisma.refreshTokenSession.create as any) = async (args: any) => {
      const session = {
        id: `sess-${Date.now()}-${Math.random()}`,
        ...args.data,
        createdAt: new Date(),
        isRevoked: false,
      };
      mockStore.refreshTokenSessions.push(session);
      return session;
    };

    // 3. Mock prisma.product
    (prisma.product.create as any) = async (args: any) => {
      const product = {
        id: `prod-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.products.push(product);
      return product;
    };

    (prisma.product.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.products.find((p) => {
          if (where.id && p.id !== where.id) return false;
          if (where.tenantId && p.tenantId !== where.tenantId) return false;
          if (where.sku && p.sku !== where.sku) return false;
          if (where.deletedAt !== undefined) {
            if (where.deletedAt === null && p.deletedAt) return false;
          }
          return true;
        }) || null
      );
    };

    (prisma.product.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.products.filter((p) => {
        if (where.tenantId && p.tenantId !== where.tenantId) return false;
        if (where.category && p.category !== where.category) return false;
        if (where.deletedAt === null && p.deletedAt) return false;
        return true;
      });
    };

    (prisma.product.count as any) = async (args: any) => {
      const list = await (prisma.product.findMany as any)(args);
      return list.length;
    };

    (prisma.product.update as any) = async (args: any) => {
      const p = mockStore.products.find((x) => x.id === args?.where?.id);
      if (p && args?.data) {
        Object.assign(p, args.data, { updatedAt: new Date() });
      }
      return p;
    };

    // 4. Mock prisma.warehouse
    (prisma.warehouse.create as any) = async (args: any) => {
      const wh = {
        id: `wh-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.warehouses.push(wh);
      return wh;
    };

    (prisma.warehouse.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.warehouses.find((w) => {
          if (where.id && w.id !== where.id) return false;
          if (where.tenantId && w.tenantId !== where.tenantId) return false;
          if (where.code && w.code !== where.code) return false;
          return true;
        }) || null
      );
    };

    (prisma.warehouse.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.warehouses.filter((w) => {
        if (where.tenantId && w.tenantId !== where.tenantId) return false;
        return true;
      });
    };

    // 5. Mock prisma.warehouseStock
    (prisma.warehouseStock.findUnique as any) = async (args: any) => {
      const { warehouseId, productId } = args?.where?.warehouseId_productId || {};
      return (
        mockStore.warehouseStocks.find(
          (ws) => ws.warehouseId === warehouseId && ws.productId === productId
        ) || null
      );
    };

    (prisma.warehouseStock.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.warehouseStocks.find((ws) => {
          if (where.id && ws.id !== where.id) return false;
          if (where.warehouseId && ws.warehouseId !== where.warehouseId) return false;
          if (where.productId && ws.productId !== where.productId) return false;
          return true;
        }) || null
      );
    };

    (prisma.warehouseStock.create as any) = async (args: any) => {
      const ws = {
        id: `ws-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        updatedAt: new Date(),
      };
      mockStore.warehouseStocks.push(ws);
      return ws;
    };

    (prisma.warehouseStock.update as any) = async (args: any) => {
      const ws = mockStore.warehouseStocks.find((x) => x.id === args?.where?.id);
      if (ws && args?.data) {
        if (args.data.quantity?.increment !== undefined) {
          ws.quantity += args.data.quantity.increment;
        } else if (args.data.quantity?.decrement !== undefined) {
          ws.quantity -= args.data.quantity.decrement;
        } else if (typeof args.data.quantity === 'number') {
          ws.quantity = args.data.quantity;
        }
        ws.updatedAt = new Date();
      }
      return ws;
    };

    (prisma.warehouseStock.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.warehouseStocks
        .filter((ws) => {
          if (where.warehouseId && ws.warehouseId !== where.warehouseId) return false;
          if (where.productId && ws.productId !== where.productId) return false;
          return true;
        })
        .map((ws) => ({
          ...ws,
          warehouse: mockStore.warehouses.find((w) => w.id === ws.warehouseId),
          product: mockStore.products.find((p) => p.id === ws.productId),
        }));
    };

    (prisma.warehouseStock.count as any) = async (args: any) => {
      const list = await (prisma.warehouseStock.findMany as any)(args);
      return list.length;
    };

    // 6. Mock prisma.stockMovement
    (prisma.stockMovement.findUnique as any) = async (args: any) => {
      const key = args?.where?.idempotencyKey;
      return mockStore.stockMovements.find((sm) => sm.idempotencyKey === key) || null;
    };

    (prisma.stockMovement.create as any) = async (args: any) => {
      const sm = {
        id: `sm-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.stockMovements.push(sm);
      return sm;
    };

    // 7. Mock prisma.quotation & quotationLineItem
    (prisma.quotation.create as any) = async (args: any) => {
      const { lineItems, ...rest } = args.data;
      const q = {
        id: `quot-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...rest,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.quotations.push(q);
      if (lineItems?.create) {
        for (const li of lineItems.create) {
          mockStore.quotationLineItems.push({
            id: `qli-${Date.now()}-${Math.random().toString(36).substring(7)}`,
            quotationId: q.id,
            ...li,
          });
        }
      }
      return {
        ...q,
        lineItems: mockStore.quotationLineItems.filter((li) => li.quotationId === q.id),
      };
    };

    (prisma.quotation.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      const q = mockStore.quotations.find((x) => {
        if (where.id && x.id !== where.id) return false;
        if (where.tenantId && x.tenantId !== where.tenantId) return false;
        if (where.quotationNumber && x.quotationNumber !== where.quotationNumber) return false;
        return true;
      });
      if (!q) return null;
      return {
        ...q,
        lineItems: mockStore.quotationLineItems.filter((li) => li.quotationId === q.id),
      };
    };

    (prisma.quotation.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.quotations
        .filter((q) => {
          if (where.tenantId && q.tenantId !== where.tenantId) return false;
          if (where.status && q.status !== where.status) return false;
          return true;
        })
        .map((q) => ({
          ...q,
          lineItems: mockStore.quotationLineItems.filter((li) => li.quotationId === q.id),
        }));
    };

    (prisma.quotation.count as any) = async (args: any) => {
      const list = await (prisma.quotation.findMany as any)(args);
      return list.length;
    };

    (prisma.quotation.update as any) = async (args: any) => {
      const q = mockStore.quotations.find((x) => x.id === args?.where?.id);
      if (q && args?.data) {
        Object.assign(q, args.data, { updatedAt: new Date() });
      }
      return {
        ...q,
        lineItems: mockStore.quotationLineItems.filter((li) => li.quotationId === q?.id),
      };
    };

    // 8. Mock prisma.invoiceSequence
    (prisma.invoiceSequence.findUnique as any) = async (args: any) => {
      const tenantId = args?.where?.tenantId;
      return mockStore.invoiceSequences.find((s) => s.tenantId === tenantId) || null;
    };

    (prisma.invoiceSequence.create as any) = async (args: any) => {
      const seq = {
        id: `seq-${Date.now()}`,
        tenantId: args.data.tenantId,
        prefix: args.data.prefix || 'STUD',
        currentValue: args.data.currentValue !== undefined ? args.data.currentValue : 78,
        updatedAt: new Date(),
      };
      mockStore.invoiceSequences.push(seq);
      return seq;
    };

    (prisma.invoiceSequence.update as any) = async (args: any) => {
      const tenantId = args?.where?.tenantId;
      const seq = mockStore.invoiceSequences.find((s) => s.tenantId === tenantId);
      if (seq) {
        if (args.data.currentValue !== undefined) {
          seq.currentValue = args.data.currentValue;
        } else if (args.data.currentValue?.increment) {
          seq.currentValue += args.data.currentValue.increment;
        }
        seq.updatedAt = new Date();
      }
      return seq;
    };

    // 9. Mock prisma.invoice & invoiceLineItem
    (prisma.invoice.create as any) = async (args: any) => {
      const { lineItems, ...rest } = args.data;
      const inv = {
        id: `inv-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...rest,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.invoices.push(inv);
      if (lineItems?.create) {
        for (const li of lineItems.create) {
          mockStore.invoiceLineItems.push({
            id: `ili-${Date.now()}-${Math.random().toString(36).substring(7)}`,
            invoiceId: inv.id,
            ...li,
          });
        }
      }
      return {
        ...inv,
        lineItems: mockStore.invoiceLineItems.filter((li) => li.invoiceId === inv.id),
      };
    };

    (prisma.invoice.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      const inv = mockStore.invoices.find((x) => {
        if (where.id && x.id !== where.id) return false;
        if (where.tenantId && x.tenantId !== where.tenantId) return false;
        if (where.invoiceNumber && x.invoiceNumber !== where.invoiceNumber) return false;
        return true;
      });
      if (!inv) return null;
      return {
        ...inv,
        lineItems: mockStore.invoiceLineItems.filter((li) => li.invoiceId === inv.id),
      };
    };

    (prisma.invoice.findUnique as any) = async (args: any) => (prisma.invoice.findFirst as any)(args);

    (prisma.invoice.findUnique as any) = (prisma.invoice.findFirst as any);

    (prisma.invoice.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.invoices
        .filter((inv) => {
          if (where.tenantId && inv.tenantId !== where.tenantId) return false;
          if (where.status && inv.status !== where.status) return false;
          return true;
        })
        .map((inv) => ({
          ...inv,
          lineItems: mockStore.invoiceLineItems.filter((li) => li.invoiceId === inv.id),
        }));
    };

    (prisma.invoice.count as any) = async (args: any) => {
      const list = await (prisma.invoice.findMany as any)(args);
      return list.length;
    };

    (prisma.invoice.update as any) = async (args: any) => {
      const inv = mockStore.invoices.find((x) => x.id === args?.where?.id);
      if (inv && args?.data) {
        Object.assign(inv, args.data, { updatedAt: new Date() });
      }
      return {
        ...inv,
        lineItems: mockStore.invoiceLineItems.filter((li) => li.invoiceId === inv?.id),
      };
    };

    // 10. Mock prisma.order
    (prisma.order.create as any) = async (args: any) => {
      const order = {
        id: `ord-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.orders.push(order);
      return order;
    };

    (prisma.order.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.orders.find((o) => {
          if (where.id && o.id !== where.id) return false;
          if (where.tenantId && o.tenantId !== where.tenantId) return false;
          if (where.orderNumber && o.orderNumber !== where.orderNumber) return false;
          return true;
        }) || null
      );
    };

    (prisma.order.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.orders.filter((o) => {
        if (where.tenantId && o.tenantId !== where.tenantId) return false;
        if (where.status && o.status !== where.status) return false;
        return true;
      });
    };

    (prisma.order.count as any) = async (args: any) => {
      const list = await (prisma.order.findMany as any)(args);
      return list.length;
    };

    (prisma.order.update as any) = async (args: any) => {
      const o = mockStore.orders.find((x) => x.id === args?.where?.id);
      if (o && args?.data) {
        Object.assign(o, args.data, { updatedAt: new Date() });
      }
      return o;
    };

    // 11. Mock prisma.payment
    (prisma.payment.findUnique as any) = async (args: any) => {
      const key = args?.where?.idempotencyKey;
      return mockStore.payments.find((p) => p.idempotencyKey === key) || null;
    };

    (prisma.payment.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.payments.find((p) => {
          if (where.id && p.id !== where.id) return false;
          if (where.tenantId && p.tenantId !== where.tenantId) return false;
          if (where.idempotencyKey && p.idempotencyKey !== where.idempotencyKey) return false;
          if (where.gatewayPaymentId && p.gatewayPaymentId !== where.gatewayPaymentId) return false;
          return true;
        }) || null
      );
    };

    (prisma.payment.create as any) = async (args: any) => {
      const pay = {
        id: `pay-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.payments.push(pay);
      return pay;
    };

    (prisma.payment.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.payments.filter((p) => {
        if (where.tenantId && p.tenantId !== where.tenantId) return false;
        if (where.invoiceId && p.invoiceId !== where.invoiceId) return false;
        return true;
      });
    };

    (prisma.payment.count as any) = async (args: any) => {
      const list = await (prisma.payment.findMany as any)(args);
      return list.length;
    };

    // 12. Mock prisma.tenantWallet & walletTransaction
    (prisma.tenantWallet.findUnique as any) = async (args: any) => {
      const tenantId = args?.where?.tenantId;
      return mockStore.tenantWallets.find((w) => w.tenantId === tenantId) || null;
    };

    (prisma.tenantWallet.findFirst as any) = async (args: any) => {
      const tenantId = args?.where?.tenantId;
      return mockStore.tenantWallets.find((w) => w.tenantId === tenantId) || null;
    };

    (prisma.tenantWallet.create as any) = async (args: any) => {
      const w = {
        id: `wallet-${Date.now()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.tenantWallets.push(w);
      return w;
    };

    (prisma.tenantWallet.update as any) = async (args: any) => {
      const tenantId = args?.where?.tenantId;
      const id = args?.where?.id;
      const w = mockStore.tenantWallets.find((x) => (tenantId && x.tenantId === tenantId) || (id && x.id === id));
      if (w && args?.data) {
        if (args.data.availableBalanceInr !== undefined) {
          w.availableBalanceInr = Number(args.data.availableBalanceInr);
        }
        w.updatedAt = new Date();
      }
      return w;
    };

    (prisma.walletTransaction.findUnique as any) = async (args: any) => {
      const key = args?.where?.idempotencyKey;
      return mockStore.walletTransactions.find((wt) => wt.idempotencyKey === key) || null;
    };

    (prisma.walletTransaction.create as any) = async (args: any) => {
      const wt = {
        id: `wt-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.walletTransactions.push(wt);
      return wt;
    };

    (prisma.walletTransaction.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.walletTransactions.filter((wt) => {
        if (where.walletId && wt.walletId !== where.walletId) return false;
        return true;
      });
    };

    (prisma.walletTransaction.count as any) = async (args: any) => {
      const list = await (prisma.walletTransaction.findMany as any)(args);
      return list.length;
    };

    // 12.5 Mock CRM entities (lead, contact, organization, deal)
    (prisma.lead.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.leads.find((l) => {
        if (where.id && l.id !== where.id) return false;
        if (where.tenantId && l.tenantId !== where.tenantId) return false;
        return true;
      }) || null;
    };
    (prisma.contact.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.contacts.find((c) => {
        if (where.id && c.id !== where.id) return false;
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        return true;
      }) || null;
    };
    (prisma.organization.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.organizations.find((o) => {
        if (where.id && o.id !== where.id) return false;
        if (where.tenantId && o.tenantId !== where.tenantId) return false;
        return true;
      }) || null;
    };
    (prisma.deal.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.deals.find((d) => {
        if (where.id && d.id !== where.id) return false;
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        return true;
      }) || null;
    };

    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      const evt = { id: `evt-${Date.now()}-${Math.random()}`, createdAt: new Date(), ...args.data };
      mockStore.entityJourneyEvents.push(evt);
      return evt;
    };
    (prisma.entityJourneyEvent.update as any) = async (args: any) => {
      const idx = mockStore.entityJourneyEvents.findIndex((e: any) => e.id === args?.where?.id);
      if (idx !== -1) {
        mockStore.entityJourneyEvents[idx] = { ...mockStore.entityJourneyEvents[idx], ...args.data };
        return mockStore.entityJourneyEvents[idx];
      }
      return { id: args?.where?.id, ...args.data };
    };

    // 13. Mock prisma.$transaction
    (prisma.$transaction as any) = async (cb: any) => {
      if (typeof cb === 'function') {
        return await cb(prisma);
      }
      return Promise.all(cb);
    };

    // Initialize App & Authenticate
    app = buildApp();
    await app.ready();

    const loginResA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
    });
    const bodyA = loginResA.json();
    adminTokenA = bodyA.access_token || bodyA.tokens?.accessToken;

    const loginResViewerA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'viewer.alpha@converiqo.com', password: 'Password123!' },
    });
    const bodyViewerA = loginResViewerA.json();
    viewerTokenA = bodyViewerA.access_token || bodyViewerA.tokens?.accessToken;

    const loginResB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'staff.beta@converiqo.com', password: 'Password123!' },
    });
    const bodyB = loginResB.json();
    staffTokenB = bodyB.access_token || bodyB.tokens?.accessToken;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // =========================================================================
  // 1. PRODUCT CATALOG TESTS
  // =========================================================================
  describe('1. Product Catalog', () => {
    let createdProductId: string;

    it('1.1 Should create a product with HSN/SAC, GST rate, unit, and SKU', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/products',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Enterprise Cloud License',
          sku: 'SKU-CLOUD-ENT-01',
          category: 'Software',
          unit: 'Seat',
          price: 15000.0,
          inventoryTracked: true,
          hsnSacCode: '998313',
          gstRate: 18.0,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.name).toBe('Enterprise Cloud License');
      expect(body.data.sku).toBe('SKU-CLOUD-ENT-01');
      expect(body.data.price).toBe(15000.0);
      expect(body.data.gstRate).toBe(18.0);
      createdProductId = body.data.id;
    });

    it('1.2 Should prevent duplicate SKU in the same tenant (409 Conflict)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/products',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Duplicate SKU Product',
          sku: 'SKU-CLOUD-ENT-01',
          price: 20000.0,
          gstRate: 18.0,
        },
      });

      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe('CONFLICT');
    });

    it('1.3 Should list products with pagination and category filter', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/products?category=Software&page=1&limit=10',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data.length).toBeGreaterThanOrEqual(1);
      expect(body.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it('1.4 Should update product details (price and name)', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/products/${createdProductId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          price: 16500.0,
          name: 'Enterprise Cloud License v2',
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().data.price).toBe(16500.0);
    });
  });

  // =========================================================================
  // 2. WAREHOUSES & INVENTORY LEDGER TESTS
  // =========================================================================
  describe('2. Warehouses & Inventory Ledger', () => {
    let warehouseId: string;
    let productId: string;

    beforeAll(async () => {
      const p = mockStore.products.find((x) => x.tenantId === TENANT_A);
      productId = p.id;
    });

    it('2.1 Should create a warehouse with location details and GST state', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/inventory/warehouses',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Noida Central Distribution Center',
          code: 'WH-NOIDA-01',
          city: 'Noida',
          state: 'Uttar Pradesh',
          isDefault: true,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.data.code).toBe('WH-NOIDA-01');
      warehouseId = body.data.id;
    });

    it('2.2 Should record INWARD stock movement and increment warehouse stock', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/inventory/movements',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          warehouseId,
          productId,
          movementType: 'INWARD',
          quantityDelta: 100,
          reason: 'Initial PO receipt',
          referenceType: 'PURCHASE_RECEIPT',
          idempotencyKey: 'idem-inward-100',
        },
      });

      expect(res.statusCode).toBe(201);
      expect(res.json().success).toBe(true);

      // Verify stock balance
      const stock = mockStore.warehouseStocks.find(
        (ws) => ws.warehouseId === warehouseId && ws.productId === productId
      );
      expect(stock).toBeDefined();
      expect(stock?.quantity).toBe(100);
    });

    it('2.3 Should record OUTWARD stock movement and decrement warehouse stock', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/inventory/movements',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          warehouseId,
          productId,
          movementType: 'OUTWARD',
          quantityDelta: -25,
          reason: 'Customer order dispatch',
          referenceType: 'DISPATCH',
        },
      });

      expect(res.statusCode).toBe(201);

      const stock = mockStore.warehouseStocks.find(
        (ws) => ws.warehouseId === warehouseId && ws.productId === productId
      );
      expect(stock?.quantity).toBe(75);
    });

    it('2.4 Should reject OUTWARD movement if requested quantity exceeds available stock (negative stock prevention)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/inventory/movements',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          warehouseId,
          productId,
          movementType: 'OUTWARD',
          quantityDelta: -150, // Available is only 75!
          reason: 'Excess dispatch attempt',
          referenceType: 'DISPATCH',
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('BAD_REQUEST');
      expect(res.json().error.message).toContain('Insufficient stock');
    });

    it('2.5 Should query inventory balances and stock levels', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/inventory?warehouseId=${warehouseId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data.length).toBeGreaterThanOrEqual(1);
      expect(body.data[0].totalQuantity).toBe(75);
    });
  });

  // =========================================================================
  // 3. QUOTATIONS TESTS
  // =========================================================================
  describe('3. Quotations', () => {
    let quotationId: string;

    it('3.1 Should create a quotation with item snapshot, rate, and calculated tax', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/quotations',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Bharat Electronics Ltd',
          customerEmail: 'procurement@bharatel.in',
          customerPhone: '+919876500000',
          currency: 'INR',
          notes: 'Standard 30-day enterprise validity',
          validUntil: new Date(Date.now() + 30 * 86400000).toISOString(),
          lineItems: [
            {
              itemDetail: 'Hardware Hub Gateway Unit',
              hsnSacCode: '851762',
              quantity: 2,
              rate: 20000.0,
              discount: 0,
              taxRate: 18.0,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.customerName).toBe('Bharat Electronics Ltd');
      expect(body.data.subtotal).toBe(40000.0);
      expect(body.data.taxTotal).toBe(7200.0);
      expect(body.data.totalAmount).toBe(47200.0);
      quotationId = body.data.id;
    });

    it('3.2 Should update quotation status to Sent then Accepted', async () => {
      const resSent = await app.inject({
        method: 'PATCH',
        url: `/api/v1/quotations/${quotationId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Sent' },
      });
      expect(resSent.statusCode).toBe(200);
      expect(resSent.json().data.status).toBe('Sent');

      const resAcc = await app.inject({
        method: 'PATCH',
        url: `/api/v1/quotations/${quotationId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Accepted' },
      });
      expect(resAcc.statusCode).toBe(200);
      expect(resAcc.json().data.status).toBe('Accepted');
    });

    it('3.3 Should convert quotation to invoice atomically', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/quotations/${quotationId}/convert`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.quotationId).toBe(quotationId);
      expect(body.data.invoiceNumber).toMatch(/^STUD-\d{5}$/);
      expect(body.data.totalAmount).toBe(47200.0);
    });

    it('3.4 Should reject conversion if quotation has already been converted', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/quotations/${quotationId}/convert`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe('CONFLICT');
      expect(res.json().error.message).toContain('already been converted');
    });

    it('3.5 Should reject conversion if quotation is not in Accepted status', async () => {
      // Create a draft quotation
      const quoteRes = await app.inject({
        method: 'POST',
        url: '/api/v1/quotations',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Unaccepted Quote Customer',
          currency: 'INR',
          validUntil: new Date(Date.now() + 10 * 86400000).toISOString(),
          lineItems: [{ itemDetail: 'Advisory Retainer', quantity: 1, rate: 50000, taxRate: 18 }],
        },
      });
      const draftQuoteId = quoteRes.json().data.id;

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/quotations/${draftQuoteId}/convert`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('BAD_REQUEST');
      expect(res.json().error.message).toContain('Only accepted quotations can be converted');
    });
  });

  // =========================================================================
  // 4. GST INVOICES & PDF DELIVERY TESTS
  // =========================================================================
  describe('4. GST Invoices & PDF Delivery', () => {
    let intraStateInvoiceId: string;

    it('4.1 Should create an intra-state GST invoice and calculate 50% CGST + 50% SGST', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Lucknow Retailers Co',
          supplierGstin: '09AAAAA0000A1Z5',
          customerGstin: '09AAACL1234D1Z2', // UP GSTIN (Same as supplier default 09)
          placeOfSupply: 'Uttar Pradesh',
          dueDate: new Date(Date.now() + 15 * 86400000).toISOString(),
          lineItems: [
            {
              itemDetail: 'Consulting & Implementation Services',
              hsnSacCode: '998314',
              quantity: 1,
              rate: 50000.0,
              taxRate: 18.0,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.isInterState).toBe(false);
      expect(body.data.subtotal).toBe(50000.0);
      expect(body.data.cgstTotal).toBe(4500.0); // 9%
      expect(body.data.sgstTotal).toBe(4500.0); // 9%
      expect(body.data.igstTotal).toBe(0.0);
      expect(body.data.totalAmount).toBe(59000.0);
      expect(body.data.balanceDue).toBe(59000.0);
      intraStateInvoiceId = body.data.id;
    });

    it('4.2 Should create an inter-state GST invoice and calculate 100% IGST', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Bengaluru Tech Park',
          supplierGstin: '09AAAAA0000A1Z5',
          customerGstin: '29BBBBB1234E1Z1', // Karnataka
          placeOfSupply: 'Karnataka',
          dueDate: new Date(Date.now() + 15 * 86400000).toISOString(),
          lineItems: [
            {
              itemDetail: 'Cloud Platform Subscription',
              hsnSacCode: '998315',
              quantity: 1,
              rate: 100000.0,
              taxRate: 18.0,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.isInterState).toBe(true);
      expect(body.data.subtotal).toBe(100000.0);
      expect(body.data.cgstTotal).toBe(0.0);
      expect(body.data.sgstTotal).toBe(0.0);
      expect(body.data.igstTotal).toBe(18000.0); // 18% IGST
      expect(body.data.totalAmount).toBe(118000.0);
    });

    it('4.3 Should generate sequential invoice numbers without collisions', async () => {
      const res1 = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Sequential Test Customer 1',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Item 1', quantity: 1, rate: 1000, taxRate: 18 }],
        },
      });

      const res2 = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Sequential Test Customer 2',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Item 2', quantity: 1, rate: 2000, taxRate: 18 }],
        },
      });

      const num1 = res1.json().data.invoiceNumber;
      const num2 = res2.json().data.invoiceNumber;
      expect(num1).toMatch(/^STUD-\d{5}$/);
      expect(num2).toMatch(/^STUD-\d{5}$/);
      expect(num1).not.toBe(num2);
    });

    it('4.4 Should generate valid printable PDF HTML for an invoice', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/invoices/${intraStateInvoiceId}/pdf`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.rawPayload.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    });

    it('4.5 Should reject direct update of invoice status to Paid via status endpoint', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/invoices/${intraStateInvoiceId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Paid' },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('BAD_REQUEST');
      expect(res.json().error.message).toContain('Invoice payment status cannot be updated directly');
    });

    it('4.6 Should enforce allowed status transitions on invoices', async () => {
      // Transition from Draft -> Sent succeeds
      const resSent = await app.inject({
        method: 'PATCH',
        url: `/api/v1/invoices/${intraStateInvoiceId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Sent' },
      });
      expect(resSent.statusCode).toBe(200);
      expect(resSent.json().data.status).toBe('Sent');

      // Invalid transition from Sent back to Draft fails
      const resInvalid = await app.inject({
        method: 'PATCH',
        url: `/api/v1/invoices/${intraStateInvoiceId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Draft' },
      });
      expect(resInvalid.statusCode).toBe(400);
      expect(resInvalid.json().error.code).toBe('BAD_REQUEST');
    });

    it('4.7 Should reject invoice creation linking foreign tenant product', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Cross-Tenant Attack Customer',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [
            {
              itemDetail: 'Foreign Product',
              productId: 'prod-beta-isolated-99', // Belongs to Tenant B!
              quantity: 1,
              rate: 8000,
              taxRate: 18,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe('NOT_FOUND');
      expect(res.json().error.message).toContain('prod-beta-isolated-99');
    });

    it('4.8 Should block invoice issuance (status Sent) if supplier GSTIN is missing or invalid', async () => {
      // Missing supplier GSTIN when creating with Sent
      const resMissing = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'No Supplier GSTIN Co',
          status: 'Sent',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Software Service', quantity: 1, rate: 5000, taxRate: 18 }],
        },
      });
      expect(resMissing.statusCode).toBe(400);
      expect(resMissing.json().error.message).toContain('Supplier GSTIN is required');

      // Invalid format supplier GSTIN
      const resInvalid = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Bad Supplier GSTIN Co',
          status: 'Sent',
          supplierGstin: 'INVALID_GSTIN_123',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Software Service', quantity: 1, rate: 5000, taxRate: 18 }],
        },
      });
      expect(resInvalid.statusCode).toBe(400);
      expect(resInvalid.json().error.message).toContain('valid 15-character GSTIN');
    });

    it('4.9 Should block invoice issuance (status Sent) if place of supply is missing or invalid', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'No Place of Supply Co',
          status: 'Sent',
          supplierGstin: '07AAAAA0000A1Z5',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Consulting', quantity: 1, rate: 10000, taxRate: 18 }],
        },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('Place of supply is required');
    });

    it('4.10 Should block status transition from Draft to Sent if supplier GSTIN or place of supply is missing', async () => {
      // Create a draft invoice without supplier GSTIN
      const createRes = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Incomplete Draft Co',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Draft Service', quantity: 1, rate: 2000, taxRate: 18 }],
        },
      });
      expect(createRes.statusCode).toBe(201);
      const draftId = createRes.json().data.id;

      // Attempt to transition to Sent
      const patchRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/invoices/${draftId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Sent' },
      });
      expect(patchRes.statusCode).toBe(400);
      expect(patchRes.json().error.message).toContain('Cannot issue (Sent) invoice');
    });
  });

  // =========================================================================
  // 5. ORDERS & LOGISTICS TESTS
  // =========================================================================
  describe('5. Orders & Logistics', () => {
    let orderId: string;

    it('5.1 Should create a sales order with tracking and shipping details', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/orders',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Adani Logistics Hub',
          currency: 'INR',
          itemsSummary: 'Fragile network gear & routers',
          totalAmount: 150000.0,
          carrier: 'BlueDart Express',
          trackingNumber: 'BD-884920492',
          status: 'Processing',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.carrier).toBe('BlueDart Express');
      expect(body.data.trackingNumber).toBe('BD-884920492');
      orderId = body.data.id;
    });

    it('5.2 Should update order status through lifecycle (Processing -> Shipped -> Delivered)', async () => {
      const res1 = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${orderId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Shipped' },
      });
      expect(res1.statusCode).toBe(200);
      expect(res1.json().data.status).toBe('Shipped');

      const res2 = await app.inject({
        method: 'PATCH',
        url: `/api/v1/orders/${orderId}/status`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'Delivered' },
      });
      expect(res2.statusCode).toBe(200);
      expect(res2.json().data.status).toBe('Delivered');
    });
  });

  // =========================================================================
  // 6. PAYMENTS & RECONCILIATION TESTS
  // =========================================================================
  describe('6. Payments & Reconciliation', () => {
    let testInvoiceId: string;

    beforeAll(async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Payment Test Customer',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Software Service', quantity: 1, rate: 10000, taxRate: 0 }],
        },
      });
      testInvoiceId = res.json().data.id;
    });

    it('6.1 Should record partial payment and reduce invoice balance due', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          invoiceId: testInvoiceId,
          transactionId: 'TXN-PART-1001',
          totalAmount: 4000.0,
          paymentMethod: 'UPI',
          paymentStatus: 'SUCCESS',
          idempotencyKey: 'idem-pay-part-4000',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.amount).toBe(4000.0);
      expect(body.data.remainingBalanceDue).toBe(6000.0);
    });

    it('6.2 Should prevent overpayment exceeding invoice balance due', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          invoiceId: testInvoiceId,
          transactionId: 'TXN-OVERPAY-1002',
          totalAmount: 8000.0, // Remaining balance is only 6000!
          paymentMethod: 'Netbanking',
          paymentStatus: 'SUCCESS',
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('BAD_REQUEST');
      expect(res.json().error.message).toContain('Payment amount (₹8000) exceeds balance due');
    });

    it('6.3 Should record full final payment and mark invoice as Paid', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          invoiceId: testInvoiceId,
          transactionId: 'TXN-FULL-2002',
          totalAmount: 6000.0,
          paymentMethod: 'Netbanking',
          paymentStatus: 'SUCCESS',
          idempotencyKey: 'idem-pay-full-6000',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.data.remainingBalanceDue).toBe(0.0);

      // Verify invoice status in DB
      const inv = mockStore.invoices.find((x) => x.id === testInvoiceId);
      expect(inv?.status).toBe('Paid');
      expect(Number(inv?.balanceDue)).toBe(0.0);
    });

    it('6.4 Should process Razorpay webhook and enforce idempotency on re-delivery', async () => {
      // Create a fresh invoice with balance due to be reconciled via webhook
      const invRes = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Webhook Reconciliation Customer',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Webhook Service', quantity: 1, rate: 5000, taxRate: 0 }],
        },
      });
      const webhookInvoiceId = invRes.json().data.id;

      process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_secret_key_123';
      try {
        const webhookPayload = {
          event: 'payment.captured',
          idempotencyKey: 'idem-rzp-webhook-99999',
          payload: {
            payment: {
              id: 'pay_rzp_mock_99999',
              amount: 250000, // 2500 in paise
              currency: 'INR',
              notes: {
                invoiceId: webhookInvoiceId,
              },
            },
          },
        };
        const rawBodyStr = JSON.stringify(webhookPayload);
        const signature = crypto
          .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
          .update(rawBodyStr)
          .digest('hex');

        // First call: processes and succeeds
        const res1 = await app.inject({
          method: 'POST',
          url: '/api/v1/payments/webhook',
          headers: {
            'x-razorpay-signature': signature,
          },
          payload: webhookPayload,
        });

        expect(res1.statusCode).toBe(200);
        expect(res1.json().success).toBe(true);

        // Re-delivery (replay): deduplicated via idempotency key
        const res2 = await app.inject({
          method: 'POST',
          url: '/api/v1/payments/webhook',
          headers: {
            'x-razorpay-signature': signature,
          },
          payload: webhookPayload,
        });

        expect(res2.statusCode).toBe(200);
        expect(res2.json().idempotent).toBe(true);
      } finally {
        delete process.env.RAZORPAY_WEBHOOK_SECRET;
      }
    });

    it('6.5 Should reject Razorpay webhook if signature header is missing or invalid', async () => {
      process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_secret_key_123';
      try {
        const resNoSig = await app.inject({
          method: 'POST',
          url: '/api/v1/payments/webhook',
          payload: {
            event: 'payment.captured',
            idempotencyKey: 'idem-sig-test-1',
            payload: { payment: { id: 'pay_sig_1', amount: 50000 } },
          },
        });
        expect(resNoSig.statusCode).toBe(400);
        expect(resNoSig.json().error.message).toContain('Missing Razorpay webhook signature');

        const resBadSig = await app.inject({
          method: 'POST',
          url: '/api/v1/payments/webhook',
          headers: {
            'x-razorpay-signature': 'invalid_signature_hash_xyz',
          },
          payload: {
            event: 'payment.captured',
            idempotencyKey: 'idem-sig-test-2',
            payload: { payment: { id: 'pay_sig_2', amount: 50000 } },
          },
        });
        expect(resBadSig.statusCode).toBe(400);
        expect(resBadSig.json().error.message).toContain('Invalid Razorpay webhook signature');
      } finally {
        delete process.env.RAZORPAY_WEBHOOK_SECRET;
      }
    });

    it('6.6 Should reject webhook if tenant context cannot be resolved from trusted internal entity', async () => {
      process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_secret_key_123';
      try {
        const payload = {
          event: 'payment.captured',
          idempotencyKey: 'idem-no-tenant-test',
          payload: {
            payment: {
              id: 'pay_no_tenant',
              amount: 10000,
              notes: {
                invoiceId: 'non-existent-invoice-id',
              },
            },
          },
        };
        const rawBodyStr = JSON.stringify(payload);
        const signature = crypto
          .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
          .update(rawBodyStr)
          .digest('hex');

        const res = await app.inject({
          method: 'POST',
          url: '/api/v1/payments/webhook',
          headers: { 'x-razorpay-signature': signature },
          payload,
        });

        expect(res.statusCode).toBe(400);
        expect(res.json().error.message).toContain('Unable to resolve valid tenant context');
      } finally {
        delete process.env.RAZORPAY_WEBHOOK_SECRET;
      }
    });

    it('6.7 Should fail closed if RAZORPAY_WEBHOOK_SECRET is not configured on server', async () => {
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments/webhook',
        payload: {
          event: 'payment.captured',
          idempotencyKey: 'idem-no-secret',
          payload: { payment: { id: 'pay_no_sec', amount: 5000 } },
        },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('RAZORPAY_WEBHOOK_SECRET');
    });

    it('6.8 Should reject webhook payment if currency mismatches invoice currency', async () => {
      const invRes = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Currency Mismatch Customer',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          currency: 'INR',
          lineItems: [{ itemDetail: 'INR Service', quantity: 1, rate: 3000, taxRate: 0 }],
        },
      });
      const invId = invRes.json().data.id;

      process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_secret_key_123';
      try {
        const payload = {
          event: 'payment.captured',
          idempotencyKey: 'idem-curr-mismatch',
          payload: {
            payment: {
              id: 'pay_usd_mismatch',
              amount: 300000,
              currency: 'USD',
              notes: { invoiceId: invId },
            },
          },
        };
        const rawBodyStr = JSON.stringify(payload);
        const signature = crypto
          .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
          .update(rawBodyStr)
          .digest('hex');

        const res = await app.inject({
          method: 'POST',
          url: '/api/v1/payments/webhook',
          headers: { 'x-razorpay-signature': signature },
          payload,
        });

        expect(res.statusCode).toBe(400);
        expect(res.json().error.message).toContain('Currency mismatch');
      } finally {
        delete process.env.RAZORPAY_WEBHOOK_SECRET;
      }
    });

    it('6.9 Should audit manual payments (MANUAL_PAYMENT_RECORDED)', async () => {
      const invRes = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customerName: 'Manual Payment Audit Customer',
          placeOfSupply: 'Delhi',
          dueDate: new Date().toISOString(),
          lineItems: [{ itemDetail: 'Manual Audit Service', quantity: 1, rate: 5000, taxRate: 0 }],
        },
      });
      const manualInvId = invRes.json().data.id;

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          invoiceId: manualInvId,
          transactionId: 'TXN-MANUAL-BANK-101',
          totalAmount: 5000.0,
          paymentMethod: 'Bank Transfer',
          paymentStatus: 'SUCCESS',
        },
      });

      expect(res.statusCode).toBe(201);
      const audit = mockAuditLogs.find((a) => a.action === 'MANUAL_PAYMENT_RECORDED' && a.details?.includes('TXN-MANUAL-BANK-101'));
      expect(audit).toBeDefined();
      expect(audit.tenantId).toBe(TENANT_A);
      expect(audit.details).toContain('TXN-MANUAL-BANK-101');
    });
  });

  // =========================================================================
  // 7. TENANT WALLET & CREDIT BILLING TESTS
  // =========================================================================
  describe('7. Tenant Credit/Wallet Billing', () => {
    it('7.1 Should retrieve tenant wallet overview and balance in INR', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/billing/overview',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.availableBalanceInr).toBe(10000.0);
      expect(body.data.currency).toBe('INR');
    });

    it('7.2 Should top up wallet balance with append-only ledger transaction', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/billing/topup',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          amount: 5000.0,
          description: 'Monthly enterprise AI credit pack top-up',
          channel: 'manual',
          idempotencyKey: 'idem-topup-5000',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(Number(body.data.balanceAfter)).toBe(15000.0);

      // Verify transaction ledger entry
      const tx = mockStore.walletTransactions.find((x) => x.idempotencyKey === 'idem-topup-5000');
      expect(tx).toBeDefined();
      expect(Number(tx?.amount)).toBe(5000.0);
      expect(tx?.type).toBe('TOPUP');
    });

    it('7.3 Should debit wallet for metered service usage', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/billing/debit',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          amount: 2500.0,
          description: 'Telephony & SMS delivery charges',
          channel: 'voice',
          idempotencyKey: 'idem-debit-2500',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(Number(body.data.balanceAfter)).toBe(12500.0);
    });

    it('7.4 Should reject debit when usage exceeds available balance (overdraft prevention)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/billing/debit',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          amount: 99999.0, // Balance is only 12500!
          channel: 'voice',
          description: 'Bulk voice campaign charges',
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('BAD_REQUEST');
      expect(res.json().error.message).toContain('Insufficient wallet credits');
    });

    it('7.5 Should list wallet transactions ledger', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/billing/transactions?page=1&limit=10',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data.length).toBeGreaterThanOrEqual(2);
      expect(body.pagination.total).toBeGreaterThanOrEqual(2);
    });
  });

  // =========================================================================
  // 8. SECURITY, RBAC & TENANT ISOLATION TESTS
  // =========================================================================
  describe('8. Security, RBAC & Tenant Isolation', () => {
    beforeAll(() => {
      // Add a product belonging to Tenant B
      mockStore.products.push({
        id: 'prod-beta-isolated-99',
        tenantId: TENANT_B,
        name: 'Beta Exclusive Service',
        sku: 'SKU-BETA-EXCLUSIVE',
        category: 'Consulting',
        unit: 'Hour',
        price: 8000.0,
        inventoryTracked: false,
        gstRate: 18.0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    it('8.1 Tenant A cannot access Tenant B products', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/products/prod-beta-isolated-99',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A, // Requesting from Tenant A context
        },
      });

      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe('NOT_FOUND');
    });

    it('8.2 Viewer role cannot create products (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/products',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Unauthorized Product',
          sku: 'SKU-UNAUTH-01',
          price: 500.0,
        },
      });

      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe('FORBIDDEN');
    });

    it('8.3 Viewer role cannot record payments (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/payments',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          transactionId: 'TXN-UNAUTH-01',
          totalAmount: 1000.0,
          paymentMethod: 'UPI',
        },
      });

      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe('FORBIDDEN');
    });

    it('8.4 Unauthenticated request is rejected (401 Unauthorized)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/invoices',
        headers: {
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(401);
      expect(res.json().error.code).toBe('UNAUTHORIZED');
    });
  });
});
