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
});

import net from 'net';
import { prisma } from '../src/config/database';
import { KnowledgeOrchestrator, LlmChatAdapter } from '../src/modules/ai-orchestrator/orchestrator.service';
import { DynamicToolsRegistry } from '../src/modules/ai-orchestrator/dynamic-tools.registry';
import { shadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';
import { financeService } from '../src/modules/finance/finance.service';
import { resetToolIdempotencyForTest } from '../src/modules/voice/security/voice-security';

const TENANT_A = 'staging-s0998-tenant-a';
const TENANT_B = 'staging-s0998-tenant-b';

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

function createMultiItemMockLlm(): LlmChatAdapter {
  return {
    async generateChatReply(_userMessage, _history, options) {
      const sys = options?.systemPrompt || '';
      const ordMatch = sys.match(/(ORD-[A-Z0-9-]+)/i);
      if (sys.includes('order_create') && ordMatch) {
        return {
          reply: `Your multi-item order ${ordMatch[1]} is confirmed!`,
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      const cartMatch = sys.match(/Cart Summary:[^\n]+/);
      if (cartMatch && sys.includes('addressComplete: true')) {
        return {
          reply: `${cartMatch[0]} Please confirm if I should place this order.`,
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      if (cartMatch) {
        return {
          reply: `${cartMatch[0]} Please share your complete delivery address.`,
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      return {
        reply: 'Sure, I have updated your cart. What else would you like to add or confirm?',
        llmMs: 2,
        model: 'mock-local-llm',
      };
    },
  };
}

describe('Sprint 09.9.8 — Multi-Item Voice Cart & Production Readiness', () => {
  let pgAvailable = false;
  let redisAvailable = false;
  let whId = '';
  let prodSamosaId = '';
  let prodChaiId = '';

  beforeAll(async () => {
    pgAvailable = await isTcpOpen('127.0.0.1', 5435);
    redisAvailable = await isTcpOpen('127.0.0.1', 6381);
    if (!pgAvailable) return;

    await prisma.tenant.upsert({
      where: { id: TENANT_A },
      update: {},
      create: { id: TENANT_A, name: 'Sprint 09.9.8 Tenant A', slug: 's0998-tenant-a' },
    });
    await prisma.tenant.upsert({
      where: { id: TENANT_B },
      update: {},
      create: { id: TENANT_B, name: 'Sprint 09.9.8 Tenant B', slug: 's0998-tenant-b' },
    });

    await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.order.deleteMany({ where: { tenantId: TENANT_A } });

    const wh = await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: TENANT_A, code: 'WH-0998' } },
      update: { isActive: true },
      create: {
        tenantId: TENANT_A,
        name: 'Main Kitchen 0998',
        code: 'WH-0998',
        isDefault: true,
        isActive: true,
      },
    });
    whId = wh.id;

    const samosa = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'SAM-0998' } },
      update: { price: 20, stockQuantity: 100, inventoryTracked: true, isActive: true, deletedAt: null },
      create: {
        tenantId: TENANT_A,
        name: 'Samosa',
        sku: 'SAM-0998',
        unit: 'pieces',
        price: 20,
        stockQuantity: 100,
        inventoryTracked: true,
        isActive: true,
      },
    });
    prodSamosaId = samosa.id;

    const chai = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'CHAI-0998' } },
      update: { price: 15, stockQuantity: 10, inventoryTracked: true, isActive: true, deletedAt: null },
      create: {
        tenantId: TENANT_A,
        name: 'Tea',
        sku: 'CHAI-0998',
        unit: 'cups',
        price: 15,
        stockQuantity: 10,
        inventoryTracked: true,
        isActive: true,
      },
    });
    prodChaiId = chai.id;

    await prisma.warehouseStock.upsert({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
      update: { quantity: 100, reservedQuantity: 0 },
      create: { tenantId: TENANT_A, warehouseId: whId, productId: prodSamosaId, quantity: 100, reservedQuantity: 0 },
    });
    await prisma.warehouseStock.upsert({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodChaiId } },
      update: { quantity: 10, reservedQuantity: 0 },
      create: { tenantId: TENANT_A, warehouseId: whId, productId: prodChaiId, quantity: 10, reservedQuantity: 0 },
    });
  });

  afterAll(async () => {
    if (pgAvailable) {
      await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
      await prisma.order.deleteMany({ where: { tenantId: TENANT_A } }).catch(() => {});
    }
  });

  it('1. Multi-item voice order conversation: 20 Samosa + 5 Tea -> summary -> confirm -> 2 OrderLineItems & atomic stock reservation', async () => {
    expect(pgAvailable).toBe(true);
    expect(redisAvailable).toBe(true);
    resetToolIdempotencyForTest();

    const sessionId = `sess-0998-multi-${Date.now()}`;
    const mockLlm = createMultiItemMockLlm();
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    // Turn 1: Multi-item request with quantities
    const t1 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'I want to order 20 Samosa and 5 Tea',
      stripCitationsForSpeech: true,
    });
    const s1 = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(s1?.cart).toHaveLength(2);
    expect(s1?.inventoryStatus).toBe('available');
    expect(t1.spokenReply).toMatch(/475/);
    expect(t1.spokenReply).toMatch(/address/i);
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(0);

    // Turn 2: Complete delivery address -> summary + explicit confirmation prompt (not yet committed)
    const t2 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'Deliver to House No. 42, Okhla Phase 1, New Delhi 110020',
      stripCitationsForSpeech: true,
    });
    expect(t2.spokenReply).toMatch(/confirm/i);
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(0);

    // Turn 3: Explicit confirmation -> 1 Order with 2 OrderLineItems & combined total 475
    const t3 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    const s3 = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(s3?.orderStatus).toBe('committed');
    expect(s3?.orderNumber).toBeTruthy();
    expect(t3.spokenReply).toContain(s3!.orderNumber!);

    const dbOrder = await prisma.order.findFirst({
      where: { tenantId: TENANT_A, id: s3!.orderId! },
      include: { lineItems: true },
    });
    expect(Number(dbOrder?.totalAmount)).toBe(475);
    expect(dbOrder?.lineItems).toHaveLength(2);

    const samStock = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    const teaStock = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodChaiId } },
    });
    expect(samStock?.reservedQuantity).toBe(20);
    expect(teaStock?.reservedQuantity).toBe(5);

    // Duplicate confirmation / disconnect-after-commit replay returns original order without double-reserving
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(1);
    const samStockAfterDup = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(samStockAfterDup?.reservedQuantity).toBe(20);
  });

  it('2. Cart mutation: add items, update quantity, switch active item, remove product, disconnect before confirm', async () => {
    expect(pgAvailable).toBe(true);
    resetToolIdempotencyForTest();

    const beforeOrders = await prisma.order.count({ where: { tenantId: TENANT_A } });
    const sessionId = `sess-0998-mutate-${Date.now()}`;
    const mockLlm = createMultiItemMockLlm();
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Order 10 Samosa for pickup',
      stripCitationsForSpeech: true,
    });
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Also add 3 Tea',
      stripCitationsForSpeech: true,
    });
    let st = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(st?.cart).toHaveLength(2);
    expect(st?.activeItemKey).toBe('Tea');

    // Switch back to Samosa and update quantity 10 -> 15
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Change Samosa to 15',
      stripCitationsForSpeech: true,
    });
    st = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(st?.cart.find((c) => c.itemKey === 'Samosa')?.quantity).toBe(15);

    // Remove Tea
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Remove Tea',
      stripCitationsForSpeech: true,
    });
    st = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(st?.cart).toHaveLength(1);
    expect(st?.cart[0].itemKey).toBe('Samosa');

    // Disconnect before confirmation -> 0 new orders
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(beforeOrders);

    // Confirm remaining single-item cart -> commits 15 Samosas (₹300)
    const confirmed = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    st = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(st?.orderStatus).toBe('committed');
    expect(confirmed.spokenReply).toContain(st!.orderNumber!);
    const dbOrd = await prisma.order.findFirst({
      where: { tenantId: TENANT_A, id: st!.orderId! },
      include: { lineItems: true },
    });
    expect(Number(dbOrd?.totalAmount)).toBe(300);
    expect(dbOrd?.lineItems).toHaveLength(1);
  });

  it('3. Multi-item rollback when 2nd item runs out before commit, retry after adjustment, and concurrent oversell race', async () => {
    expect(pgAvailable).toBe(true);
    resetToolIdempotencyForTest();

    // Remaining stock: Samosa = 100 - 35 reserved = 65; Tea = 10 - 5 reserved = 5
    const sessionId = `sess-0998-rollback-${Date.now()}`;
    const mockLlm = createMultiItemMockLlm();
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Order 10 Samosa and 5 Tea for pickup',
      stripCitationsForSpeech: true,
    });

    // Simulate another order taking 3 Tea before caller confirms (leaving only 2 Tea available)
    await prisma.warehouseStock.update({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodChaiId } },
      data: { reservedQuantity: 8 },
    });
    const samBeforeFail = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });

    const failTurn = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    expect(failTurn.spokenReply).toMatch(/could not place|insufficient/i);
    // Samosa reservation MUST be rolled back completely!
    const samAfterFail = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(samAfterFail?.reservedQuantity).toBe(samBeforeFail?.reservedQuantity);

    // Adjust Tea to 2 and retry -> succeeds!
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Make Tea 2',
      stripCitationsForSpeech: true,
    });
    const retryTurn = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    const stRetry = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(stRetry?.orderStatus).toBe('committed');
    expect(retryTurn.spokenReply).toContain(stRetry!.orderNumber!);

    // Concurrent race for remaining stock (Samosa=55 left, Tea=0 left -> restock Tea to 1, race 2 multi-item orders for 1 Tea + 5 Samosa)
    await prisma.warehouseStock.update({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodChaiId } },
      data: { reservedQuantity: 9 },
    });
    const [c1, c2] = await Promise.allSettled([
      financeService.createAtomicOrder(TENANT_A, {
        customerName: 'Multi Race 1',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: `idem-multi-race-1-${Date.now()}`,
        lineItems: [
          { productId: prodSamosaId, warehouseId: whId, quantity: 5 },
          { productId: prodChaiId, warehouseId: whId, quantity: 1 },
        ],
      }),
      financeService.createAtomicOrder(TENANT_A, {
        customerName: 'Multi Race 2',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: `idem-multi-race-2-${Date.now()}`,
        lineItems: [
          { productId: prodSamosaId, warehouseId: whId, quantity: 5 },
          { productId: prodChaiId, warehouseId: whId, quantity: 1 },
        ],
      }),
    ]);
    expect([c1, c2].filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect([c1, c2].filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('4. Cross-tenant session isolation & Redis fail-closed check', async () => {
    expect(pgAvailable).toBe(true);
    resetToolIdempotencyForTest();

    const sharedSession = `sess-0998-iso-${Date.now()}`;
    await shadowMemoryService.updateShadowAsync({
      tenantId: TENANT_A,
      sessionKey: sharedSession,
      userMessage: 'Order 2 Samosa and 1 Tea',
      assistantReply: '',
    });
    expect(await shadowMemoryService.getState(TENANT_B, sharedSession)).toBeNull();

    const tools = new DynamicToolsRegistry();
    const redisDown = await tools.createConfirmedOrder({
      tenantId: TENANT_A,
      explicitConfirmation: true,
      failClosedOnRedisUnavailable: true,
      customerName: 'Voice Caller',
      deliveryMode: 'pickup',
      idempotencyKey: `idem-0998-redis-down-${Date.now()}`,
      lineItems: [{ productId: prodSamosaId, quantity: 1 }],
    });
    expect(redisDown.status).toBe('ERROR');
  });
});
