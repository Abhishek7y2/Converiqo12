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
import crypto from 'crypto';
import { prisma } from '../src/config/database';
import {
  getVoiceEnvScope,
  issueStreamToken,
  validatePublicWebhookUrl,
  verifyAndConsumeStreamToken,
  verifyStreamToken,
} from '../src/modules/voice/security/voice-security';
import { DynamicToolsRegistry } from '../src/modules/ai-orchestrator/dynamic-tools.registry';
import { KnowledgeOrchestrator, LlmChatAdapter } from '../src/modules/ai-orchestrator/orchestrator.service';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';

const TENANT_A = 'staging-s09910-tenant-a';
const TENANT_B = 'staging-s09910-tenant-b';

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

describe('Sprint 09.9.10 — Provider Credential Recovery & Twilio Staging Pre-Call Gate', () => {
  let pgAvailable = false;

  beforeAll(async () => {
    pgAvailable = await isTcpOpen('127.0.0.1', 5435);
    if (!pgAvailable) return;

    await prisma.tenant.upsert({
      where: { id: TENANT_A },
      update: {},
      create: { id: TENANT_A, name: 'Sprint 09.9.10 Tenant A', slug: 's09910-tenant-a' },
    });
    await prisma.tenant.upsert({
      where: { id: TENANT_B },
      update: {},
      create: { id: TENANT_B, name: 'Sprint 09.9.10 Tenant B', slug: 's09910-tenant-b' },
    });

    await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'MK-09910' } },
      update: { price: 180, stockQuantity: 20, inventoryTracked: true, isActive: true, deletedAt: null },
      create: { tenantId: TENANT_A, name: 'Malai Kofta', sku: 'MK-09910', unit: 'plates', price: 180, stockQuantity: 20, inventoryTracked: true, isActive: true },
    });
    await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'MC-09910' } },
      update: { price: 160, stockQuantity: 20, inventoryTracked: true, isActive: true, deletedAt: null },
      create: { tenantId: TENANT_A, name: 'Malai Chaap', sku: 'MC-09910', unit: 'plates', price: 160, stockQuantity: 20, inventoryTracked: true, isActive: true },
    });
    await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'INACT-09910' } },
      update: { price: 90, stockQuantity: 20, inventoryTracked: true, isActive: false, deletedAt: null },
      create: { tenantId: TENANT_A, name: 'Malai Lassi', sku: 'INACT-09910', unit: 'glasses', price: 90, stockQuantity: 20, inventoryTracked: true, isActive: false },
    });
    await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_B, sku: 'TB-09910' } },
      update: { price: 220, stockQuantity: 10, inventoryTracked: true, isActive: true, deletedAt: null },
      create: { tenantId: TENANT_B, name: 'Kaju Katli', sku: 'TB-09910', unit: 'boxes', price: 220, stockQuantity: 10, inventoryTracked: true, isActive: true },
    });
  });

  afterAll(async () => {
    if (pgAvailable) {
      await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.order.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
    }
  });

  it('Phase 2 (1-9): Stream token valid, invalid sig, expired, missing secret, missing JTI, replay, tenant/callSid mismatch & strict Redis fail-closed', async () => {
    const prevSecret = process.env.VOICE_STREAM_TOKEN_SECRET;
    const prevAppEnv = process.env.APP_ENV;
    const prevAuthToken = process.env.TWILIO_AUTH_TOKEN;

    process.env.VOICE_STREAM_TOKEN_SECRET = 'precall_gate_secret_32_chars_min_ok';
    try {
      // 1. Valid HMAC token
      const validTok = issueStreamToken({ callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A, ttlMs: 30_000 });
      const ok = verifyStreamToken(validTok, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A });
      expect(ok.valid).toBe(true);

      // 2. Invalid HMAC signature
      expect(verifyStreamToken(`${validTok.slice(0, -3)}ZZZ`, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A }).valid).toBe(false);

      // 3. Expired token
      const expTok = issueStreamToken({ callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A, ttlMs: -500 });
      expect(verifyStreamToken(expTok, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A }).valid).toBe(false);

      // 5. Missing JTI
      const noJtiPayload = Buffer.from(JSON.stringify({ jti: '', callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A, exp: Date.now() + 30_000 })).toString('base64url');
      const noJtiSig = crypto.createHmac('sha256', process.env.VOICE_STREAM_TOKEN_SECRET).update(noJtiPayload).digest('base64url');
      const noJtiRes = await verifyAndConsumeStreamToken(`${noJtiPayload}.${noJtiSig}`, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A });
      expect(noJtiRes.valid).toBe(false);

      // 6. Replayed JTI
      const use1 = await verifyAndConsumeStreamToken(validTok, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A });
      expect(use1.valid).toBe(true);
      const use2 = await verifyAndConsumeStreamToken(validTok, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A });
      expect(use2.valid).toBe(false);

      // 7. Tenant mismatch
      const tMismatch = verifyStreamToken(validTok, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_B });
      expect(tMismatch.valid).toBe(false);

      // 8. Call SID mismatch
      const cMismatch = verifyStreamToken(validTok, { callSid: 'CA-OTHER', accountSid: 'AC-10', tenantId: TENANT_A });
      expect(cMismatch.valid).toBe(false);

      // 9. Staging/production cannot silently fall back to in-memory replay protection when Redis is unavailable
      process.env.APP_ENV = 'staging';
      const freshTok = issueStreamToken({ callSid: 'CA-11', accountSid: 'AC-10', tenantId: TENANT_A, ttlMs: 30_000 });
      const strictRedisCheck = await verifyAndConsumeStreamToken(freshTok, {
        callSid: 'CA-11',
        accountSid: 'AC-10',
        tenantId: TENANT_A,
      });
      expect(strictRedisCheck.valid).toBe(false);
      if (!strictRedisCheck.valid) expect(strictRedisCheck.reason).toMatch(/redis unavailable/i);

      // 4. Missing token secret in staging/production is rejected
      process.env.VOICE_STREAM_TOKEN_SECRET = '';
      process.env.TWILIO_AUTH_TOKEN = '';
      expect(() => issueStreamToken({ callSid: 'CA-12', accountSid: 'AC-10', tenantId: TENANT_A })).toThrow(/Missing VOICE_STREAM_TOKEN_SECRET/i);
      expect(verifyStreamToken(validTok, { callSid: 'CA-10', accountSid: 'AC-10', tenantId: TENANT_A }).valid).toBe(false);
    } finally {
      if (prevSecret === undefined) delete process.env.VOICE_STREAM_TOKEN_SECRET;
      else process.env.VOICE_STREAM_TOKEN_SECRET = prevSecret;
      if (prevAppEnv === undefined) delete process.env.APP_ENV;
      else process.env.APP_ENV = prevAppEnv;
      if (prevAuthToken === undefined) delete process.env.TWILIO_AUTH_TOKEN;
      else process.env.TWILIO_AUTH_TOKEN = prevAuthToken;
    }
  });

  it('Phase 2 & 5 (10): Public HTTPS/WSS URL validation & VOICE_ENV_SCOPE isolation', () => {
    expect(validatePublicWebhookUrl('https://staging.converiqo.example').valid).toBe(true);
    expect(validatePublicWebhookUrl('http://localhost:8000').valid).toBe(false);
    expect(validatePublicWebhookUrl('https://staging.local.invalid').valid).toBe(false);
    expect(validatePublicWebhookUrl('ftp://bad.example').valid).toBe(false);
    expect(validatePublicWebhookUrl('').valid).toBe(false);

    const prev = process.env.VOICE_ENV_SCOPE;
    process.env.VOICE_ENV_SCOPE = 'staging-precall';
    try {
      expect(getVoiceEnvScope()).toBe('staging-precall');
    } finally {
      if (prev === undefined) delete process.env.VOICE_ENV_SCOPE;
      else process.env.VOICE_ENV_SCOPE = prev;
    }
  });

  it('Phase 4: Catalog matching handles tenant isolation, inactive products, ambiguous partial matches, Hindi/Hinglish & modifications', async () => {
    expect(pgAvailable).toBe(true);
    const tools = new DynamicToolsRegistry();

    // Tenant isolation: Tenant A cannot match Tenant B's "Kaju Katli"
    const cross = await tools.matchTenantCatalogWithDisambiguation(TENANT_A, 'I want 2 Kaju Katli');
    expect(cross.matched).toEqual([]);
    expect(cross.ambiguousCandidates).toEqual([]);

    // Inactive product ("Malai Lassi") never matches
    const inactive = await tools.matchTenantCatalogWithDisambiguation(TENANT_A, 'Order 2 Malai Lassi');
    expect(inactive.matched).toEqual([]);

    // Ambiguous partial match ("Malai" matches both "Malai Kofta" and "Malai Chaap") -> must trigger clarification, not silent insertion
    const ambig = await tools.matchTenantCatalogWithDisambiguation(TENANT_A, 'I want 2 Malai for pickup');
    expect(ambig.matched).toEqual([]);
    expect(ambig.ambiguousCandidates).toContain('Malai Kofta');
    expect(ambig.ambiguousCandidates).toContain('Malai Chaap');

    // Exact match ("Malai Kofta") resolves unambiguously
    const exact = await tools.matchTenantCatalogWithDisambiguation(TENANT_A, 'I want 2 Malai Kofta');
    expect(exact.matched).toEqual(['Malai Kofta']);
    expect(exact.ambiguousCandidates).toEqual([]);

    // Hindi/Hinglish quantity & cart modification/removal via Orchestrator
    const mockLlm: LlmChatAdapter = {
      async generateChatReply(_m, _h, opts) {
        const sys = opts?.systemPrompt || '';
        if (sys.includes('catalog_disambiguation')) {
          return { reply: 'Did you mean Malai Kofta or Malai Chaap? Please clarify.', llmMs: 2, model: 'mock-local-llm' };
        }
        return { reply: 'Cart updated.', llmMs: 2, model: 'mock-local-llm' };
      },
    };
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });
    const sess = `sess-09910-cat-${Date.now()}`;

    const ambigTurn = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId: sess,
      channel: 'VOICE_TWILIO',
      query: 'I want 2 Malai for pickup',
      stripCitationsForSpeech: true,
    });
    expect(ambigTurn.spokenReply).toMatch(/clarify|Malai Kofta/i);
    const stAfterAmbig = await shadowMemoryService.getState(TENANT_A, sess);
    expect(stAfterAmbig?.cart || []).toHaveLength(0);

    // Hinglish order: "do plate Malai Kofta aur ek plate Malai Chaap"
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId: sess,
      channel: 'VOICE_TWILIO',
      query: 'Order do plate Malai Kofta and ek plate Malai Chaap for pickup',
      stripCitationsForSpeech: true,
    });
    let st = await shadowMemoryService.getState(TENANT_A, sess);
    expect(st?.cart).toHaveLength(2);
    expect(st?.cart.find((c) => c.itemKey === 'Malai Kofta')?.quantity).toBe(2);
    expect(st?.cart.find((c) => c.itemKey === 'Malai Chaap')?.quantity).toBe(1);

    // Modify & remove
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId: sess,
      channel: 'VOICE_TWILIO',
      query: 'Remove Malai Chaap',
      stripCitationsForSpeech: true,
    });
    st = await shadowMemoryService.getState(TENANT_A, sess);
    expect(st?.cart).toHaveLength(1);
    expect(st?.cart[0].itemKey).toBe('Malai Kofta');
  });
});
