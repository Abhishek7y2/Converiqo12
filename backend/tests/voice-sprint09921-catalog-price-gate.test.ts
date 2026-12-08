import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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

import { prisma } from '../src/config/database';
import {
  classifyVoiceIntent,
  isExplicitPriceQuery,
} from '../src/modules/ai-orchestrator/query-classifier';
import { DynamicToolsRegistry } from '../src/modules/ai-orchestrator/dynamic-tools.registry';
import { enforcePriceBeforeCheckoutGate } from '../src/modules/ai-orchestrator/citation-validator';
import {
  ShadowMemoryService,
  shadowMemoryService,
} from '../src/modules/ai-orchestrator/shadow-memory.service';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator';
import { financeService } from '../src/modules/finance/finance.service';

describe('Sprint 09.9.21 — Enterprise Catalog Price Grounding & Deterministic Checkout Gate', () => {
  const tools = new DynamicToolsRegistry();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Valid Chicken Thali catalog price resolves read-only with productId, unitPrice, currency, and availability', async () => {
    const findManySpy = vi
      .spyOn(prisma.product, 'findMany')
      .mockResolvedValue([{ name: 'Chicken Thali' }] as any);
    const findFirstSpy = vi.spyOn(prisma.product, 'findFirst').mockResolvedValue({
      id: 'prod-ct-1',
      name: 'Chicken Thali',
      price: '250',
      unit: 'plate',
      inventoryTracked: true,
      stockQuantity: 12,
    } as any);
    const updateSpy = vi.spyOn(prisma.product, 'update');

    const res = await tools.lookupCatalogPrice({
      tenantId: 'tenant-1',
      query: 'Chicken thali ka price kya hai?',
    });

    expect(res.status).toBe('OK');
    expect(res.productId).toBe('prod-ct-1');
    expect(res.productName).toBe('Chicken Thali');
    expect(res.unitPrice).toBe(250);
    expect(res.currency).toBe('INR');
    expect(res.available).toBe(true);
    expect(findManySpy).toHaveBeenCalledTimes(1);
    expect(findFirstSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).not.toHaveBeenCalled(); // Read-only: never reserves or mutates inventory
  });

  it('2. Missing catalog price returns PRICE_UNAVAILABLE with unitPrice=null (never 0)', async () => {
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([{ name: 'Chicken Thali' }] as any);
    vi.spyOn(prisma.product, 'findFirst').mockResolvedValue({
      id: 'prod-ct-null',
      name: 'Chicken Thali',
      price: null,
      unit: 'plate',
      inventoryTracked: false,
      stockQuantity: null,
    } as any);

    const res = await tools.lookupCatalogPrice({
      tenantId: 'tenant-1',
      query: 'Chicken thali ka price kya hai?',
    });

    expect(res.status).toBe('PRICE_UNAVAILABLE');
    expect(res.unitPrice).toBeNull();
  });

  it('3. Ambiguous product matching returns AMBIGUOUS with candidate list', async () => {
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([
      { name: 'Chicken Thali Classic' },
      { name: 'Chicken Thali Special' },
    ] as any);

    const res = await tools.lookupCatalogPrice({
      tenantId: 'tenant-1',
      query: 'Chicken thali ka price kya hai?',
    });

    expect(res.status).toBe('AMBIGUOUS');
    expect(res.unitPrice).toBeNull();
    expect(res.ambiguousCandidates).toEqual(['Chicken Thali Classic', 'Chicken Thali Special']);
  });

  it('4. Variant-specific price resolves exact variant (Classic vs Special)', async () => {
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([
      { name: 'Chicken Thali Classic' },
      { name: 'Chicken Thali Special' },
    ] as any);
    vi.spyOn(prisma.product, 'findFirst').mockResolvedValue({
      id: 'prod-ct-special',
      name: 'Chicken Thali Special',
      price: '340',
      unit: 'plate',
      inventoryTracked: false,
      stockQuantity: null,
    } as any);

    const res = await tools.lookupCatalogPrice({
      tenantId: 'tenant-1',
      query: 'Chicken Thali Special ka rate kya hai?',
    });

    expect(res.status).toBe('OK');
    expect(res.productName).toBe('Chicken Thali Special');
    expect(res.unitPrice).toBe(340);
  });

  it('5. Hindi price query classifies as PRICE_QUERY', () => {
    expect(isExplicitPriceQuery('चिकन थाली की कीमत क्या है?')).toBe(true);
    expect(classifyVoiceIntent('चिकन थाली कितने का है?').subIntent).toBe('PRICE_QUERY');
  });

  it('6. Hinglish price queries classify as PRICE_QUERY without false positives on non-price turns', () => {
    for (const q of [
      'Chicken thali ka price kya hai?',
      'Kitne ka hai?',
      'Iska rate bataiye.',
      'Daam kya hai?',
    ]) {
      expect(classifyVoiceIntent(q).subIntent).toBe('PRICE_QUERY');
    }
    expect(isExplicitPriceQuery('Okhla Phase 1, 110020')).toBe(false);
    expect(isExplicitPriceQuery('Mera order laga dijiye')).toBe(false);
  });

  it('7. English price queries classify as PRICE_QUERY', () => {
    expect(classifyVoiceIntent('What is the price of Chicken Thali?').subIntent).toBe('PRICE_QUERY');
    expect(classifyVoiceIntent('How much does it cost?').subIntent).toBe('PRICE_QUERY');
  });

  it('8. Repeated price question updates ShadowCallState pendingPriceQuery cleanly', async () => {
    const mem = new ShadowMemoryService();
    const s1 = await mem.recordPriceLookupState({
      tenantId: 'tenant-1',
      sessionKey: 'sess-repeat-price',
      itemQuery: 'Chicken Thali',
      status: 'PRICE_UNAVAILABLE',
      productId: 'prod-ct-1',
      productName: 'Chicken Thali',
      unitPrice: null,
    });
    expect(s1?.pendingPriceQuery?.resolved).toBe(false);

    const s2 = await mem.recordPriceLookupState({
      tenantId: 'tenant-1',
      sessionKey: 'sess-repeat-price',
      itemQuery: 'Chicken Thali',
      status: 'OK',
      productId: 'prod-ct-1',
      productName: 'Chicken Thali',
      unitPrice: 250,
    });
    expect(s2?.pendingPriceQuery?.resolved).toBe(true);
    expect(s2?.pendingPriceQuery?.unitPrice).toBe(250);
  });

  it('9. Unresolved price blocks address collection and premature checkout in application logic', async () => {
    const gate = enforcePriceBeforeCheckoutGate(
      'Ji, pehle main aapka delivery address confirm kar leti hoon. Kya aap apna address bata denge?',
      { resolved: false, itemQuery: 'Chicken Thali', status: 'unavailable' },
      'hindi'
    );
    expect(gate.allowed).toBe(false);
    expect(gate.blockedReason).toBe('unresolved_price_blocks_checkout');
    expect(gate.sanitizedReply).not.toContain('delivery address');
    expect(gate.sanitizedReply).toContain('callback');

    const sessionKey = `sess-price-gate-${Date.now()}`;
    await shadowMemoryService.recordPriceLookupState({
      tenantId: 'tenant-gate-1',
      sessionKey,
      itemQuery: 'Chicken Thali',
      status: 'PRICE_UNAVAILABLE',
      productId: 'prod-ct-null',
      productName: 'Chicken Thali',
      unitPrice: null,
    });
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([{ name: 'Chicken Thali' }] as any);
    vi.spyOn(prisma.product, 'findFirst').mockResolvedValue({
      id: 'prod-ct-null',
      name: 'Chicken Thali',
      price: null,
      unit: 'plate',
      inventoryTracked: false,
      stockQuantity: null,
    } as any);

    const ctx = await knowledgeOrchestrator.prepareVoiceTurnContext({
      tenantId: 'tenant-gate-1',
      sessionId: sessionKey,
      agentName: 'Neha',
      query: 'Chicken thali ka price kya hai?',
      channel: 'VOICE',
      history: [],
    });
    expect(ctx.systemPrompt).toContain('<checkout_gate status="blocked" reason="unresolved_price">');
    await shadowMemoryService.clearSession('tenant-gate-1', sessionKey);
  });

  it('10. Unresolved price blocks order creation even if confirmed=true in shadow state', async () => {
    const sessionKey = `sess-block-order-${Date.now()}`;
    await shadowMemoryService.updateShadowAsync({
      tenantId: 'tenant-block-1',
      sessionKey,
      userMessage: '1 Chicken Thali House No 14, Okhla Phase 1, 110020 confirm order',
      assistantReply: 'Confirm?',
      extraItemLabels: ['Chicken Thali'],
      inventoryResult: {
        itemKey: 'Chicken Thali',
        status: 'available',
        productId: 'prod-ct-1',
        productName: 'Chicken Thali',
        availableQty: 10,
        unitPrice: null,
        unit: 'plate',
      },
    });
    await shadowMemoryService.recordPriceLookupState({
      tenantId: 'tenant-block-1',
      sessionKey,
      itemQuery: 'Chicken Thali',
      status: 'PRICE_UNAVAILABLE',
      productId: 'prod-ct-1',
      productName: 'Chicken Thali',
      unitPrice: null,
    });

    const createSpy = vi.spyOn((knowledgeOrchestrator as any).tools, 'createConfirmedOrder');
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([{ name: 'Chicken Thali' }] as any);

    const prevState = await shadowMemoryService.getState('tenant-block-1', sessionKey);
    const dynamicTools: any[] = [];
    await (knowledgeOrchestrator as any).runVoiceOrderWorkflow({
      tenantId: 'tenant-block-1',
      sessionKey,
      userMessage: 'Haan confirm kar do',
      prevState,
      history: [],
      dynamicTools,
    });

    expect(createSpy).not.toHaveBeenCalled();
    await shadowMemoryService.clearSession('tenant-block-1', sessionKey);
  });

  it('11. Valid price is spoken before checkout via verified <price_grounding> instruction', async () => {
    const sessionKey = `sess-valid-price-${Date.now()}`;
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([{ name: 'Chicken Thali' }] as any);
    vi.spyOn(prisma.product, 'findFirst').mockResolvedValue({
      id: 'prod-ct-1',
      name: 'Chicken Thali',
      price: '250',
      unit: 'plate',
      inventoryTracked: false,
      stockQuantity: null,
    } as any);

    const ctx = await knowledgeOrchestrator.prepareVoiceTurnContext({
      tenantId: 'tenant-valid-1',
      sessionId: sessionKey,
      agentName: 'Neha',
      query: 'Chicken thali ka price kya hai?',
      channel: 'VOICE',
      history: [],
    });

    expect(ctx.systemPrompt).toContain('<price_grounding status="verified">');
    expect(ctx.systemPrompt).toContain('₹250 INR');
    const state = await shadowMemoryService.getState('tenant-valid-1', sessionKey);
    expect(state?.pendingPriceQuery?.resolved).toBe(true);
    expect(state?.pendingPriceQuery?.unitPrice).toBe(250);
    await shadowMemoryService.clearSession('tenant-valid-1', sessionKey);
  });

  it('12. Null price is never converted to ₹0 in cart summary or atomic order creation', async () => {
    const sessionKey = `sess-null-zero-${Date.now()}`;
    await shadowMemoryService.updateShadowAsync({
      tenantId: 'tenant-null-1',
      sessionKey,
      userMessage: '1 Chicken Thali',
      assistantReply: '',
      extraItemLabels: ['Chicken Thali'],
      inventoryResult: {
        itemKey: 'Chicken Thali',
        status: 'available',
        productId: 'prod-ct-null',
        productName: 'Chicken Thali',
        availableQty: 5,
        unitPrice: null,
        unit: 'plate',
      },
    });
    const prevState = await shadowMemoryService.getState('tenant-null-1', sessionKey);
    const dynamicTools: any[] = [];
    vi.spyOn(prisma.product, 'findMany').mockResolvedValue([{ name: 'Chicken Thali' }] as any);

    await (knowledgeOrchestrator as any).runVoiceOrderWorkflow({
      tenantId: 'tenant-null-1',
      sessionKey,
      userMessage: 'Chicken Thali',
      prevState,
      history: [],
      dynamicTools,
    });

    const joinedTools = JSON.stringify(dynamicTools);
    expect(joinedTools).not.toContain('Combined Total: ₹0');
    expect(dynamicTools.some((t) => t.toolName === 'checkout_price_gate')).toBe(true);

    // Server-side financeService.createAtomicOrder also rejects null price
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        order: { findFirst: vi.fn().mockResolvedValue(null) },
        product: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'prod-ct-null',
            name: 'Chicken Thali',
            price: null,
            inventoryTracked: false,
            stockQuantity: 10,
          }),
        },
      };
      return cb(tx);
    });

    await expect(
      financeService.createAtomicOrder('tenant-null-1', {
        customerName: 'Caller',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: `idem-null-${Date.now()}`,
        lineItems: [{ productId: 'prod-ct-null', quantity: 1 }],
      })
    ).rejects.toThrow(/valid verified price/i);

    await shadowMemoryService.clearSession('tenant-null-1', sessionKey);
  });

  it('13. Tenant catalog price isolation scopes product queries strictly by tenantId', async () => {
    const findManySpy = vi.spyOn(prisma.product, 'findMany').mockResolvedValue([]);
    const res = await tools.lookupCatalogPrice({
      tenantId: 'tenant-B-isolated',
      query: 'Chicken thali ka price kya hai?',
    });
    expect(res.status).toBe('NOT_FOUND');
    expect(findManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-B-isolated', isActive: true }),
      })
    );
  });

  it('14. Server-side atomic order creation uses DB price (ignores LLM guesses) when valid', async () => {
    let capturedOrderData: any = null;
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        order: {
          findFirst: vi.fn().mockResolvedValue(null),
          count: vi.fn().mockResolvedValue(0),
          create: vi.fn().mockImplementation(async (args: any) => {
            capturedOrderData = args.data;
            return {
              id: 'ord-1',
              orderNumber: args.data.orderNumber,
              totalAmount: Number(args.data.totalAmount),
              lineItems: [],
            };
          }),
        },
        product: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'prod-ct-1',
            name: 'Chicken Thali',
            price: '250',
            unit: 'plate',
            inventoryTracked: false,
            stockQuantity: 10,
          }),
        },
      };
      return cb(tx);
    });

    await financeService.createAtomicOrder('tenant-1', {
      customerName: 'Abhishek',
      deliveryMode: 'delivery',
      deliveryAddress: 'House No 14, Okhla Phase 1, 110020',
      explicitConfirmation: true,
      idempotencyKey: `idem-ok-${Date.now()}`,
      lineItems: [{ productId: 'prod-ct-1', quantity: 2 }],
    });

    expect(Number(capturedOrderData?.totalAmount)).toBe(500); // 2 * ₹250 from DB
  });

  it('15. Explicit customer confirmation remains mandatory for atomic order creation', async () => {
    await expect(
      financeService.createAtomicOrder('tenant-1', {
        customerName: 'Abhishek',
        deliveryMode: 'pickup',
        explicitConfirmation: false,
        idempotencyKey: `idem-noconfirm-${Date.now()}`,
        lineItems: [{ productId: 'prod-ct-1', quantity: 1 }],
      })
    ).rejects.toThrow(/Explicit caller confirmation/i);
  });
});
