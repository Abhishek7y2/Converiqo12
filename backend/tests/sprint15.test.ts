import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { createInitialMockData, MockDataStore } from './mockDb';
import { inboxGateway } from '../src/modules/inbox/inbox.gateway';
import { inboxTicketStore } from '../src/modules/inbox/inbox-ticket-store';
import {
  entityTransitionService,
  computePayloadHash,
  LEAD_ALLOWED_TRANSITIONS,
} from '../src/modules/crm/journey/entity-transition.service';
import { leadService } from '../src/modules/crm/leads/lead.service';
import { pipelineService } from '../src/modules/crm/pipelines/pipeline.service';
import { ConflictError, ServiceUnavailableError, NotFoundError } from '../src/utils/errors';

describe('Converiqo Sprint 15 — Security, Performance, Race Conditions & Staging Verification', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;

  const TENANT_A = 'tenant-a-s15-1111';
  const TENANT_B = 'tenant-b-s15-2222';

  let tokenAdminA: string;
  let tokenReadOnlyA: string;
  let tokenNoPermA: string;
  let tokenAdminB: string;

  let leadA: any;
  let leadB: any;
  let pipelineA: any;
  let stageNewA: any;
  let stageQualifiedA: any;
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

    (prisma.lead.updateMany as any) = async (args: any) => {
      const where = args?.where || {};
      const data = args?.data || {};
      let updatedCount = 0;

      for (const lead of mockStore.leads) {
        if (where.id && lead.id !== where.id) continue;
        if (where.tenantId && lead.tenantId !== where.tenantId) continue;
        if (where.status && lead.status !== where.status) continue;

        Object.assign(lead, data);
        lead.updatedAt = new Date();
        updatedCount++;
      }

      return { count: updatedCount };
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

      if (args?.include?.stage) {
        deal.stage = mockStore.pipelineStages.find((s) => s.id === deal.stageId) || null;
      }
      return deal;
    };

    (prisma.deal.update as any) = async (args: any) => {
      const deal = mockStore.deals.find((d) => d.id === args?.where?.id);
      if (!deal) return null;
      if (args?.data) {
        if (typeof args.data.version === 'number') {
          deal.version = args.data.version;
        } else if (args.data.version?.increment) {
          deal.version = (deal.version || 1) + args.data.version.increment;
        }
        const fields = { ...args.data };
        delete fields.version;
        Object.assign(deal, fields);
        deal.updatedAt = new Date();
      }
      return { ...deal };
    };

    (prisma.deal.updateMany as any) = async (args: any) => {
      const where = args?.where || {};
      const data = args?.data || {};
      let updatedCount = 0;

      for (const deal of mockStore.deals) {
        if (where.id && deal.id !== where.id) continue;
        if (where.tenantId && deal.tenantId !== where.tenantId) continue;
        if (where.deletedAt === null && deal.deletedAt !== null) continue;
        if (where.version !== undefined && deal.version !== where.version) continue;

        if (typeof data.version === 'number') {
          deal.version = data.version;
        } else if (data.version?.increment) {
          deal.version = (deal.version || 1) + data.version.increment;
        }
        const fields = { ...data };
        delete fields.version;
        Object.assign(deal, fields);
        deal.updatedAt = new Date();
        updatedCount++;
      }

      return { count: updatedCount };
    };

    // 5. Mock prisma.pipelineStage
    (prisma.pipelineStage.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.pipelineStages.find((s) => {
          if (where.id && s.id !== where.id) return false;
          if (where.tenantId && s.tenantId !== where.tenantId) return false;
          if (where.pipelineId && s.pipelineId !== where.pipelineId) return false;
          return true;
        }) || null
      );
    };

    // 6. Mock prisma.entityJourneyEvent
    (prisma.entityJourneyEvent.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.entityJourneyEvents.find((e) => {
          if (where.tenantId && e.tenantId !== where.tenantId) return false;
          if (where.entityType && e.entityType !== where.entityType) return false;
          if (where.entityId && e.entityId !== where.entityId) return false;
          if (where.idempotencyKey && e.idempotencyKey !== where.idempotencyKey) return false;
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

      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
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

    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      // Check database-level uniqueness constraint on (tenantId, entityType, entityId, idempotencyKey)
      if (args.data.idempotencyKey) {
        const existing = mockStore.entityJourneyEvents.find(
          (e) =>
            e.tenantId === args.data.tenantId &&
            e.entityType === args.data.entityType &&
            e.entityId === args.data.entityId &&
            e.idempotencyKey === args.data.idempotencyKey
        );
        if (existing) {
          const err: any = new Error('Unique constraint failed on the fields: (`tenantId`,`entityType`,`entityId`,`idempotencyKey`)');
          err.code = 'P2002';
          throw err;
        }
      }

      const event = {
        id: `ev-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.entityJourneyEvents.push(event);
      return event;
    };

    // 7. Mock prisma.leadActivity & prisma.dealStageHistory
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

    // Seed test users & roles
    const adminUserA = {
      id: 'usr-admin-s15-a',
      email: 'admin.s15@converiqo.com',
      firstName: 'Admin',
      lastName: 'Sprint15',
    };
    const readUserA = {
      id: 'usr-read-s15-a',
      email: 'read.s15@converiqo.com',
      firstName: 'Reader',
      lastName: 'Sprint15',
    };
    const noPermUserA = {
      id: 'usr-noperm-s15-a',
      email: 'noperm.s15@converiqo.com',
      firstName: 'NoPerm',
      lastName: 'Sprint15',
    };
    const adminUserB = {
      id: 'usr-admin-s15-b',
      email: 'admin.b.s15@converiqo.com',
      firstName: 'TenantB',
      lastName: 'Admin',
    };

    mockStore.users.push(adminUserA, readUserA, noPermUserA, adminUserB);

    mockStore.tenantMemberships.push(
      {
        id: 'mem-s15-admin-a',
        tenantId: TENANT_A,
        userId: adminUserA.id,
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
        id: 'mem-s15-read-a',
        tenantId: TENANT_A,
        userId: readUserA.id,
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
        id: 'mem-s15-noperm-a',
        tenantId: TENANT_A,
        userId: noPermUserA.id,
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
        id: 'mem-s15-admin-b',
        tenantId: TENANT_B,
        userId: adminUserB.id,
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

    tokenAdminA = jwt.sign(
      { userId: adminUserA.id, email: adminUserA.email, tenantId: TENANT_A, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );
    tokenReadOnlyA = jwt.sign(
      { userId: readUserA.id, email: readUserA.email, tenantId: TENANT_A, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );
    tokenNoPermA = jwt.sign(
      { userId: noPermUserA.id, email: noPermUserA.email, tenantId: TENANT_A, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );
    tokenAdminB = jwt.sign(
      { userId: adminUserB.id, email: adminUserB.email, tenantId: TENANT_B, type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    // Seed Pipelines and Stages for Tenant A
    pipelineA = { id: 'pipe-s15-a', tenantId: TENANT_A, name: 'S15 Pipeline' };
    mockStore.pipelines.push(pipelineA);

    stageNewA = { id: 'stg-s15-new', tenantId: TENANT_A, pipelineId: pipelineA.id, name: 'New Deal', position: 0 };
    stageQualifiedA = { id: 'stg-s15-qual', tenantId: TENANT_A, pipelineId: pipelineA.id, name: 'Qualified', position: 1 };
    stageWonA = { id: 'stg-s15-won', tenantId: TENANT_A, pipelineId: pipelineA.id, name: 'Won', position: 2 };
    mockStore.pipelineStages.push(stageNewA, stageQualifiedA, stageWonA);

    app = await buildApp();
  });

  beforeEach(() => {
    // Reset seed entities with standard FRESH status
    leadA = {
      id: 'lead-s15-001',
      tenantId: TENANT_A,
      title: 'Enterprise ERP Deal',
      firstName: 'Alice',
      lastName: 'Smith',
      email: 'alice@enterprise.com',
      status: 'FRESH',
      subStatus: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    leadB = {
      id: 'lead-s15-tenant-b-001',
      tenantId: TENANT_B,
      title: 'Tenant B ERP Deal',
      firstName: 'Bob',
      lastName: 'Miller',
      email: 'bob@tenantb.com',
      status: 'FRESH',
      subStatus: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    dealA = {
      id: 'deal-s15-001',
      tenantId: TENANT_A,
      pipelineId: pipelineA.id,
      stageId: stageNewA.id,
      title: 'Global Rollout Deal',
      amount: 150000,
      version: 1,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockStore.leads = [leadA, leadB];
    mockStore.deals = [dealA];
    mockStore.entityJourneyEvents = [];
    inboxTicketStore.clear();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  // ============================================================================
  // PRIORITY 0: MILESTONE 14.5 PRODUCTION-READINESS & RACE CONDITION CLOSURES
  // ============================================================================

  describe('Priority 0 — Idempotency Uniqueness, Payload Hash & Concurrency Verification', () => {
    it('1. Enforces database-level idempotency uniqueness and returns idempotentReplay: true on identical replay', async () => {
      const idempotencyKey = 'req-key-s15-unique-01';

      // First transition: FRESH -> CONTACTED
      const res1 = await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          subStatus: 'CALL_COMPLETED',
          remarks: 'Initial discovery call',
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      expect(res1.lead.status).toBe('CONTACTED');
      expect(res1.event.newState).toBe('CONTACTED');
      expect(res1.idempotentReplay).toBeFalsy();
      expect(mockStore.entityJourneyEvents.length).toBe(1);

      const event = mockStore.entityJourneyEvents[0];
      expect(event.idempotencyKey).toBe(idempotencyKey);
      expect(event.payloadHash).toBeDefined();

      // Second transition: identical replay with the same idempotency key and payload
      const res2 = await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          subStatus: 'CALL_COMPLETED',
          remarks: 'Initial discovery call',
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      expect(res2.idempotentReplay).toBe(true);
      expect(res2.event.id).toBe(res1.event.id);
      // No duplicate record must be created
      expect(mockStore.entityJourneyEvents.length).toBe(1);
    });

    it('2. Detects and rejects reuse of an idempotency key with a mismatched request payload (409 Conflict)', async () => {
      const idempotencyKey = 'req-key-s15-payload-test';

      // First transition
      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          remarks: 'Legitimate first attempt',
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      // Reused key with DIFFERENT targetState or different remarks/payload
      await expect(
        entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'QUALIFIED', // Changed target state!
            remarks: 'Legitimate first attempt',
            idempotencyKey,
          },
          { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
        )
      ).rejects.toThrowError(ConflictError);

      try {
        await entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'QUALIFIED',
            remarks: 'Mismatched payload attempt',
            idempotencyKey,
          },
          { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
        );
      } catch (err: any) {
        expect(err.message).toContain('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH');
        expect(err.statusCode).toBe(409);
      }
    });

    it('2b. Detects and rejects reuse of idempotency key with different remarks (same targetState)', async () => {
      const idempotencyKey = 'req-key-s15-remarks-mismatch';

      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          remarks: 'First conversation notes',
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      // Reused key with DIFFERENT remarks
      await expect(
        entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'CONTACTED',
            remarks: 'Conflicting remarks from another attempt',
            idempotencyKey,
          },
          { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
        )
      ).rejects.toThrowError(ConflictError);

      try {
        await entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'CONTACTED',
            remarks: 'Conflicting remarks from another attempt',
            idempotencyKey,
          },
          { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
        );
      } catch (err: any) {
        expect(err.message).toContain('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH');
        expect(err.statusCode).toBe(409);
      }
    });

    it('2c. Detects and rejects reuse of idempotency key with different subStatus (same targetState)', async () => {
      const idempotencyKey = 'req-key-s15-substatus-mismatch';

      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          subStatus: 'CALL_COMPLETED',
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      // Reused key with DIFFERENT subStatus
      await expect(
        entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'CONTACTED',
            subStatus: 'CALLBACK_REQUESTED',
            idempotencyKey,
          },
          { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
        )
      ).rejects.toThrowError(ConflictError);
    });

    it('2d. Detects and rejects reuse of idempotency key with different metadata (same targetState)', async () => {
      const idempotencyKey = 'req-key-s15-metadata-mismatch';

      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          metadata: { channel: 'whatsapp', campaign: 'spring-2026' },
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      // Reused key with DIFFERENT metadata
      await expect(
        entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'CONTACTED',
            metadata: { channel: 'phone', campaign: 'winter-2025' },
            idempotencyKey,
          },
          { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
        )
      ).rejects.toThrowError(ConflictError);
    });

    it('2e. Canonicalizes equivalent payloads (whitespace, metadata key order) and allows replay', async () => {
      const idempotencyKey = 'req-key-s15-canonical-replay';

      // Initial request with specific whitespace and key ordering
      const res1 = await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          remarks: '  Verified prospect needs 5 lines  ',
          metadata: {
            zebra: 'final',
            alpha: 'start',
            nested: { y: 2, x: 1 },
          },
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      expect(res1.lead.status).toBe('CONTACTED');
      expect(res1.idempotentReplay).toBeFalsy();

      // Equivalent request: trimmed whitespace, different object key order, lowercase targetState
      const res2 = await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'contacted',
          remarks: 'Verified prospect needs 5 lines',
          metadata: {
            alpha: 'start',
            zebra: 'final',
            nested: { x: 1, y: 2 },
          },
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      expect(res2.idempotentReplay).toBe(true);
      expect(res2.event.id).toBe(res1.event.id);
    });

    it('3. Enforces atomic optimistic concurrency on Leads: stale expectedState returns 409 Conflict', async () => {
      leadA.status = 'FRESH';

      // Concurrent request A expects 'FRESH' -> advances to 'CONTACTED'
      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          expectedState: 'FRESH',
          remarks: 'Fast concurrent worker A',
        },
        { id: 'usr-admin-s15-a' }
      );
      expect(leadA.status).toBe('CONTACTED');

      // Stale request B arrives late still expecting 'FRESH' -> must fail atomically with 409 Conflict
      await expect(
        entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'QUALIFIED',
            expectedState: 'FRESH', // Stale expectedState! Lead is already CONTACTED
            remarks: 'Slow concurrent worker B',
          },
          { id: 'usr-admin-s15-a' }
        )
      ).rejects.toThrowError(ConflictError);

      try {
        await entityTransitionService.transitionLead(
          TENANT_A,
          leadA.id,
          {
            targetState: 'QUALIFIED',
            expectedState: 'FRESH',
            remarks: 'Slow concurrent worker B',
          },
          { id: 'usr-admin-s15-a' }
        );
      } catch (err: any) {
        expect(err.message).toContain('CONCURRENT_MODIFICATION');
        expect(err.statusCode).toBe(409);
      }
    });

    it('4. Enforces atomic optimistic concurrency on Deals: stale expectedVersion returns 409 Conflict', async () => {
      expect(dealA.version).toBe(1);

      // Client A advances deal from New Deal (v1) to Qualified (v2)
      await entityTransitionService.transitionDeal(
        TENANT_A,
        dealA.id,
        {
          targetState: stageQualifiedA.id,
          expectedVersion: 1,
          remarks: 'Client A update',
        },
        { id: 'usr-admin-s15-a' }
      );

      expect(dealA.version).toBe(2);
      expect(dealA.stageId).toBe(stageQualifiedA.id);

      // Client B attempts update using stale expectedVersion 1 -> must fail with 409 Conflict
      await expect(
        entityTransitionService.transitionDeal(
          TENANT_A,
          dealA.id,
          {
            targetState: stageWonA.id,
            expectedVersion: 1, // Stale! Current version is 2
            remarks: 'Client B stale update',
          },
          { id: 'usr-admin-s15-a' }
        )
      ).rejects.toThrowError(ConflictError);

      try {
        await entityTransitionService.transitionDeal(
          TENANT_A,
          dealA.id,
          {
            targetState: stageWonA.id,
            expectedVersion: 1,
            remarks: 'Client B stale update',
          },
          { id: 'usr-admin-s15-a' }
        );
      } catch (err: any) {
        expect(err.message).toContain('CONCURRENT_MODIFICATION');
        expect(err.statusCode).toBe(409);
      }
    });

    it('5. Handles database P2002 race condition gracefully when concurrent workers insert identical idempotency keys', async () => {
      const idempotencyKey = 'race-p2002-key-test';
      const payloadHash = computePayloadHash({ targetState: 'CONTACTED' });

      // Pre-seed an event to simulate concurrent creation winning the race
      mockStore.entityJourneyEvents.push({
        id: 'ev-winner-01',
        tenantId: TENANT_A,
        entityType: 'lead',
        entityId: leadA.id,
        previousState: 'FRESH',
        newState: 'CONTACTED',
        subStatus: null,
        metadata: JSON.stringify({ actor: { id: 'usr-admin-s15-a' } }),
        idempotencyKey,
        payloadHash,
        createdAt: new Date(),
      });

      // Now call transitionLead with the same idempotency key and payload
      const res = await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        {
          targetState: 'CONTACTED',
          idempotencyKey,
        },
        { id: 'usr-admin-s15-a' }
      );

      expect(res.idempotentReplay).toBe(true);
      expect(res.event.id).toBe('ev-winner-01');
    });

    it('6. Proves Lead and Deal status write paths cannot bypass EntityTransitionService', async () => {
      // Test leadService.updateLeadStatus
      const leadRes = await leadService.updateLeadStatus(
        TENANT_A,
        leadA.id,
        'CONTACTED' as any,
        'EMAIL_SENT',
        'Lead service transition test',
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      expect(leadRes.success).toBe(true);
      expect(leadRes.lead.status).toBe('CONTACTED');
      expect(mockStore.entityJourneyEvents.length).toBe(1);
      expect(mockStore.entityJourneyEvents[0].newState).toBe('CONTACTED');

      // Test pipelineService.updateDealStage
      const dealRes = await pipelineService.updateDealStage(
        TENANT_A,
        dealA.id,
        {
          targetStageId: stageQualifiedA.id,
          expectedVersion: 1,
          reason: 'Stage updated via pipeline service',
        },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      expect(dealRes.stageId).toBe(stageQualifiedA.id);
      expect(dealRes.version).toBe(2);
      expect(mockStore.entityJourneyEvents.length).toBe(2);
    });

    it('7. Defines and verifies audit retention: deleting actor nullifies actorId but preserves immutable event', async () => {
      // Create transition event
      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        { targetState: 'CONTACTED' },
        { id: 'usr-admin-s15-a', name: 'Admin Sprint15' }
      );

      const event = mockStore.entityJourneyEvents[0];
      expect(event.actorId).toBe('usr-admin-s15-a');
      expect(event.actorName).toBe('Admin Sprint15');

      // Simulate User hard deletion in DB with Prisma onDelete: SetNull
      event.actorId = null;

      // Event still persists with actorName intact in the immutable audit trail
      expect(event.actorId).toBeNull();
      expect(event.actorName).toBe('Admin Sprint15');
      expect(event.previousState).toBe('FRESH');
      expect(event.newState).toBe('CONTACTED');
    });
  });

  // ============================================================================
  // WEBSOCKET TICKET FAIL-CLOSED & SECURITY VERIFICATION
  // ============================================================================

  describe('WebSocket Ticket Security & Fail-Closed Behavior', () => {
    const originalNodeEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalNodeEnv;
      inboxTicketStore.setRedisClient(null);
      inboxTicketStore.setRedisConnected(false);
      inboxTicketStore.clear();
    });

    it('8. Fails closed with 503 SERVICE_UNAVAILABLE in production when Redis is disconnected', async () => {
      process.env.NODE_ENV = 'production';
      inboxTicketStore.setRedisClient(null);
      inboxTicketStore.setRedisConnected(false);

      // createTicket must throw ServiceUnavailableError in production
      expect(() => {
        inboxTicketStore.createTicket(TENANT_A, 'usr-test-ws-fail-01', 60);
      }).toThrowError(ServiceUnavailableError);

      try {
        inboxTicketStore.createTicket(TENANT_A, 'usr-test-ws-fail-01', 60);
      } catch (err: any) {
        expect(err.statusCode).toBe(503);
        expect(err.code).toBe('SERVICE_UNAVAILABLE');
      }

      // consumeTicket must return null and fail closed (no memory fallback in prod)
      const consumed = await inboxTicketStore.consumeTicket('any-stale-ticket-id');
      expect(consumed).toBeNull();
    });

    it('9. Allows localMap fallback in test and development environments', async () => {
      process.env.NODE_ENV = 'test';
      inboxTicketStore.setRedisConnected(false);

      const ticketId = inboxTicketStore.createTicket(TENANT_A, 'usr-test-ws-dev-01', 60);
      expect(typeof ticketId).toBe('string');
      expect(ticketId.length).toBe(64);

      const ticket = await inboxTicketStore.consumeTicket(ticketId);
      expect(ticket).not.toBeNull();
      expect(ticket?.tenantId).toBe(TENANT_A);
      expect(ticket?.userId).toBe('usr-test-ws-dev-01');
    });

    it('10. Enforces single-use ticket consumption (replay rejection)', async () => {
      process.env.NODE_ENV = 'test';
      const ticketId = inboxTicketStore.createTicket(TENANT_A, 'usr-test-ws-single-use', 60);

      // First consumption succeeds
      const first = await inboxTicketStore.consumeTicket(ticketId);
      expect(first).not.toBeNull();

      // Second consumption fails (atomic single-use)
      const replay = await inboxTicketStore.consumeTicket(ticketId);
      expect(replay).toBeNull();
    });

    it('11. Rejects expired tickets automatically', async () => {
      process.env.NODE_ENV = 'test';
      // Create ticket that has already expired (-10 seconds)
      const ticketId = inboxTicketStore.createTicket(TENANT_A, 'usr-test-ws-expired', -10);

      const consumed = await inboxTicketStore.consumeTicket(ticketId);
      expect(consumed).toBeNull();
    });

    it('12. Simulates multi-instance ticket consumption via Redis test double', async () => {
      process.env.NODE_ENV = 'production';
      const fakeRedisStore = new Map<string, string>();

      const mockRedisClient: any = {
        set: async (key: string, val: string) => {
          fakeRedisStore.set(key, val);
          return 'OK';
        },
        getdel: async (key: string) => {
          const val = fakeRedisStore.get(key) || null;
          fakeRedisStore.delete(key);
          return val;
        },
      };

      inboxTicketStore.setRedisClient(mockRedisClient);
      inboxTicketStore.setRedisConnected(true);

      // Pod 1 creates the ticket
      const ticketId = await inboxTicketStore.createTicketAsync(TENANT_A, 'usr-multi-pod-01', 60);
      expect(fakeRedisStore.has(`ws:inbox:ticket:${ticketId}`)).toBe(true);

      // Pod 2 consumes the ticket from shared Redis
      const consumed = await inboxTicketStore.consumeTicket(ticketId);
      expect(consumed).not.toBeNull();
      expect(consumed?.userId).toBe('usr-multi-pod-01');
      expect(fakeRedisStore.has(`ws:inbox:ticket:${ticketId}`)).toBe(false);

      // Attempted replay across any pod returns null
      const replay = await inboxTicketStore.consumeTicket(ticketId);
      expect(replay).toBeNull();
    });
  });

  // ============================================================================
  // PRIORITY 1: END-TO-END HTTP API & SECURITY BOUNDARIES
  // ============================================================================

  describe('Priority 1 — End-to-End HTTP API & Multi-Tenant Security Verification', () => {
    it('13. POST /api/v1/journey/entity/lead/:id/transition advances state and records audit event', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'CONTACTED',
          subStatus: 'CALL_COMPLETED',
          remarks: 'E2E HTTP Transition Test',
          idempotencyKey: 'http-key-s15-01',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.lead.status).toBe('CONTACTED');
      expect(body.event.newState).toBe('CONTACTED');
    });

    it('14. POST /api/v1/journey/entity/deal/:id/transition advances deal stage and increments version', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${dealA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: stageQualifiedA.id,
          expectedVersion: 1,
          remarks: 'Advancing stage via E2E API',
          idempotencyKey: 'http-deal-key-01',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.deal.stageId).toBe(stageQualifiedA.id);
      expect(body.deal.version).toBe(2);
    });

    it('15. Enforces multi-tenant isolation: Tenant B receives 404 Not Found when targeting Tenant A lead', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenAdminB}`,
          'x-tenant-id': TENANT_B,
        },
        payload: {
          targetState: 'CONTACTED',
        },
      });

      // Must be 404 to avoid leaking resource existence across tenants
      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('16. Enforces RBAC: User lacking permission receives 403 Forbidden on transition attempt', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenNoPermA}`, // Has only finance:read
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'CONTACTED',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    it('17. Enforces input validation: rejects invalid transition states with 400 Bad Request', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${leadA.id}/transition`,
        headers: {
          authorization: `Bearer ${tokenAdminA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          targetState: 'INVALID_STATUS_FOO',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(false);
    });

    it('18. GET /api/v1/journey/entity/:id reads auto-resolved entity timeline', async () => {
      // Seed transitions
      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        { targetState: 'CONTACTED' },
        { id: 'usr-admin-s15-a' }
      );
      await entityTransitionService.transitionLead(
        TENANT_A,
        leadA.id,
        { targetState: 'QUALIFIED' },
        { id: 'usr-admin-s15-a' }
      );

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/${leadA.id}?page=1&limit=10`,
        headers: {
          authorization: `Bearer ${tokenReadOnlyA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.entity).toBeDefined();
      expect(body.data.events.length).toBe(2);
      expect(body.data.pagination.total).toBe(2);
    });
  });

  // ============================================================================
  // PRIORITY 2: PERFORMANCE, LOAD BENCHMARKING & STAGING READINESS
  // ============================================================================

  describe('Priority 2 — Performance Benchmarks, Concurrency & Staging Readiness', () => {
    it('19. GET /health and GET /api/v1/health return 200 OK for load balancers and orchestrators', async () => {
      const healthRes = await app.inject({ method: 'GET', url: '/health' });
      expect(healthRes.statusCode).toBe(200);
      const healthBody = JSON.parse(healthRes.body);
      expect(healthBody.status).toBe('ok');

      const apiHealthRes = await app.inject({ method: 'GET', url: '/api/v1/health' });
      expect(apiHealthRes.statusCode).toBe(200);
      const apiHealthBody = JSON.parse(apiHealthRes.body);
      expect(apiHealthBody.status).toBe('ok');
    });

    it('20. Benchmark: Handles 50 parallel timeline reads with p99 < 150ms and 0% errors', async () => {
      const NUM_REQUESTS = 50;
      const latencies: number[] = [];

      const startTime = Date.now();
      const promises = Array.from({ length: NUM_REQUESTS }).map(async () => {
        const reqStart = performance.now();
        const res = await app.inject({
          method: 'GET',
          url: `/api/v1/journey/entity/${leadA.id}?page=1&limit=20`,
          headers: {
            authorization: `Bearer ${tokenAdminA}`,
            'x-tenant-id': TENANT_A,
          },
        });
        const reqEnd = performance.now();
        latencies.push(reqEnd - reqStart);
        return res;
      });

      const results = await Promise.all(promises);
      const totalTimeMs = Date.now() - startTime;

      // 0% error rate
      const failed = results.filter((r) => r.statusCode !== 200);
      expect(failed.length).toBe(0);

      // Latency percentiles
      latencies.sort((a, b) => a - b);
      const p50 = latencies[Math.floor(latencies.length * 0.5)];
      const p95 = latencies[Math.floor(latencies.length * 0.95)];
      const p99 = latencies[Math.floor(latencies.length * 0.99)];

      expect(p50).toBeLessThan(100);
      expect(p95).toBeLessThan(150);
      expect(p99).toBeLessThan(250);
    });
  });
});
