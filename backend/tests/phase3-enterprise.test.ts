import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { buildApp } from '../src/app';
import { financeService } from '../src/modules/finance/finance.service';
import { vaultService } from '../src/modules/vault/vault.service';
import { actionDispatcher } from '../src/modules/automation/execution/action-dispatcher';
import { whatsAppAiQueue } from '../src/modules/whatsapp/whatsapp-ai.queue';
import { whatsAppMetaClient } from '../src/modules/whatsapp/whatsapp-meta.client';

describe('Phase 3 — Financial Integrity, Credential Vault, WhatsApp AI & Automation', () => {
  const TENANT_A = 'tenant-p3-a';
  const TENANT_B = 'tenant-p3-b';
  const originalVaultKey = process.env.VAULT_MASTER_KEY;
  const originalRzpSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  beforeEach(() => {
    process.env.VAULT_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_phase3_test_secret_1234567890';
  });

  afterEach(() => {
    process.env.VAULT_MASTER_KEY = originalVaultKey;
    process.env.RAZORPAY_WEBHOOK_SECRET = originalRzpSecret;
    vi.restoreAllMocks();
  });

  // =========================================================================
  // TASK 3.1: RAZORPAY WEBHOOK SECURITY
  // =========================================================================
  describe('Task 3.1 — Razorpay Webhook Security', () => {
    it('rejects missing or tampered signature using rawBody + timingSafeEqual', async () => {
      const payloadObj = {
        event: 'payment.captured',
        idempotencyKey: 'rzp-evt-1',
        payload: { payment: { entity: { id: 'pay_1', amount: 10000, currency: 'INR' } } },
      };
      const rawBuf = Buffer.from(JSON.stringify(payloadObj), 'utf8');

      await expect(financeService.processWebhook(payloadObj, '', rawBuf)).rejects.toThrow(
        'Missing Razorpay webhook signature header'
      );

      await expect(
        financeService.processWebhook(payloadObj, 'a'.repeat(64), rawBuf)
      ).rejects.toThrow('Invalid Razorpay webhook signature');
    });

    it('rejects cross-tenant invoice/order reference in webhook', async () => {
      vi.spyOn(prisma.payment, 'findUnique').mockResolvedValue(null);
      vi.spyOn(prisma.invoice, 'findUnique').mockResolvedValue({
        id: 'inv-a',
        tenantId: TENANT_A,
        currency: 'INR',
        balanceDue: 500,
      } as any);
      vi.spyOn(prisma.order, 'findFirst').mockResolvedValue({
        id: 'ord-b',
        tenantId: TENANT_B,
      } as any);

      const payloadObj = {
        event: 'payment.captured',
        idempotencyKey: 'rzp-evt-cross',
        payload: {
          payment: {
            entity: {
              id: 'pay_cross',
              amount: 10000,
              currency: 'INR',
              notes: { invoiceId: 'inv-a', orderId: 'ord-b' },
            },
          },
        },
      };
      const rawBuf = Buffer.from(JSON.stringify(payloadObj), 'utf8');
      const sig = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
        .update(rawBuf)
        .digest('hex');

      await expect(financeService.processWebhook(payloadObj, sig, rawBuf)).rejects.toThrow(
        'Cross-tenant payment reference rejected'
      );
    });
  });

  // =========================================================================
  // TASK 3.2: GENUINE INVOICE PDF GENERATION
  // =========================================================================
  describe('Task 3.2 — Genuine Invoice PDF Generation', () => {
    it('generates a valid %PDF- binary containing invoice details and rejects cross-tenant access', async () => {
      vi.spyOn(prisma.invoice, 'findFirst').mockImplementation(async (args: any) => {
        if (args?.where?.tenantId === TENANT_A && args?.where?.id === 'inv-1') {
          return {
            id: 'inv-1',
            tenantId: TENANT_A,
            invoiceNumber: 'INV-2026-0099',
            status: 'Sent',
            customerName: 'Acme Robotics Pvt Ltd',
            customerEmail: 'billing@acmerobotics.in',
            customerPhone: '+919999888877',
            customerGstin: '27AAACR1234F1Z5',
            supplierGstin: '29AABCC1111D1Z2',
            placeOfSupply: 'Karnataka',
            isInterState: true,
            currency: 'INR',
            subtotal: 1000,
            cgstTotal: 0,
            sgstTotal: 0,
            igstTotal: 180,
            totalAmount: 1180,
            balanceDue: 1180,
            createdAt: new Date('2026-11-01T10:00:00Z'),
            dueDate: new Date('2026-11-15T10:00:00Z'),
            lineItems: [
              {
                itemDetail: 'Enterprise Voice AI License',
                hsnSacCode: '998314',
                quantity: 1,
                rate: 1000,
                taxableValue: 1000,
                taxRate: 18,
                amount: 1180,
              },
            ],
          } as any;
        }
        return null;
      });

      const result = await financeService.generateInvoicePdf(TENANT_A, 'inv-1');
      expect(result.contentType).toBe('application/pdf');
      expect(result.filename).toBe('Invoice_INV-2026-0099.pdf');
      expect(Buffer.isBuffer(result.pdfBuffer)).toBe(true);
      expect(result.pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      const rawPdf = result.pdfBuffer.toString('latin1');
      expect(rawPdf).toContain('%%EOF');
      expect(rawPdf).toContain(Buffer.from('-2026-0099', 'ascii').toString('hex'));
      expect(rawPdf).toContain(Buffer.from('Acme Robotics Pvt Ltd', 'ascii').toString('hex'));

      await expect(financeService.generateInvoicePdf(TENANT_B, 'inv-1')).rejects.toThrow(
        'Invoice inv-1 not found'
      );
    });
  });

  // =========================================================================
  // TASK 3.3: WALLET INTEGRITY & RBAC
  // =========================================================================
  describe('Task 3.3 — Wallet Overview & Admin RBAC', () => {
    it('computes real wallet overview from DB transactions without hardcoded mocks', async () => {
      vi.spyOn(prisma.tenantWallet, 'findUnique').mockResolvedValue({
        id: 'wal-1',
        tenantId: TENANT_A,
        availableBalanceInr: 7500,
        currency: 'INR',
        updatedAt: new Date(),
      } as any);
      vi.spyOn(prisma.walletTransaction, 'findMany').mockResolvedValue([
        {
          id: 'tx-1',
          type: 'TOPUP',
          channel: 'subscription',
          amount: 10000,
          balanceAfter: 10000,
          description: 'Verified Razorpay topup',
          createdAt: new Date(),
        },
        {
          id: 'tx-2',
          type: 'USAGE_DEBIT',
          channel: 'voice',
          amount: -2500,
          balanceAfter: 7500,
          description: 'Voice usage',
          createdAt: new Date(),
        },
      ] as any);

      const overview = await financeService.getWalletOverview(TENANT_A);
      expect(overview.availableBalanceInr).toBe(7500);
      expect(overview.totalCreditsInr).toBe(10000);
      expect(overview.totalDebitsInr).toBe(2500);
      expect(overview.lastTopUpAmountInr).toBe(10000);
      expect(overview.completedTransactionsCount).toBe(2);
    });

    it('rejects manual /api/v1/billing/topup for non-admin roles', async () => {
      const app = buildApp();
      await app.ready();
      const token = jwt.sign(
        {
          userId: 'usr-agent-1',
          email: 'agent@converiqo.ai',
          tenantId: TENANT_A,
          role: 'Agent',
          permissions: ['billing:read', 'billing:write'],
          type: 'access',
        },
        env.JWT_ACCESS_SECRET
      );
      vi.spyOn(prisma.tenantMembership, 'findUnique').mockResolvedValue({
        tenantId: TENANT_A,
        userId: 'usr-agent-1',
        status: 'ACTIVE',
        tenant: { id: TENANT_A, status: 'ACTIVE' },
        membershipRoles: [
          {
            role: {
              name: 'Agent',
              rolePermissions: [{ permission: { code: 'billing:write' } }],
            },
          },
        ],
      } as any);

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/billing/topup',
        headers: {
          authorization: `Bearer ${token}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { amount: 5000, channel: 'manual' },
      });

      expect(res.statusCode).toBe(403);
      await app.close();
    });
  });

  // =========================================================================
  // TASK 3.4: SECURE CREDENTIAL VAULT
  // =========================================================================
  describe('Task 3.4 — Secure Credential Vault', () => {
    it('envelope-encrypts secrets, masks API responses, rotates keys, and fails closed without master key', async () => {
      const stored: any[] = [];
      vi.spyOn(prisma.providerCredential, 'findFirst').mockImplementation(async (args: any) => {
        return (
          stored.find(
            (r) =>
              (!args?.where?.id || r.id === args.where.id) &&
              (!args?.where?.tenantId || r.tenantId === args.where.tenantId) &&
              (!args?.where?.provider || r.provider === args.where.provider) &&
              (!args?.where?.label || r.label === args.where.label)
          ) || null
        );
      });
      vi.spyOn(prisma.providerCredential, 'create').mockImplementation(async (args: any) => {
        const rec = {
          id: 'cred-1',
          createdAt: new Date(),
          updatedAt: new Date(),
          lastValidatedAt: null,
          lastRotatedAt: null,
          ...args.data,
        };
        stored.push(rec);
        return rec;
      });
      vi.spyOn(prisma.providerCredential, 'update').mockImplementation(async (args: any) => {
        const idx = stored.findIndex((r) => r.id === args.where.id);
        stored[idx] = { ...stored[idx], ...args.data, updatedAt: new Date() };
        return stored[idx];
      });

      const created = await vaultService.createCredential(TENANT_A, {
        provider: 'WHATSAPP_META',
        label: 'Primary WABA',
        secret: { accessToken: 'EAAB_SUPER_SECRET_TOKEN_987654' },
      });

      expect(created.maskedHint).toBe('EAAB...7654');
      expect((created as any).encryptedPayload).toBeUndefined();
      expect(stored[0].encryptedPayload).not.toContain('EAAB_SUPER_SECRET_TOKEN_987654');

      // Cross-tenant isolation
      await expect(vaultService.validateCredential(TENANT_B, 'cred-1')).rejects.toThrow(
        'Credential cred-1 not found'
      );

      // Validate & rotate
      const validation = await vaultService.validateCredential(TENANT_A, 'cred-1');
      expect(validation.valid).toBe(true);

      const rotated = await vaultService.rotateCredential(TENANT_A, 'cred-1', {
        secret: { accessToken: 'EAAB_ROTATED_TOKEN_112233' },
      });
      expect(rotated.keyVersion).toBe(2);
      expect(rotated.maskedHint).toBe('EAAB...2233');

      // Fail closed without master key
      delete process.env.VAULT_MASTER_KEY;
      await expect(
        vaultService.createCredential(TENANT_A, {
          provider: 'TWILIO',
          label: 'Backup',
          secret: { authToken: 'secret12345' },
        })
      ).rejects.toThrow('VAULT_MASTER_KEY is not configured');
    });
  });

  // =========================================================================
  // TASK 3.5: WHATSAPP AI & META GRAPH API
  // =========================================================================
  describe('Task 3.5 — WhatsApp AI & Meta Graph API', () => {
    it('skips AI auto-reply when human agent handover is active and reports unconfigured Vault honestly', async () => {
      vi.spyOn(prisma.whatsAppConversation, 'findFirst').mockResolvedValue({
        id: 'conv-1',
        tenantId: TENANT_A,
        assignedUserId: 'usr-human-1',
      } as any);

      const aiRes = await whatsAppAiQueue.processInboundAiJob({
        tenantId: TENANT_A,
        conversationId: 'conv-1',
        inboundMessageId: 'msg-1',
        customerPhone: '+919999000011',
        messageText: 'Hello',
      });
      expect(aiRes.replied).toBe(false);
      expect(aiRes.reason).toContain('Human agent assigned');

      vi.spyOn(vaultService, 'getDecryptedSecretForProvider').mockResolvedValue(null);
      const metaRes = await whatsAppMetaClient.sendMessage({
        tenantId: TENANT_A,
        phoneNumberId: '12345',
        toPhone: '+919999000011',
        type: 'TEXT',
        text: 'Hi',
      });
      expect(metaRes.sent).toBe(false);
      expect(metaRes.configured).toBe(false);
    });
  });

  // =========================================================================
  // TASK 3.6: AUTOMATION PERSISTENCE & ACTION DISPATCH
  // =========================================================================
  describe('Task 3.6 — Automation Action Persistence & Idempotency', () => {
    it('persists CREATE_TASK to Prisma once per idempotencyKey and fails unsupported/unconfigured actions explicitly', async () => {
      const taskCreateSpy = vi.spyOn(prisma.task, 'create').mockResolvedValue({
        id: 'task-db-1',
        title: 'Follow up with VIP Lead',
        priority: 'HIGH',
        status: 'NOT_STARTED',
      } as any);
      vi.spyOn(prisma.auditLog, 'findFirst').mockResolvedValue(null);
      vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);

      const first = await actionDispatcher.dispatchAction(
        'CREATE_TASK',
        { title: 'Follow up with VIP Lead', priority: 'HIGH' },
        { event: 'LEAD_CREATED' },
        { tenantId: TENANT_A, executionId: 'exec-1', nodeId: 'node-1', idempotencyKey: 'wf:exec-1:node-1' }
      );
      expect(first.success).toBe(true);
      expect(first.result.taskId).toBe('task-db-1');
      expect(taskCreateSpy).toHaveBeenCalledTimes(1);

      const second = await actionDispatcher.dispatchAction(
        'CREATE_TASK',
        { title: 'Follow up with VIP Lead', priority: 'HIGH' },
        { event: 'LEAD_CREATED' },
        { tenantId: TENANT_A, executionId: 'exec-1', nodeId: 'node-1', idempotencyKey: 'wf:exec-1:node-1' }
      );
      expect(second.success).toBe(true);
      expect(second.result.duplicate).toBe(true);
      expect(taskCreateSpy).toHaveBeenCalledTimes(1);

      const unsupported = await actionDispatcher.dispatchAction('DROP_DATABASE', {}, {}, { tenantId: TENANT_A });
      expect(unsupported.success).toBe(false);
      expect(unsupported.failureCode).toBe('UNSUPPORTED_ACTION_TYPE');

      const unconfigured = await actionDispatcher.dispatchAction('EMAIL', {}, {}, { tenantId: TENANT_A });
      expect(unconfigured.success).toBe(false);
      expect(unconfigured.failureCode).toBe('ACTION_NOT_CONFIGURED');
    });
  });
});
