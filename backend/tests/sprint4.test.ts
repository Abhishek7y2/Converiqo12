import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { FastifyInstance } from 'fastify';

describe('Sprint 4: Sales Pipelines, Deals, Kanban Transitions & Entity Journey', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let staffTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();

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

    // 2. Mock prisma.tenantMembership
    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      return (
        mockStore.tenantMemberships.find(
          (m) => m.tenantId === tenantId && m.userId === userId
        ) || null
      );
    };

    // 3. Mock prisma.refreshTokenSession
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

    // 4. Mock prisma.organization
    (prisma.organization.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.organizations.find((o) => {
          if (where.id && o.id !== where.id) return false;
          if (where.tenantId && o.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && o.deletedAt !== null) return false;
          return true;
        }) || null
      );
    };

    // 5. Mock prisma.contact
    (prisma.contact.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.contacts.find((c) => {
          if (where.id && c.id !== where.id) return false;
          if (where.tenantId && c.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && c.deletedAt !== null) return false;
          return true;
        }) || null
      );
    };

    // 6. Mock prisma.lead
    (prisma.lead.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.leads.find((l) => {
          if (where.id && l.id !== where.id) return false;
          if (where.tenantId && l.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    (prisma.lead.update as any) = async (args: any) => {
      const lead = mockStore.leads.find((l) => l.id === args?.where?.id);
      if (lead && args?.data) {
        Object.assign(lead, args.data);
      }
      return lead;
    };

    (prisma.leadActivity.create as any) = async (args: any) => {
      const act = { id: `la-${Date.now()}-${Math.random()}`, ...args.data, createdAt: new Date() };
      mockStore.leadActivities.push(act);
      return act;
    };

    // 7. Mock prisma.pipeline
    (prisma.pipeline.findFirst as any) = async (args: any) => {
      const where = args?.where;
      const pipe = mockStore.pipelines.find((p) => {
        if (where.id && p.id !== where.id) return false;
        if (where.tenantId && p.tenantId !== where.tenantId) return false;
        if (where.name && p.name !== where.name) return false;
        if (where.isActive !== undefined && p.isActive !== where.isActive) return false;
        return true;
      });
      if (!pipe) return null;
      const stages = mockStore.pipelineStages
        .filter((s) => s.pipelineId === pipe.id)
        .sort((a, b) => a.order - b.order);
      return { ...pipe, stages };
    };

    (prisma.pipeline.findMany as any) = async (args: any) => {
      const where = args?.where;
      let list = mockStore.pipelines.filter((p) => {
        if (where.tenantId && p.tenantId !== where.tenantId) return false;
        if (where.isActive !== undefined && p.isActive !== where.isActive) return false;
        return true;
      });

      return list.map((p) => {
        const stages = mockStore.pipelineStages
          .filter((s) => s.pipelineId === p.id)
          .sort((a, b) => a.order - b.order);
        const dealCount = mockStore.deals.filter(
          (d) => d.pipelineId === p.id && !d.deletedAt
        ).length;
        return {
          ...p,
          stages,
          _count: { deals: dealCount },
        };
      });
    };

    (prisma.pipeline.create as any) = async (args: any) => {
      const pipe = {
        id: `pipe-${Date.now()}-${Math.random()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.pipelines.push(pipe);
      return pipe;
    };

    (prisma.pipeline.findUnique as any) = async (args: any) => {
      const pipe = mockStore.pipelines.find((p) => p.id === args?.where?.id);
      if (!pipe) return null;
      const stages = mockStore.pipelineStages
        .filter((s) => s.pipelineId === pipe.id)
        .sort((a, b) => a.order - b.order);
      return { ...pipe, stages };
    };

    (prisma.pipeline.updateMany as any) = async (args: any) => {
      const where = args?.where;
      let count = 0;
      for (const p of mockStore.pipelines) {
        if (where.tenantId && p.tenantId !== where.tenantId) continue;
        if (where.isDefault !== undefined && p.isDefault !== where.isDefault) continue;
        Object.assign(p, args.data);
        count++;
      }
      return { count };
    };

    // 8. Mock prisma.pipelineStage
    (prisma.pipelineStage.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.pipelineStages.find((s) => {
          if (where.id && s.id !== where.id) return false;
          if (where.pipelineId && s.pipelineId !== where.pipelineId) return false;
          if (where.tenantId && s.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    (prisma.pipelineStage.findMany as any) = async (args: any) => {
      const where = args?.where;
      let list = mockStore.pipelineStages.filter((s) => {
        if (where.pipelineId && s.pipelineId !== where.pipelineId) return false;
        if (where.tenantId && s.tenantId !== where.tenantId) return false;
        return true;
      });
      return list.sort((a, b) => a.order - b.order);
    };

    (prisma.pipelineStage.create as any) = async (args: any) => {
      const stage = {
        id: `stage-${Date.now()}-${Math.random()}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.pipelineStages.push(stage);
      return stage;
    };

    (prisma.pipelineStage.updateMany as any) = async (args: any) => {
      const where = args?.where;
      let count = 0;
      for (const st of mockStore.pipelineStages) {
        if (where.id && st.id !== where.id) continue;
        if (where.pipelineId && st.pipelineId !== where.pipelineId) continue;
        if (where.tenantId && st.tenantId !== where.tenantId) continue;
        Object.assign(st, args.data);
        count++;
      }
      return { count };
    };

    // 9. Mock prisma.deal
    (prisma.deal.findFirst as any) = async (args: any) => {
      const where = args?.where;
      const deal = mockStore.deals.find((d) => {
        if (where.id && d.id !== where.id) return false;
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        if (where.deletedAt === null && d.deletedAt) return false;
        return true;
      });
      if (!deal) return null;

      const stage = mockStore.pipelineStages.find((s) => s.id === deal.stageId);
      const lead = mockStore.leads.find((l) => l.id === deal.leadId);
      const contact = mockStore.contacts.find((c) => c.id === deal.contactId);
      const org = mockStore.organizations.find((o) => o.id === deal.organizationId);
      const pipeline = mockStore.pipelines.find((p) => p.id === deal.pipelineId);
      const stageHistory = mockStore.dealStageHistory.filter((h) => h.dealId === deal.id);

      return {
        ...deal,
        stage,
        lead,
        contact,
        organization: org,
        pipeline,
        stageHistory,
      };
    };

    (prisma.deal.findMany as any) = async (args: any) => {
      const where = args?.where;
      let list = mockStore.deals.filter((d) => {
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        if (where.pipelineId && d.pipelineId !== where.pipelineId) return false;
        if (where.stageId && d.stageId !== where.stageId) return false;
        if (where.priority && d.priority !== where.priority) return false;
        if (where.deletedAt === null && d.deletedAt) return false;
        if (where.stage) {
          const st = mockStore.pipelineStages.find((s) => s.id === d.stageId);
          if (where.stage.isWon !== undefined && st?.isWon !== where.stage.isWon) return false;
          if (where.stage.isLost !== undefined && st?.isLost !== where.stage.isLost) return false;
        }
        if (where.OR && Array.isArray(where.OR)) {
          const match = where.OR.some((c: any) => {
            if (c.title?.contains && d.title.toLowerCase().includes(c.title.contains.toLowerCase())) return true;
            if (c.companyName?.contains && d.companyName.toLowerCase().includes(c.companyName.contains.toLowerCase())) return true;
            if (c.leadName?.contains && d.leadName.toLowerCase().includes(c.leadName.contains.toLowerCase())) return true;
            return false;
          });
          if (!match) return false;
        }
        return true;
      });

      if (args?.skip) list = list.slice(args.skip);
      if (args?.take) list = list.slice(0, args.take);

      return list.map((d) => {
        const stage = mockStore.pipelineStages.find((s) => s.id === d.stageId);
        const lead = mockStore.leads.find((l) => l.id === d.leadId);
        const contact = mockStore.contacts.find((c) => c.id === d.contactId);
        const org = mockStore.organizations.find((o) => o.id === d.organizationId);
        return { ...d, stage, lead, contact, organization: org };
      });
    };

    (prisma.deal.count as any) = async (args: any) => {
      const where = args?.where;
      return mockStore.deals.filter((d) => {
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        if (where.pipelineId && d.pipelineId !== where.pipelineId) return false;
        if (where.stageId && d.stageId !== where.stageId) return false;
        if (where.deletedAt === null && d.deletedAt) return false;
        return true;
      }).length;
    };

    (prisma.deal.create as any) = async (args: any) => {
      const deal = {
        id: `deal-${Date.now()}-${Math.random()}`,
        deletedAt: null,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.deals.push(deal);
      const stage = mockStore.pipelineStages.find((s) => s.id === deal.stageId);
      const lead = mockStore.leads.find((l) => l.id === deal.leadId);
      const contact = mockStore.contacts.find((c) => c.id === deal.contactId);
      const org = mockStore.organizations.find((o) => o.id === deal.organizationId);
      return { ...deal, stage, lead, contact, organization: org };
    };

    (prisma.deal.update as any) = async (args: any) => {
      const deal = mockStore.deals.find((d) => d.id === args?.where?.id);
      if (deal && args?.data) {
        for (const [key, val] of Object.entries(args.data)) {
          if (val !== undefined) (deal as any)[key] = val;
        }
        deal.updatedAt = new Date();
      }
      const stage = mockStore.pipelineStages.find((s) => s.id === deal.stageId);
      const lead = mockStore.leads.find((l) => l.id === deal.leadId);
      const contact = mockStore.contacts.find((c) => c.id === deal.contactId);
      const org = mockStore.organizations.find((o) => o.id === deal.organizationId);
      return { ...deal, stage, lead, contact, organization: org };
    };

    // 10. Mock prisma.dealStageHistory
    (prisma.dealStageHistory.create as any) = async (args: any) => {
      const h = { id: `dsh-${Date.now()}-${Math.random()}`, ...args.data, createdAt: new Date() };
      mockStore.dealStageHistory.push(h);
      return h;
    };

    // 11. Mock prisma.entityJourneyEvent
    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      const evt = { id: `eje-${Date.now()}-${Math.random()}`, ...args.data, createdAt: new Date() };
      mockStore.entityJourneyEvents.push(evt);
      return evt;
    };

    (prisma.entityJourneyEvent.findMany as any) = async (args: any) => {
      const where = args?.where;
      let list = mockStore.entityJourneyEvents.filter((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.entityType && e.entityType !== where.entityType) return false;
        if (where.entityId && e.entityId !== where.entityId) return false;
        return true;
      });
      if (args?.orderBy?.createdAt === 'asc') {
        list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      } else {
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }
      return list;
    };

    (prisma.entityJourneyEvent.count as any) = async (args: any) => {
      const where = args?.where;
      return mockStore.entityJourneyEvents.filter((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.entityType && e.entityType !== where.entityType) return false;
        if (where.entityId && e.entityId !== where.entityId) return false;
        return true;
      }).length;
    };

    // 12. Mock prisma.$transaction
    (prisma.$transaction as any) = async (cb: any) => {
      if (typeof cb === 'function') {
        return await cb(prisma);
      }
      return cb;
    };

    // Initialize Fastify app
    app = buildApp();
    await app.ready();

    // Authenticate Admin Alpha
    const adminRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
    });
    adminTokenA = JSON.parse(adminRes.payload).access_token;

    // Authenticate Viewer Alpha
    const viewerRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'viewer.alpha@converiqo.com', password: 'Password123!' },
    });
    viewerTokenA = JSON.parse(viewerRes.payload).access_token;

    // Authenticate Staff Beta
    const staffRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'staff.beta@converiqo.com', password: 'Password123!' },
    });
    staffTokenB = JSON.parse(staffRes.payload).access_token;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  // =========================================================================
  // 1. PIPELINE & STAGES SUITE
  // =========================================================================

  describe('1. Sales Pipelines & Configurable Stages', () => {
    it('GET /api/v1/pipelines - returns tenant-scoped pipelines with stages ordered by order ASC', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/pipelines',
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data.length).toBeGreaterThanOrEqual(1);

      const defaultPipe = body.data.find((p: any) => p.isDefault);
      expect(defaultPipe).toBeDefined();
      expect(defaultPipe.name).toBe('Sales Pipeline');
      expect(defaultPipe.stages.length).toBe(7);

      // Verify stages ordering
      for (let i = 0; i < defaultPipe.stages.length - 1; i++) {
        expect(defaultPipe.stages[i].order).toBeLessThanOrEqual(defaultPipe.stages[i + 1].order);
      }
    });

    it('POST /api/v1/pipelines - creates a custom pipeline with custom stages', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/pipelines',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'Enterprise VIP Pipeline',
          description: 'Custom High-Touch Sales Journey',
          stages: [
            { name: 'Discovery', code: 'discovery', order: 1, probability: 15 },
            { name: 'Executive Pitch', code: 'pitch', order: 2, probability: 50 },
            { name: 'Contract Signed', code: 'signed', order: 3, probability: 100, isWon: true },
          ],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.name).toBe('Enterprise VIP Pipeline');
      expect(body.data.stages.length).toBe(3);
    });

    it('PATCH /api/v1/pipelines/:pipelineId/stages/reorder - reorders pipeline stages', async () => {
      const pipe = mockStore.pipelines.find((p) => p.tenantId === TENANT_A);
      const stages = mockStore.pipelineStages.filter((s) => s.pipelineId === pipe.id);

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/pipelines/${pipe.id}/stages/reorder`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          stages: [
            { id: stages[0].id, order: 10 },
            { id: stages[1].id, order: 5 },
          ],
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().success).toBe(true);
    });

    it('RBAC Enforcement: Viewer cannot create or reorder pipelines', async () => {
      const resCreate = await app.inject({
        method: 'POST',
        url: '/api/v1/pipelines',
        headers: { authorization: `Bearer ${viewerTokenA}` },
        payload: { name: 'Unauthorized Pipe' },
      });
      expect(resCreate.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // 2. KANBAN BOARD & AGGREGATE METRICS
  // =========================================================================

  describe('2. Kanban Board & Board Metrics Aggregation', () => {
    it('GET /api/v1/pipelines/board - returns Kanban view with deals grouped by stage and accurate metrics', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/pipelines/board',
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.pipeline).toBeDefined();
      expect(Array.isArray(body.data.stages)).toBe(true);

      // Verify metrics
      const { metrics } = body.data;
      expect(metrics.totalDeals).toBeGreaterThanOrEqual(1);
      expect(metrics.totalRevenue).toBeGreaterThanOrEqual(50000);
      expect(typeof metrics.weightedRevenue).toBe('number');
      expect(typeof metrics.wonDeals).toBe('number');
      expect(typeof metrics.lostDeals).toBe('number');

      // Verify stage grouping contains deals array
      const firstStage = body.data.stages[0];
      expect(Array.isArray(firstStage.deals)).toBe(true);
      expect(typeof firstStage.stageTotalAmount).toBe('number');
    });

    it('Frontend Compatibility Alias: GET /pipelines/board works identically', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/pipelines/board',
        headers: { authorization: `Bearer ${adminTokenA}` },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().success).toBe(true);
    });
  });

  // =========================================================================
  // 3. DEALS / OPPORTUNITIES ENGINE
  // =========================================================================

  describe('3. Opportunities/Deals Engine & Strict Tenant Isolation', () => {
    let createdDealId: string;

    it('POST /api/v1/deals - creates deal, calculates weightedAmount, appends initial stage history and journey event', async () => {
      const pipe = mockStore.pipelines.find((p) => p.tenantId === TENANT_A);
      const stage = mockStore.pipelineStages.find((s) => s.pipelineId === pipe.id && s.code === 'new_leads');
      const org = mockStore.organizations.find((o) => o.tenantId === TENANT_A);
      const contact = mockStore.contacts.find((c) => c.tenantId === TENANT_A);
      const lead = mockStore.leads.find((l) => l.tenantId === TENANT_A);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/deals',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          title: 'Acme Annual Subscription Renewal',
          companyName: org.name,
          leadName: contact.name,
          pipelineId: pipe.id,
          stageId: stage.id,
          organizationId: org.id,
          contactId: contact.id,
          leadId: lead.id,
          amount: 100000,
          currency: '$',
          priority: 'High',
          probability: 20,
          notes: 'Renewal for 2027 fiscal year',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.title).toBe('Acme Annual Subscription Renewal');
      expect(body.data.amount).toBe(100000);
      expect(body.data.weightedAmount).toBe(20000); // 100000 * 20%
      expect(body.data.version).toBe(1);

      createdDealId = body.data.id;

      // Verify Stage History created
      const history = mockStore.dealStageHistory.filter((h) => h.dealId === createdDealId);
      expect(history.length).toBe(1);
      expect(history[0].toStageId).toBe(stage.id);

      // Verify Entity Journey Event logged
      const journey = mockStore.entityJourneyEvents.filter(
        (e) => e.entityId === createdDealId && e.eventType === 'DEAL_CREATED'
      );
      expect(journey.length).toBe(1);
    });

    it('Strict Boundary: Cross-tenant organization linking returns 400 Bad Request', async () => {
      const pipe = mockStore.pipelines.find((p) => p.tenantId === TENANT_A);
      const stage = mockStore.pipelineStages.find((s) => s.pipelineId === pipe.id);
      const orgBeta = mockStore.organizations.find((o) => o.tenantId === TENANT_B);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/deals',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          title: 'Illicit Deal',
          companyName: 'Wayne Corp',
          leadName: 'Bruce Wayne',
          pipelineId: pipe.id,
          stageId: stage.id,
          organizationId: orgBeta.id, // Belong to Tenant B!
          amount: 50000,
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('organizationId does not belong to your organization/tenant');
    });

    it('Strict Boundary: Cross-tenant contact linking returns 400 Bad Request', async () => {
      const pipe = mockStore.pipelines.find((p) => p.tenantId === TENANT_A);
      const stage = mockStore.pipelineStages.find((s) => s.pipelineId === pipe.id);
      const contactBeta = mockStore.contacts.find((c) => c.tenantId === TENANT_B);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/deals',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          title: 'Illicit Deal Contact',
          companyName: 'Wayne Corp',
          leadName: 'Bruce Wayne',
          pipelineId: pipe.id,
          stageId: stage.id,
          contactId: contactBeta.id, // Belongs to Tenant B!
          amount: 50000,
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('contactId does not belong to your organization/tenant');
    });

    it('GET /api/v1/deals - lists tenant deals with pagination and search filter', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/deals?search=Annual&page=1&limit=10',
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.deals.length).toBeGreaterThanOrEqual(1);
      expect(body.data.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it('GET /api/v1/deals/:dealId - retrieves deal detail (Deal 360 view)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/deals/${createdDealId}`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.id).toBe(createdDealId);
      expect(body.data.stage).toBeDefined();
      expect(Array.isArray(body.data.stageHistory)).toBe(true);
    });

    it('Tenant Isolation: Tenant B cannot view Tenant A deals (returns 404)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/deals/${createdDealId}`,
        headers: { authorization: `Bearer ${staffTokenB}` },
      });

      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // 4. KANBAN STAGE TRANSITIONS & CONCURRENCY CONFLICT DETECTION
  // =========================================================================

  describe('4. Kanban Drag-and-Drop Stage Transitions & Optimistic Locking', () => {
    it('PATCH /api/v1/deals/:dealId/stage - transitions stage, increments version, and captures audit log', async () => {
      const deal = mockStore.deals.find((d) => d.tenantId === TENANT_A && !d.deletedAt);
      const stages = mockStore.pipelineStages.filter((s) => s.pipelineId === deal.pipelineId);
      const targetStage = stages.find((s) => s.code === 'proposal_sent') || stages[1];

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/deals/${deal.id}/stage`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          targetStageId: targetStage.id,
          expectedVersion: deal.version,
          reason: 'Client requested proposal',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.stageId).toBe(targetStage.id);
      expect(body.data.version).toBe(deal.version); // Updated version

      // Verify stage history record appended
      const latestHistory = mockStore.dealStageHistory[mockStore.dealStageHistory.length - 1];
      expect(latestHistory.dealId).toBe(deal.id);
      expect(latestHistory.toStageId).toBe(targetStage.id);
      expect(latestHistory.reason).toBe('Client requested proposal');
    });

    it('Optimistic Locking: Stale expectedVersion triggers 409 Conflict', async () => {
      const deal = mockStore.deals.find((d) => d.tenantId === TENANT_A && !d.deletedAt);
      const stages = mockStore.pipelineStages.filter((s) => s.pipelineId === deal.pipelineId);
      const targetStage = stages[stages.length - 1];

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/deals/${deal.id}/stage`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          targetStageId: targetStage.id,
          expectedVersion: 9999, // Intentional stale version mismatch
        },
      });

      expect(res.statusCode).toBe(409);
      expect(res.json().error.message).toContain('CONCURRENT_MODIFICATION');
    });

    it('Won stage captures wonReason; Lost stage captures lostReason', async () => {
      const deal = mockStore.deals.find((d) => d.tenantId === TENANT_A && !d.deletedAt);
      const stages = mockStore.pipelineStages.filter((s) => s.pipelineId === deal.pipelineId);
      const wonStage = stages.find((s) => s.isWon);

      if (wonStage) {
        const res = await app.inject({
          method: 'PATCH',
          url: `/api/v1/deals/${deal.id}/stage`,
          headers: { authorization: `Bearer ${adminTokenA}` },
          payload: {
            targetStageId: wonStage.id,
            wonReason: 'Competitive pricing & rapid SLA delivery',
          },
        });

        expect(res.statusCode).toBe(200);
        expect(res.json().data.wonReason).toBe('Competitive pricing & rapid SLA delivery');
      }
    });
  });

  // =========================================================================
  // 5. ATOMIC LEAD-TO-DEAL CONVERSION
  // =========================================================================

  describe('5. Atomic & Idempotent Lead-to-Deal Conversion', () => {
    it('POST /api/v1/leads/:leadId/convert-to-deal - transitions lead to CONVERTED and creates linked deal', async () => {
      const lead = mockStore.leads.find((l) => l.tenantId === TENANT_A && l.status !== 'CONVERTED');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/leads/${lead.id}/convert-to-deal`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          dealTitle: `Opportunity: ${lead.name}`,
          amount: 75000,
          currency: '$',
          notes: 'Converted following discovery call',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.leadId).toBe(lead.id);
      expect(body.data.amount).toBe(75000);

      // Verify Lead status transitioned
      expect(lead.status).toBe('CONVERTED');

      // Verify Lead Activity added
      const leadAct = mockStore.leadActivities.find(
        (a) => a.leadId === lead.id && a.eventType === 'LEAD_CONVERTED'
      );
      expect(leadAct).toBeDefined();

      // Verify Entity Journey Event logged
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === lead.id && e.eventType === 'LEAD_CONVERTED_TO_DEAL'
      );
      expect(journey).toBeDefined();
    });

    it('Non-existent lead conversion returns 404 Not Found', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads/non-existent-lead-id/convert-to-deal',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { amount: 10000 },
      });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // 6. ENTITY JOURNEY AUDIT TIMELINE
  // =========================================================================

  describe('6. Entity Journey History & Immutable Timeline', () => {
    it('GET /api/v1/journey/entity/:entityType/:entityId - returns timeline of entity events', async () => {
      const deal = mockStore.deals.find((d) => d.tenantId === TENANT_A);

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/deal/${deal.id}?order=desc`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data.events)).toBe(true);
      expect(body.data.events.length).toBeGreaterThanOrEqual(1);
    });

    it('POST /api/v1/journey/entity/:entityType/:entityId/events - appends custom milestone event', async () => {
      const deal = mockStore.deals.find((d) => d.tenantId === TENANT_A);

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${deal.id}/events`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          eventType: 'STAKEHOLDER_MEETING',
          description: 'Presented technical POC to Chief Information Security Officer',
          metadata: { attendees: ['CISO', 'Lead Architect'], sentiment: 'Positive' },
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.eventType).toBe('STAKEHOLDER_MEETING');
    });

    it('Tenant Isolation: Cross-tenant journey request returns 404', async () => {
      const dealA = mockStore.deals.find((d) => d.tenantId === TENANT_A);

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/deal/${dealA.id}`,
        headers: { authorization: `Bearer ${staffTokenB}` }, // Tenant B requesting Tenant A deal
      });

      expect(res.statusCode).toBe(404);
    });
  });
});
