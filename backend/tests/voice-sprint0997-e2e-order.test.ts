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
import { resetToolIdempotencyForTest } from '../src/modules/voice/security/voice-security';

const TENANT_A = 'staging-s0997-tenant-a';
const TENANT_B = 'staging-s0997-tenant-b';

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

function createDeterministicVoiceLlm(): LlmChatAdapter {
  return {
    async generateChatReply(userMessage, _history, options) {
      const sys = options?.systemPrompt || '';
      if (sys.includes('order_create') && /Order\s+ORD-/i.test(sys)) {
        const m = sys.match(/(ORD-[A-Z0-9-]+)/i);
        return {
          reply: `Your order ${m?.[1] || ''} is confirmed! Thank you.`,
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      if (/insufficient|only \d+/i.test(sys)) {
        return {
          reply: 'Sorry, we do not have enough stock available for that quantity.',
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      if (sys.includes('addressComplete: true') && sys.includes('inventoryStatus: available')) {
        return {
          reply: 'Summary: 20 pieces of Samosa at ₹20 each (Total ₹400) for delivery to House No. 42, Okhla Phase 1, New Delhi 110020. Please confirm if I should place this order.',
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      if (sys.includes('inventoryStatus: available') && sys.includes('addressComplete: false')) {
        return {
          reply: '20 pieces of Samosa are available at ₹20 each. Please share your complete delivery address.',
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      if (/samosa/i.test(userMessage)) {
        return {
          reply: 'Sure, how many pieces of Samosa would you like to order?',
          llmMs: 2,
          model: 'mock-local-llm',
        };
      }
      return {
        reply: 'How can I help you with your order today?',
        llmMs: 2,
        model: 'mock-local-llm',
      };
    },
  };
}

describe('Sprint 09.9.7 — Voice-Driven Order End-to-End Integration', () => {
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
      create: { id: TENANT_A, name: 'Sprint 09.9.7 Tenant A', slug: 's0997-tenant-a' },
    });
    await prisma.tenant.upsert({
      where: { id: TENANT_B },
      update: {},
      create: { id: TENANT_B, name: 'Sprint 09.9.7 Tenant B', slug: 's0997-tenant-b' },
    });

    await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.order.deleteMany({ where: { tenantId: TENANT_A } });

    const wh = await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: TENANT_A, code: 'WH-0997' } },
      update: { isActive: true },
      create: {
        tenantId: TENANT_A,
        name: 'Main Kitchen 0997',
        code: 'WH-0997',
        isDefault: true,
        isActive: true,
      },
    });
    whId = wh.id;

    const samosa = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'SAM-0997' } },
      update: { price: 20, stockQuantity: 100, inventoryTracked: true, isActive: true, deletedAt: null },
      create: {
        tenantId: TENANT_A,
        name: 'Samosa',
        sku: 'SAM-0997',
        unit: 'pieces',
        price: 20,
        stockQuantity: 100,
        inventoryTracked: true,
        isActive: true,
      },
    });
    prodSamosaId = samosa.id;

    const chai = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'CHAI-0997' } },
      update: { price: 15, stockQuantity: 10, inventoryTracked: true, isActive: true, deletedAt: null },
      create: {
        tenantId: TENANT_A,
        name: 'Tea',
        sku: 'CHAI-0997',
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

  it('1, 2, 3, 5, 7, 11. Complete voice order conversation -> clarification -> summary -> confirm -> PG commit -> idempotent replay & disconnect-after-commit', async () => {
    expect(pgAvailable).toBe(true);
    expect(redisAvailable).toBe(true);
    resetToolIdempotencyForTest();

    const sessionId = `sess-e2e-complete-${Date.now()}`;
    const mockLlm = createDeterministicVoiceLlm();
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    // Turn 1: Missing quantity clarification
    const t1 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'I want to order Samosa',
      stripCitationsForSpeech: true,
    });
    expect(t1.spokenReply).toMatch(/how many|quantity/i);
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(0);

    // Turn 2: Quantity provided -> live inventory verified, missing address clarification
    const t2 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: '20 pieces',
      stripCitationsForSpeech: true,
    });
    expect(t2.spokenReply).toMatch(/address/i);
    const stateAfterT2 = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(stateAfterT2?.inventoryStatus).toBe('available');
    expect(stateAfterT2?.productId).toBe(prodSamosaId);
    expect(stateAfterT2?.confirmed).toBe(false);

    // Turn 3: Complete address -> order summary & explicit confirmation prompt (still NOT committed)
    const t3 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'Deliver to House No. 42, Okhla Phase 1, New Delhi 110020',
      stripCitationsForSpeech: true,
    });
    expect(t3.spokenReply).toMatch(/confirm/i);
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(0);

    // Turn 4: Explicit confirmation -> PostgreSQL atomic commit -> spoken orderNumber
    const t4 = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    const committedState = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(committedState?.orderStatus).toBe('committed');
    expect(committedState?.orderNumber).toBeTruthy();
    expect(t4.spokenReply).toContain(committedState!.orderNumber!);

    // Verify PostgreSQL state (Order + OrderLineItem + WarehouseStock reservation)
    const orders = await prisma.order.findMany({
      where: { tenantId: TENANT_A, id: committedState!.orderId! },
      include: { lineItems: true },
    });
    expect(orders).toHaveLength(1);
    expect(Number(orders[0].totalAmount)).toBe(400);
    expect(orders[0].lineItems).toHaveLength(1);
    const stock = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(stock?.reservedQuantity).toBe(20);

    // 7. Duplicate tool invocation using the same idempotencyKey returns original order without double-reserving
    const tools = new DynamicToolsRegistry();
    const dup = await tools.createConfirmedOrder({
      tenantId: TENANT_A,
      explicitConfirmation: true,
      customerName: 'Voice Caller',
      customerPhone: '+919415129167',
      deliveryMode: 'delivery',
      deliveryAddress: 'House No. 42, Okhla Phase 1, New Delhi 110020',
      idempotencyKey: committedState!.idempotencyKey!,
      lineItems: [{ productId: prodSamosaId, quantity: 20 }],
    });
    expect(dup.status).toBe('OK');
    expect(dup.order?.id).toBe(committedState!.orderId);
    const stockAfterDup = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(stockAfterDup?.reservedQuantity).toBe(20);

    // 11. Disconnect during response after successful commit preserves committed order (no duplicate, no rollback)
    const replayTurn = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      callerPhone: '+919415129167',
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    expect(replayTurn).toBeTruthy();
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(1);
  });

  it('4, 10. User declines confirmation & disconnect before confirmation never create an order', async () => {
    expect(pgAvailable).toBe(true);
    resetToolIdempotencyForTest();
    const beforeOrders = await prisma.order.count({ where: { tenantId: TENANT_A } });
    const sessionId = `sess-e2e-decline-${Date.now()}`;
    const mockLlm = createDeterministicVoiceLlm();
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Order 5 Samosa for pickup',
      stripCitationsForSpeech: true,
    });

    // 10. Disconnect before confirmation -> 0 orders created
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(beforeOrders);

    // 4. User explicitly declines confirmation
    const declined = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'No, cancel the order',
      stripCitationsForSpeech: true,
    });
    const state = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(state?.confirmed).toBe(false);
    expect(state?.orderStatus).toBe('declined');
    expect(declined.spokenReply).toMatch(/not placed|nahi kiya/i);
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(beforeOrders);
  });

  it('6. Insufficient stock produces an accurate response and blocks order creation', async () => {
    expect(pgAvailable).toBe(true);
    const beforeOrders = await prisma.order.count({ where: { tenantId: TENANT_A } });
    const sessionId = `sess-e2e-insuff-${Date.now()}`;
    const mockLlm = createDeterministicVoiceLlm();
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    const res = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'I want to order 50 cups of Tea for pickup',
      stripCitationsForSpeech: true,
    });
    const state = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(state?.inventoryStatus).toBe('insufficient');
    expect(state?.inventoryAvailableQty).toBe(10);
    expect(res.spokenReply).toMatch(/not have enough stock|unavailable|pending/i);
    expect(await prisma.order.count({ where: { tenantId: TENANT_A } })).toBe(beforeOrders);
  });

  it('8, 9. Redis unavailable fail-closed & strict tenant isolation', async () => {
    expect(pgAvailable).toBe(true);
    resetToolIdempotencyForTest();
    const tools = new DynamicToolsRegistry();

    // 8. Redis unavailable fail-closed
    const redisDown = await tools.createConfirmedOrder({
      tenantId: TENANT_A,
      explicitConfirmation: true,
      failClosedOnRedisUnavailable: true,
      customerName: 'Voice Caller',
      deliveryMode: 'pickup',
      idempotencyKey: `idem-redis-down-${Date.now()}`,
      lineItems: [{ productId: prodSamosaId, quantity: 1 }],
    });
    expect(redisDown.status).toBe('ERROR');

    // 9. Tenant isolation: Tenant B session cannot read Tenant A ShadowMemory or order Tenant A product
    const sharedSession = `sess-shared-${Date.now()}`;
    await shadowMemoryService.updateShadowAsync({
      tenantId: TENANT_A,
      sessionKey: sharedSession,
      userMessage: 'Order 2 Samosa',
      assistantReply: '',
    });
    expect(await shadowMemoryService.getState(TENANT_B, sharedSession)).toBeNull();

    const crossOrder = await tools.createConfirmedOrder({
      tenantId: TENANT_B,
      explicitConfirmation: true,
      customerName: 'Attacker',
      deliveryMode: 'pickup',
      idempotencyKey: `idem-cross-db-${Date.now()}`,
      lineItems: [{ productId: prodSamosaId, quantity: 1 }],
    });
    expect(crossOrder.status).toBe('ERROR');
    expect(crossOrder.summary).toMatch(/not found/i);
  });

  it('12. Retry after transaction rollback succeeds with incremented attempt sequence', async () => {
    expect(pgAvailable).toBe(true);
    resetToolIdempotencyForTest();

    const sessionId = `sess-e2e-retry-${Date.now()}`;
    const mockLlm = createDeterministicVoiceLlm();
    const orchestrator = new KnowledgeOrchestrator({ sarvamLlm: mockLlm, geminiLlm: mockLlm });

    // Step 1: Verify 5 cups of Tea (10 available) -> ready to confirm
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Order 5 cups of Tea for pickup',
      stripCitationsForSpeech: true,
    });

    // Step 2: Simulate concurrent stock depletion leaving only 2 cups before caller confirms
    await prisma.warehouseStock.update({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodChaiId } },
      data: { reservedQuantity: 8 },
    });

    // Step 3: Caller confirms 5 cups -> transaction fails & rolls back
    const failedTurn = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    expect(failedTurn.spokenReply).toMatch(/could not place|insufficient/i);
    const failedState = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(failedState?.orderStatus).toBe('failed');
    expect(failedState?.orderAttemptSeq).toBe(2);

    // Step 4: Caller adjusts quantity to 2 cups and confirms -> succeeds on retry!
    await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Okay give me 2 cups of Tea',
      stripCitationsForSpeech: true,
    });
    const retryTurn = await orchestrator.respond({
      tenantId: TENANT_A,
      sessionId,
      channel: 'VOICE_TWILIO',
      query: 'Yes, confirm the order',
      stripCitationsForSpeech: true,
    });
    const retriedState = await shadowMemoryService.getState(TENANT_A, sessionId);
    expect(retriedState?.orderStatus).toBe('committed');
    expect(retriedState?.orderNumber).toBeTruthy();
    expect(retryTurn.spokenReply).toContain(retriedState!.orderNumber!);
  });
});
