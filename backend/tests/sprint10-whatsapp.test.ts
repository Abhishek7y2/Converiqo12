import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { createInitialMockData, MockDataStore } from './mockDb';
import { whatsAppService } from '../src/modules/whatsapp/whatsapp.service';
import { whatsAppWebhookService } from '../src/modules/whatsapp/whatsapp-webhook.service';

describe('Sprint 10: WhatsApp Business Cloud API & Shared Inbox', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let adminTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';
  const WABA_ID_A = 'waba-123456789-tenant-a';
  const PHONE_NUMBER_ID_A = 'phone-num-id-987654321';
  const SENDER_PHONE_A = '+919876543210';

  function signPayload(body: string | Buffer): string {
    const rawBuffer = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf-8');
    const hmac = crypto.createHmac('sha256', env.WHATSAPP_APP_SECRET).update(rawBuffer).digest('hex');
    return `sha256=${hmac}`;
  }

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Setup Tenant A WhatsApp Account and Phone Number in mockStore
    const waAccountA = {
      id: 'wa-acc-a-1',
      tenantId: TENANT_A,
      wabaId: WABA_ID_A,
      businessName: 'Tenant Alpha Business',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      status: 'CONNECTED',
      qualityRating: 'GREEN',
      messagingLimitTier: 'TIER_1K',
      appId: 'meta-app-111',
      createdAt: new Date(),
      updatedAt: new Date(),
      phoneNumbers: [],
    };

    const waPhoneA = {
      id: 'wa-phone-a-1',
      tenantId: TENANT_A,
      accountId: waAccountA.id,
      phoneNumberId: PHONE_NUMBER_ID_A,
      displayPhoneNumber: '+91 98765 43210',
      normalizedPhone: SENDER_PHONE_A,
      verifiedName: 'Alpha Support Desk',
      codeVerificationStatus: 'VERIFIED',
      qualityRating: 'GREEN',
      isDefault: true,
      status: 'CONNECTED',
      createdAt: new Date(),
      updatedAt: new Date(),
      account: waAccountA,
    };
    (waAccountA.phoneNumbers as any).push(waPhoneA);

    mockStore.whatsAppAccounts.push(waAccountA);
    mockStore.whatsAppPhoneNumbers.push(waPhoneA);

    // 2. Setup JWT Tokens
    const userAdminA = mockStore.users.find((u) => u.email === 'admin.alpha@converiqo.com');
    const userViewerA = mockStore.users.find((u) => u.email === 'viewer.alpha@converiqo.com');
    const userAdminB = mockStore.users.find((u) => u.email === 'staff.beta@converiqo.com');

    adminTokenA = jwt.sign(
      { userId: userAdminA.id, email: userAdminA.email, tenantId: TENANT_A, roles: ['Admin'], type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    viewerTokenA = jwt.sign(
      { userId: userViewerA.id, email: userViewerA.email, tenantId: TENANT_A, roles: ['Viewer'], type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    adminTokenB = jwt.sign(
      { userId: userAdminB.id, email: userAdminB.email, tenantId: TENANT_B, roles: ['Admin'], type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    // 3. Mock Prisma Methods
    (prisma.user.findUnique as any) = async (args: any) => {
      const email = args?.where?.email;
      const id = args?.where?.id;
      const user = email
        ? mockStore.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
        : id
        ? mockStore.users.find((u) => u.id === id)
        : null;
      if (!user) return null;
      return { ...user, memberships: user.memberships || [] };
    };

    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      const mem = mockStore.tenantMemberships.find(
        (m) => m.tenantId === tenantId && m.userId === userId && m.status === 'ACTIVE'
      );
      if (!mem) return null;
      return {
        ...mem,
        tenant: mockStore.tenants.find((t) => t.id === tenantId),
        membershipRoles: mem.membershipRoles || [],
      };
    };

    (prisma.whatsAppAccount.count as any) = async (args: any) => {
      const tenantId = args?.where?.tenantId;
      return mockStore.whatsAppAccounts.filter((a) => a.tenantId === tenantId).length;
    };

    (prisma.whatsAppAccount.findFirst as any) = async (args: any) => {
      const wabaId = args?.where?.wabaId;
      return mockStore.whatsAppAccounts.find((a) => a.wabaId === wabaId) || null;
    };

    (prisma.whatsAppPhoneNumber.findUnique as any) = async (args: any) => {
      const phoneNumberId = args?.where?.phoneNumberId;
      return mockStore.whatsAppPhoneNumbers.find((p) => p.phoneNumberId === phoneNumberId) || null;
    };

    (prisma.whatsAppPhoneNumber.findMany as any) = async (args: any) => {
      const tenantId = args?.where?.tenantId;
      return mockStore.whatsAppPhoneNumbers
        .filter((p) => p.tenantId === tenantId)
        .map((p) => ({
          phoneNumberId: p.phoneNumberId,
          displayPhoneNumber: p.displayPhoneNumber,
          verifiedName: p.verifiedName,
          qualityRating: p.qualityRating,
          status: p.status,
        }));
    };

    (prisma.whatsAppWebhookEvent.create as any) = async (args: any) => {
      const newEvent = {
        id: `ev-${Date.now()}-${Math.random()}`,
        ...args.data,
        receivedAt: new Date(),
      };
      mockStore.whatsAppWebhookEvents.push(newEvent);
      return newEvent;
    };

    (prisma.contact.findFirst as any) = async (args: any) => {
      const { tenantId, normalizedPhone } = args?.where || {};
      return (
        mockStore.contacts.find(
          (c) => c.tenantId === tenantId && (c.normalizedPhone === normalizedPhone || c.phone === normalizedPhone)
        ) || null
      );
    };

    (prisma.lead.findFirst as any) = async (args: any) => {
      const { tenantId, normalizedPhone } = args?.where || {};
      return (
        mockStore.leads.find(
          (l) => l.tenantId === tenantId && (l.normalizedPhone === normalizedPhone || l.phone === normalizedPhone)
        ) || null
      );
    };

    (prisma.whatsAppConversation.upsert as any) = async (args: any) => {
      const { tenantId, phoneNumberId, normalizedCustomerPhone } =
        args.where.tenantId_phoneNumberId_normalizedCustomerPhone;
      let conv = mockStore.whatsAppConversations.find(
        (c) =>
          c.tenantId === tenantId &&
          c.phoneNumberId === phoneNumberId &&
          c.normalizedCustomerPhone === normalizedCustomerPhone
      );

      if (conv) {
        if (args.update.unreadCount?.increment) {
          conv.unreadCount = (conv.unreadCount || 0) + args.update.unreadCount.increment;
        }
        Object.assign(conv, {
          ...args.update,
          unreadCount: conv.unreadCount,
          updatedAt: new Date(),
        });
      } else {
        conv = {
          id: `conv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          ...args.create,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockStore.whatsAppConversations.push(conv);
      }
      return conv;
    };

    (prisma.whatsAppConversation.findFirst as any) = async (args: any) => {
      const { id, tenantId } = args?.where || {};
      return mockStore.whatsAppConversations.find((c) => c.id === id && c.tenantId === tenantId) || null;
    };

    (prisma.whatsAppConversation.findMany as any) = async (args: any) => {
      const { tenantId, status } = args?.where || {};
      return mockStore.whatsAppConversations.filter(
        (c) => c.tenantId === tenantId && (!status || c.status === status)
      );
    };

    (prisma.whatsAppConversation.count as any) = async (args: any) => {
      const { tenantId, status, serviceWindowExpiresAt } = args?.where || {};
      return mockStore.whatsAppConversations.filter((c) => {
        if (c.tenantId !== tenantId) return false;
        if (status && c.status !== status) return false;
        if (serviceWindowExpiresAt?.gt && (!c.serviceWindowExpiresAt || c.serviceWindowExpiresAt <= serviceWindowExpiresAt.gt)) return false;
        return true;
      }).length;
    };

    (prisma.whatsAppConversation.update as any) = async (args: any) => {
      const conv = mockStore.whatsAppConversations.find((c) => c.id === args.where.id);
      if (conv && args.data) {
        Object.assign(conv, args.data, { updatedAt: new Date() });
      }
      return conv;
    };

    (prisma.whatsAppMessage.findUnique as any) = async (args: any) => {
      const { providerMessageId, id } = args?.where || {};
      return (
        mockStore.whatsAppMessages.find(
          (m) => (providerMessageId && m.providerMessageId === providerMessageId) || (id && m.id === id)
        ) || null
      );
    };

    (prisma.whatsAppMessage.create as any) = async (args: any) => {
      const msg = {
        id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.whatsAppMessages.push(msg);
      return msg;
    };

    (prisma.whatsAppMessage.update as any) = async (args: any) => {
      const msg = mockStore.whatsAppMessages.find((m) => m.id === args.where.id);
      if (msg && args.data) {
        Object.assign(msg, args.data, { updatedAt: new Date() });
      }
      return msg;
    };

    (prisma.whatsAppMessage.findMany as any) = async (args: any) => {
      const { tenantId, conversationId } = args?.where || {};
      return mockStore.whatsAppMessages.filter(
        (m) => m.tenantId === tenantId && (!conversationId || m.conversationId === conversationId)
      );
    };

    (prisma.whatsAppMessage.count as any) = async (args: any) => {
      const { tenantId, direction } = args?.where || {};
      return mockStore.whatsAppMessages.filter(
        (m) => m.tenantId === tenantId && (!direction || m.direction === direction)
      ).length;
    };

    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Webhook Verification & Security (TSK-WA-02)', () => {
    it('should verify Meta webhook challenge with valid verify token (GET /webhook)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/webhook?hub.mode=subscribe&hub.challenge=test_challenge_code_12345&hub.verify_token=${env.WHATSAPP_VERIFY_TOKEN}`,
      });

      expect(res.statusCode).toBe(200);
      expect(res.body).toBe('test_challenge_code_12345');
    });

    it('should reject webhook verification with invalid verify token (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/whatsapp/webhook?hub.mode=subscribe&hub.challenge=test_challenge&hub.verify_token=wrong_token',
      });

      expect(res.statusCode).toBe(403);
    });

    it('should reject webhook verification with invalid hub.mode', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/webhook?hub.mode=unsubscribe&hub.challenge=test&hub.verify_token=${env.WHATSAPP_VERIFY_TOKEN}`,
      });

      expect(res.statusCode).toBe(403);
    });

    it('should reject inbound POST webhook when X-Hub-Signature-256 is missing (401 Unauthorized)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/webhook',
        headers: {
          'content-type': 'application/json',
        },
        payload: {
          object: 'whatsapp_business_account',
          entry: [],
        },
      });

      expect(res.statusCode).toBe(401);
    });

    it('should reject inbound POST webhook when HMAC signature is invalid/tampered (401 Unauthorized)', async () => {
      const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/webhook',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': 'sha256=0000000000000000000000000000000000000000000000000000000000000000',
        },
        payload,
      });

      expect(res.statusCode).toBe(401);
    });

    it('should accept inbound POST webhook with valid raw-byte HMAC-SHA256 signature', async () => {
      const payloadObj = { object: 'whatsapp_business_account', entry: [] };
      const rawString = JSON.stringify(payloadObj);
      const signature = signPayload(rawString);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/webhook',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        payload: rawString,
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.status).toBe('success');
    });
  });

  describe('2. Inbound Webhook Ingestion & CRM Correlation (TSK-WA-02, TSK-WA-10, TSK-WA-19)', () => {
    it('should ingest inbound message from existing Contact, link contactId, and set 24h window', async () => {
      // In mockStore, contact1 has phone: '+919876511111', tenantId: TENANT_A
      const customerPhone = '919876511111';
      const providerMsgId = 'wamid.HBgLMTIzNDU2Nzg5MA==';

      const webhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: WABA_ID_A,
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: SENDER_PHONE_A,
                    phone_number_id: PHONE_NUMBER_ID_A,
                  },
                  contacts: [
                    {
                      profile: { name: 'Alice Green' },
                      wa_id: customerPhone,
                    },
                  ],
                  messages: [
                    {
                      from: customerPhone,
                      id: providerMsgId,
                      timestamp: Math.floor(Date.now() / 1000).toString(),
                      type: 'text',
                      text: { body: 'Hello! I need assistance with our quotation.' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };

      const rawString = JSON.stringify(webhookPayload);
      const signature = signPayload(rawString);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/webhook',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        payload: rawString,
      });

      expect(res.statusCode).toBe(200);

      // Verify conversation created in mockStore
      const conv = mockStore.whatsAppConversations.find(
        (c) => c.tenantId === TENANT_A && c.normalizedCustomerPhone === '+919876511111'
      );
      expect(conv).toBeDefined();
      expect(conv?.unreadCount).toBeGreaterThanOrEqual(1);
      expect(conv?.lastMessageText).toBe('Hello! I need assistance with our quotation.');
      expect(conv?.contactId).toBe('contact-alpha-001'); // Matched contact1!
      expect(conv?.serviceWindowExpiresAt).toBeDefined();

      // Verify message created
      const msg = mockStore.whatsAppMessages.find((m) => m.providerMessageId === providerMsgId);
      expect(msg).toBeDefined();
      expect(msg?.direction).toBe('INBOUND');
      expect(msg?.status).toBe('DELIVERED');
    });

    it('should ignore duplicate inbound webhook with same providerMessageId (idempotency)', async () => {
      const customerPhone = '919876511111';
      const providerMsgId = 'wamid.HBgLMTIzNDU2Nzg5MA=='; // same message id as previous test

      const webhookPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: WABA_ID_A,
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: SENDER_PHONE_A,
                    phone_number_id: PHONE_NUMBER_ID_A,
                  },
                  messages: [
                    {
                      from: customerPhone,
                      id: providerMsgId,
                      timestamp: Math.floor(Date.now() / 1000).toString(),
                      type: 'text',
                      text: { body: 'Hello! I need assistance with our quotation.' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };

      const rawString = JSON.stringify(webhookPayload);
      const signature = signPayload(rawString);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/webhook',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        payload: rawString,
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.messagesCount).toBe(0); // 0 messages processed because duplicate was ignored
    });

    it('should process status receipts monotonically and prevent reverting READ back to DELIVERED', async () => {
      const providerMsgId = 'wamid.status.test.001';

      // Insert message with status READ
      mockStore.whatsAppMessages.push({
        id: 'msg-status-test-1',
        tenantId: TENANT_A,
        conversationId: 'conv-test-1',
        providerMessageId: providerMsgId,
        direction: 'OUTBOUND',
        type: 'TEXT',
        body: 'Invoice summary',
        status: 'READ',
        sentAt: new Date(Date.now() - 60000),
        deliveredAt: new Date(Date.now() - 30000),
        readAt: new Date(Date.now() - 10000),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Out-of-order callback arriving late with status 'delivered'
      const statusWebhook = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: WABA_ID_A,
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: SENDER_PHONE_A,
                    phone_number_id: PHONE_NUMBER_ID_A,
                  },
                  statuses: [
                    {
                      id: providerMsgId,
                      status: 'delivered',
                      timestamp: Math.floor(Date.now() / 1000).toString(),
                      recipient_id: '919876543201',
                    },
                  ],
                },
              },
            ],
          },
        ],
      };

      const rawString = JSON.stringify(statusWebhook);
      const signature = signPayload(rawString);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/webhook',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        payload: rawString,
      });

      expect(res.statusCode).toBe(200);

      // Verify status is STILL 'READ' (did NOT revert to DELIVERED)
      const msg = mockStore.whatsAppMessages.find((m) => m.providerMessageId === providerMsgId);
      expect(msg?.status).toBe('READ');
    });
  });

  describe('3. Shared Team Inbox & Quick Actions (TSK-WA-10, TSK-WA-12)', () => {
    it('should list conversations with search and calculate serviceWindow countdown', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/whatsapp/conversations?limit=10',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.items)).toBe(true);
      expect(data.items.length).toBeGreaterThanOrEqual(1);

      const conv = data.items[0];
      expect(conv.serviceWindow).toBeDefined();
      expect(conv.serviceWindow.isOpen).toBe(true);
      expect(conv.serviceWindow.remainingSeconds).toBeGreaterThan(0);
      expect(conv.persona).toBeDefined();
    });

    it('should retrieve single conversation and reset unreadCount', async () => {
      const existingConv = mockStore.whatsAppConversations[0];
      expect(existingConv).toBeDefined();

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/conversations/${existingConv.id}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body);
      expect(data.success).toBe(true);
      expect(data.conversation.id).toBe(existingConv.id);
      expect(data.conversation.unreadCount).toBe(0); // Reset to 0
    });

    it('should execute Quick Action to RESOLVE conversation', async () => {
      const existingConv = mockStore.whatsAppConversations[0];

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/conversations/${existingConv.id}/quick-action`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          action: 'RESOLVE',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body);
      expect(data.conversation.status).toBe('RESOLVED');
    });

    it('should execute Quick Action to REOPEN conversation', async () => {
      const existingConv = mockStore.whatsAppConversations[0];

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/conversations/${existingConv.id}/quick-action`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          action: 'REOPEN',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body);
      expect(data.conversation.status).toBe('OPEN');
    });
  });

  describe('4. 24-Hour Service Window Enforcement (TSK-WA-11)', () => {
    it('should allow sending freeform text when service window is open (< 24 hours)', async () => {
      const now = new Date();
      const openConv = {
        id: 'conv-open-window-test',
        tenantId: TENANT_A,
        accountId: 'wa-acc-a-1',
        phoneNumberId: PHONE_NUMBER_ID_A,
        customerPhone: '+919988776655',
        normalizedCustomerPhone: '+919988776655',
        status: 'OPEN',
        lastInboundAt: new Date(now.getTime() - 2 * 60 * 60 * 1000), // 2 hours ago
        serviceWindowExpiresAt: new Date(now.getTime() + 22 * 60 * 60 * 1000), // 22 hours left
        unreadCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      mockStore.whatsAppConversations.push(openConv);

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/conversations/${openConv.id}/messages`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          type: 'TEXT',
          text: 'Here is your quotation breakdown.',
        },
      });

      expect(res.statusCode).toBe(201);
      const data = JSON.parse(res.body);
      expect(data.success).toBe(true);
      expect(data.message.body).toBe('Here is your quotation breakdown.');
      expect(data.message.direction).toBe('OUTBOUND');
    });

    it('should REJECT freeform text message when service window is expired (> 24 hours) with 403 and templateFallbackUrl', async () => {
      const now = new Date();
      const expiredConv = {
        id: 'conv-expired-window-test',
        tenantId: TENANT_A,
        accountId: 'wa-acc-a-1',
        phoneNumberId: PHONE_NUMBER_ID_A,
        customerPhone: '+919988776644',
        normalizedCustomerPhone: '+919988776644',
        status: 'OPEN',
        lastInboundAt: new Date(now.getTime() - 25 * 60 * 60 * 1000), // 25 hours ago
        serviceWindowExpiresAt: new Date(now.getTime() - 1 * 60 * 60 * 1000), // expired 1 hour ago
        unreadCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      mockStore.whatsAppConversations.push(expiredConv);

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/conversations/${expiredConv.id}/messages`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          type: 'TEXT',
          text: 'Following up on our conversation from yesterday.',
        },
      });

      expect(res.statusCode).toBe(403);
      const data = JSON.parse(res.body);
      expect(data.error?.code).toBe('SERVICE_WINDOW_EXPIRED');
      expect(data.error?.details?.templateFallbackUrl).toBe('/whatsapp/templates');
    });

    it('should ALLOW template message even when service window is expired (> 24 hours)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/conversations/conv-expired-window-test/messages',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          type: 'TEMPLATE',
          templateName: 'order_status_update',
          templateLanguage: 'en_US',
        },
      });

      expect(res.statusCode).toBe(201);
      const data = JSON.parse(res.body);
      expect(data.success).toBe(true);
      expect(data.message.type).toBe('TEMPLATE');
      expect(data.message.templateName).toBe('order_status_update');
    });
  });

  describe('5. Tenant Isolation (TSK-WA-01, TSK-WA-10)', () => {
    it('should prevent Tenant B from accessing Tenant A conversation (404 Not Found)', async () => {
      const convA = mockStore.whatsAppConversations[0];

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/conversations/${convA.id}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('should return 0 conversations for Tenant B when Tenant B has none', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/whatsapp/conversations',
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body);
      expect(data.items.length).toBe(0);
    });

    it('should return Tenant A dashboard metrics reflecting only Tenant A data', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/whatsapp/dashboard',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res.body);
      expect(data.success).toBe(true);
      expect(data.metrics.accountsCount).toBe(1);
      expect(data.metrics.phoneNumbersCount).toBe(1);
      expect(data.metrics.totalConversations).toBeGreaterThanOrEqual(1);
    });
  });
});
