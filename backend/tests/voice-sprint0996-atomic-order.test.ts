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
import { financeService } from '../src/modules/finance/finance.service';
import { DynamicToolsRegistry } from '../src/modules/ai-orchestrator/dynamic-tools.registry';
import { resetToolIdempotencyForTest } from '../src/modules/voice/security/voice-security';

const TENANT_A = 'staging-s0996-tenant-a';
const TENANT_B = 'staging-s0996-tenant-b';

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

describe('Sprint 09.9.6 — Atomic Order Creation & Inventory Management', () => {
  let pgAvailable = false;
  let whId = '';
  let prodSamosaId = '';
  let prodChaiId = '';

  beforeAll(async () => {
    pgAvailable = await isTcpOpen('127.0.0.1', 5435);
    if (!pgAvailable) return;

    await prisma.tenant.upsert({
      where: { id: TENANT_A },
      update: {},
      create: { id: TENANT_A, name: 'Sprint 09.9.6 Tenant A', slug: 's0996-tenant-a' },
    });
    await prisma.tenant.upsert({
      where: { id: TENANT_B },
      update: {},
      create: { id: TENANT_B, name: 'Sprint 09.9.6 Tenant B', slug: 's0996-tenant-b' },
    });

    // Clean up any leftover test orders/movements for idempotent reruns
    await prisma.stockMovement.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.orderLineItem.deleteMany({ where: { tenantId: TENANT_A } });
    await prisma.order.deleteMany({ where: { tenantId: TENANT_A } });

    const wh = await prisma.warehouse.upsert({
      where: { tenantId_code: { tenantId: TENANT_A, code: 'WH-0996' } },
      update: { isActive: true },
      create: {
        tenantId: TENANT_A,
        name: 'Main Kitchen',
        code: 'WH-0996',
        isDefault: true,
        isActive: true,
      },
    });
    whId = wh.id;

    const samosa = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'SAM-0996' } },
      update: { price: 20, stockQuantity: 100, inventoryTracked: true, isActive: true, deletedAt: null },
      create: {
        tenantId: TENANT_A,
        name: 'Samosa',
        sku: 'SAM-0996',
        unit: 'pieces',
        price: 20,
        stockQuantity: 100,
        inventoryTracked: true,
        isActive: true,
      },
    });
    prodSamosaId = samosa.id;

    const chai = await prisma.product.upsert({
      where: { tenantId_sku: { tenantId: TENANT_A, sku: 'CHAI-0996' } },
      update: { price: 15, stockQuantity: 10, inventoryTracked: true, isActive: true, deletedAt: null },
      create: {
        tenantId: TENANT_A,
        name: 'Masala Chai',
        sku: 'CHAI-0996',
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

  it('7, 8, 10, 12. Security & validation gates: missing confirmation, incomplete address, cross-tenant, Redis unavailable', async () => {
    resetToolIdempotencyForTest();
    const tools = new DynamicToolsRegistry();

    // 12. Missing explicit confirmation
    const noConfirm = await tools.createConfirmedOrder({
      tenantId: TENANT_A,
      explicitConfirmation: false,
      customerName: 'Abhishek',
      deliveryMode: 'delivery',
      deliveryAddress: 'House 42, Okhla Phase 1, New Delhi 110020',
      idempotencyKey: 'idem-no-confirm',
      lineItems: [{ productId: 'prod-1', quantity: 2 }],
    });
    expect(noConfirm.status).toBe('VERIFICATION_REQUIRED');

    // 8. Cross-tenant override rejected
    const crossTenant = await tools.createConfirmedOrder({
      tenantId: TENANT_A,
      requestedTenantId: TENANT_B,
      explicitConfirmation: true,
      customerName: 'Abhishek',
      deliveryMode: 'pickup',
      idempotencyKey: 'idem-cross-tenant',
      lineItems: [{ productId: 'prod-1', quantity: 2 }],
    });
    expect(crossTenant.status).toBe('VERIFICATION_REQUIRED');

    // 7. Redis unavailable fail-closed on voice order_create tool
    const redisDown = await tools.createConfirmedOrder({
      tenantId: TENANT_A,
      explicitConfirmation: true,
      failClosedOnRedisUnavailable: true,
      customerName: 'Abhishek',
      deliveryMode: 'pickup',
      idempotencyKey: 'idem-redis-down',
      lineItems: [{ productId: 'prod-1', quantity: 2 }],
    });
    expect(redisDown.status).toBe('ERROR');
    expect(redisDown.summary.toLowerCase()).toContain('unavailable');

    // 10. Incomplete delivery address ("Okhla Phase 1") rejected
    await expect(
      financeService.createAtomicOrder(TENANT_A, {
        customerName: 'Abhishek',
        deliveryMode: 'delivery',
        deliveryAddress: 'Okhla Phase 1',
        explicitConfirmation: true,
        idempotencyKey: 'idem-bad-addr',
        lineItems: [{ productId: 'prod-1', quantity: 2 }],
      })
    ).rejects.toThrow(/complete delivery address/i);
  });

  it('1, 2, 6, 9, 11. Local PG: Multi-line order creation, server-side price, DB idempotency, reservation & fulfillment lifecycle', async () => {
    expect(pgAvailable).toBe(true);

    const order = await financeService.createAtomicOrder(TENANT_A, {
      customerName: 'Abhishek Yadav',
      customerPhone: '+919415129167',
      deliveryMode: 'delivery',
      deliveryAddress: 'House No. 42, Okhla Phase 1, New Delhi 110020',
      explicitConfirmation: true,
      idempotencyKey: 'idem-order-1',
      lineItems: [
        { productId: prodSamosaId, warehouseId: whId, quantity: 20 },
        { productId: prodChaiId, warehouseId: whId, quantity: 5 },
      ],
    });

    // 1 & 2 & 9: Server-side price (20*20 + 5*15 = 475) and 2 OrderLineItems
    expect(order.rawAmount).toBe(475);
    expect(order.lineItems).toHaveLength(2);

    const stockAfterReserve = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(stockAfterReserve?.reservedQuantity).toBe(20);
    expect(stockAfterReserve?.quantity).toBe(100);

    // 6. Duplicate idempotencyKey returns original order without double-reserving
    const dup = await financeService.createAtomicOrder(TENANT_A, {
      customerName: 'Abhishek Yadav',
      deliveryMode: 'delivery',
      deliveryAddress: 'House No. 42, Okhla Phase 1, New Delhi 110020',
      explicitConfirmation: true,
      idempotencyKey: 'idem-order-1',
      lineItems: [{ productId: prodSamosaId, warehouseId: whId, quantity: 20 }],
    });
    expect(dup.id).toBe(order.id);
    const stockAfterDup = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(stockAfterDup?.reservedQuantity).toBe(20);

    // 11. Fulfillment deducts physical stock & clears reservation (exactly once)
    const fulfilled = await financeService.fulfillOrderStock(TENANT_A, order.id);
    expect(fulfilled.status).toBe('Shipped');
    const fulfilledAgain = await financeService.fulfillOrderStock(TENANT_A, order.id);
    expect(fulfilledAgain.status).toBe('Shipped');

    const stockAfterFulfill = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(stockAfterFulfill?.quantity).toBe(80);
    expect(stockAfterFulfill?.reservedQuantity).toBe(0);

    const prodAfterFulfill = await prisma.product.findUnique({ where: { id: prodSamosaId } });
    expect(Number(prodAfterFulfill?.stockQuantity)).toBe(80);

    // Invalid lifecycle: cannot cancel/release a Shipped order
    await expect(financeService.releaseOrderStock(TENANT_A, order.id)).rejects.toThrow(/cannot cancel order/i);
  });

  it('3, 4, 5. Local PG: Insufficient inventory, atomic rollback across multi-line, and concurrent last-stock race', async () => {
    expect(pgAvailable).toBe(true);

    // 5. Transaction rollback: Samosa (10 available) succeeds, Chai (only 5 left, asking 50) fails -> Samosa reservation must roll back!
    const beforeSamosa = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    await expect(
      financeService.createAtomicOrder(TENANT_A, {
        customerName: 'Rollback Tester',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: 'idem-rollback-test',
        lineItems: [
          { productId: prodSamosaId, warehouseId: whId, quantity: 10 },
          { productId: prodChaiId, warehouseId: whId, quantity: 50 },
        ],
      })
    ).rejects.toThrow(/insufficient inventory/i);

    const afterSamosa = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(afterSamosa?.reservedQuantity).toBe(beforeSamosa?.reservedQuantity);

    // 4. Concurrent attempts for the last 5 Chai units: one wins, one fails, zero negative stock
    const [r1, r2] = await Promise.allSettled([
      financeService.createAtomicOrder(TENANT_A, {
        customerName: 'Race 1',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: 'idem-race-1',
        lineItems: [{ productId: prodChaiId, warehouseId: whId, quantity: 5 }],
      }),
      financeService.createAtomicOrder(TENANT_A, {
        customerName: 'Race 2',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: 'idem-race-2',
        lineItems: [{ productId: prodChaiId, warehouseId: whId, quantity: 5 }],
      }),
    ]);
    const wins = [r1, r2].filter((r) => r.status === 'fulfilled');
    const losses = [r1, r2].filter((r) => r.status === 'rejected');
    expect(wins).toHaveLength(1);
    expect(losses).toHaveLength(1);

    const chaiStock = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodChaiId } },
    });
    expect(chaiStock?.reservedQuantity).toBeLessThanOrEqual(chaiStock?.quantity || 0);
  });

  it('13, 14, 15. Local PG: Cancellation exactly once, invalid fulfill-after-cancel, cross-tenant DB rejection, and retry after failure', async () => {
    expect(pgAvailable).toBe(true);

    const beforeStock = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });

    const cancelOrder = await financeService.createAtomicOrder(TENANT_A, {
      customerName: 'Cancel Tester',
      deliveryMode: 'pickup',
      explicitConfirmation: true,
      idempotencyKey: 'idem-cancel-1',
      lineItems: [{ productId: prodSamosaId, warehouseId: whId, quantity: 5 }],
    });

    const cancelled1 = await financeService.releaseOrderStock(TENANT_A, cancelOrder.id);
    expect(cancelled1.status).toBe('Cancelled');
    const cancelled2 = await financeService.releaseOrderStock(TENANT_A, cancelOrder.id);
    expect(cancelled2.status).toBe('Cancelled');

    const afterCancelStock = await prisma.warehouseStock.findUnique({
      where: { warehouseId_productId: { warehouseId: whId, productId: prodSamosaId } },
    });
    expect(afterCancelStock?.reservedQuantity).toBe(beforeStock?.reservedQuantity);
    expect(afterCancelStock?.quantity).toBe(beforeStock?.quantity);

    // Invalid lifecycle: cannot fulfill a Cancelled order
    await expect(financeService.fulfillOrderStock(TENANT_A, cancelOrder.id)).rejects.toThrow(/cannot fulfill cancelled order/i);

    // Cross-tenant rejection on live PG
    await expect(financeService.fulfillOrderStock(TENANT_B, cancelOrder.id)).rejects.toThrow(/not found/i);
    await expect(
      financeService.createAtomicOrder(TENANT_B, {
        customerName: 'Cross Tenant',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: 'idem-cross-tenant-db',
        lineItems: [{ productId: prodSamosaId, warehouseId: whId, quantity: 1 }],
      })
    ).rejects.toThrow(/not found/i);

    // Retry after DB transaction failure using the SAME idempotencyKey
    await expect(
      financeService.createAtomicOrder(TENANT_A, {
        customerName: 'Retry Tester',
        deliveryMode: 'pickup',
        explicitConfirmation: true,
        idempotencyKey: 'idem-retry-1',
        lineItems: [{ productId: prodSamosaId, warehouseId: whId, quantity: 9999 }],
      })
    ).rejects.toThrow(/insufficient inventory/i);

    const retried = await financeService.createAtomicOrder(TENANT_A, {
      customerName: 'Retry Tester',
      deliveryMode: 'pickup',
      explicitConfirmation: true,
      idempotencyKey: 'idem-retry-1',
      lineItems: [{ productId: prodSamosaId, warehouseId: whId, quantity: 1 }],
    });
    expect(retried.id).toBeTruthy();
    expect(retried.rawAmount).toBe(20);
  });
});
