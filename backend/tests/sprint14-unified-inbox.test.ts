import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { createInitialMockData, MockDataStore } from './mockDb';
import { inboxService } from '../src/modules/inbox/inbox.service';
import { inboxIngestionService } from '../src/modules/inbox/inbox-ingestion.service';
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

describe('Converiqo Milestone 14.3 — Tenant-Scoped Unified Inbox', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  let tokenAdminA: string;
  let tokenReadA: string;
  let tokenWriteA: string;
  let tokenNoPermA: string;
  let tokenAdminB: string;

  let memberUserA: any;
  let contactTenantA: any;
  let leadTenantA: any;
  let contactTenantB: any;

  beforeEach(async () => {
    mockStore = await createInitialMockData();

    // 1. Prisma Mocks for Auth & Tenant Context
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

    // 2. Prisma Mocks for Contacts & Leads
    (prisma.contact.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.contacts.find((c) => {
          if (where.id && c.id !== where.id) return false;
          if (where.tenantId && c.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    (prisma.lead.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.leads.find((l) => {
          if (where.id && l.id !== where.id) return false;
          if (where.tenantId && l.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    // 3. Prisma Mocks for Unified Inbox Conversations
    (prisma.inboxConversation.create as any) = async ({ data }: any) => {
      const conv = {
        id: data.id || `conv-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        status: 'OPEN',
        isRead: true,
        unreadCount: 0,
        lastActivityAt: new Date(),
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.inboxConversations.push(conv);
      return conv;
    };

    (prisma.inboxConversation.findUnique as any) = async ({ where }: any) => {
      if (where.id) {
        return mockStore.inboxConversations.find((c) => c.id === where.id && !c.deletedAt) || null;
      }
      if (where.tenantId_channel_channelConversationId) {
        const { tenantId, channel, channelConversationId } = where.tenantId_channel_channelConversationId;
        return (
          mockStore.inboxConversations.find(
            (c) =>
              c.tenantId === tenantId &&
              c.channel === channel &&
              c.channelConversationId === channelConversationId &&
              !c.deletedAt
          ) || null
        );
      }
      return null;
    };

    (prisma.inboxConversation.findFirst as any) = async ({ where, include }: any) => {
      const conv = mockStore.inboxConversations.find((c) => {
        if (where.id && c.id !== where.id) return false;
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        if (where.channel && c.channel !== where.channel) return false;
        if (where.participantPhone && c.participantPhone !== where.participantPhone) return false;
        if (where.status?.not && c.status === where.status.not) return false;
        if (where.deletedAt === null && c.deletedAt !== null) return false;
        return true;
      });

      if (!conv) return null;
      const res: any = { ...conv };
      if (include?.contact) {
        res.contact = mockStore.contacts.find((c) => c.id === conv.contactId) || null;
      }
      if (include?.lead) {
        res.lead = mockStore.leads.find((l) => l.id === conv.leadId) || null;
      }
      if (include?.assignedUser) {
        res.assignedUser = mockStore.users.find((u) => u.id === conv.assignedUserId) || null;
      }
      return res;
    };

    (prisma.inboxConversation.findMany as any) = async ({ where, skip = 0, take = 50, include }: any) => {
      const filtered = mockStore.inboxConversations.filter((c) => {
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        if (where.deletedAt === null && c.deletedAt !== null) return false;
        if (where.channel && c.channel !== where.channel) return false;
        if (where.status && c.status !== where.status) return false;
        if (where.assignedUserId && c.assignedUserId !== where.assignedUserId) return false;
        if (where.isRead !== undefined && c.isRead !== where.isRead) return false;
        if (where.OR && Array.isArray(where.OR)) {
          const match = where.OR.some((clause: any) => {
            if (clause.participantPhone && c.participantPhone?.includes(clause.participantPhone.contains)) return true;
            if (
              clause.participantName &&
              c.participantName?.toLowerCase().includes(clause.participantName.contains.toLowerCase())
            )
              return true;
            if (
              clause.lastMessagePreview &&
              c.lastMessagePreview?.toLowerCase().includes(clause.lastMessagePreview.contains.toLowerCase())
            )
              return true;
            return false;
          });
          if (!match) return false;
        }
        return true;
      });

      const sliced = filtered.slice(skip, skip + take);
      return sliced.map((conv) => {
        const res: any = { ...conv };
        if (include?.contact) {
          res.contact = mockStore.contacts.find((c) => c.id === conv.contactId) || null;
        }
        if (include?.lead) {
          res.lead = mockStore.leads.find((l) => l.id === conv.leadId) || null;
        }
        if (include?.assignedUser) {
          res.assignedUser = mockStore.users.find((u) => u.id === conv.assignedUserId) || null;
        }
        return res;
      });
    };

    (prisma.inboxConversation.count as any) = async ({ where }: any) => {
      const items = await (prisma.inboxConversation.findMany as any)({ where, skip: 0, take: 999999 });
      return items.length;
    };

    (prisma.inboxConversation.update as any) = async ({ where, data, include }: any) => {
      const idx = mockStore.inboxConversations.findIndex((c) => c.id === where.id);
      if (idx === -1) throw new Error('Conversation not found');
      const prev = mockStore.inboxConversations[idx];

      let unreadCount = prev.unreadCount;
      if (data.unreadCount !== undefined) {
        if (typeof data.unreadCount === 'object' && data.unreadCount.increment) {
          unreadCount = (prev.unreadCount || 0) + data.unreadCount.increment;
        } else {
          unreadCount = data.unreadCount;
        }
      }

      const updated = {
        ...prev,
        ...data,
        unreadCount,
        updatedAt: new Date(),
      };
      mockStore.inboxConversations[idx] = updated;

      const res: any = { ...updated };
      if (include?.assignedUser) {
        res.assignedUser = mockStore.users.find((u) => u.id === updated.assignedUserId) || null;
      }
      return res;
    };

    // 4. Prisma Mocks for Unified Inbox Activities
    (prisma.inboxActivity.create as any) = async ({ data }: any) => {
      const act = {
        id: data.id || `act-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        status: data.status || 'SENT',
        timestamp: data.timestamp || new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.inboxActivities.push(act);
      return act;
    };

    (prisma.inboxActivity.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.inboxActivities.find((a) => {
          if (where.tenantId && a.tenantId !== where.tenantId) return false;
          if (where.idempotencyKey && a.idempotencyKey !== where.idempotencyKey) return false;
          if (where.providerMessageId && a.providerMessageId !== where.providerMessageId) return false;
          return true;
        }) || null
      );
    };

    (prisma.inboxActivity.findMany as any) = async ({ where, skip = 0, take = 50 }: any) => {
      const filtered = mockStore.inboxActivities.filter((a) => {
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        if (where.conversationId && a.conversationId !== where.conversationId) return false;
        if (where.direction && a.direction !== where.direction) return false;
        if (where.activityType && a.activityType !== where.activityType) return false;
        return true;
      });
      return filtered.slice(skip, skip + take);
    };

    (prisma.inboxActivity.count as any) = async ({ where }: any) => {
      const items = await (prisma.inboxActivity.findMany as any)({ where, skip: 0, take: 999999 });
      return items.length;
    };

    // 5. Transaction Mock
    (prisma.$transaction as any) = async (cb: any) => {
      return cb(prisma);
    };

    // 6. Setup Users & Roles
    const passwordHash = await import('../src/utils/password').then((m) => m.hashPassword('Password123!'));

    const userAdminA = {
      id: 'user-admin-a',
      email: 'admin.inbox.a@converiqo.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'Alpha',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const userReadA = {
      id: 'user-read-a',
      email: 'reader.inbox.a@converiqo.com',
      passwordHash,
      firstName: 'Reader',
      lastName: 'Alpha',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const userWriteA = {
      id: 'user-write-a',
      email: 'writer.inbox.a@converiqo.com',
      passwordHash,
      firstName: 'Writer',
      lastName: 'Alpha',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const userNoPermA = {
      id: 'user-noperm-a',
      email: 'noperm.inbox.a@converiqo.com',
      passwordHash,
      firstName: 'NoPerm',
      lastName: 'Alpha',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const userAdminB = {
      id: 'user-admin-b',
      email: 'admin.inbox.b@converiqo.com',
      passwordHash,
      firstName: 'Admin',
      lastName: 'Beta',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    memberUserA = userWriteA;

    mockStore.users.push(userAdminA, userReadA, userWriteA, userNoPermA, userAdminB);

    mockStore.tenantMemberships.push(
      {
        id: 'mem-admin-a',
        userId: userAdminA.id,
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
        id: 'mem-read-a',
        userId: userReadA.id,
        tenantId: TENANT_A,
        status: 'ACTIVE',
        membershipRoles: [
          {
            role: {
              name: 'InboxReader',
              rolePermissions: [{ permission: { code: 'inbox:read' } }],
            },
          },
        ],
      },
      {
        id: 'mem-write-a',
        userId: userWriteA.id,
        tenantId: TENANT_A,
        status: 'ACTIVE',
        membershipRoles: [
          {
            role: {
              name: 'InboxWriter',
              rolePermissions: [
                { permission: { code: 'inbox:read' } },
                { permission: { code: 'inbox:write' } },
              ],
            },
          },
        ],
      },
      {
        id: 'mem-noperm-a',
        userId: userNoPermA.id,
        tenantId: TENANT_A,
        status: 'ACTIVE',
        membershipRoles: [
          {
            role: {
              name: 'Restricted',
              rolePermissions: [{ permission: { code: 'leads:read' } }],
            },
          },
        ],
      },
      {
        id: 'mem-admin-b',
        userId: userAdminB.id,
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

    // 7. Seed Contacts & Leads for cross-tenant testing
    contactTenantA = {
      id: 'contact-tenant-a-1',
      tenantId: TENANT_A,
      name: 'Alice Alpha',
      phone: '+919876543210',
      email: 'alice@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    contactTenantB = {
      id: 'contact-tenant-b-1',
      tenantId: TENANT_B,
      name: 'Bob Beta',
      phone: '+919876543211',
      email: 'bob@example.com',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    leadTenantA = {
      id: 'lead-tenant-a-1',
      tenantId: TENANT_A,
      firstName: 'Larry',
      lastName: 'Lead',
      phone: '+919876543212',
      email: 'larry@example.com',
      status: 'NEW',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockStore.contacts.push(contactTenantA, contactTenantB);
    mockStore.leads.push(leadTenantA);

    // 8. Generate JWTs using createTestToken
    tokenAdminA = createTestToken({ userId: userAdminA.id, tenantId: TENANT_A });
    tokenReadA = createTestToken({ userId: userReadA.id, tenantId: TENANT_A });
    tokenWriteA = createTestToken({ userId: userWriteA.id, tenantId: TENANT_A });
    tokenNoPermA = createTestToken({ userId: userNoPermA.id, tenantId: TENANT_A });
    tokenAdminB = createTestToken({ userId: userAdminB.id, tenantId: TENANT_B });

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
    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/inbox/conversations',
      });
      expect(res.statusCode).toBe(401);
      const json = res.json();
      expect(json.error?.code).toBe('UNAUTHORIZED');
    });

    it('rejects user without inbox:read or whatsapp:read with 403 Forbidden', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/inbox/conversations',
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

    it('rejects write operations without inbox:write with 403 Forbidden', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/inbox/conversations/conv-test-id/read',
        headers: {
          authorization: `Bearer ${tokenReadA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { isRead: true },
      });
      expect(res.statusCode).toBe(403);
      const json = res.json();
      expect(json.error?.code).toBe('FORBIDDEN');
    });

    it('rejects client attempting to spoof another tenant via X-Tenant-ID header', async () => {
      // User belongs to Tenant A, attempts to access Tenant B
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/inbox/conversations',
        headers: {
          authorization: `Bearer ${tokenReadA}`,
          'x-tenant-id': TENANT_B,
        },
      });
      expect(res.statusCode).toBe(403);
      const json = res.json();
      expect(json.error?.code).toBe('FORBIDDEN');
      expect(json.error?.message).toContain(`Access denied: you are not an active member of tenant ${TENANT_B}`);
    });
  });

  // =========================================================================
  // Section 2: Internal Ingestion & Idempotency
  // =========================================================================
  describe('2. Internal Ingestion & Idempotency', () => {
    it('ingests inbound WhatsApp activity, creates parent conversation, and increments unread count', async () => {
      const result = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'WHATSAPP',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919876543210',
        participantName: 'Alice Alpha',
        body: 'Hello, I need pricing information for enterprise licenses.',
        providerMessageId: 'wam-msg-001',
        idempotencyKey: 'idem-key-001',
      });

      expect(result.duplicate).toBe(false);
      expect(result.conversation).toBeDefined();
      expect(result.conversation.channel).toBe('WHATSAPP');
      expect(result.conversation.participantPhone).toBe('+919876543210');
      expect(result.conversation.isRead).toBe(false);
      expect(result.conversation.unreadCount).toBe(1);
      expect(result.conversation.lastMessagePreview).toContain('Hello, I need pricing information');
      expect(result.activity).toBeDefined();
      expect(result.activity.body).toBe('Hello, I need pricing information for enterprise licenses.');
    });

    it('guarantees idempotency on duplicate events with identical idempotencyKey', async () => {
      // First ingestion
      const first = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'SMS',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919999888877',
        body: 'First delivery attempt',
        idempotencyKey: 'idem-sms-dup-01',
      });
      expect(first.duplicate).toBe(false);

      // Duplicate delivery attempt
      const second = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'SMS',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919999888877',
        body: 'First delivery attempt duplicate',
        idempotencyKey: 'idem-sms-dup-01',
      });
      expect(second.duplicate).toBe(true);
      expect(second.activity.id).toBe(first.activity.id);
      expect(mockStore.inboxActivities.filter((a) => a.idempotencyKey === 'idem-sms-dup-01').length).toBe(1);
    });

    it('guarantees idempotency on duplicate events with identical providerMessageId', async () => {
      const first = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'WHATSAPP',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919111222333',
        body: 'Provider retry message',
        providerMessageId: 'meta-msg-unique-999',
      });
      expect(first.duplicate).toBe(false);

      const second = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'WHATSAPP',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919111222333',
        body: 'Provider retry message',
        providerMessageId: 'meta-msg-unique-999',
      });
      expect(second.duplicate).toBe(true);
      expect(second.activity.id).toBe(first.activity.id);
    });

    it('rejects cross-tenant contact reference with ValidationError', async () => {
      // Ingesting for Tenant A, but referencing contact belonging to Tenant B
      await expect(
        inboxIngestionService.ingestActivity(TENANT_A, {
          channel: 'CALL',
          activityType: 'CALL',
          direction: 'INBOUND',
          senderType: 'CUSTOMER',
          contactId: contactTenantB.id, // belongs to TENANT_B
          participantPhone: '+919876543211',
          body: 'Missed Call',
        })
      ).rejects.toThrow('Referenced contact');
    });

    it('supports multiple channels: CALL, SMS, EMAIL, WEBCHAT', async () => {
      const callResult = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'CALL',
        activityType: 'CALL',
        direction: 'MISSED',
        senderType: 'CUSTOMER',
        participantPhone: '+919555444333',
        participantName: 'Caller Client',
        metadata: { durationSeconds: 0, callOutcome: 'NO_ANSWER' },
      });
      expect(callResult.conversation.channel).toBe('CALL');
      expect(callResult.activity.activityType).toBe('CALL');

      const emailResult = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'EMAIL',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantEmail: 'client@corporate.org',
        participantName: 'Corporate Inquirer',
        body: 'Inquiry regarding API limits',
      });
      expect(emailResult.conversation.channel).toBe('EMAIL');
      expect(emailResult.conversation.participantEmail).toBe('client@corporate.org');
    });
  });

  // =========================================================================
  // Section 3: Conversation & Activity Retrieval APIs
  // =========================================================================
  describe('3. Conversation & Activity Retrieval APIs', () => {
    let convIdA: string;

    beforeEach(async () => {
      const created = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'WHATSAPP',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919876543210',
        participantName: 'Alice Alpha',
        body: 'Hello from Tenant A',
        contactId: contactTenantA.id,
      });
      convIdA = created.conversation.id;
    });

    it('allows Tenant A to list its conversations with filters and pagination', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/inbox/conversations?channel=WHATSAPP&limit=10',
        headers: {
          authorization: `Bearer ${tokenReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.length).toBeGreaterThan(0);
      expect(json.data[0].tenantId).toBe(TENANT_A);
      expect(json.data[0].channel).toBe('WHATSAPP');
    });

    it('allows Tenant A to retrieve a single conversation with details', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/inbox/conversations/${convIdA}`,
        headers: {
          authorization: `Bearer ${tokenReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.id).toBe(convIdA);
      expect(json.data.tenantId).toBe(TENANT_A);
      expect(json.data.contact).toBeDefined();
    });

    it('strictly denies cross-tenant conversation access: Tenant B receives 404', async () => {
      // Tenant B tries to retrieve Tenant A conversation
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/inbox/conversations/${convIdA}`,
        headers: {
          authorization: `Bearer ${tokenAdminB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
      const json = res.json();
      expect(json.error?.code).toBe('NOT_FOUND');
    });

    it('allows Tenant A to list conversation activities', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/inbox/conversations/${convIdA}/activities`,
        headers: {
          authorization: `Bearer ${tokenReadA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.length).toBeGreaterThan(0);
      expect(json.data[0].body).toBe('Hello from Tenant A');
    });

    it('strictly denies cross-tenant activities access: Tenant B receives 404', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/inbox/conversations/${convIdA}/activities`,
        headers: {
          authorization: `Bearer ${tokenAdminB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
      const json = res.json();
      expect(json.error?.code).toBe('NOT_FOUND');
    });
  });

  // =========================================================================
  // Section 4: Read State & Conversation Assignment
  // =========================================================================
  describe('4. Read State & Conversation Assignment', () => {
    let convId: string;

    beforeEach(async () => {
      const created = await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'SMS',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919876543299',
        body: 'Unread message prompt',
      });
      convId = created.conversation.id;
    });

    it('marks conversation as read, clearing unreadCount', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/inbox/conversations/${convId}/read`,
        headers: {
          authorization: `Bearer ${tokenWriteA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { isRead: true },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.isRead).toBe(true);
      expect(json.data.unreadCount).toBe(0);
    });

    it('marks conversation as unread', async () => {
      // First mark as read
      await inboxService.updateReadStatus(TENANT_A, convId, true);

      // Now mark as unread via API
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/inbox/conversations/${convId}/read`,
        headers: {
          authorization: `Bearer ${tokenWriteA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { isRead: false },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.isRead).toBe(false);
      expect(json.data.unreadCount).toBeGreaterThan(0);
    });

    it('assigns conversation to an active tenant member', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/inbox/conversations/${convId}/assign`,
        headers: {
          authorization: `Bearer ${tokenWriteA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { assignedUserId: memberUserA.id },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.assignedUserId).toBe(memberUserA.id);
    });

    it('unassigns conversation when assignedUserId is null', async () => {
      // First assign
      await inboxService.assignConversation(TENANT_A, convId, memberUserA.id);

      // Now unassign
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/inbox/conversations/${convId}/assign`,
        headers: {
          authorization: `Bearer ${tokenWriteA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { assignedUserId: null },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.assignedUserId).toBeNull();
    });

    it('rejects assignment to a user outside the active tenant with ValidationError', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/inbox/conversations/${convId}/assign`,
        headers: {
          authorization: `Bearer ${tokenWriteA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { assignedUserId: 'user-admin-b' }, // belongs to Tenant B
      });

      expect(res.statusCode).toBe(400);
      const json = res.json();
      expect(json.error?.code).toBe('VALIDATION_ERROR');
      expect(json.error?.message).toContain('not an active member');
    });

    it('updates conversation status to RESOLVED', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/inbox/conversations/${convId}/status`,
        headers: {
          authorization: `Bearer ${tokenWriteA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { status: 'RESOLVED' },
      });

      expect(res.statusCode).toBe(200);
      const json = res.json();
      expect(json.success).toBe(true);
      expect(json.data.status).toBe('RESOLVED');
    });
  });

  // =========================================================================
  // Section 5: Real-time Delivery & Gateway Isolation
  // =========================================================================
  describe('5. Real-time Delivery & Gateway Isolation', () => {
    it('manages client registration and strictly isolates tenant broadcasts', () => {
      const receivedTenantA: any[] = [];
      const receivedTenantB: any[] = [];

      // Create mock WebSocket clients
      const mockWsA = {
        readyState: 1, // WebSocket.OPEN
        tenantId: TENANT_A,
        userId: 'user-1',
        isAlive: true,
        send: (msg: string) => receivedTenantA.push(JSON.parse(msg)),
        terminate: () => {},
        ping: () => {},
        close: () => {},
      } as any;

      const mockWsB = {
        readyState: 1,
        tenantId: TENANT_B,
        userId: 'user-2',
        isAlive: true,
        send: (msg: string) => receivedTenantB.push(JSON.parse(msg)),
        terminate: () => {},
        ping: () => {},
        close: () => {},
      } as any;

      inboxGateway.registerClient(mockWsA);
      inboxGateway.registerClient(mockWsB);

      expect(inboxGateway.getClientCount(TENANT_A)).toBe(1);
      expect(inboxGateway.getClientCount(TENANT_B)).toBe(1);

      // Broadcast an event for Tenant A
      inboxGateway.broadcastToTenant(TENANT_A, 'inbox:activity_created', {
        conversationId: 'conv-test-123',
        channel: 'WHATSAPP',
      });

      // Assert Tenant A received the event
      expect(receivedTenantA.length).toBe(1);
      expect(receivedTenantA[0].type).toBe('inbox:activity_created');
      expect(receivedTenantA[0].tenantId).toBe(TENANT_A);
      expect(receivedTenantA[0].data.conversationId).toBe('conv-test-123');

      // Assert Tenant B received NOTHING (Zero cross-tenant leakage)
      expect(receivedTenantB.length).toBe(0);

      // Unregister client
      inboxGateway.unregisterClient(mockWsA);
      expect(inboxGateway.getClientCount(TENANT_A)).toBe(0);
    });

    it('does not broadcast raw message bodies in real-time events (privacy enforced)', async () => {
      const receivedEvents: any[] = [];
      const mockWs = {
        readyState: 1,
        tenantId: TENANT_A,
        userId: 'user-privacy-test',
        isAlive: true,
        send: (msg: string) => receivedEvents.push(JSON.parse(msg)),
        terminate: () => {},
        ping: () => {},
        close: () => {},
      } as any;

      inboxGateway.registerClient(mockWs);

      await inboxIngestionService.ingestActivity(TENANT_A, {
        channel: 'WHATSAPP',
        activityType: 'MESSAGE',
        direction: 'INBOUND',
        senderType: 'CUSTOMER',
        participantPhone: '+919988776655',
        body: 'CONFIDENTIAL SECRET MESSAGE BODY',
      });

      expect(receivedEvents.length).toBeGreaterThan(0);
      const activityEvent = receivedEvents.find((e) => e.type === 'inbox:activity_created');
      expect(activityEvent).toBeDefined();

      // Assert event contains metadata but NOT the raw body
      expect(activityEvent.data.channel).toBe('WHATSAPP');
      expect(activityEvent.data.activityType).toBe('MESSAGE');
      expect(activityEvent.data.body).toBeUndefined();

      inboxGateway.unregisterClient(mockWs);
    });
  });
});
