import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { createInitialMockData, MockDataStore } from './mockDb';
import { customerJourneyService } from '../src/modules/journey/customer-journey.service';
import { inboxGateway } from '../src/modules/inbox/inbox.gateway';

function createTestToken(payload: { userId: string; tenantId: string; email?: string }): string {
  return jwt.sign(
    {
      userId: payload.userId,
      tenantId: payload.tenantId,
      email: payload.email || 'user@converiqo.com',
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '1h' }
  );
}

describe('Converiqo Milestone 14.4 — Customer Journey Aggregation API', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  let tokenAdminA: string;
  let tokenJourneyReadA: string;
  let tokenNoPermA: string;
  let tokenAdminB: string;

  let leadA: any;
  let leadB: any;
  let contactA: any;
  let conversationA: any;

  beforeEach(async () => {
    mockStore = await createInitialMockData();

    // 1. Prisma Mocks for Auth & Tenancy
    (prisma.user.findUnique as any) = async ({ where }: any) => {
      const u = mockStore.users.find((user) => user.email === where.email || user.id === where.id);
      if (!u) return null;
      return {
        ...u,
        memberships: mockStore.tenantMemberships
          .filter((m) => m.userId === u.id)
          .map((m) => ({
            ...m,
            tenant: mockStore.tenants.find((t) => t.id === m.tenantId),
            membershipRoles: m.membershipRoles || [],
          })),
      };
    };

    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId_userId } = args?.where || {};
      const tenantId = tenantId_userId?.tenantId || args?.where?.tenantId;
      const userId = tenantId_userId?.userId || args?.where?.userId;

      const mem = mockStore.tenantMemberships.find(
        (m) => m.tenantId === tenantId && m.userId === userId && m.status === 'ACTIVE'
      );
      if (!mem) return null;
      const tenant = mockStore.tenants.find((t) => t.id === tenantId);
      return {
        ...mem,
        tenant,
        membershipRoles: mem.membershipRoles || [],
      };
    };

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

    // 2. Prisma Mocks for CRM Entities
    (prisma.lead.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.leads.find((l) => {
          if (where.id && l.id !== where.id) return false;
          if (where.tenantId && l.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    (prisma.contact.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.contacts.find((c) => {
          if (where.id && c.id !== where.id) return false;
          if (where.tenantId && c.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && c.deletedAt !== null) return false;
          return true;
        }) || null
      );
    };

    // Helper for date filtering in mocks
    const matchDate = (dateVal?: Date | null, filter?: any) => {
      if (!filter || !dateVal) return true;
      if (filter.gte && dateVal < filter.gte) return false;
      if (filter.lte && dateVal > filter.lte) return false;
      return true;
    };

    // 3. Activity and Timeline Sources Mocks
    (prisma.leadActivity.findMany as any) = async ({ where }: any) => {
      return mockStore.leadActivities.filter((a) => {
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        if (where.leadId && a.leadId !== where.leadId) return false;
        if (!matchDate(a.createdAt, where.createdAt)) return false;
        return true;
      });
    };

    (prisma.contactActivity.findMany as any) = async ({ where }: any) => {
      return mockStore.contactActivities.filter((a) => {
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        if (where.contactId && a.contactId !== where.contactId) return false;
        if (!matchDate(a.createdAt, where.createdAt)) return false;
        return true;
      });
    };

    (prisma.task.findMany as any) = async ({ where }: any) => {
      return mockStore.tasks.filter((t) => {
        if (where.tenantId && t.tenantId !== where.tenantId) return false;
        if (where.leadId && t.leadId !== where.leadId) return false;
        if (where.contactId && t.contactId !== where.contactId) return false;
        if (!matchDate(t.createdAt, where.createdAt)) return false;
        return true;
      });
    };

    (prisma.followUp.findMany as any) = async ({ where }: any) => {
      return mockStore.followUps.filter((f) => {
        if (where.tenantId && f.tenantId !== where.tenantId) return false;
        if (where.leadId && f.leadId !== where.leadId) return false;
        if (where.contactId && f.contactId !== where.contactId) return false;
        if (!matchDate(f.createdAt, where.createdAt)) return false;
        return true;
      });
    };

    (prisma.appointment.findMany as any) = async ({ where }: any) => {
      return mockStore.appointments.filter((ap) => {
        if (where.tenantId && ap.tenantId !== where.tenantId) return false;
        if (where.leadId && ap.leadId !== where.leadId) return false;
        if (where.contactId && ap.contactId !== where.contactId) return false;
        if (!matchDate(ap.createdAt, where.createdAt)) return false;
        return true;
      });
    };

    (prisma.order.findMany as any) = async ({ where }: any) => {
      return mockStore.orders.filter((o) => {
        if (where.tenantId && o.tenantId !== where.tenantId) return false;
        if (where.leadId && o.leadId !== where.leadId) return false;
        if (where.contactId && o.contactId !== where.contactId) return false;
        if (!matchDate(o.createdAt, where.createdAt)) return false;
        return true;
      });
    };

    (prisma.entityJourneyEvent.findMany as any) = async ({ where }: any) => {
      return mockStore.entityJourneyEvents.filter((m) => {
        if (where.tenantId && m.tenantId !== where.tenantId) return false;
        if (where.entityType && m.entityType !== where.entityType) return false;
        if (where.entityId && m.entityId !== where.entityId) return false;
        if (!matchDate(m.createdAt, where.createdAt)) return false;
        return true;
      });
    };

    (prisma.inboxConversation.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.inboxConversations.find((c) => {
          if (where.id && c.id !== where.id) return false;
          if (where.channelConversationId && c.channelConversationId !== where.channelConversationId) return false;
          if (where.tenantId && c.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && c.deletedAt !== null) return false;
          return true;
        }) || null
      );
    };

    (prisma.inboxConversation.findMany as any) = async ({ where }: any) => {
      return mockStore.inboxConversations.filter((c) => {
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        if (where.leadId && c.leadId !== where.leadId) return false;
        if (where.contactId && c.contactId !== where.contactId) return false;
        if (where.deletedAt === null && c.deletedAt !== null) return false;
        return true;
      });
    };

    (prisma.inboxActivity.findMany as any) = async ({ where }: any) => {
      return mockStore.inboxActivities.filter((a) => {
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        if (where.conversationId?.in && !where.conversationId.in.includes(a.conversationId)) return false;
        if (where.conversationId && typeof where.conversationId === 'string' && a.conversationId !== where.conversationId)
          return false;
        if (!matchDate(a.timestamp, where.timestamp)) return false;
        return true;
      });
    };

    // 4. Seed Auth Users
    const passwordHash = await import('../src/utils/password').then((m) => m.hashPassword('Password123!'));

    const adminUserA = {
      id: 'user-admin-journey-a',
      email: 'admin.journey.a@converiqo.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'Alpha',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const readUserA = {
      id: 'user-read-journey-a',
      email: 'reader.journey.a@converiqo.com',
      passwordHash,
      firstName: 'Reader',
      lastName: 'Alpha',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const noPermUserA = {
      id: 'user-noperm-journey-a',
      email: 'noperm.journey.a@converiqo.com',
      passwordHash,
      firstName: 'NoPerm',
      lastName: 'Alpha',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const adminUserB = {
      id: 'user-admin-journey-b',
      email: 'admin.journey.b@converiqo.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'Beta',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockStore.users.push(adminUserA, readUserA, noPermUserA, adminUserB);

    mockStore.tenantMemberships.push(
      {
        id: 'mem-admin-journey-a',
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
        id: 'mem-read-journey-a',
        userId: readUserA.id,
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
        id: 'mem-noperm-journey-a',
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
        id: 'mem-admin-journey-b',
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

    // 5. Seed Multi-Channel Interaction History for Lead A in Tenant A
    leadA = {
      id: 'lead-alpha-99',
      tenantId: TENANT_A,
      name: 'Rohan Sharma',
      firstName: 'Rohan',
      lastName: 'Sharma',
      email: 'rohan.sharma@example.com',
      phone: '+919876543201',
      companyName: 'Sharma Global Corp',
      status: 'QUALIFIED',
      createdAt: new Date('2026-11-20T10:00:00Z'),
      updatedAt: new Date('2026-11-20T10:00:00Z'),
    };

    leadB = {
      id: 'lead-beta-88',
      tenantId: TENANT_B,
      name: 'Vikram Malhotra',
      firstName: 'Vikram',
      lastName: 'Malhotra',
      email: 'vikram.m@example.com',
      phone: '+919876543202',
      companyName: 'Malhotra Industries',
      status: 'FRESH',
      createdAt: new Date('2026-11-20T10:00:00Z'),
      updatedAt: new Date('2026-11-20T10:00:00Z'),
    };

    contactA = {
      id: 'contact-alpha-77',
      tenantId: TENANT_A,
      name: 'Pooja Verma',
      firstName: 'Pooja',
      lastName: 'Verma',
      email: 'pooja.verma@example.com',
      phone: '+919876543203',
      status: 'Active',
      deletedAt: null,
      createdAt: new Date('2026-11-19T09:00:00Z'),
      updatedAt: new Date('2026-11-19T09:00:00Z'),
    };

    conversationA = {
      id: 'conv-session-101',
      tenantId: TENANT_A,
      channel: 'WHATSAPP',
      leadId: leadA.id,
      participantPhone: leadA.phone,
      participantName: leadA.name,
      status: 'OPEN',
      deletedAt: null,
      createdAt: new Date('2026-11-20T11:00:00Z'),
      updatedAt: new Date('2026-11-20T11:00:00Z'),
    };

    mockStore.leads.push(leadA, leadB);
    mockStore.contacts.push(contactA);
    mockStore.inboxConversations.push(conversationA);

    // Event 1: CRM Lead Activity (10:15)
    mockStore.leadActivities.push({
      id: 'act-001',
      tenantId: TENANT_A,
      leadId: leadA.id,
      eventType: 'LEAD_CREATED',
      description: 'Lead captured from Website Direct inquiry form.',
      actorId: adminUserA.id,
      actorName: 'Admin Alpha',
      createdAt: new Date('2026-11-20T10:15:00Z'),
    });

    // Event 2: WhatsApp Inbound Message via Inbox Activity (11:05)
    mockStore.inboxActivities.push({
      id: 'inbox-001',
      tenantId: TENANT_A,
      conversationId: conversationA.id,
      channel: 'WHATSAPP',
      activityType: 'MESSAGE',
      direction: 'INBOUND',
      senderType: 'CUSTOMER',
      senderId: leadA.phone,
      body: 'Can someone send me the enterprise quote for 50 users?',
      status: 'DELIVERED',
      timestamp: new Date('2026-11-20T11:05:00Z'),
      createdAt: new Date('2026-11-20T11:05:00Z'),
    });

    // Event 3: CRM Follow-up Scheduled (11:30)
    mockStore.followUps.push({
      id: 'flw-001',
      tenantId: TENANT_A,
      leadId: leadA.id,
      title: 'Call customer to review quotation requirements',
      type: 'CALL',
      status: 'PENDING',
      scheduledAt: new Date('2026-11-21T09:00:00Z'),
      createdAt: new Date('2026-11-20T11:30:00Z'),
    });

    // Event 4: Task Created (12:00)
    mockStore.tasks.push({
      id: 'tsk-001',
      tenantId: TENANT_A,
      leadId: leadA.id,
      taskNumber: 'TSK-001',
      title: 'Prepare Custom Enterprise Proposal',
      description: 'Include 50 seats and dedicated SLA tier',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      dueDate: new Date('2026-11-22T17:00:00Z'),
      assignedUserId: adminUserA.id,
      assignedToName: 'Admin Alpha',
      createdAt: new Date('2026-11-20T12:00:00Z'),
    });

    // Event 5: Appointment (14:00)
    mockStore.appointments.push({
      id: 'app-001',
      tenantId: TENANT_A,
      leadId: leadA.id,
      contactName: leadA.name,
      scheduledDate: new Date('2026-11-21T00:00:00Z'),
      startTime: '10:00 AM',
      endTime: '10:30 AM',
      durationMinutes: 30,
      status: 'SCHEDULED',
      assignedUserId: adminUserA.id,
      assignedToName: 'Admin Alpha',
      createdAt: new Date('2026-11-20T14:00:00Z'),
    });

    // Event 6: Commercial Order Created (15:00)
    mockStore.orders.push({
      id: 'ord-001',
      tenantId: TENANT_A,
      leadId: leadA.id,
      orderNumber: 'ORD-2026-001',
      totalAmount: 125000,
      status: 'CONFIRMED',
      createdAt: new Date('2026-11-20T15:00:00Z'),
    });

    // Event 7: Entity Milestone Journey Event (15:30)
    mockStore.entityJourneyEvents.push({
      id: 'mstone-001',
      tenantId: TENANT_A,
      entityType: 'lead',
      entityId: leadA.id,
      eventType: 'STAGE_QUALIFIED',
      description: 'Lead passed qualification criteria after discovery call.',
      newState: 'QUALIFIED',
      actorId: adminUserA.id,
      actorName: 'Admin Alpha',
      createdAt: new Date('2026-11-20T15:30:00Z'),
    });

    // Generate Tokens
    tokenAdminA = createTestToken({ userId: adminUserA.id, tenantId: TENANT_A });
    tokenJourneyReadA = createTestToken({ userId: readUserA.id, tenantId: TENANT_A });
    tokenNoPermA = createTestToken({ userId: noPermUserA.id, tenantId: TENANT_A });
    tokenAdminB = createTestToken({ userId: adminUserB.id, tenantId: TENANT_B });

    app = buildApp();
    await app.ready();
  });

  afterEach(async () => {
    inboxGateway.close();
    if (app) {
      await app.close();
    }
  });

  // =========================================================================
  // Section 1: Authentication, Tenant Scoping & RBAC Protection
  // =========================================================================
  describe('1. Authentication, Tenant Scoping & RBAC Protection', () => {
    it('rejects unauthenticated timeline requests with 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}`,
      });
      expect(res.statusCode).toBe(401);
      const json = res.json();
      expect(json.error?.code).toBe('UNAUTHORIZED');
    });

    it('rejects user without journey:read / leads:read permissions with 403 Forbidden', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}`,
        headers: {
          authorization: `Bearer ${tokenNoPermA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      expect(res.statusCode).toBe(403);
      const json = res.json();
      expect(json.error?.code).toBe('FORBIDDEN');
      expect(json.error?.message).toContain('Insufficient permissions');
    });

    it('rejects client attempting to access cross-tenant lead: Tenant B receives 404', async () => {
      // User belongs to Tenant B, attempts to access Lead A of Tenant A
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}`,
        headers: {
          authorization: `Bearer ${tokenAdminB}`,
          'x-tenant-id': TENANT_B,
        },
      });
      expect(res.statusCode).toBe(404);
      const json = res.json();
      expect(json.error?.code).toBe('NOT_FOUND');
    });

    it('rejects client attempting to spoof tenant header for unauthorized tenant with 403', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_B, // User does not belong to Tenant B
        },
      });
      expect(res.statusCode).toBe(403);
      const json = res.json();
      expect(json.error?.code).toBe('FORBIDDEN');
      expect(json.error?.message).toContain('Access denied');
    });

    it('rejects missing customer identifier with 400 ValidationError', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/journey/timeline',
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      expect(res.statusCode).toBe(400);
      const json = res.json();
      expect(json.error?.code).toBe('VALIDATION_ERROR');
    });
  });

  // =========================================================================
  // Section 2: Chronological Timeline Aggregation & Correctness
  // =========================================================================
  describe('2. Chronological Timeline Aggregation & Correctness', () => {
    it('aggregates multi-channel interactions across CRM, Inbox, Finance, and Milestones in stable order', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}&order=asc`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.customer).toBeDefined();
      expect(json.customer.id).toBe(leadA.id);
      expect(json.customer.name).toBe('Rohan Sharma');

      // Assert all 7 events are collected
      expect(json.data.length).toBe(7);

      // Verify chronological ordering (ascending)
      for (let i = 0; i < json.data.length - 1; i++) {
        const curr = new Date(json.data[i].timestamp).getTime();
        const next = new Date(json.data[i + 1].timestamp).getTime();
        expect(curr).toBeLessThanOrEqual(next);
      }

      // Assert event channels are properly represented
      const channels = json.data.map((e: any) => e.channel);
      expect(channels).toContain('CRM');
      expect(channels).toContain('WHATSAPP');
      expect(channels).toContain('FINANCE');
      expect(channels).toContain('MILESTONE');
    });

    it('orders reverse-chronologically by default (newest first)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.data.length).toBe(7);

      // Newest event was the milestone at 15:30
      expect(json.data[0].sourceType).toBe('ENTITY_MILESTONE');
      expect(json.data[0].eventType).toBe('STAGE_QUALIFIED');

      // Oldest event was lead created at 10:15
      expect(json.data[json.data.length - 1].sourceType).toBe('CRM_ACTIVITY');
      expect(json.data[json.data.length - 1].eventType).toBe('LEAD_CREATED');
    });

    it('filters timeline events by channel (e.g. WHATSAPP only)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}&channel=WHATSAPP`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.data.length).toBe(1);
      expect(json.data[0].channel).toBe('WHATSAPP');
      expect(json.data[0].sourceType).toBe('INBOX_ACTIVITY');
      expect(json.data[0].summary).toContain('enterprise quote');
    });

    it('filters timeline events by date range', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}&startDate=2026-11-20T11:00:00.000Z&endDate=2026-11-20T13:00:00.000Z`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      // Events between 11:00 and 13:00: WhatsApp (11:05), FollowUp (11:30), Task (12:00)
      expect(json.data.length).toBe(3);
    });

    it('supports customer route alias /customer/:customerType/:customerId', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/customer/lead/${leadA.id}`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.customer.id).toBe(leadA.id);
      expect(json.data.length).toBe(7);
    });

    it('supports session route alias /session/:sessionId', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/session/${conversationA.id}`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.session.id).toBe(conversationA.id);
      expect(json.data.length).toBe(1);
      expect(json.data[0].sessionId).toBe(conversationA.id);
    });

    it('enforces pagination and returns correct totalPages', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}&limit=3&page=1`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.data.length).toBe(3);
      expect(json.pagination.total).toBe(7);
      expect(json.pagination.limit).toBe(3);
      expect(json.pagination.page).toBe(1);
      expect(json.pagination.totalPages).toBe(3);
    });

    it('privacy check: does not return secrets, full transcripts, or provider tokens', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/timeline?leadId=${leadA.id}`,
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      for (const event of json.data) {
        expect(event.metadata?.secret).toBeUndefined();
        expect(event.metadata?.token).toBeUndefined();
        expect(event.metadata?.rawPayload).toBeUndefined();
        expect(event.summary.length).toBeLessThanOrEqual(250);
      }
    });
  });

  // =========================================================================
  // Section 3: WebSocket Security Review & Single-Use Ticket Enforcement
  // =========================================================================
  describe('3. WebSocket Security Review & Single-Use Ticket Enforcement', () => {
    it('generates a single-use connection ticket via POST /api/v1/inbox/ticket', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/inbox/ticket',
        headers: {
          authorization: `Bearer ${tokenJourneyReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(typeof json.data.ticket).toBe('string');
      expect(json.data.ticket.length).toBe(64); // 32 bytes hex
      expect(json.data.expiresInSeconds).toBe(60);
    });

    it('strictly REJECTS raw JWT tokens passed in query strings (?token=...) to prevent URL log exposure', async () => {
      const url = new URL(`http://localhost/ws/v1/inbox?token=${tokenJourneyReadA}`);
      const request = { headers: {} };

      // authenticateUpgrade must return null for query string JWTs
      const auth = await inboxGateway.authenticateUpgrade(request, url);
      expect(auth).toBeNull();
    });

    it('authenticates successfully with valid single-use ticket', async () => {
      const ticket = inboxGateway.createTicket(TENANT_A, 'user-read-journey-a', 60);
      const url = new URL(`http://localhost/ws/v1/inbox?ticket=${ticket}`);
      const request = { headers: {} };

      const auth = await inboxGateway.authenticateUpgrade(request, url);
      expect(auth).not.toBeNull();
      expect(auth?.tenantId).toBe(TENANT_A);
      expect(auth?.userId).toBe('user-read-journey-a');
    });

    it('prevents replay attacks: ticket cannot be reused once consumed', async () => {
      const ticket = inboxGateway.createTicket(TENANT_A, 'user-read-journey-a', 60);
      const url = new URL(`http://localhost/ws/v1/inbox?ticket=${ticket}`);
      const request = { headers: {} };

      // First use consumes ticket
      const firstAuth = await inboxGateway.authenticateUpgrade(request, url);
      expect(firstAuth).not.toBeNull();

      // Second use must fail
      const secondAuth = await inboxGateway.authenticateUpgrade(request, url);
      expect(secondAuth).toBeNull();
    });

    it('rejects cross-tenant spoofing when client supplies mismatched tenantId with ticket', async () => {
      // Ticket was issued for TENANT_A
      const ticket = inboxGateway.createTicket(TENANT_A, 'user-read-journey-a', 60);

      // Client attempts to connect claiming TENANT_B
      const url = new URL(`http://localhost/ws/v1/inbox?ticket=${ticket}&tenantId=${TENANT_B}`);
      const request = { headers: {} };

      const auth = await inboxGateway.authenticateUpgrade(request, url);
      expect(auth).toBeNull();
    });
  });
});
