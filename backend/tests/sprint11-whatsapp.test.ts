import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import jwt from 'jsonwebtoken';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { createInitialMockData, MockDataStore } from './mockDb';
import { whatsAppTemplateService } from '../src/modules/whatsapp/whatsapp-template.service';
import { whatsAppCampaignService, META_RATE_CARD_INR } from '../src/modules/whatsapp/whatsapp-campaign.service';
import { whatsAppFlowService } from '../src/modules/whatsapp/whatsapp-flow.service';

describe('Sprint 11: WhatsApp Templates, Campaigns & Flows Foundation', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let adminTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Setup Base & Auth Mocks
    (prisma.$transaction as any) = async (opsOrFn: any) => {
      if (typeof opsOrFn === 'function') {
        return opsOrFn(prisma);
      }
      return Promise.all(opsOrFn);
    };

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

    (prisma.contact.findMany as any) = async ({ where }: any) => {
      return mockStore.contacts.filter((c) => {
        if (where?.tenantId && c.tenantId !== where.tenantId) return false;
        if (where?.normalizedPhone?.in && !where.normalizedPhone.in.includes(c.normalizedPhone)) {
          return false;
        }
        return true;
      });
    };

    (prisma.lead.findMany as any) = async ({ where }: any) => {
      return mockStore.leads.filter((l) => {
        if (where?.tenantId && l.tenantId !== where.tenantId) return false;
        if (where?.normalizedPhone?.in && !where.normalizedPhone.in.includes(l.normalizedPhone)) {
          return false;
        }
        return true;
      });
    };

    // 2. Setup Mock Prisma implementations for Sprint 11 models
    (prisma.whatsAppTemplate.create as any) = async ({ data }: any) => {
      const record = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.whatsAppTemplates.push(record);
      return record;
    };

    (prisma.whatsAppTemplate.findFirst as any) = async ({ where, include }: any) => {
      const found = mockStore.whatsAppTemplates.find((t) => {
        if (where.id && t.id !== where.id) return false;
        if (where.tenantId && t.tenantId !== where.tenantId) return false;
        if (where.name && t.name !== where.name) return false;
        if (where.language && t.language !== where.language) return false;
        return true;
      });
      if (!found) return null;
      if (include?.campaigns) {
        return {
          ...found,
          campaigns: mockStore.whatsAppCampaigns.filter((c) => c.templateId === found.id),
        };
      }
      return found;
    };

    (prisma.whatsAppTemplate.count as any) = async ({ where }: any) => {
      return mockStore.whatsAppTemplates.filter((t) => {
        if (where.tenantId && t.tenantId !== where.tenantId) return false;
        if (where.category && t.category !== where.category) return false;
        if (where.status && t.status !== where.status) return false;
        return true;
      }).length;
    };

    (prisma.whatsAppTemplate.findMany as any) = async ({ where, skip = 0, take = 20 }: any) => {
      const list = mockStore.whatsAppTemplates.filter((t) => {
        if (where.tenantId && t.tenantId !== where.tenantId) return false;
        if (where.category && t.category !== where.category) return false;
        if (where.status && t.status !== where.status) return false;
        return true;
      });
      return list.slice(skip, skip + take);
    };

    (prisma.whatsAppTemplate.update as any) = async ({ where, data }: any) => {
      const idx = mockStore.whatsAppTemplates.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Template not found');
      mockStore.whatsAppTemplates[idx] = {
        ...mockStore.whatsAppTemplates[idx],
        ...data,
        updatedAt: new Date(),
      };
      return mockStore.whatsAppTemplates[idx];
    };

    (prisma.whatsAppTemplate.delete as any) = async ({ where }: any) => {
      const idx = mockStore.whatsAppTemplates.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Template not found');
      const deleted = mockStore.whatsAppTemplates.splice(idx, 1)[0];
      return deleted;
    };

    // Campaigns Mock
    (prisma.whatsAppCampaign.create as any) = async ({ data, include }: any) => {
      const record = {
        id: `cmp-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        totalRecipients: 0,
        validRecipients: 0,
        duplicateRecipients: 0,
        invalidRecipients: 0,
        suppressedRecipients: 0,
        estimatedCostInr: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.whatsAppCampaigns.push(record);
      if (include?.template) {
        const tpl = mockStore.whatsAppTemplates.find((t) => t.id === record.templateId);
        return { ...record, template: tpl };
      }
      return record;
    };

    (prisma.whatsAppCampaign.findFirst as any) = async ({ where, include }: any) => {
      const found = mockStore.whatsAppCampaigns.find((c) => {
        if (where.id && c.id !== where.id) return false;
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        return true;
      });
      if (!found) return null;
      let res = { ...found };
      if (include?.template) {
        res.template = mockStore.whatsAppTemplates.find((t) => t.id === found.templateId);
      }
      if (include?.recipients) {
        res.recipients = mockStore.whatsAppCampaignRecipients.filter(
          (r) => r.campaignId === found.id
        );
      }
      return res;
    };

    (prisma.whatsAppCampaign.count as any) = async ({ where }: any) => {
      return mockStore.whatsAppCampaigns.filter((c) => {
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        if (where.status && c.status !== where.status) return false;
        return true;
      }).length;
    };

    (prisma.whatsAppCampaign.findMany as any) = async ({ where, skip = 0, take = 20 }: any) => {
      const list = mockStore.whatsAppCampaigns.filter((c) => {
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        if (where.status && c.status !== where.status) return false;
        return true;
      });
      return list.slice(skip, skip + take).map((c) => ({
        ...c,
        template: mockStore.whatsAppTemplates.find((t) => t.id === c.templateId),
      }));
    };

    (prisma.whatsAppCampaign.update as any) = async ({ where, data }: any) => {
      const idx = mockStore.whatsAppCampaigns.findIndex((c) => c.id === where.id);
      if (idx === -1) throw new Error('Campaign not found');
      mockStore.whatsAppCampaigns[idx] = {
        ...mockStore.whatsAppCampaigns[idx],
        ...data,
        updatedAt: new Date(),
      };
      return mockStore.whatsAppCampaigns[idx];
    };

    // Campaign Recipients Mock
    (prisma.whatsAppCampaignRecipient.deleteMany as any) = async ({ where }: any) => {
      const initialLen = mockStore.whatsAppCampaignRecipients.length;
      mockStore.whatsAppCampaignRecipients = mockStore.whatsAppCampaignRecipients.filter((r) => {
        if (where.campaignId && r.campaignId === where.campaignId) return false;
        return true;
      });
      return { count: initialLen - mockStore.whatsAppCampaignRecipients.length };
    };

    (prisma.whatsAppCampaignRecipient.createMany as any) = async ({ data }: any) => {
      const created = data.map((d: any) => ({
        id: `rec-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        ...d,
      }));
      mockStore.whatsAppCampaignRecipients.push(...created);
      return { count: created.length };
    };

    (prisma.whatsAppCampaignRecipient.findMany as any) = async ({ where }: any) => {
      return mockStore.whatsAppCampaignRecipients.filter((r) => {
        if (where?.tenantId && r.tenantId !== where.tenantId) return false;
        if (where?.campaignId && r.campaignId !== where.campaignId) return false;
        if (where?.status?.not && r.status === where.status.not) return false;
        if (where?.status && typeof where.status === 'string' && r.status !== where.status) return false;
        return true;
      });
    };

    (prisma.whatsAppCampaignRecipient.updateMany as any) = async ({ where, data }: any) => {
      let count = 0;
      mockStore.whatsAppCampaignRecipients.forEach((r) => {
        if (where?.id?.in && where.id.in.includes(r.id)) {
          Object.assign(r, data);
          count++;
        }
      });
      return { count };
    };

    // Suppression Mock
    (prisma.whatsAppSuppression.findMany as any) = async ({ where }: any) => {
      return mockStore.whatsAppSuppressions.filter((s) => {
        if (where.tenantId && s.tenantId !== where.tenantId) return false;
        if (where.normalizedPhone?.in && !where.normalizedPhone.in.includes(s.normalizedPhone)) {
          return false;
        }
        return true;
      });
    };

    (prisma.whatsAppSuppression.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.whatsAppSuppressions.find(
          (s) => s.tenantId === where.tenantId && s.normalizedPhone === where.normalizedPhone
        ) || null
      );
    };

    (prisma.whatsAppSuppression.upsert as any) = async ({ where, create, update }: any) => {
      const { tenantId, normalizedPhone } = where.tenantId_normalizedPhone;
      let found = mockStore.whatsAppSuppressions.find(
        (s) => s.tenantId === tenantId && s.normalizedPhone === normalizedPhone
      );
      if (found) {
        Object.assign(found, update);
        return found;
      }
      const record = {
        id: `sup-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        ...create,
      };
      mockStore.whatsAppSuppressions.push(record);
      return record;
    };

    (prisma.whatsAppSuppression.delete as any) = async ({ where }: any) => {
      const idx = mockStore.whatsAppSuppressions.findIndex((s) => s.id === where.id);
      if (idx !== -1) {
        return mockStore.whatsAppSuppressions.splice(idx, 1)[0];
      }
      return null;
    };

    (prisma.whatsAppSuppression.count as any) = async ({ where }: any) => {
      return mockStore.whatsAppSuppressions.filter((s) => s.tenantId === where.tenantId).length;
    };

    // Flows Mock
    (prisma.whatsAppFlow.create as any) = async ({ data }: any) => {
      const record = {
        id: `flow-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.whatsAppFlows.push(record);
      return record;
    };

    (prisma.whatsAppFlow.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.whatsAppFlows.find((f) => {
          if (where.id && f.id !== where.id) return false;
          if (where.tenantId && f.tenantId !== where.tenantId) return false;
          if (where.name && f.name !== where.name) return false;
          return true;
        }) || null
      );
    };

    (prisma.whatsAppFlow.count as any) = async ({ where }: any) => {
      return mockStore.whatsAppFlows.filter((f) => f.tenantId === where.tenantId).length;
    };

    (prisma.whatsAppFlow.findMany as any) = async ({ where, skip = 0, take = 20 }: any) => {
      return mockStore.whatsAppFlows
        .filter((f) => f.tenantId === where.tenantId)
        .slice(skip, skip + take);
    };

    // Setup JWT tokens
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

    app = await buildApp();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // =========================================================================
  // 1. WhatsApp Template Drafts (TSK-WA-03)
  // =========================================================================

  describe('1. WhatsApp Templates Management', () => {
    it('creates a valid template draft with sequential variables {{1}} and {{2}}', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/templates',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'seasonal_discount_offer',
          category: 'MARKETING',
          language: 'en_US',
          headerType: 'TEXT',
          headerText: 'Exclusive Seasonal Offer',
          bodyText: 'Hello {{1}}, enjoy a special {{2}}% discount on your next order with Converiqo!',
          footerText: 'Reply STOP to unsubscribe',
          buttons: [
            { type: 'QUICK_REPLY', text: 'Claim Offer' },
            { type: 'URL', text: 'Visit Website', url: 'https://converiqo.com/deals' },
          ],
          variableSamples: {
            '1': 'Priya',
            '2': '25',
          },
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.name).toBe('seasonal_discount_offer');
      expect(body.status).toBe('DRAFT');
      expect(body.category).toBe('MARKETING');
      expect(body.tenantId).toBe(TENANT_A);
      expect(body.buttons).toHaveLength(2);
    });

    it('rejects non-sequential variable numbering in body text (e.g. {{1}}, {{3}})', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/templates',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'invalid_gap_variables',
          category: 'MARKETING',
          bodyText: 'Hello {{1}}, your order ID {{3}} is ready!',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(JSON.stringify(body)).toContain('Body variables must be sequential starting from {{1}}');
    });

    it('rejects variables inside footer text', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/templates',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'invalid_footer_variable',
          category: 'UTILITY',
          bodyText: 'Your account balance is updated.',
          footerText: 'Account ID: {{1}}',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(JSON.stringify(body)).toContain('Footer text cannot contain variables');
    });

    it('rejects uppercase or special characters in template name', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/templates',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'Invalid-Name-With-Uppercase!',
          category: 'MARKETING',
          bodyText: 'Sample valid body text.',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(JSON.stringify(body)).toContain('Template name must contain only lowercase alphanumeric characters and underscores');
    });

    it('rejects duplicate template name within the same tenant and language', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/templates',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'seasonal_discount_offer',
          category: 'MARKETING',
          language: 'en_US',
          bodyText: 'Duplicate template with same name and language',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = res.json();
      expect(body.error.message).toContain('already exists in this tenant');
    });

    it('lists templates with pagination and category filtering', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/whatsapp/templates?category=MARKETING&limit=10',
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.templates).toBeInstanceOf(Array);
      expect(body.templates.length).toBeGreaterThan(0);
      expect(body.templates[0].category).toBe('MARKETING');
    });

    it('enforces tenant isolation: Tenant B cannot access Tenant A template', async () => {
      const templateA = mockStore.whatsAppTemplates.find((t) => t.tenantId === TENANT_A);
      expect(templateA).toBeDefined();

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/templates/${templateA.id}`,
        headers: { authorization: `Bearer ${adminTokenB}` },
      });

      expect(res.statusCode).toBe(404);
    });

    it('fails closed when submitting template to Meta (503 Credential Vault absent)', async () => {
      const templateA = mockStore.whatsAppTemplates.find((t) => t.tenantId === TENANT_A);
      expect(templateA).toBeDefined();

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/templates/${templateA.id}/submit`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(503);
      const body = res.json();
      expect(body.error.code).toBe('PROVIDER_DEPENDENCY_UNAVAILABLE');
      expect(body.error.message).toContain('Shared Credential Vault (TSK-AI-11) is required');
      expect(body.error.details.missingDependency).toBe('SHARED_CREDENTIAL_VAULT');
    });

    it('fails closed when syncing templates from Meta (503 Credential Vault absent)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/templates/sync',
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(503);
      const body = res.json();
      expect(body.error.code).toBe('PROVIDER_DEPENDENCY_UNAVAILABLE');
    });
  });

  // =========================================================================
  // 2. Broadcast Campaigns & Audience Validation (TSK-WA-04, TSK-WA-05)
  // =========================================================================

  describe('2. Broadcast Campaigns & Audience Validation', () => {
    let createdCampaignId: string;
    let templateId: string;

    beforeAll(() => {
      const template = mockStore.whatsAppTemplates.find((t) => t.tenantId === TENANT_A);
      templateId = template.id;
    });

    it('creates a campaign draft linked to an existing template', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/campaigns',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'Diwali Festive Blast 2026',
          templateId,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.name).toBe('Diwali Festive Blast 2026');
      expect(body.status).toBe('DRAFT');
      expect(body.tenantId).toBe(TENANT_A);
      expect(body.template.id).toBe(templateId);
      createdCampaignId = body.id;
    });

    it('validates audience with duplicate detection, suppression, consent check, and cost preview', async () => {
      // 1. Add one phone to tenant suppression list first
      mockStore.whatsAppSuppressions.push({
        id: 'sup-test-1',
        tenantId: TENANT_A,
        normalizedPhone: '+919999900003',
        reason: 'OPT_OUT',
        createdAt: new Date(),
      });

      // 2. Add CRM Contact to verify correlation
      mockStore.contacts.push({
        id: 'contact-crm-test-1',
        tenantId: TENANT_A,
        name: 'Aarav Sharma',
        normalizedPhone: '+919999900001',
      });

      const audiencePayload = {
        recipients: [
          // 1. Valid recipient with explicit verifiable consent
          {
            rawPhone: '9999900001',
            customerName: 'Aarav Sharma',
            hasMarketingConsent: true,
            consentEvidence: {
              purpose: 'MARKETING',
              source: 'WEB_FORM',
              optInAt: '2026-11-20T10:00:00.000Z',
            },
            variables: { '1': 'Aarav', '2': '30' },
          },
          // 2. Duplicate in batch (same phone as #1)
          {
            rawPhone: '+919999900001',
            customerName: 'Aarav Sharma Duplicate',
            hasMarketingConsent: true,
            consentEvidence: {
              purpose: 'MARKETING',
              source: 'WEB_FORM',
              optInAt: '2026-11-20T10:00:00.000Z',
            },
          },
          // 3. Invalid phone format (< 10 digits)
          {
            rawPhone: '12345',
            customerName: 'Bad Number',
            hasMarketingConsent: true,
          },
          // 4. Suppressed recipient (on tenant opt-out list)
          {
            rawPhone: '+919999900003',
            customerName: 'Opted Out User',
            hasMarketingConsent: true,
            consentEvidence: {
              purpose: 'MARKETING',
              source: 'WEB_FORM',
              optInAt: '2026-11-20T10:00:00.000Z',
            },
          },
          // 5. Marketing template missing verifiable marketing consent
          {
            rawPhone: '9999900005',
            customerName: 'No Consent User',
            hasMarketingConsent: false,
          },
          // 6. Another valid recipient with explicit verifiable consent
          {
            rawPhone: '9999900006',
            customerName: 'Diya Patel',
            hasMarketingConsent: true,
            consentEvidence: {
              purpose: 'MARKETING',
              source: 'CHECKOUT',
              optInAt: '2026-11-20T10:00:00.000Z',
            },
            variables: { '1': 'Diya', '2': '20' },
          },
        ],
      };

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: audiencePayload,
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();

      expect(body.campaignId).toBe(createdCampaignId);
      expect(body.status).toBe('VALIDATED');
      expect(body.totalRecipients).toBe(6);
      expect(body.validRecipients).toBe(2); // #1 and #6
      expect(body.duplicateRecipients).toBe(1); // #2
      expect(body.invalidRecipients).toBe(1); // #3
      expect(body.suppressedRecipients).toBe(2); // #4 (opted out) + #5 (no consent)

      // Cost estimation preview with non-binding disclaimer
      expect(body.ratePerRecipientInr).toBe(META_RATE_CARD_INR.MARKETING);
      expect(body.estimatedCostInr).toBe(1.76);
      expect(body.isEstimated).toBe(true);
      expect(body.pricingDisclaimer).toContain('Non-binding estimated preview');

      // Verify recipient records in mockStore
      const recipients = mockStore.whatsAppCampaignRecipients.filter(
        (r) => r.campaignId === createdCampaignId
      );
      expect(recipients).toHaveLength(6);

      // Check CRM Contact correlation on #1
      const rec1 = recipients.find((r) => r.normalizedPhone === '+919999900001' && r.status === 'VALID');
      expect(rec1?.contactId).toBe('contact-crm-test-1');

      // Check wallet was NOT debited
      const tenantWallet = mockStore.tenantWallets.find((w) => w.tenantId === TENANT_A);
      expect(tenantWallet?.availableBalanceInr).toBe(10000.0); // Completely untouched
    });

    it('fails closed when dispatching campaign (503 BullMQ / Redis absent)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/dispatch`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(503);
      const body = res.json();
      expect(body.error.code).toBe('DISPATCH_QUEUE_UNAVAILABLE');
      expect(body.error.message).toContain('BullMQ/Redis durable queue and rate-limiting infrastructure are not configured');
      expect(body.error.details.missingDependency).toBe('BULLMQ_REDIS_QUEUE');

      // Verify wallet balance is still untouched
      const tenantWallet = mockStore.tenantWallets.find((w) => w.tenantId === TENANT_A);
      expect(tenantWallet?.availableBalanceInr).toBe(10000.0);
    });

    it('enforces tenant isolation: Tenant B cannot validate or view Tenant A campaign', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}`,
        headers: { authorization: `Bearer ${adminTokenB}` },
      });

      expect(res.statusCode).toBe(404);
    });

    it('parses audience CSV with variable mappings and validates audience via POST /validate-audience-csv', async () => {
      const csvContent = [
        'mobile,customer_name,consent,source,consent_date,{{1}},var2',
        '+919876543210,Rohan Mehta,yes,WEB_FORM,2026-11-20T10:00:00Z,Rohan,50',
        '9876543211,Pooja Verma,true,CHECKOUT,2026-11-20T10:00:00Z,Pooja,25',
        '1234,Invalid User,yes,WEB_FORM,2026-11-20T10:00:00Z,X,0',
        '+919999900003,Suppressed User,yes,WEB_FORM,2026-11-20T10:00:00Z,S,0',
        '+919876543210,Rohan Duplicate,yes,WEB_FORM,2026-11-20T10:00:00Z,Rohan,50',
      ].join('\r\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.status).toBe('VALIDATED');
      expect(body.totalRecipients).toBe(5);
      expect(body.validRecipients).toBe(2);
      expect(body.duplicateRecipients).toBe(1);
      expect(body.invalidRecipients).toBe(1);
      expect(body.suppressedRecipients).toBe(1);
      expect(body.estimatedCostInr).toBe(1.76);
      expect(body.isEstimated).toBe(true);
      expect(body.pricingDisclaimer).toContain('Non-binding estimated preview');
    });

    it('rejects marketing recipient when CSV only supplies boolean consent without verifiable source and timestamp (fails closed)', async () => {
      const csvContent = [
        'mobile,customer_name,consent',
        '+919876543222,Unverified Consent User,true',
      ].join('\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.validRecipients).toBe(0);
      expect(body.suppressedRecipients).toBe(1);

      const recipient = mockStore.whatsAppCampaignRecipients.find(
        (r) => r.campaignId === createdCampaignId && r.normalizedPhone === '+919876543222'
      );
      expect(recipient?.status).toBe('SUPPRESSED_NO_CONSENT');
      expect(recipient?.validationError).toContain('CSV boolean alone is insufficient');
    });

    it('rejects marketing recipient when consent purpose is UTILITY only', async () => {
      const csvContent = [
        'mobile,customer_name,consent,source,purpose,consent_date',
        '+919876543223,Utility Only User,true,WEB_FORM,UTILITY,2026-11-20T10:00:00Z',
      ].join('\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.validRecipients).toBe(0);
      expect(body.suppressedRecipients).toBe(1);

      const recipient = mockStore.whatsAppCampaignRecipients.find(
        (r) => r.campaignId === createdCampaignId && r.normalizedPhone === '+919876543223'
      );
      expect(recipient?.status).toBe('SUPPRESSED_NO_CONSENT');
      expect(recipient?.validationError).toContain('does not authorize MARKETING');
    });

    it('rejects marketing recipient when consent is marked revoked or withdrawn', async () => {
      const csvContent = [
        'mobile,customer_name,consent,source,purpose,consent_date,withdrawn',
        '+919876543224,Revoked User,true,WEB_FORM,MARKETING,2026-11-20T10:00:00Z,true',
      ].join('\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.validRecipients).toBe(0);
      expect(body.suppressedRecipients).toBe(1);

      const recipient = mockStore.whatsAppCampaignRecipients.find(
        (r) => r.campaignId === createdCampaignId && r.normalizedPhone === '+919876543224'
      );
      expect(recipient?.status).toBe('SUPPRESSED_NO_CONSENT');
      expect(recipient?.validationError).toContain('revoked or withdrawn');
    });

    it('proves active 24h customer service window does NOT grant marketing campaign permission', async () => {
      mockStore.whatsAppConversations.push({
        id: 'conv-support-active-1',
        tenantId: TENANT_A,
        accountId: 'acc-1',
        phoneNumberId: 'phone-1',
        customerPhone: '+919876543225',
        normalizedCustomerPhone: '+919876543225',
        unreadCount: 0,
        status: 'OPEN',
        lastInboundAt: new Date(),
        serviceWindowExpiresAt: new Date(Date.now() + 20 * 3600 * 1000), // 20 hours remaining in window
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          recipients: [
            {
              rawPhone: '+919876543225',
              customerName: 'Support Window User',
              hasMarketingConsent: false,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.validRecipients).toBe(0);
      expect(body.suppressedRecipients).toBe(1);
    });

    it('proves suppression persists across repeated CSV imports and cannot be overridden by consent claims', async () => {
      mockStore.whatsAppSuppressions.push({
        id: 'sup-persistent-1',
        tenantId: TENANT_A,
        normalizedPhone: '+919999900088',
        reason: 'OPT_OUT',
        createdAt: new Date(),
      });

      const csvContent = [
        'mobile,name,consent,source,purpose,consent_date',
        '+919999900088,Opted Out Reimport,true,WEB_FORM,MARKETING,2026-11-20T10:00:00Z',
      ].join('\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.validRecipients).toBe(0);
      expect(body.suppressedRecipients).toBe(1);

      const recipient = mockStore.whatsAppCampaignRecipients.find(
        (r) => r.campaignId === createdCampaignId && r.normalizedPhone === '+919999900088'
      );
      expect(recipient?.status).toBe('OPTED_OUT');
      expect(recipient?.validationError).toContain('suppression list');

      const stillSuppressed = mockStore.whatsAppSuppressions.find(
        (s) => s.tenantId === TENANT_A && s.normalizedPhone === '+919999900088'
      );
      expect(stillSuppressed).toBeDefined();
    });

    it('rechecks suppression before dispatch and catches recipients who opted out after validation', async () => {
      const resVal = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          recipients: [
            {
              rawPhone: '+919876543290',
              customerName: 'Opted Out Later User',
              hasMarketingConsent: true,
              consentEvidence: {
                purpose: 'MARKETING',
                source: 'WEB_FORM',
                optInAt: '2026-11-20T10:00:00Z',
              },
            },
          ],
        },
      });
      expect(resVal.statusCode).toBe(200);
      expect(resVal.json().validRecipients).toBe(1);

      mockStore.whatsAppSuppressions.push({
        id: 'sup-dispatch-catch-1',
        tenantId: TENANT_A,
        normalizedPhone: '+919876543290',
        reason: 'USER_UNSUBSCRIBE',
        createdAt: new Date(),
      });

      const resDisp = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/dispatch`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(resDisp.statusCode).toBe(503);

      const rec = mockStore.whatsAppCampaignRecipients.find(
        (r) => r.campaignId === createdCampaignId && r.normalizedPhone === '+919876543290'
      );
      expect(rec?.status).toBe('OPTED_OUT');
      expect(rec?.validationError).toContain('added to suppression list prior to dispatch');
    });

    it('handles valid quoted fields with commas, newlines, and escaped quotes adhering to RFC-4180', async () => {
      const csvContent = [
        'phone,customer_name,consent,source,consent_date',
        '"+919876543233","Company, Inc. ""VIP"" Customer",true,CONTRACT,2026-11-20T10:00:00Z',
      ].join('\r\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.validRecipients).toBe(1);
      const rec = mockStore.whatsAppCampaignRecipients.find(
        (r) => r.campaignId === createdCampaignId && r.normalizedPhone === '+919876543233'
      );
      expect(rec?.customerName).toBe('Company, Inc. "VIP" Customer');
    });

    it('rejects CSV exceeding 5MB size limit (400 Bad Request)', async () => {
      const largeContent = 'a'.repeat(5 * 1024 * 1024 + 10);
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent: largeContent },
      });

      expect(res.statusCode).toBe(400);
      expect(JSON.stringify(res.json())).toContain('exceeds maximum allowed size of 5MB');
    });

    it('rejects CSV with unterminated quoted field (400 Bad Request)', async () => {
      const malformedCsv = 'phone,name\n"+919876543200,Unterminated User';
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent: malformedCsv },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('Unterminated quote in CSV content');
    });

    it('rejects CSV with cell exceeding 1000 characters (400 Bad Request)', async () => {
      const giantCell = 'x'.repeat(1005);
      const longCellCsv = `phone,name\n+919876543201,${giantCell}`;
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent: longCellCsv },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('Field exceeds maximum allowed length of 1000 characters');
    });

    it('rejects CSV exceeding 50 columns limit (400 Bad Request)', async () => {
      const fiftyFiveHeaders = Array.from({ length: 55 }, (_, i) => `col_${i}`).join(',');
      const fiftyFiveRow = Array.from({ length: 55 }, (_, i) => `val_${i}`).join(',');
      const wideCsv = `${fiftyFiveHeaders}\n${fiftyFiveRow}`;

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent: wideCsv },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('Exceeded maximum allowed columns (50)');
    });

    it('rejects CSV with missing phone/mobile column header (400 Bad Request)', async () => {
      const badCsv = ['name,email,city', 'Alice,alice@example.com,Mumbai'].join('\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent: badCsv },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(body.error.message).toContain('phone');
    });

    it('rejects CSV exceeding maxRows limit (400 Bad Request)', async () => {
      const csvWithRows = [
        'phone,name',
        '+919999900010,User 1',
        '+919999900011,User 2',
        '+919999900012,User 3',
      ].join('\n');

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/validate-audience-csv`,
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: { csvContent: csvWithRows, maxRows: 2 },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(body.error.message).toContain('exceeds maximum limit');
    });

    it('exports rejected recipients CSV and neutralizes formula injection (=, +, -, @, \\t, \\r, \\n, |)', async () => {
      mockStore.whatsAppCampaignRecipients.push(
        {
          id: 'rec-vuln-1',
          tenantId: TENANT_A,
          campaignId: createdCampaignId,
          rawPhone: '=cmd|\'/C calc\'!A0',
          normalizedPhone: null,
          customerName: '@SUM(1+1)',
          status: 'INVALID_PHONE',
          validationError: '-formula_error',
          hasMarketingConsent: false,
          variablesJson: null,
          createdAt: new Date(),
        },
        {
          id: 'rec-vuln-2',
          tenantId: TENANT_A,
          campaignId: createdCampaignId,
          rawPhone: '+919999999999',
          normalizedPhone: '+919999999999',
          customerName: '\tTabbedName',
          status: 'OPTED_OUT',
          validationError: 'User opted out',
          hasMarketingConsent: false,
          variablesJson: null,
          createdAt: new Date(),
        },
        {
          id: 'rec-vuln-3',
          tenantId: TENANT_A,
          campaignId: createdCampaignId,
          rawPhone: '  =spaces_evasion',
          normalizedPhone: null,
          customerName: '|pipe_command',
          status: 'INVALID_PHONE',
          validationError: 'Invalid',
          hasMarketingConsent: false,
          variablesJson: null,
          createdAt: new Date(),
        }
      );

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/rejected-recipients/export`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain(
        `attachment; filename="campaign_${createdCampaignId}_rejected_recipients.csv"`
      );

      const csvOutput = res.payload;
      expect(csvOutput).toContain('Phone,Customer Name,Status,Rejection Reason,Marketing Consent');
      expect(csvOutput).toContain('\'=cmd|\'/C calc\'!A0');
      expect(csvOutput).toContain('\'@SUM(1+1)');
      expect(csvOutput).toContain('\'-formula_error');
      expect(csvOutput).toContain('\'\tTabbedName');
      expect(csvOutput).toContain('\'+919999999999');
      expect(csvOutput).toContain('\'  =spaces_evasion');
      expect(csvOutput).toContain('\'|pipe_command');
    });

    it('enforces tenant isolation on rejected recipients export (Tenant B cannot export Tenant A)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/whatsapp/campaigns/${createdCampaignId}/rejected-recipients/export`,
        headers: { authorization: `Bearer ${adminTokenB}` },
      });

      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // 3. Interactive WhatsApp Flows (TSK-WA-06)
  // =========================================================================

  describe('3. WhatsApp Flows', () => {
    let createdFlowId: string;

    it('creates a valid Flow draft with Flow JSON v3.0 syntax', async () => {
      const flowPayload = {
        name: 'lead_qualification_survey',
        categories: 'LEAD_GENERATION',
        dataApiVersion: '3.0',
        flowJson: {
          version: '3.0',
          screens: [
            {
              id: 'SCREEN_WELCOME',
              title: 'Welcome to Converiqo',
              layout: {
                type: 'SingleColumnLayout',
                children: [
                  {
                    type: 'TextHeading',
                    text: 'Tell us about your business',
                  },
                  {
                    type: 'TextInput',
                    name: 'company_name',
                    label: 'Company Name',
                    required: true,
                  },
                  {
                    type: 'Dropdown',
                    name: 'team_size',
                    label: 'Team Size',
                    required: true,
                  },
                  {
                    type: 'Footer',
                    label: 'Next',
                  },
                ],
              },
            },
          ],
        },
      };

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/flows',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: flowPayload,
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.name).toBe('lead_qualification_survey');
      expect(body.status).toBe('DRAFT');
      expect(body.tenantId).toBe(TENANT_A);
      expect(body.screens).toHaveLength(1);
      expect(body.screens[0].id).toBe('SCREEN_WELCOME');
      createdFlowId = body.id;
    });

    it('rejects Flow JSON with empty screens array', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/flows',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'invalid_empty_flow',
          flowJson: {
            version: '3.0',
            screens: [],
          },
        },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(JSON.stringify(body)).toContain('Flow JSON must include at least one screen');
    });

    it('rejects Flow JSON with unsupported component type', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/flows',
        headers: { authorization: `Bearer ${adminTokenA}` },
        payload: {
          name: 'unsupported_component_flow',
          flowJson: {
            version: '3.0',
            screens: [
              {
                id: 'SCREEN_1',
                title: 'Screen 1',
                layout: {
                  type: 'SingleColumnLayout',
                  children: [
                    {
                      type: 'InvalidHtmlIframeComponent',
                    },
                  ],
                },
              },
            ],
          },
        },
      });

      expect(res.statusCode).toBe(400);
      const body = res.json();
      expect(JSON.stringify(body)).toContain('Unsupported or invalid component type');
    });

    it('fails closed when publishing Flow to Meta (503 Credential Vault absent)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/whatsapp/flows/${createdFlowId}/publish`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(503);
      const body = res.json();
      expect(body.error.code).toBe('PROVIDER_DEPENDENCY_UNAVAILABLE');
      expect(body.error.message).toContain('Shared Credential Vault (TSK-AI-11) is required');
    });

    it('fails closed when syncing Flows from Meta (503 Credential Vault absent)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/flows/sync',
        headers: { authorization: `Bearer ${adminTokenA}` },
      });

      expect(res.statusCode).toBe(503);
      const body = res.json();
      expect(body.error.code).toBe('PROVIDER_DEPENDENCY_UNAVAILABLE');
    });
  });

  // =========================================================================
  // 4. RBAC & Security Boundary Tests
  // =========================================================================

  describe('4. RBAC & Security Boundaries', () => {
    it('rejects unauthenticated requests to templates endpoint', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/whatsapp/templates',
      });
      expect(res.statusCode).toBe(401);
    });

    it('rejects Viewer role attempting to create a template (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/templates',
        headers: { authorization: `Bearer ${viewerTokenA}` },
        payload: {
          name: 'viewer_forbidden_template',
          bodyText: 'This should be forbidden for viewers.',
        },
      });
      expect(res.statusCode).toBe(403);
    });

    it('rejects Viewer role attempting to create a campaign (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/whatsapp/campaigns',
        headers: { authorization: `Bearer ${viewerTokenA}` },
        payload: {
          name: 'viewer_forbidden_campaign',
          templateId: 'tpl-1',
        },
      });
      expect(res.statusCode).toBe(403);
    });

    it('allows Viewer role to read templates list', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/whatsapp/templates',
        headers: { authorization: `Bearer ${viewerTokenA}` },
      });
      expect(res.statusCode).toBe(200);
    });
  });
});
