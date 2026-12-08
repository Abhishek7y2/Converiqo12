import { prisma } from '../../config/database';
import { DynamicToolResult } from './orchestrator.types';
import {
  authorizeAndValidateToolCall,
  consumeAtomicToolIdempotencyKey,
} from '../voice/security/voice-security';
import { financeService } from '../finance/finance.service';

export interface DynamicLookupInput {
  tenantId: string;
  query: string;
  callerPhone?: string;
  agentName?: string;
}

export interface InventoryVerificationResult {
  status: 'AVAILABLE' | 'INSUFFICIENT' | 'UNAVAILABLE' | 'NOT_FOUND' | 'PENDING_VERIFICATION';
  productId?: string | null;
  itemName: string;
  requestedQty: number;
  availableQty: number | null;
  unit: string | null;
  unitPrice: number | null;
  totalPrice: number | null;
  summary: string;
}

/**
 * Tenant-scoped, fail-closed read-only live business data lookup.
 * Static RAG is NEVER allowed to guess orders, appointments, or lead status.
 */
export interface CatalogPriceLookupResult {
  status: 'OK' | 'PRICE_UNAVAILABLE' | 'AMBIGUOUS' | 'NOT_FOUND';
  productId?: string | null;
  productName?: string | null;
  unitPrice: number | null;
  currency: 'INR';
  unit?: string | null;
  available: boolean;
  ambiguousCandidates?: string[];
  summary: string;
}

export class DynamicToolsRegistry {
  public async matchTenantCatalogWithDisambiguation(
    tenantId: string,
    utterance: string
  ): Promise<{ matched: string[]; ambiguousCandidates: string[] }> {
    if (!tenantId || !utterance.trim()) {
      return { matched: [], ambiguousCandidates: [] };
    }
    try {
      const products = await prisma.product.findMany({
        where: { tenantId, deletedAt: null, isActive: true },
        select: { name: true },
        take: 150,
      });
      const norm = utterance.toLowerCase();
      const names = Array.from(
        new Set(products.map((p) => p.name.trim()).filter((n) => n.length >= 3))
      );

      // 1. Direct full-name matches (prefer longest non-overlapping matches)
      const directMatches = names
        .filter((name) => norm.includes(name.toLowerCase()))
        .sort((a, b) => b.length - a.length);
      const filteredDirect: string[] = [];
      for (const name of directMatches) {
        const lower = name.toLowerCase();
        if (!filteredDirect.some((kept) => kept.toLowerCase().includes(lower))) {
          filteredDirect.push(name);
        }
      }
      if (filteredDirect.length > 0) {
        return { matched: filteredDirect, ambiguousCandidates: [] };
      }

      // 2. Partial token disambiguation (e.g., "Paneer" matching multiple active Paneer dishes)
      const stopWords = new Set([
        'i', 'want', 'to', 'order', 'for', 'pickup', 'delivery', 'please', 'give', 'me',
        'add', 'also', 'and', 'with', 'the', 'a', 'an', 'of', 'plates', 'plate', 'pieces',
        'piece', 'cups', 'cup', 'kg', 'remove', 'change', 'make', 'chahiye', 'mangwana', 'ek', 'do',
      ]);
      const queryTokens = norm
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 4 && !stopWords.has(t) && !/^\d+$/.test(t));

      if (queryTokens.length > 0) {
        const partial = names.filter((name) => {
          const nTokens = name.toLowerCase().split(/\s+/);
          return queryTokens.some((qt) => nTokens.includes(qt));
        });
        if (partial.length === 1) {
          return { matched: partial, ambiguousCandidates: [] };
        }
        if (partial.length > 1) {
          return { matched: [], ambiguousCandidates: partial.slice(0, 5) };
        }
      }

      return { matched: [], ambiguousCandidates: [] };
    } catch {
      return { matched: [], ambiguousCandidates: [] };
    }
  }

  public async matchTenantCatalogItems(
    tenantId: string,
    utterance: string
  ): Promise<string[]> {
    const res = await this.matchTenantCatalogWithDisambiguation(tenantId, utterance);
    return res.matched;
  }

  /**
   * Read-only catalog pricing lookup. Never modifies/reserves inventory and never substitutes 0 for null price.
   */
  public async lookupCatalogPrice(input: {
    tenantId: string;
    query: string;
  }): Promise<CatalogPriceLookupResult> {
    if (!input.tenantId || !input.query.trim()) {
      return {
        status: 'NOT_FOUND',
        unitPrice: null,
        currency: 'INR',
        available: false,
        summary: 'Catalog price lookup requires tenant and product query.',
      };
    }

    const match = await this.matchTenantCatalogWithDisambiguation(input.tenantId, input.query);
    if (match.ambiguousCandidates.length > 1) {
      return {
        status: 'AMBIGUOUS',
        unitPrice: null,
        currency: 'INR',
        available: true,
        ambiguousCandidates: match.ambiguousCandidates,
        summary: `Multiple catalog variants matched: ${match.ambiguousCandidates.join(', ')}. Ask the caller which variant they want before quoting a price.`,
      };
    }

    const targetName = match.matched[0] || '';
    const product = targetName
      ? await prisma.product.findFirst({
          where: {
            tenantId: input.tenantId,
            deletedAt: null,
            isActive: true,
            name: { contains: targetName, mode: 'insensitive' },
          },
          select: {
            id: true,
            name: true,
            price: true,
            unit: true,
            inventoryTracked: true,
            stockQuantity: true,
          },
        })
      : null;

    if (!product) {
      return {
        status: 'NOT_FOUND',
        unitPrice: null,
        currency: 'INR',
        available: false,
        summary: `No active catalog product matched "${input.query.trim()}". Price is not confirmed in catalog.`,
      };
    }

    const rawPrice = product.price;
    const numericPrice =
      rawPrice !== null && rawPrice !== undefined ? Number(rawPrice) : NaN;
    const available = !product.inventoryTracked || (product.stockQuantity ?? 0) > 0;

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return {
        status: 'PRICE_UNAVAILABLE',
        productId: product.id,
        productName: product.name,
        unitPrice: null,
        currency: 'INR',
        unit: product.unit || null,
        available,
        summary: `Product "${product.name}" (ID: ${product.id}) is in catalog, but verified price is currently unavailable.`,
      };
    }

    return {
      status: 'OK',
      productId: product.id,
      productName: product.name,
      unitPrice: numericPrice,
      currency: 'INR',
      unit: product.unit || null,
      available,
      summary: `Verified catalog price for ${product.name} (${product.unit || 'unit'}): ₹${numericPrice} INR (ID: ${product.id}, available=${available}).`,
    };
  }

  /**
   * Read-only catalog menu listing for general menu / veg / non-veg queries.
   */
  public async listTenantCatalogMenu(input: {
    tenantId: string;
    dietaryFilter?: 'VEG' | 'NON_VEG' | null;
  }): Promise<DynamicToolResult> {
    if (!input.tenantId) {
      return {
        toolName: 'catalog_menu_list',
        status: 'NOT_FOUND',
        summary: 'Tenant context required to list catalog menu.',
      };
    }

    const products = await prisma.product.findMany({
      where: {
        tenantId: input.tenantId,
        deletedAt: null,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        price: true,
        unit: true,
      },
      take: 25,
      orderBy: { createdAt: 'asc' },
    });

    const nonVegRe = /\b(chicken|mutton|fish|egg|non[-\s]?veg|keema|prawns?)\b/i;
    const filtered =
      input.dietaryFilter === 'NON_VEG'
        ? products.filter((p) => nonVegRe.test(p.name))
        : input.dietaryFilter === 'VEG'
          ? products.filter((p) => !nonVegRe.test(p.name))
          : products;

    if (filtered.length === 0) {
      return {
        toolName: 'catalog_menu_list',
        status: 'NOT_FOUND',
        summary: `No active ${input.dietaryFilter || ''} catalog products found for this tenant.`.trim(),
      };
    }

    const formatted = filtered.slice(0, 6).map((p) => {
      const priceNum = p.price !== null && p.price !== undefined ? Number(p.price) : NaN;
      return Number.isFinite(priceNum) && priceNum > 0
        ? `${p.name} (₹${priceNum})`
        : p.name;
    });

    return {
      toolName: 'catalog_menu_list',
      status: 'OK',
      summary: `Verified ${input.dietaryFilter || 'menu'} catalog options: ${formatted.join(', ')}.`,
    };
  }

  /**
   * Verifies product unit, price, and live warehouse stock against Prisma before
   * making any inventory availability or unavailability claims.
   */
  public async verifyProductInventory(input: {
    tenantId: string;
    itemName: string;
    requestedQuantity: number;
  }): Promise<InventoryVerificationResult> {
    const { tenantId, itemName, requestedQuantity } = input;
    if (!tenantId || !itemName.trim()) {
      return {
        status: 'PENDING_VERIFICATION',
        itemName,
        requestedQty: requestedQuantity,
        availableQty: null,
        unit: null,
        unitPrice: null,
        totalPrice: null,
        summary: 'Inventory verification is pending because tenant or product name is missing.',
      };
    }

    try {
      const product = await prisma.product.findFirst({
        where: {
          tenantId,
          deletedAt: null,
          isActive: true,
          name: { contains: itemName.trim(), mode: 'insensitive' },
        },
        include: {
          warehouseStocks: {
            select: { quantity: true, reservedQuantity: true },
          },
        },
      });

      if (!product) {
        return {
          status: 'NOT_FOUND',
          itemName,
          requestedQty: requestedQuantity,
          availableQty: null,
          unit: null,
          unitPrice: null,
          totalPrice: null,
          summary: `No active catalog product matched "${itemName}". Inventory verification is pending.`,
        };
      }

      const unitPrice = product.price ? Number(product.price) : null;
      if (!product.inventoryTracked) {
        return {
          status: 'PENDING_VERIFICATION',
          productId: product.id,
          itemName: product.name,
          requestedQty: requestedQuantity,
          availableQty: null,
          unit: product.unit || null,
          unitPrice,
          totalPrice: unitPrice !== null ? unitPrice * requestedQuantity : null,
          summary: `${product.name} (${product.unit || 'unit'}) does not have live stock tracking enabled; availability verification is pending.`,
        };
      }

      const warehouseAvailable =
        product.warehouseStocks && product.warehouseStocks.length > 0
          ? product.warehouseStocks.reduce(
              (sum, ws) => sum + Math.max(0, (ws.quantity || 0) - (ws.reservedQuantity || 0)),
              0
            )
          : product.stockQuantity ?? 0;

      const totalPrice = unitPrice !== null ? unitPrice * requestedQuantity : null;
      if (warehouseAvailable >= requestedQuantity) {
        return {
          status: 'AVAILABLE',
          productId: product.id,
          itemName: product.name,
          requestedQty: requestedQuantity,
          availableQty: warehouseAvailable,
          unit: product.unit || null,
          unitPrice,
          totalPrice,
          summary: `Verified: ${warehouseAvailable} ${product.unit || 'units'} of ${product.name} available (${requestedQuantity} requested, unit price ₹${unitPrice ?? 'N/A'}).`,
        };
      }

      return {
        status: warehouseAvailable > 0 ? 'INSUFFICIENT' : 'UNAVAILABLE',
        productId: product.id,
        itemName: product.name,
        requestedQty: requestedQuantity,
        availableQty: warehouseAvailable,
        unit: product.unit || null,
        unitPrice,
        totalPrice,
        summary: `Verified inventory: only ${warehouseAvailable} ${product.unit || 'units'} of ${product.name} available (caller requested ${requestedQuantity}).`,
      };
    } catch {
      return {
        status: 'PENDING_VERIFICATION',
        itemName,
        requestedQty: requestedQuantity,
        availableQty: null,
        unit: null,
        unitPrice: null,
        totalPrice: null,
        summary: 'Inventory service is currently unavailable; availability verification is pending.',
      };
    }
  }

  /**
   * Voice-safe atomic order creation tool (`order_create`).
   * Enforces allowlist authorization, explicit caller confirmation, Redis/DB idempotency,
   * complete delivery address, and server-side product/price/stock verification.
   */
  public async createConfirmedOrder(input: {
    tenantId: string;
    requestedTenantId?: string;
    explicitConfirmation: boolean;
    triggeredFromUntrustedContent?: boolean;
    failClosedOnRedisUnavailable?: boolean;
    customerName: string;
    customerPhone?: string;
    deliveryMode: 'delivery' | 'pickup' | 'dine-in';
    deliveryAddress?: string;
    idempotencyKey: string;
    lineItems: Array<{ productId: string; warehouseId?: string; quantity: number }>;
  }): Promise<DynamicToolResult & { order?: any }> {
    const auth = authorizeAndValidateToolCall({
      toolName: 'order_create',
      sessionTenantId: input.tenantId,
      requireConfirmed: true,
      explicitlyConfirmed: input.explicitConfirmation,
      triggeredByUntrustedContent: input.triggeredFromUntrustedContent,
      idempotencyKey: input.idempotencyKey,
      rawArgs: {
        ...(input.requestedTenantId ? { tenantId: input.requestedTenantId } : {}),
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        deliveryMode: input.deliveryMode,
        deliveryAddress: input.deliveryAddress,
        idempotencyKey: input.idempotencyKey,
        lineItems: input.lineItems,
      },
    });
    if (!auth.allowed) {
      if (auth.duplicate && input.idempotencyKey) {
        const existing = await prisma.order.findFirst({
          where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey },
          include: { lineItems: true },
        });
        if (existing) {
          return {
            toolName: 'order_create',
            status: 'OK',
            summary: `Order ${existing.orderNumber} already created (idempotent replay).`,
            order: existing,
          };
        }
      }
      return {
        toolName: 'order_create',
        status: 'VERIFICATION_REQUIRED',
        summary: auth.reason || 'Order creation not authorized.',
      };
    }

    const idem = await consumeAtomicToolIdempotencyKey({
      tenantId: input.tenantId,
      toolName: 'order_create',
      idempotencyKey: input.idempotencyKey,
      failClosedOnRedisUnavailable:
        input.failClosedOnRedisUnavailable ??
        (process.env.NODE_ENV !== 'test' && !process.env.VITEST),
    });
    if (!idem.accepted) {
      if (idem.backend === 'unavailable') {
        return {
          toolName: 'order_create',
          status: 'ERROR',
          summary: idem.reason || 'Idempotency store unavailable; refusing duplicate-risk order.',
        };
      }
      // Duplicate key in Redis: look up original order in DB (final source of truth)
      const existing = await prisma.order.findFirst({
        where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey },
        include: { lineItems: true },
      });
      if (existing) {
        return {
          toolName: 'order_create',
          status: 'OK',
          summary: `Order ${existing.orderNumber} already created (idempotent replay).`,
          order: existing,
        };
      }
      return {
        toolName: 'order_create',
        status: 'ERROR',
        summary: 'Duplicate order idempotency key rejected.',
      };
    }

    try {
      const order = await financeService.createAtomicOrder(input.tenantId, {
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        deliveryMode: input.deliveryMode,
        deliveryAddress: input.deliveryAddress,
        explicitConfirmation: input.explicitConfirmation,
        idempotencyKey: input.idempotencyKey,
        lineItems: input.lineItems,
      });
      return {
        toolName: 'order_create',
        status: 'OK',
        summary: `Order ${order.orderNumber} confirmed for ${order.itemsSummary} (Total: ${order.totalAmount}).`,
        order,
      };
    } catch (err: any) {
      return {
        toolName: 'order_create',
        status: 'ERROR',
        summary: err?.message || 'Failed to create order.',
      };
    }
  }

  public async execute(input: DynamicLookupInput): Promise<DynamicToolResult[]> {
    const { tenantId, query, callerPhone, agentName } = input;
    if (!tenantId) {
      return [
        {
          toolName: 'tenant_scope_guard',
          status: 'VERIFICATION_REQUIRED',
          summary: 'Tenant context is required before accessing live business records.',
        },
      ];
    }

    const results: DynamicToolResult[] = [];
    const orderIdMatch = query.match(/#\s*([a-z0-9-]{3,32})/i);
    const phoneMatch = query.match(/(\+?\d[\d\s\-]{8,14}\d)/);
    const extractedPhone = phoneMatch ? phoneMatch[1].replace(/[^\d]/g, '').slice(-10) : undefined;
    const effectivePhone = callerPhone || extractedPhone;
    const isOrderCapableAgent =
      !agentName ||
      /annapurna|annpurna|anshika|food|delivery|ecommerce|e-commerce|shop|store|order|billing|invoice|chloe|david/i.test(
        agentName
      );
    const isNewOrderIntent = /\b(order\s+kar(na|ana|wana|waana)|place\s+(an?\s+)?order|want\s+to\s+order|chahiye|mangwana)\b/i.test(
      query
    );
    const wantsOrder =
      isOrderCapableAgent &&
      !isNewOrderIntent &&
      (/\b(mera\s+order|my\s+order|order\s+status|order\s+kahan|invoice|payment|shipment|delivery\s+status|tracking|bill)\b/i.test(
        query
      ) ||
        Boolean(orderIdMatch));
    const wantsAppointment = /\b(appointment|appointments|booking|bookings|slot|schedule)\b/i.test(query);
    const wantsLead = /\b(lead|leads|crm|status|ticket)\b/i.test(query);

    if (wantsOrder && (effectivePhone || orderIdMatch)) {
      results.push(await this.lookupOrder(tenantId, orderIdMatch?.[1], effectivePhone));
    }

    if (wantsAppointment) {
      if (effectivePhone) {
        results.push(await this.lookupAppointment(tenantId, effectivePhone));
      } else {
        results.push({
          toolName: 'caller_verification',
          status: 'VERIFICATION_REQUIRED',
          summary: 'Caller phone number is required to look up appointment details.',
        });
      }
    }

    if (wantsLead) {
      if (effectivePhone) {
        results.push(await this.lookupLead(tenantId, effectivePhone));
      } else {
        results.push({
          toolName: 'caller_verification',
          status: 'VERIFICATION_REQUIRED',
          summary: 'Caller phone number is required to look up your CRM or ticket status.',
        });
      }
    }

    if (results.length === 0) {
      if (effectivePhone) {
        results.push(await this.lookupLead(tenantId, effectivePhone));
      } else {
        return [
          {
            toolName: 'caller_verification',
            status: 'VERIFICATION_REQUIRED',
            summary: wantsOrder
              ? 'Caller phone number or order/reference ID is required to look up live order records.'
              : 'Caller phone number or booking/reference ID is required to look up your appointment or status.',
          },
        ];
      }
    }

    return results;
  }

  private async lookupOrder(
    tenantId: string,
    orderNumber?: string,
    callerPhone?: string
  ): Promise<DynamicToolResult> {
    try {
      const orderModel = (prisma as any).order;
      if (!orderModel?.findFirst) {
        return {
          toolName: 'lookup_order',
          status: 'NOT_FOUND',
          summary: 'No matching order found for this account.',
        };
      }

      const where: any = { tenantId };
      if (orderNumber) {
        where.OR = [{ orderNumber: { equals: orderNumber, mode: 'insensitive' } }, { id: orderNumber }];
      } else if (callerPhone) {
        where.contact = { phone: callerPhone };
      }

      const order = await orderModel.findFirst({
        where,
        orderBy: { createdAt: 'desc' },
        select: { id: true, orderNumber: true, status: true, totalAmount: true, createdAt: true },
      });

      if (!order) {
        return {
          toolName: 'lookup_order',
          status: 'NOT_FOUND',
          summary: orderNumber
            ? `Order #${orderNumber} was not found in your account.`
            : 'No recent orders found for this phone number.',
        };
      }

      return {
        toolName: 'lookup_order',
        status: 'OK',
        summary: `Order ${order.orderNumber || order.id} is currently ${order.status} (Total: ${order.totalAmount ?? 'N/A'}).`,
        data: order,
      };
    } catch {
      return {
        toolName: 'lookup_order',
        status: 'ERROR',
        summary: 'Unable to retrieve live order status right now.',
      };
    }
  }

  private async lookupAppointment(tenantId: string, callerPhone: string): Promise<DynamicToolResult> {
    try {
      const apptModel = (prisma as any).appointment;
      if (!apptModel?.findFirst) {
        return {
          toolName: 'lookup_appointment',
          status: 'NOT_FOUND',
          summary: 'No upcoming appointments found.',
        };
      }
      const appt = await apptModel.findFirst({
        where: { tenantId, contact: { phone: callerPhone } },
        orderBy: { scheduledAt: 'desc' },
        select: { id: true, title: true, status: true, scheduledAt: true },
      });
      if (!appt) {
        return {
          toolName: 'lookup_appointment',
          status: 'NOT_FOUND',
          summary: 'No upcoming appointments found for your phone number.',
        };
      }
      return {
        toolName: 'lookup_appointment',
        status: 'OK',
        summary: `Appointment "${appt.title}" is ${appt.status} (Scheduled: ${appt.scheduledAt}).`,
        data: appt,
      };
    } catch {
      return {
        toolName: 'lookup_appointment',
        status: 'ERROR',
        summary: 'Unable to retrieve appointment details right now.',
      };
    }
  }

  private async lookupLead(tenantId: string, callerPhone: string): Promise<DynamicToolResult> {
    try {
      const digits = callerPhone.replace(/[^\d]/g, '').slice(-10);
      const lead = await prisma.lead.findFirst({
        where: {
          tenantId,
          OR: [
            { phone: callerPhone },
            ...(digits.length >= 10
              ? [{ normalizedPhone: { endsWith: digits } }, { phone: { endsWith: digits } }]
              : []),
          ],
        },
        orderBy: { updatedAt: 'desc' },
        select: { id: true, name: true, status: true, phone: true, source: true, email: true },
      });
      if (!lead) {
        return {
          toolName: 'lookup_lead',
          status: 'NOT_FOUND',
          summary: 'No CRM record found for this phone number.',
        };
      }
      return {
        toolName: 'lookup_lead',
        status: 'OK',
        summary: `CRM Lead "${lead.name}" (${lead.phone || lead.email || 'no phone'}): status=${lead.status}, source=${lead.source || 'CRM'}.`,
        data: lead,
      };
    } catch {
      return {
        toolName: 'lookup_lead',
        status: 'ERROR',
        summary: 'Unable to retrieve CRM record right now.',
      };
    }
  }

  private async listRecentAppointments(tenantId: string): Promise<DynamicToolResult> {
    try {
      const apptModel = (prisma as any).appointment;
      if (!apptModel?.findMany) {
        return {
          toolName: 'list_recent_appointments',
          status: 'NOT_FOUND',
          summary: 'No appointments module data available.',
        };
      }
      const rows = await apptModel.findMany({
        where: { tenantId },
        orderBy: { scheduledAt: 'desc' },
        take: 3,
        select: { id: true, title: true, status: true, scheduledAt: true },
      });
      if (!rows || rows.length === 0) {
        return {
          toolName: 'list_recent_appointments',
          status: 'NOT_FOUND',
          summary: 'No upcoming appointments found in CRM.',
        };
      }
      const summary = rows
        .map((a: any) => `"${a.title}" (${a.status} at ${new Date(a.scheduledAt).toLocaleString('en-IN')})`)
        .join('; ');
      return {
        toolName: 'list_recent_appointments',
        status: 'OK',
        summary: `Recent CRM appointments (${rows.length}): ${summary}.`,
        data: { appointments: rows },
      };
    } catch {
      return {
        toolName: 'list_recent_appointments',
        status: 'ERROR',
        summary: 'Unable to retrieve CRM appointments right now.',
      };
    }
  }

  private async listRecentLeads(tenantId: string): Promise<DynamicToolResult> {
    try {
      const [totalCount, leads] = await Promise.all([
        prisma.lead.count({ where: { tenantId } }),
        prisma.lead.findMany({
          where: { tenantId },
          orderBy: { updatedAt: 'desc' },
          take: 3,
          select: { id: true, name: true, status: true, phone: true, source: true },
        }),
      ]);
      if (leads.length === 0) {
        return {
          toolName: 'list_recent_leads',
          status: 'NOT_FOUND',
          summary: 'No leads found in CRM yet.',
        };
      }
      const summary = leads
        .map((l) => `${l.name} (${l.status}${l.phone ? `, ${l.phone}` : ''})`)
        .join('; ');
      return {
        toolName: 'list_recent_leads',
        status: 'OK',
        summary: `Total CRM leads: ${totalCount}. Latest: ${summary}.`,
        data: { totalCount, leads },
      };
    } catch {
      return {
        toolName: 'list_recent_leads',
        status: 'ERROR',
        summary: 'Unable to retrieve CRM leads right now.',
      };
    }
  }
}

export const dynamicToolsRegistry = new DynamicToolsRegistry();
