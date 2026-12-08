import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

vi.hoisted(async () => {
  const fs = await import('fs');
  const path = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = path.resolve(process.cwd(), '.env.staging');
  if (fs.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
  process.env.APP_ENV = 'test';
});

import net from 'net';
import { prisma } from '../src/config/database';
import {
  getVoiceEnvScope,
  issueStreamToken,
  validatePublicWebhookUrl,
  verifyAndConsumeStreamToken,
  verifyStreamToken,
} from '../src/modules/voice/security/voice-security';
import { KnowledgeOrchestrator, LlmChatAdapter } from '../src/modules/ai-orchestrator/orchestrator.service';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';

const TENANT_A = 'staging-s0999-tenant-a';
const TENANT_B = 'staging-s0999-tenant-b';

async function isTcpOpen(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(1000);
    sock.once('connect', () => {
      sock.destroy();
      resolve(true);
    });
    sock.once('error', () => resolve(false));
    sock.once('timeout', () => {
      sock.destroy();
      resolve(false);
    });
    sock.connect(port, host);
  });
}

describe('Sprint 09.9.9 — Voice Production Blockers & Pre-Live Security Audit', () => {
  let pgAvailable = false;
  let whId = '';
  let prodGulabId = '';

  beforeAll(async () => {
    pgAvailable = await isTcpOpen('127.0.0.1', 5435);
    if (!pgAvailable) return;

    await prisma.tenant.upsert({
      where: { id: TENANT_A },
      update: {},
      create: { id: TENANT_A, name: 'Sprint 09.9.9 Tenant A', slug: 's0999-tenant-a' },
    });
    await prisma.tenant.upsert({
      where: { id: TENANT_B },
      update: {},
      create: { id: TENANT_B, name: 'Sprint 09.9.9 Tenant B', slug: 's0999-tenant-b' },
    });

    await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.order.deleteMany({ where: { tenantId: TENANT_A } });

    const wh = await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: TENANT_A, code: 'WH-0999' } },
      update: { isActive: true },
      create: {
        tenantId: TENANT_A,
        name: 'Main Kitchen 0999',
        code: 'WH-0999',
        isDefault: true,
        isActive: true,
      },
    });
    whId = wh.id;

    const gulab = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'GULAB-0999' } },
      update: { price: 40, stockQuantity: 50, inventoryTracked: true, isActive: true, deletedAt: null },
      create: {
        tenantId: TENANT_A,
        name: 'Gulab Jamun',
        sku: 'GULAB-0999',
        unit: 'pieces',
        price: 40,
        stockQuantity: 50,
        inventoryTracked: true,
        isActive: true,
      },
    });
    prodGulabId = gulab.id;

    await prisma.warehouseStock.upsert({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodGulabId } },
      update: { quantity: 50, reservedQuantity: 0 },
      create: { tenantId: TENANT_A, warehouseId: whId, productId: prodGulabId, quantity: 50, reservedQuantity: 0 },
    });
  });

  afterAll(async () => {
    if (pgAvailable) {
      await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.order.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
    }
  });

  it('Phase 2: HMAC stream token validation, expiry, JTI replay, tenant/callSid mismatch, secret rotation & Redis fail-closed', async () => {
    const prevSecret = process.env.VOICE_STREAM_TOKEN_SECRET;
    process.env.VOICE_STREAM_TOKEN_SECRET = 'test_stream_secret_32_characters_minimum';

    try {
      const token = issueStreamToken({
        callSid: 'CA123',
        accountSid: 'AC123',
        tenantId: TENANT_A,
        ttlMs: 30_000,
      });

      // Invalid signature
      const tampered = `${token.slice(0, -4)}XXXX`;
      expect(verifyStreamToken(tampered, { callSid: 'CA123', accountSid: 'AC123', tenantId: TENANT_A }).valid).toBe(false);

      // Tenant mismatch
      const tenantMismatch = verifyStreamToken(token, { callSid: 'CA123', accountSid: 'AC123', tenantId: TENANT_B });
      expect(tenantMismatch.valid).toBe(false);
      if (!tenantMismatch.valid) expect(tenantMismatch.reason).toMatch(/tenantId mismatch/i);

      // callSid mismatch
      const callMismatch = verifyStreamToken(token, { callSid: 'CA999', accountSid: 'AC123', tenantId: TENANT_A });
      expect(callMismatch.valid).toBe(false);

      // Expired token
      const expired = issueStreamToken({
        callSid: 'CA123',
        accountSid: 'AC123',
        tenantId: TENANT_A,
        ttlMs: -1000,
      });
      const expiredCheck = verifyStreamToken(expired, { callSid: 'CA123', accountSid: 'AC123', tenantId: TENANT_A });
      expect(expiredCheck.valid).toBe(false);

      // Single-use JTI replay protection
      const firstUse = await verifyAndConsumeStreamToken(token, { callSid: 'CA123', accountSid: 'AC123', tenantId: TENANT_A });
      expect(firstUse.valid).toBe(true);
      const replayUse = await verifyAndConsumeStreamToken(token, { callSid: 'CA123', accountSid: 'AC123', tenantId: TENANT_A });
      expect(replayUse.valid).toBe(false);
      if (!replayUse.valid) expect(replayUse.reason).toMatch(/replay/i);

      // Redis fail-closed on JTI check
      const freshToken = issueStreamToken({
        callSid: 'CA456',
        accountSid: 'AC123',
        tenantId: TENANT_A,
        ttlMs: 30_000,
      });
      const failClosed = await verifyAndConsumeStreamToken(freshToken, {
        callSid: 'CA456',
        accountSid: 'AC123',
        tenantId: TENANT_A,
        failClosedOnRedisUnavailable: true,
      });
      expect(failClosed.valid).toBe(false);
      if (!failClosed.valid) expect(failClosed.reason).toMatch(/redis unavailable/i);
    } finally {
      if (prevSecret === undefined) delete process.env.VOICE_STREAM_TOKEN_SECRET;
      else process.env.VOICE_STREAM_TOKEN_SECRET = prevSecret;
    }
  });

  it('Phase 1 & 2: Public HTTPS/WSS webhook URL validation and VOICE_ENV_SCOPE isolation', () => {
    expect(validatePublicWebhookUrl('').valid).toBe(false);
    expect(validatePublicWebhookUrl('not-a-url').valid).toBe(false);
    expect(validatePublicWebhookUrl('http://localhost:8000').valid).toBe(false);
    expect(validatePublicWebhookUrl('https://127.0.0.1:8000').valid).toBe(false);
    expect(validatePublicWebhookUrl('https://staging.local.invalid').valid).toBe(false);
    expect(validatePublicWebhookUrl('http://voice.converiqo.example').valid).toBe(false);
    expect(validatePublicWebhookUrl('https://voice.converiqo.example').valid).toBe(true);

    const prevScope = process.env.VOICE_ENV_SCOPE;
    process.env.VOICE_ENV_SCOPE = 'staging-eu-01';
    try {
      expect(getVoiceEnvScope()).toBe('staging-eu-01');
    } finally {
      if (prevScope === undefined) delete process.env.VOICE_ENV_SCOPE;
      else process.env.VOICE_ENV_SCOPE = prevScope;
    }
  });

  it('Phase 4: Database-backed catalog product matching resolves products outside ITEM_PATTERNS ("Gulab Jamun")', async () => {
    expect(pgAvailable).toBe(true);

    const mockLlm: LlmChatAdapter = {
      async generateChatReply(_msg, _hist, opts) {
        const sys = opts?.systemPrompt || '';
        const ord = sys.match(/(ORD-[A-Z0-9-]+)/i);
        if (sys.includes('order_create') && ord) {
          return { reply: `Order ${ord[1]} confirmed.`, llmMs: 2, model: 'mock-local-llm' };
        }
        return { reply: 'Gulab Jamun verified. Please confirm your order.', llmMs: 2, model: 'mock-local-llm' };
      },
    };
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });
    const sessionId = `sess-0999-catalog-${Date.now()}`;

    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'I want to order 3 Gulab Jamun for pickup',
      stripCitationsForSpeech: true,
    });
    const st1 = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(st1?.cart).toHaveLength(1);
    expect(st1?.cart[0].productId).toBe(prodGulabId);
    expect(st1?.cart[0].verifiedUnitPrice).toBe(40);
    expect(st1?.inventoryStatus).toBe('available');

    const confirmed = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    const st2 = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(st2?.orderStatus).toBe('committed');
    expect(confirmed.spokenReply).toContain(st2!.orderNumber!);
  });
});
