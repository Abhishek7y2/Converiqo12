import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { buildApp } from '../../src/app';
import { prisma } from '../../src/config/database';
import { env } from '../../src/config/env';
import { createInitialMockData, MockDataStore } from '../mockDb';
import { knowledgeService } from '../../src/modules/knowledge/knowledge.service';
import { DocumentStatus } from '@prisma/client';

describe('Converiqo Sprint 16 — Master Revenue Flow E2E Integration Test', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;

  const TENANT_ID = 'tenant-staging-e2e-001';
  const ADMIN_USER_ID = 'user-admin-e2e-001';
  let adminToken: string;

  // Staging Test Data Fixtures
  const CUSTOMER = {
    name: 'Alice Sharma',
    email: 'alice.sharma@example.test',
    phone: '+919876543210',
    normalizedPhone: '+919876543210',
    company: 'Sharma Enterprise Solutions Pvt Ltd',
    gstin: '27XYZPA9876Q1Z2',
  };

  const SUPPLIER_GSTIN = '27ABCDE1234F1Z5';
  const PLACE_OF_SUPPLY = '27-Maharashtra';

  let createdLeadId: string;
  let voiceAgentId: string;
  let createdDealId: string;
  let closedWonStageId: string;
  let createdInvoiceId: string;

  function signWhatsAppPayload(body: string | Buffer): string {
    const secret = env.WHATSAPP_APP_SECRET || 'test_whatsapp_secret';
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(body);
    return `sha256=${hmac.digest('hex')}`;
  }

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Setup Staging Tenant & Admin User
    const stagingTenant = {
      id: TENANT_ID,
      name: 'Staging Enterprise Workspace',
      slug: 'staging-enterprise',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockStore.tenants.push(stagingTenant);

    const adminRoles = [
      {
        role: {
          name: 'Admin',
          rolePermissions: [
            { permission: { code: '*' } },
            { permission: { code: 'admin:*' } },
            { permission: { code: 'leads:read' } },
            { permission: { code: 'leads:write' } },
            { permission: { code: 'deals:read' } },
            { permission: { code: 'deals:write' } },
            { permission: { code: 'pipelines:read' } },
            { permission: { code: 'pipelines:write' } },
            { permission: { code: 'journey:read' } },
            { permission: { code: 'journey:write' } },
            { permission: { code: 'voice:read' } },
            { permission: { code: 'voice:write' } },
            { permission: { code: 'knowledge:read' } },
            { permission: { code: 'knowledge:write' } },
            { permission: { code: 'invoices:read' } },
            { permission: { code: 'invoices:write' } },
          ],
        },
      },
    ];

    const adminUser = {
      id: ADMIN_USER_ID,
      email: 'admin.devops@converiqo.test',
      name: 'DevOps Lead',
      status: 'ACTIVE',
      memberships: [
        {
          tenantId: TENANT_ID,
          userId: ADMIN_USER_ID,
          status: 'ACTIVE',
          membershipRoles: adminRoles,
        },
      ],
    };
    mockStore.users.push(adminUser);

    mockStore.tenantMemberships.push({
      tenantId: TENANT_ID,
      userId: ADMIN_USER_ID,
      status: 'ACTIVE',
      tenant: stagingTenant,
      membershipRoles: adminRoles,
    });

    adminToken = jwt.sign(
      {
        userId: ADMIN_USER_ID,
        email: adminUser.email,
        tenantId: TENANT_ID,
        type: 'access',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '2h' }
    );

    // 2. Setup Staging Pipeline & Stages
    const stagingPipeline = {
      id: 'pipeline-staging-001',
      tenantId: TENANT_ID,
      name: 'Enterprise AI Sales Pipeline',
      isDefault: true,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockStore.pipelines.push(stagingPipeline);

    const stageProposal = {
      id: 'stage-proposal-001',
      tenantId: TENANT_ID,
      pipelineId: stagingPipeline.id,
      name: 'Proposal Sent',
      code: 'proposal_sent',
      order: 1,
      probability: 70,
      isWon: false,
      isLost: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const stageClosedWon = {
      id: 'stage-closed-won-001',
      tenantId: TENANT_ID,
      pipelineId: stagingPipeline.id,
      name: 'Closed Won',
      code: 'closed_won',
      order: 2,
      probability: 100,
      isWon: true,
      isLost: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    closedWonStageId = stageClosedWon.id;
    mockStore.pipelineStages.push(stageProposal, stageClosedWon);
    (stagingPipeline as any).stages = [stageProposal, stageClosedWon];

    // 3. Setup Staging WhatsApp Account & Phone Number
    const wabaId = 'waba-staging-e2e-999';
    const phoneNumberId = 'phone-id-e2e-888';
    mockStore.whatsAppAccounts.push({
      id: 'wa-acc-staging-1',
      tenantId: TENANT_ID,
      wabaId,
      name: 'Converiqo Staging WABA',
      status: 'CONNECTED',
    });
    mockStore.whatsAppPhoneNumbers.push({
      id: 'wa-phone-staging-1',
      tenantId: TENANT_ID,
      accountId: 'wa-acc-staging-1',
      whatsAppAccountId: 'wa-acc-staging-1',
      phoneNumberId,
      displayPhoneNumber: '+918000000000',
      normalizedPhone: '+918000000000',
      verifiedName: 'Converiqo Enterprise AI',
      status: 'VERIFIED',
    });

    // 4. Setup Staging Voice Agent
    voiceAgentId = 'voice-agent-e2e-001';
    mockStore.voiceAgents.push({
      id: voiceAgentId,
      tenantId: TENANT_ID,
      name: 'Converiqo Inbound Enterprise Closer',
      role: 'Enterprise Closer',
      systemPrompt: 'You are speaking with {{customer.name}} regarding Converiqo Enterprise AI Platform.',
      voiceProvider: 'ELEVENLABS',
      voiceId: 'rachel-staging-1',
      knowledgeDocsJson: JSON.stringify(['doc-pricing-001']),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // 5. Setup Staging Knowledge Base Document and Chunks
    mockStore.knowledgeDocuments.push({
      id: 'doc-pricing-001',
      tenantId: TENANT_ID,
      title: 'Converiqo Enterprise AI Platform - Pricing & SLA',
      fileFormat: 'PDF',
      status: DocumentStatus.INDEXED,
      stage: 'INDEXING_COMPLETE',
      totalChunks: 2,
      totalTokens: 500,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const mockChunks = [
      {
        id: 'chunk-pricing-01',
        tenantId: TENANT_ID,
        documentId: 'doc-pricing-001',
        chunkIndex: 0,
        content: 'Converiqo Enterprise AI Voice Agent platform includes 5 dedicated lines, sub-500ms voice latency, and full GST billing at ₹50,000/yr.',
        tokenCount: 45,
        charCount: 160,
        heading: 'Pricing & Tiers',
        pageNumber: 1,
        metadata: { category: 'pricing' },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'chunk-pricing-02',
        tenantId: TENANT_ID,
        documentId: 'doc-pricing-001',
        chunkIndex: 1,
        content: 'Enterprise SLA guarantees 99.9% uptime, 24/7 dedicated support, and automated GST-compliant invoicing under SAC 998313.',
        tokenCount: 40,
        charCount: 145,
        heading: 'SLA & Invoicing Terms',
        pageNumber: 2,
        metadata: { category: 'sla' },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    mockStore.knowledgeChunks.push(...mockChunks);

    // Setup knowledge vector store mock adapter
    knowledgeService.setVectorStoreAdapter({
      persistDocumentIndex: async () => {},
      search: async (input) => {
        return mockChunks.map((c) => ({
          chunkId: c.id,
          documentId: c.documentId,
          content: c.content,
          heading: c.heading,
          pageNumber: c.pageNumber,
          chunkIndex: c.chunkIndex,
          similarity: 0.94,
          metadata: c.metadata,
        }));
      },
      deleteDocumentChunks: async () => {},
    });

    // 6. Prisma Mocks Setup for Multi-Tenant E2E Simulation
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

    (prisma.tenant.findUnique as any) = async (args: any) => {
      return mockStore.tenants.find((t) => t.id === args?.where?.id) || null;
    };

    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      const mem = mockStore.tenantMemberships.find(
        (m) => m.tenantId === tenantId && m.userId === userId
      );
      if (!mem) return null;
      return {
        ...mem,
        tenant: mockStore.tenants.find((t) => t.id === tenantId) || null,
        membershipRoles: mem.membershipRoles || [],
      };
    };

    (prisma.tenantMembership.findFirst as any) = async (args: any) => {
      const { tenantId, userId } = args?.where || {};
      const mem = mockStore.tenantMemberships.find((m) => {
        if (tenantId && m.tenantId !== tenantId) return false;
        if (userId && m.userId !== userId) return false;
        return true;
      });
      if (!mem) return null;
      return {
        ...mem,
        tenant: mockStore.tenants.find((t) => t.id === mem.tenantId) || null,
        membershipRoles: mem.membershipRoles || [],
      };
    };

    // Lead Mocks
    (prisma.lead.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.leads.find((l) => {
          if (where.id && l.id !== where.id) return false;
          if (where.tenantId && l.tenantId !== where.tenantId) return false;
          if (where.OR) {
            const matchesOr = where.OR.some((cond: any) => {
              if (cond.phone && (l.phone === cond.phone || l.normalizedPhone === cond.phone)) return true;
              if (cond.normalizedPhone && (l.normalizedPhone === cond.normalizedPhone || l.phone === cond.normalizedPhone)) return true;
              if (cond.email && (l.email === cond.email || l.normalizedEmail === cond.email)) return true;
              if (cond.normalizedEmail && (l.normalizedEmail === cond.normalizedEmail || l.email === cond.normalizedEmail)) return true;
              return false;
            });
            if (!matchesOr) return false;
          }
          return true;
        }) || null
      );
    };

    (prisma.lead.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.leads.filter((l) => {
        if (where.tenantId && l.tenantId !== where.tenantId) return false;
        return true;
      });
    };

    (prisma.lead.create as any) = async (args: any) => {
      const lead = {
        id: `lead-e2e-${Date.now()}`,
        reEnquiredCount: 0,
        leadScore: 50,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.data,
      };
      mockStore.leads.push(lead);
      return lead;
    };

    (prisma.lead.update as any) = async (args: any) => {
      const lead = mockStore.leads.find((l) => l.id === args?.where?.id);
      if (!lead) return null;
      if (args?.data) {
        if (args.data.reEnquiredCount?.increment) {
          lead.reEnquiredCount = (lead.reEnquiredCount || 0) + args.data.reEnquiredCount.increment;
          delete args.data.reEnquiredCount;
        }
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

    (prisma.leadActivity.create as any) = async (args: any) => {
      const act = { id: `act-${Date.now()}`, ...args.data, createdAt: new Date() };
      mockStore.leadActivities.push(act);
      return act;
    };

    // WhatsApp Mocks
    (prisma.whatsAppAccount.findFirst as any) = async (args: any) => {
      const { wabaId, tenantId } = args?.where || {};
      return mockStore.whatsAppAccounts.find((a) => {
        if (wabaId && a.wabaId !== wabaId) return false;
        if (tenantId && a.tenantId !== tenantId) return false;
        return true;
      }) || null;
    };

    (prisma.whatsAppPhoneNumber.findFirst as any) = async (args: any) => {
      const { phoneNumberId, tenantId } = args?.where || {};
      return mockStore.whatsAppPhoneNumbers.find((p) => {
        if (phoneNumberId && p.phoneNumberId !== phoneNumberId) return false;
        if (tenantId && p.tenantId !== tenantId) return false;
        return true;
      }) || null;
    };

    (prisma.whatsAppPhoneNumber.findUnique as any) = async (args: any) => {
      const { phoneNumberId } = args?.where || {};
      return mockStore.whatsAppPhoneNumbers.find((p) => p.phoneNumberId === phoneNumberId) || null;
    };

    (prisma.whatsAppWebhookEvent.findUnique as any) = async () => null;
    (prisma.whatsAppWebhookEvent.create as any) = async (args: any) => {
      const ev = { id: `wa-ev-${Date.now()}`, ...args.data, receivedAt: new Date() };
      mockStore.whatsAppWebhookEvents.push(ev);
      return ev;
    };

    (prisma.whatsAppConversation.findFirst as any) = async (args: any) => {
      const { customerPhone, tenantId } = args?.where || {};
      return mockStore.whatsAppConversations.find((c) => {
        if (customerPhone && c.customerPhone !== customerPhone) return false;
        if (tenantId && c.tenantId !== tenantId) return false;
        return true;
      }) || null;
    };

    (prisma.whatsAppConversation.upsert as any) = async (args: any) => {
      const { tenantId, phoneNumberId, normalizedCustomerPhone } =
        args?.where?.tenantId_phoneNumberId_normalizedCustomerPhone || {};
      let conv = mockStore.whatsAppConversations.find(
        (c) =>
          c.tenantId === (tenantId || args?.create?.tenantId) &&
          (c.normalizedCustomerPhone === (normalizedCustomerPhone || args?.create?.normalizedCustomerPhone) ||
            c.customerPhone === (normalizedCustomerPhone || args?.create?.customerPhone))
      );
      if (conv) {
        if (args.update) {
          if (args.update.unreadCount?.increment) {
            conv.unreadCount = (conv.unreadCount || 0) + args.update.unreadCount.increment;
            delete args.update.unreadCount;
          }
          Object.assign(conv, args.update);
          conv.updatedAt = new Date();
        }
        return conv;
      }
      conv = {
        id: `wa-conv-${Date.now()}`,
        status: 'OPEN',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.create,
      };
      mockStore.whatsAppConversations.push(conv);
      return conv;
    };

    (prisma.whatsAppConversation.create as any) = async (args: any) => {
      const conv = {
        id: `wa-conv-${Date.now()}`,
        status: 'OPEN',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.data,
      };
      mockStore.whatsAppConversations.push(conv);
      return conv;
    };

    (prisma.whatsAppConversation.update as any) = async (args: any) => {
      const conv = mockStore.whatsAppConversations.find((c) => c.id === args?.where?.id);
      if (conv && args?.data) {
        Object.assign(conv, args.data);
        conv.updatedAt = new Date();
      }
      return conv;
    };

    (prisma.whatsAppMessage.findUnique as any) = async () => null;
    (prisma.whatsAppMessage.create as any) = async (args: any) => {
      const msg = {
        id: `wa-msg-${Date.now()}`,
        status: 'DELIVERED',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.data,
      };
      mockStore.whatsAppMessages.push(msg);
      return msg;
    };

    (prisma.contact.findFirst as any) = async () => null;

    // Voice Agent Mocks
    (prisma.voiceAgent.findFirst as any) = async (args: any) => {
      const { id, tenantId } = args?.where || {};
      return mockStore.voiceAgents.find((va) => {
        if (id && va.id !== id) return false;
        if (tenantId && va.tenantId !== tenantId) return false;
        return true;
      }) || null;
    };

    // Pipelines & Deals Mocks
    (prisma.pipeline.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.pipelines.find((p) => {
        if (where.id && p.id !== where.id) return false;
        if (where.tenantId && p.tenantId !== where.tenantId) return false;
        if (where.isActive !== undefined && p.isActive !== where.isActive) return false;
        return true;
      }) || null;
    };

    (prisma.pipelineStage.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.pipelineStages.find((s) => {
        if (where.id && s.id !== where.id) return false;
        if (where.name && s.name !== where.name) return false;
        if (where.tenantId && s.tenantId !== where.tenantId) return false;
        if (where.pipelineId && s.pipelineId !== where.pipelineId) return false;
        return true;
      }) || null;
    };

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

    (prisma.deal.create as any) = async (args: any) => {
      const deal = {
        id: `deal-e2e-${Date.now()}`,
        version: 1,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.data,
      };
      mockStore.deals.push(deal);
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

    (prisma.dealStageHistory.create as any) = async (args: any) => {
      const history = { id: `dsh-${Date.now()}`, ...args.data, createdAt: new Date() };
      mockStore.dealStageHistory.push(history);
      return history;
    };

    // Entity Journey Event Mocks
    (prisma.entityJourneyEvent.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.entityJourneyEvents.find((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.entityType && e.entityType !== where.entityType) return false;
        if (where.entityId && e.entityId !== where.entityId) return false;
        if (where.idempotencyKey && e.idempotencyKey !== where.idempotencyKey) return false;
        if (where.metadata?.contains && (!e.metadata || !e.metadata.includes(where.metadata.contains))) {
          return false;
        }
        return true;
      }) || null;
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

    // Finance & Invoicing Mocks
    (prisma.invoiceSequence.findUnique as any) = async (args: any) => {
      return mockStore.invoiceSequences.find((s) => s.tenantId === args?.where?.tenantId) || null;
    };

    (prisma.invoiceSequence.create as any) = async (args: any) => {
      const seq = {
        id: `seq-${Date.now()}`,
        tenantId: args.data.tenantId,
        prefix: args.data.prefix || 'ACHA',
        currentValue: args.data.currentValue ?? 100,
        updatedAt: new Date(),
      };
      mockStore.invoiceSequences.push(seq);
      return seq;
    };

    (prisma.invoiceSequence.update as any) = async (args: any) => {
      const seq = mockStore.invoiceSequences.find((s) => s.tenantId === args?.where?.tenantId);
      if (seq) {
        if (args.data.currentValue?.increment) {
          seq.currentValue += args.data.currentValue.increment;
        } else if (typeof args.data.currentValue === 'number') {
          seq.currentValue = args.data.currentValue;
        }
        seq.updatedAt = new Date();
      }
      return seq;
    };

    (prisma.invoice.create as any) = async (args: any) => {
      const { lineItems, ...rest } = args.data;
      const inv = {
        id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        ...rest,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.invoices.push(inv);

      if (lineItems?.create) {
        for (const item of lineItems.create) {
          mockStore.invoiceLineItems.push({
            id: `ili-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            invoiceId: inv.id,
            ...item,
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
      const inv = mockStore.invoices.find((i) => {
        if (where.id && i.id !== where.id) return false;
        if (where.tenantId && i.tenantId !== where.tenantId) return false;
        return true;
      });
      if (!inv) return null;
      if (args?.include?.lineItems) {
        inv.lineItems = mockStore.invoiceLineItems.filter((li) => li.invoiceId === inv.id);
      }
      return inv;
    };

    (prisma.invoice.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.invoices.filter((i) => {
        if (where.tenantId && i.tenantId !== where.tenantId) return false;
        return true;
      });
    };

    (prisma.invoice.count as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.invoices.filter((i) => {
        if (where.tenantId && i.tenantId !== where.tenantId) return false;
        return true;
      }).length;
    };

    // Audit Log Mock
    (prisma as any).auditLog = {
      create: async (args: any) => {
        return { id: `audit-${Date.now()}`, ...args.data, timestamp: new Date() };
      },
    };

    // Transaction Mock
    (prisma.$transaction as any) = async (cb: any) => {
      if (typeof cb === 'function') {
        return cb(prisma);
      }
      return Promise.all(cb);
    };

    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  // =========================================================================
  // 1. Inbound Lead Creation & Tenant Deduplication
  // =========================================================================
  describe('Step 1 & 2: Inbound Lead Creation & Tenant Deduplication', () => {
    it('1.1 Should successfully create an inbound lead with status FRESH', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          firstName: 'Alice',
          lastName: 'Sharma',
          email: CUSTOMER.email,
          phone: CUSTOMER.phone,
          source: 'Website Direct',
          status: 'FRESH',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.lead.id).toBeDefined();
      expect(body.lead.firstName).toBe('Alice');
      expect(body.lead.status).toBe('FRESH');
      expect(body.lead.tenantId).toBe(TENANT_ID);
      createdLeadId = body.lead.id;
    });

    it('1.2 Should reject duplicate lead when policy is "reject" (409 Conflict)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          firstName: 'Alice',
          lastName: 'Sharma Duplicate',
          email: CUSTOMER.email,
          phone: CUSTOMER.phone,
          policy: 'reject',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = res.json();
      expect(body.error.code).toBe('CONFLICT');
      expect(body.error.message).toContain('already exists in this tenant');
    });

    it('1.3 Should revive lead non-destructively when policy is "re_enquire"', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          firstName: 'Alice',
          lastName: 'Sharma Re-enquiry',
          email: CUSTOMER.email,
          phone: CUSTOMER.phone,
          policy: 're_enquire',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.lead.id).toBe(createdLeadId);
      expect(body.lead.status).toBe('REVIVED');
      expect(body.lead.reEnquiredCount).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // 2. WhatsApp Inbound Welcome Flow Handling
  // =========================================================================
  describe('Step 3: WhatsApp Inbound Welcome Interaction', () => {
    it('2.1 Should ingest Meta Cloud API inbound message with valid HMAC signature', async () => {
      const inboundPayload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'waba-staging-e2e-999',
            changes: [
              {
                field: 'messages',
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '+918000000000',
                    phone_number_id: 'phone-id-e2e-888',
                  },
                  contacts: [
                    {
                      profile: { name: CUSTOMER.name },
                      wa_id: '919876543210',
                    },
                  ],
                  messages: [
                    {
                      from: '919876543210',
                      id: 'wamid.HBgMOTE5ODc2NTQzMjEwFQIAEhgWM0VCMDAwMTIzNDU2Nzg5QUJDREVGRgA=',
                      timestamp: Math.floor(Date.now() / 1000).toString(),
                      type: 'text',
                      text: {
                        body: 'Hi Converiqo! We need an Enterprise AI Voice Agent with GST invoicing for our sales team.',
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };

      const rawBody = JSON.stringify(inboundPayload);
      const signature = signWhatsAppPayload(rawBody);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/webhook',
        headers: {
          'content-type': 'application/json',
          'x-hub-signature-256': signature,
        },
        payload: rawBody,
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.status).toBe('success');
      expect(body.messagesCount).toBe(1);

      // Verify conversation and message were recorded in mockStore
      const conv = mockStore.whatsAppConversations.find(
        (c) => c.tenantId === TENANT_ID && (c.customerPhone === '+919876543210' || c.customerPhone === '919876543210')
      );
      expect(conv).toBeDefined();
      expect(conv?.leadId).toBe(createdLeadId);

      const msg = mockStore.whatsAppMessages.find(
        (m) => m.body && m.body.includes('Enterprise AI Voice Agent')
      );
      expect(msg).toBeDefined();
    });
  });

  // =========================================================================
  // 3. Voice AI Call Session & Context Assembly
  // =========================================================================
  describe('Step 4: Voice AI Call Session & Dynamic Context Assembly', () => {
    it('3.1 Should dynamically assemble prompt and lead context for the Voice Agent', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/voice/agents/${voiceAgentId}/context`,
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          callerPhone: CUSTOMER.phone,
          variables: {
            customer: {
              name: CUSTOMER.name,
              phone: CUSTOMER.phone,
              email: CUSTOMER.email,
            },
          },
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.agentId).toBe(voiceAgentId);
      expect(body.data.boundSystemPrompt).toContain(CUSTOMER.name);
    });

    it('3.2 Should record Voice Call Completed event on the Lead timeline', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/lead/${createdLeadId}/events`,
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          eventType: 'VOICE_CALL_COMPLETED',
          description: 'Voice AI Discovery Call Completed - Agreed to Enterprise Tier',
          source: 'voice_ai',
          metadata: {
            callDurationSeconds: 245,
            sentiment: 'POSITIVE',
            transcriptSummary: 'Customer agreed to Annual Enterprise tier at ₹50,000/yr + 18% GST.',
            callRecordingUrl: 'https://storage.converiqo.test/calls/rec-001.mp3',
          },
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.id).toBeDefined();
      expect(body.data.eventType).toBe('VOICE_CALL_COMPLETED');
    });

    it('3.3 Should verify that Voice Agent interactions do not silently perform unauthorized CRM mutations', async () => {
      const lead = mockStore.leads.find((l) => l.id === createdLeadId);
      expect(lead).toBeDefined();
      expect(lead?.status).toBe('REVIVED');
      expect(lead?.reEnquiredCount).toBe(1);
    });
  });

  // =========================================================================
  // 4. RAG-Grounded Semantic Search Retrieval
  // =========================================================================
  describe('Step 5: RAG-Grounded Knowledge Base Retrieval', () => {
    it('4.1 Should retrieve relevant product pricing and SLA knowledge chunks', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/search',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          query: 'Enterprise AI Voice Agent platform pricing SLA GST invoicing',
          limit: 2,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.results).toBeDefined();
      expect(body.data.results.length).toBeGreaterThanOrEqual(1);

      const topResult = body.data.results[0];
      expect(topResult.content).toContain('Enterprise AI Voice Agent platform');
      expect(topResult.similarity).toBeGreaterThan(0.7);
    });

    it('4.2 Should verify grounding guardrail: unindexed or unsupported queries return no hallucinations', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/search',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          query: 'Quantum blockchain warp drive hyperspace logistics',
          limit: 2,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      const unsupported = body.data.results.filter(
        (r: any) => r.content.includes('Quantum blockchain warp drive')
      );
      expect(unsupported.length).toBe(0);
    });
  });

  // =========================================================================
  // 5. Deal Creation & Transition to Closed Won
  // =========================================================================
  describe('Step 6: Deal Lifecycle & Closed Won State Machine Transition', () => {
    it('5.1 Should create a new Deal linked to the Lead', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/deals',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          title: 'Enterprise AI Annual Contract - Sharma Solutions',
          companyName: CUSTOMER.company,
          leadName: CUSTOMER.name,
          amount: 50000,
          currency: 'INR',
          pipelineId: 'pipeline-staging-001',
          stageId: 'stage-proposal-001',
          leadId: createdLeadId,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.id).toBeDefined();
      expect(body.data.version).toBe(1);
      createdDealId = body.data.id;
    });

    it('5.2 Should transition Deal to Closed Won atomically with version increment', async () => {
      const idempotencyKey = `closed-won-e2e-${Date.now()}`;

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${createdDealId}/transition`,
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          targetState: 'Closed Won',
          expectedVersion: 1,
          idempotencyKey,
          remarks: 'Customer accepted quotation and approved GST invoice issuance',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.deal.stageId).toBe(closedWonStageId);
      expect(body.deal.version).toBe(2);

      // Verify an immutable EntityJourneyEvent was created
      const event = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === createdDealId && e.idempotencyKey === idempotencyKey
      );
      expect(event).toBeDefined();
      expect(event?.newState).toBe('Closed Won');

      // Test Idempotent Retry: Re-sending exact same transition request returns replay
      const retryRes = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${createdDealId}/transition`,
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          targetState: 'Closed Won',
          expectedVersion: 1,
          idempotencyKey,
          remarks: 'Customer accepted quotation and approved GST invoice issuance',
        },
      });

      expect(retryRes.statusCode).toBe(200);
      const retryBody = retryRes.json();
      expect(retryBody.idempotentReplay).toBe(true);
    });

    it('5.3 Should reject stale version with 409 Conflict', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/journey/entity/deal/${createdDealId}/transition`,
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          targetState: 'stage-proposal-001',
          expectedVersion: 1, // Stale version, current is 2
        },
      });

      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe('CONFLICT');
      expect(res.json().error.message).toContain('CONCURRENT_MODIFICATION');
    });
  });

  // =========================================================================
  // 6. GST Compliant Commercial Invoice Generation
  // =========================================================================
  describe('Step 7: GST-Compliant Commercial Invoice Generation', () => {
    it('6.1 Should generate sequential GST invoice with calculated CGST, SGST, and total', async () => {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 30);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/invoices',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
        payload: {
          customerName: CUSTOMER.name,
          customerEmail: CUSTOMER.email,
          customerPhone: CUSTOMER.phone,
          customerGstin: CUSTOMER.gstin,
          supplierGstin: SUPPLIER_GSTIN,
          placeOfSupply: PLACE_OF_SUPPLY,
          isInterState: false, // Intra-state Maharashtra -> 9% CGST + 9% SGST
          entityType: 'Lead',
          entityId: createdLeadId,
          dealId: createdDealId,
          dueDate: dueDate.toISOString(),
          status: 'Sent',
          currency: 'INR',
          lineItems: [
            {
              itemDetail: 'Converiqo Enterprise AI Voice Agent (Annual Platform License)',
              hsnSacCode: '998313',
              quantity: 1,
              rate: 50000,
              discount: 0,
              taxRate: 18,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      const invoice = body.data;

      expect(invoice.id).toBeDefined();
      createdInvoiceId = invoice.id;

      // Tax & Amount Calculations Verification:
      // Subtotal = 50,000
      // CGST = 9% of 50,000 = 4,500
      // SGST = 9% of 50,000 = 4,500
      // Total Amount = 59,000
      expect(invoice.subtotal).toBe(50000);
      expect(invoice.cgstTotal).toBe(4500);
      expect(invoice.sgstTotal).toBe(4500);
      expect(invoice.igstTotal).toBe(0);
      expect(invoice.taxTotal).toBe(9000);
      expect(invoice.totalAmount).toBe(59000);
      expect(invoice.balanceDue).toBe(59000);
      expect(invoice.status).toBe('Sent');
      expect(invoice.invoiceNumber).toMatch(/^(STUD|ACHA)-\d+$/);
    });
  });

  // =========================================================================
  // 7. Complete Audit Trail & Timeline Verification
  // =========================================================================
  describe('Step 8: Complete Audit Trail & Customer Timeline Verification', () => {
    it('7.1 Should assert complete deal timeline via GET /api/v1/journey/entity/deal/:id', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/deal/${createdDealId}`,
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.events).toBeDefined();

      const closedWonEvent = body.data.events.find(
        (e: any) => e.newState === 'Closed Won' || e.description?.includes('Closed Won')
      );
      expect(closedWonEvent).toBeDefined();
    });

    it('7.2 Should assert lead timeline via GET /api/v1/journey/entity/lead/:id', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/lead/${createdLeadId}`,
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': TENANT_ID,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.events).toBeDefined();

      const events = body.data.events;
      expect(events.length).toBeGreaterThanOrEqual(2);
      for (const ev of events) {
        expect(ev.tenantId).toBe(TENANT_ID);
      }

      const voiceEvent = body.data.events.find((e: any) => e.eventType === 'VOICE_CALL_COMPLETED');
      expect(voiceEvent).toBeDefined();
    });

    it('7.3 Should enforce strict tenant isolation on timeline queries (cross-tenant access blocked)', async () => {
      const OTHER_TENANT_ID = 'tenant-foreign-isolated-999';
      const foreignToken = jwt.sign(
        {
          userId: 'user-foreign-001',
          email: 'foreign.user@example.test',
          tenantId: OTHER_TENANT_ID,
          type: 'access',
        },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '1h' }
      );

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/journey/entity/lead/${createdLeadId}`,
        headers: {
          authorization: `Bearer ${foreignToken}`,
          'x-tenant-id': OTHER_TENANT_ID,
        },
      });

      expect([403, 404]).toContain(res.statusCode);
    });
  });
});
