import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { createInitialMockData, MockDataStore } from './mockDb';
import { inboxGateway } from '../src/modules/inbox/inbox.gateway';
import { inboxTicketStore } from '../src/modules/inbox/inbox-ticket-store';
import { entityTransitionService, LEAD_ALLOWED_TRANSITIONS } from '../src/modules/crm/journey/entity-transition.service';

describe('Converiqo Milestone 14.5 — Entity Journey State Machine & Immutable Audit Trail', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  let tokenJourneyAdminA: string;
  let tokenJourneyReadA: string;
  let tokenNoPermA: string;
  let tokenAdminB: string;

  let leadA: any;
  let leadB: any;
  let pipelineA: any;
  let stageNewA: any;
  let stageContactedA: any;
  let stageWonA: any;
  let dealA: any;

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Mock prisma.user
    (prisma.user.findUnique as any) = async (args: any) => {
      const email = args?.where?.email;
      const id = args?.where?.id;
      return (
        mockStore.users.find(
          (u) =>
            (email && u.email.toLowerCase() === email.toLowerCase()) ||
            (id && u.id === id)
        ) || null
      );
    };

    // 2. Mock prisma.tenantMembership
    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      const mem = mockStore.tenantMemberships.find(
        (m) => m.tenantId === tenantId && m.userId === userId
      );
      if (!mem) return null;
      const tenant = mockStore.tenants.find((t) => t.id === tenantId) || {
        id: tenantId,
        name: 'Converiqo Workspace',
        slug: 'converiqo-ws',
        status: 'ACTIVE',
      };
      return {
        ...mem,
        tenant,
        membershipRoles: mem.membershipRoles || [],
      };
    };

    // 3. Mock prisma.lead
    (prisma.lead.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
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
      if (!lead) return null;
      if (args?.data) {
        Object.assign(lead, args.data);
        lead.updatedAt = new Date();
      }
      return { ...lead };
    };

    // 4. Mock prisma.deal
    (prisma.deal.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      const deal = mockStore.deals.find((d) => {
        if (where.id && d.id !== where.id) return false;
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        if (where.deletedAt === null && d.deletedAt !== null) return false;
        return true;
      });
      if (!deal) return null;

      const stage = mockStore.pipelineStages.find((s) => s.id === deal.stageId) || null;
      const pipeline = mockStore.pipelines.find((p) => p.id === deal.pipelineId) || null;

      return {
        ...deal,
        stage,
        pipeline,
      };
    };

    (prisma.deal.update as any) = async (args: any) => {
      const deal = mockStore.deals.find((d) => d.id === args?.where?.id);
      if (!deal) return null;
      if (args?.data) {
        Object.assign(deal, args.data);
        deal.updatedAt = new Date();
      }
      const stage = mockStore.pipelineStages.find((s) => s.id === deal.stageId) || null;
      const pipeline = mockStore.pipelines.find((p) => p.id === deal.pipelineId) || null;
      return { ...deal, stage, pipeline };
    };

    // 5. Mock prisma.pipelineStage
    (prisma.pipelineStage.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.pipelineStages.find((s) => {
          if (where.id && s.id !== where.id) return false;
          if (where.name && s.name !== where.name) return false;
          if (where.pipelineId && s.pipelineId !== where.pipelineId) return false;
          if (where.tenantId && s.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    // 6. Mock prisma.entityJourneyEvent
    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      const evt = {
        id: `evt-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.entityJourneyEvents.push(evt);
      return evt;
    };

    (prisma.entityJourneyEvent.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.entityJourneyEvents.find((e) => {
          if (where.tenantId && e.tenantId !== where.tenantId) return false;
          if (where.entityType && e.entityType !== where.entityType) return false;
          if (where.entityId && e.entityId !== where.entityId) return false;
          if (where.metadata?.contains && (!e.metadata || !e.metadata.includes(where.metadata.contains))) {
            return false;
          }
          return true;
        }) || null
      );
    };

    (prisma.entityJourneyEvent.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      let list = mockStore.entityJourneyEvents.filter((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.entityType && e.entityType !== where.entityType) return false;
        if (where.entityId && e.entityId !== where.entityId) return false;
        return true;
      });

      const orderList = args?.orderBy || [{ createdAt: 'desc' }];
      list.sort((a, b) => {
        const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (timeDiff !== 0) return timeDiff;
        return (b.id || '').localeCompare(a.id || '');
      });

      const skip = args?.skip || 0;
      const take = args?.take || list.length;
      return list.slice(skip, skip + take);
    };

    (prisma.entityJourneyEvent.count as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.entityJourneyEvents.filter((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.entityType && e.entityType !== where.entityType) return false;
        if (where.entityId && e.entityId !== where.entityId) return false;
        return true;
      }).length;
    };

    // 7. Mock prisma.leadActivity & dealStageHistory
    (prisma.leadActivity.create as any) = async (args: any) => {
      const a = { id: `act-${Date.now()}`, ...args.data, createdAt: new Date() };
      mockStore.leadActivities.push(a);
      return a;
    };

    (prisma.dealStageHistory.create as any) = async (args: any) => {
      const h = { id: `dsh-${Date.now()}`, ...args.data, createdAt: new Date() };
      mockStore.dealStageHistory.push(h);
      return h;
    };

    // 8. Mock prisma.$transaction
    (prisma.$transaction as any) = async (cb: any) => {
      if (typeof cb === 'function') {
        return await cb(prisma);
      }
      return Promise.all(cb);
    };

    // 8. Seed Auth Users
    const passwordHash = await import('../src/utils/password').then((m) => m.hashPassword('Password123!'));

    const adminUserA = {
      id: 'usr-admin-145-a',
      email: 'admin.145@converiqo.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'A',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const readerUserA = {
      id: 'usr-reader-145-a',
      email: 'reader.145@converiqo.com',
      passwordHash,
      firstName: 'Reader',
      lastName: 'A',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const noPermUserA = {
      id: 'usr-noperm-145-a',
      email: 'noperm.145@converiqo.com',
      passwordHash,
      firstName: 'NoPerm',
      lastName: 'A',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const adminUserB = {
      id: 'usr-admin-145-b',
      email: 'admin.145.b@converiqo.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'B',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockStore.users.push(adminUserA, readerUserA, noPermUserA, adminUserB);

    mockStore.tenantMemberships.push(
      {
        id: 'mem-admin-145-a',
        userId: adminUserA.id,
        tenantId: TENANT_A,
        status: 'ACTIVE',
        membershipRoles: [
          {
            role: {
              name: 'Admin',
              rolePermissions: [{ permission: { code: 'admin:*' } }],
            },
          },
        ],
      },
      {
        id: 'mem-reader-145-a',
        userId: readerUserA.id,
        tenantId: TENANT_A,
        status: 'ACTIVE',
        membershipRoles: [
          {
            role: {
              name: 'JourneyReader',
              rolePermissions: [
                { permission: { code: 'journey:read' } },
                { permission: { code: 'inbox:read' } },
              ],
            },
          },
        ],
      },
      {
        id: 'mem-noperm-145-a',
        userId: noPermUserA.id,
        tenantId: TENANT_A,
        status: 'ACTIVE',
        membershipRoles: [
          {
            role: {
              name: 'NoPerm',
              rolePermissions: [{ permission: { code: 'finance:read' } }],
            },
          },
        ],
      },
      {
        id: 'mem-admin-145-b',
        userId: adminUserB.id,
        tenantId: TENANT_B,
        status: 'ACTIVE',
        membershipRoles: [
          {
            role: {
              name: 'Admin',
              rolePermissions: [{ permission: { code: 'admin:*' } }],
            },
          },
        ],
      }
    );

    // 9. Seed Entities
    leadA = {
      id: 'lead-145-alpha',
      tenantId: TENANT_A,
      name: 'Aditi Rao',
      firstName: 'Aditi',
      lastName: 'Rao',
      email: 'aditi.rao@example.com',
      phone: '+919876543210',
      companyName: 'Rao Enterprises',
      status: 'FRESH',
      subStatus: null,
      leadScore: 65,
      createdAt: new Date('2026-11-21T09:00:00Z'),
      updatedAt: new Date('2026-11-21T09:00:00Z'),
    };

    leadB = {
      id: 'lead-145-beta',
      tenantId: TENANT_B,
      name: 'Karan Mehra',
      firstName: 'Karan',
      lastName: 'Mehra',
      email: 'karan.m@example.com',
      phone: '+919876543220',
      status: 'FRESH',
      createdAt: new Date('2026-11-21T09:00:00Z'),
      updatedAt: new Date('2026-11-21T09:00:00Z'),
    };

    pipelineA = {
      id: 'pipe-145-a',
      tenantId: TENANT_A,
      name: 'Standard Enterprise Sales',
      isDefault: true,
      isActive: true,
      createdAt: new Date(),
    };

    stageNewA = {
      id: 'stg-145-new',
      tenantId: TENANT_A,
      pipelineId: pipelineA.id,
      name: 'New Opportunities',
      code: 'new_opportunities',
      order: 1,
      probability: 15,
      isWon: false,
      isLost: false,
      createdAt: new Date(),
    };

    stageContactedA = {
      id: 'stg-145-contacted',
      tenantId: TENANT_A,
      pipelineId: pipelineA.id,
      name: 'Discovery Completed',
      code: 'discovery_completed',
      order: 2,
      probability: 40,
      isWon: false,
      isLost: false,
      createdAt: new Date(),
    };

    stageWonA = {
      id: 'stg-145-won',
      tenantId: TENANT_A,
      pipelineId: pipelineA.id,
      name: 'Closed Won',
      code: 'closed_won',
      order: 3,
      probability: 100,
      isWon: true,
      isLost: false,
      createdAt: new Date(),
    };

    dealA = {
      id: 'deal-145-alpha',
      tenantId: TENANT_A,
      pipelineId: pipelineA.id,
      stageId: stageNewA.id,
      leadId: leadA.id,
      title: 'Cloud Infrastructure License',
      companyName: 'Rao Enterprises',
      leadName: 'Aditi Rao',
      amount: 250000,
      probability: 15,
      weightedAmount: 37500,
      version: 1,
      deletedAt: null,
      createdAt: new Date('2026-11-21T10:00:00Z'),
      updatedAt: new Date('2026-11-21T10:00:00Z'),
    };

    mockStore.leads.push(leadA, leadB);
    mockStore.pipelines.push(pipelineA);
    mockStore.pipelineStages.push(stageNewA, stageContactedA, stageWonA);
    mockStore.deals.push(dealA);

    // 10. Mint JWTs
    tokenJourneyAdminA = jwt.sign(
      { userId: adminUserA.id, tenantId: TENANT_A, email: adminUserA.email, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    tokenJourneyReadA = jwt.sign(
      { userId: readerUserA.id, tenantId: TENANT_A, email: readerUserA.email, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    tokenNoPermA = jwt.sign(
      { userId: noPermUserA.id, tenantId: TENANT_A, email: noPermUserA.email, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    tokenAdminB = jwt.sign(
      { userId: adminUserB.id, tenantId: TENANT_B, email: adminUserB.email, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    app = await buildApp();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  // =========================================================================
  // SECTION 1: Lead State Machine Transitions & Audit Trail
  // =========================================================================
  describe('1. Lead State Machine Transitions & Audit Trail', () => {
    it('executes valid state transition (FRESH -> CONTACTED) and creates immutable audit event', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'CONTACTED',
          subStatus: 'Call Completed',
          remarks: 'Discussed cloud migration scope over introduction call',
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.lead.status).toBe('CONTACTED');
      expect(json.lead.subStatus).toBe('Call Completed');
      expect(json.event).toBeDefined();
      expect(json.event.previousState).toBe('FRESH');
      expect(json.event.newState).toBe('CONTACTED');
      expect(json.event.eventType).toBe('STATUS_CHANGED');

      // Verify audit event persisted in store
      const persisted = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === leadA.id && e.newState === 'CONTACTED'
      );
      expect(persisted).toBeDefined();
      expect(persisted.description).toContain('Status changed from FRESH to CONTACTED');
      expect(persisted.description).toContain('Discussed cloud migration scope');
    });

    it('rejects invalid state transition (CONTACTED -> REVIVED) with 400 Bad Request', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'REVIVED',
          remarks: 'Illicit transition attempt',
        },
      });

      expect(res.statusCode).toBe(400);
      const json = res.json();
      expect(json.error.code).toBe('BAD_REQUEST');
      expect(json.error.message).toContain('Cannot transition Lead from "CONTACTED" to "REVIVED"');
    });

    it('handles no-op transition (CONTACTED -> CONTACTED) idempotently without duplicate audit event', async () => {
      const countBefore = mockStore.entityJourneyEvents.filter((e) => e.entityId === leadA.id).length;

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'CONTACTED',
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.noOp).toBe(true);

      const countAfter = mockStore.entityJourneyEvents.filter((e) => e.entityId === leadA.id).length;
      expect(countAfter).toBe(countBefore); // Zero duplicate rows
    });

    it('enforces optimistic concurrency control (expectedState conflict returns 409 Conflict)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'INTERESTED',
          expectedState: 'FRESH', // Stale! Lead is currently in CONTACTED status
        },
      });

      expect(res.statusCode).toBe(409);
      const json = res.json();
      expect(json.error.code).toBe('CONFLICT');
      expect(json.error.message).toContain('CONCURRENT_MODIFICATION: Lead state conflict');
    });

    it('supports idempotencyKey protection to prevent duplicate audit events on network retry', async () => {
      const idemKey = 'idem-lead-tx-001';

      // First call: executes transition
      const res1 = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'INTERESTED',
          idempotencyKey: idemKey,
          remarks: 'First attempt with idempotency key',
        },
      });

      expect(res1.statusCode).toBe(200);
      expect(res1.json().success).toBe(true);
      expect(res1.json().lead.status).toBe('INTERESTED');

      const countAfterFirst = mockStore.entityJourneyEvents.filter(
        (e) => e.entityId === leadA.id && e.newState === 'INTERESTED'
      ).length;
      expect(countAfterFirst).toBe(1);

      // Second call: exact same request with same idempotency key
      const res2 = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'INTERESTED',
          idempotencyKey: idemKey,
          remarks: 'First attempt with idempotency key',
        },
      });

      expect(res2.statusCode).toBe(200);
      const json2 = res2.json();
      expect(json2.success).toBe(true);
      expect(json2.idempotentReplay).toBe(true);

      const countAfterSecond = mockStore.entityJourneyEvents.filter(
        (e) => e.entityId === leadA.id && e.newState === 'INTERESTED'
      ).length;
      expect(countAfterSecond).toBe(1); // No second event created!
    });
  });

  // =========================================================================
  // SECTION 2: Deal Stage Transitions & Concurrency
  // =========================================================================
  describe('2. Deal Stage Transitions & Concurrency', () => {
    it('executes valid stage transition on Deal with version increment and audit logging', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${dealA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: stageContactedA.id,
          expectedVersion: 1,
          remarks: 'Discovery meeting completed with engineering team',
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.deal.stageId).toBe(stageContactedA.id);
      expect(json.deal.version).toBe(2);
      expect(json.deal.probability).toBe(stageContactedA.probability);

      // Verify audit event persisted for deal
      const dealEvt = mockStore.entityJourneyEvents.find(
        (e) => e.entityType === 'deal' && e.entityId === dealA.id && e.newState === stageContactedA.name
      );
      expect(dealEvt).toBeDefined();
      expect(dealEvt.previousState).toBe(stageNewA.name);

      // Verify audit event also mirrored to linked lead
      const leadEvt = mockStore.entityJourneyEvents.find(
        (e) => e.entityType === 'lead' && e.entityId === leadA.id && e.eventType === 'LINKED_DEAL_STAGE_CHANGED'
      );
      expect(leadEvt).toBeDefined();
    });

    it('rejects stale expectedVersion on Deal with 409 Conflict', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${dealA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: stageWonA.id,
          expectedVersion: 1, // Stale! Deal is now at version 2
          remarks: 'Attempt with stale version',
        },
      });

      expect(res.statusCode).toBe(409);
      const json = res.json();
      expect(json.error.code).toBe('CONFLICT');
      expect(json.error.message).toContain('CONCURRENT_MODIFICATION: Deal was modified by another session');
    });

    it('rejects target stage that does not exist in deal pipeline with 400 Bad Request', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${dealA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'stage-non-existent-999',
        },
      });

      expect(res.statusCode).toBe(400);
      const json = res.json();
      expect(json.error.code).toBe('BAD_REQUEST');
      expect(json.error.message).toContain('Invalid targetStageId: stage');
    });
  });

  // =========================================================================
  // SECTION 3: Tenant Security, RBAC & Non-Disclosure
  // =========================================================================
  describe('3. Tenant Security, RBAC & Non-Disclosure', () => {
    it('returns 404 NOT_FOUND when attempting to transition entity belonging to another tenant', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadB.id}/transition`, // Lead B belongs to Tenant B
        headers: {
          authorization: `Bearer ${tokenJourneyAdminA}`, // Caller is in Tenant A
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'QUALIFIED',
        },
      });

      expect(res.statusCode).toBe(404);
      const json = res.json();
      expect(json.error.code).toBe('NOT_FOUND');
    });

    it('returns 403 FORBIDDEN when user lacks write permission', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenNoPermA}`, // Has only finance:read
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'QUALIFIED',
        },
      });

      expect(res.statusCode).toBe(403);
      const json = res.json();
      expect(json.error.code).toBe('FORBIDDEN');
    });

    it('returns 401 UNAUTHORIZED when no authorization token is provided', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        payload: {
          targetState: 'QUALIFIED',
        },
      });

      expect(res.statusCode).toBe(401);
      const json = res.json();
      expect(json.error.code).toBe('UNAUTHORIZED');
    });
  });

  // =========================================================================
  // SECTION 4: Entity Journey Timeline & Auto-Resolution (/entity/:id)
  // =========================================================================
  describe('4. Entity Journey Timeline & Auto-Resolution (/entity/:id)', () => {
    it('GET /api/v1/journey/entity/:id auto-resolves Lead entity and returns paginated timeline', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/${leadA.id}`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.entity.id).toBe(leadA.id);
      expect(json.entity.type).toBe('lead');
      expect(Array.isArray(json.data.events)).toBe(true);
      expect(json.data.events.length).toBeGreaterThanOrEqual(1);

      // Verify deterministic sorting: events ordered reverse-chronologically
      for (let i = 0; i < json.data.events.length - 1; i++) {
        const curr = new Date(json.data.events[i].createdAt).getTime();
        const next = new Date(json.data.events[i + 1].createdAt).getTime();
        expect(curr).toBeGreaterThanOrEqual(next);
      }
    });

    it('GET /api/v1/journey/entity/:id auto-resolves Deal entity and returns timeline', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/${dealA.id}`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.entity.id).toBe(dealA.id);
      expect(json.entity.type).toBe('deal');
      expect(Array.isArray(json.data.events)).toBe(true);
    });

    it('returns 404 NOT_FOUND when querying timeline for non-existent or cross-tenant entity', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/${leadB.id}`, // Lead B is Tenant B
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`, // Tenant A
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(404);
      const json = res.json();
      expect(json.error.code).toBe('NOT_FOUND');
    });

    it('supports bounded pagination on entity journey timeline', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/${leadA.id}?page=1&limit=2`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.data.pagination.limit).toBe(2);
      expect(json.data.events.length).toBeLessThanOrEqual(2);
    });
  });

  // =========================================================================
  // SECTION 5: WebSocket Ticket Remediation & Multi-Instance Security
  // =========================================================================
  describe('5. WebSocket Ticket Remediation & Multi-Instance Security', () => {
    it('creates single-use ticket and consumes it atomically', async () => {
      const ticket = inboxGateway.createTicket(TENANT_A, 'usr-test-ws-01', 60);
      expect(typeof ticket).toBe('string');
      expect(ticket.length).toBe(64);

      // First consumption succeeds
      const url = new URL(`http://localhost/ws/v1/inbox?ticket=${ticket}`);
      const auth = await inboxGateway.authenticateUpgrade({ headers: {} }, url);
      expect(auth).not.toBeNull();
      expect(auth?.tenantId).toBe(TENANT_A);
      expect(auth?.userId).toBe('usr-test-ws-01');

      // Second consumption (replay attack) fails
      const replayAuth = await inboxGateway.authenticateUpgrade({ headers: {} }, url);
      expect(replayAuth).toBeNull();
    });

    it('strictly rejects cross-tenant ticket spoofing', async () => {
      const ticket = inboxGateway.createTicket(TENANT_A, 'usr-test-ws-02', 60);

      // Attempting to use Tenant A's ticket with tenantId=TENANT_B
      const url = new URL(`http://localhost/ws/v1/inbox?ticket=${ticket}&tenantId=${TENANT_B}`);
      const auth = await inboxGateway.authenticateUpgrade({ headers: {} }, url);
      expect(auth).toBeNull();
    });

    it('strictly rejects expired tickets', async () => {
      // Create ticket with 0 TTL (instantly expired)
      const ticket = inboxGateway.createTicket(TENANT_A, 'usr-test-ws-03', -1);

      const url = new URL(`http://localhost/ws/v1/inbox?ticket=${ticket}`);
      const auth = await inboxGateway.authenticateUpgrade({ headers: {} }, url);
      expect(auth).toBeNull();
    });

    it('strictly rejects raw JWT query tokens (?token=...)', async () => {
      const url = new URL(`http://localhost/ws/v1/inbox?token=${tokenJourneyAdminA}`);
      const auth = await inboxGateway.authenticateUpgrade({ headers: {} }, url);
      expect(auth).toBeNull();
    });
  });
});
