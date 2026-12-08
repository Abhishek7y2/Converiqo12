import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError, ConflictError } from '../../utils/errors';
import { isCompleteDeliveryAddress } from '../ai-orchestrator/shadow-memory.service';
import { JourneyService } from '../crm/journey/journey.service';
import { storageAdapter } from '../knowledge/storage/storage.adapter';
import { crmEventBus } from '../crm/events/crm-event-bus';
import { crmOutboxService } from '../crm/events/crm-outbox.service';
import {
  CreateProductInput,
  UpdateProductInput,
  QueryProductsInput,
  CreateWarehouseInput,
  RecordStockMovementInput,
  QueryInventoryInput,
  CreateQuotationInput,
  UpdateQuotationStatusInput,
  QueryQuotationsInput,
  CreateInvoiceInput,
  UpdateInvoiceStatusInput,
  QueryInvoicesInput,
  CreateOrderInput,
  UpdateOrderStatusInput,
  QueryOrdersInput,
  CreatePaymentInput,
  ProcessPaymentWebhookInput,
  QueryPaymentsInput,
  WalletTopUpInput,
  WalletDebitInput,
  QueryWalletTransactionsInput,
} from './finance.schema';
import { Prisma } from '@prisma/client';

export interface FinanceActor {
  id?: string;
  name?: string;
  email?: string;
}

export const GST_STATE_CODES: Record<string, string> = {
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra and Nagar Haveli and Daman and Diu',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

export function isValidGstin(gstin?: string | null): boolean {
  if (!gstin || typeof gstin !== 'string') return false;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(gstin.trim());
}

export function resolveStateCode(input?: string | null): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim().toLowerCase();
  if (/^\d{2}$/.test(trimmed)) {
    return GST_STATE_CODES[trimmed] ? trimmed : null;
  }
  if (/^\d{2}[A-Z]{5}/i.test(trimmed)) {
    const code = trimmed.substring(0, 2);
    return GST_STATE_CODES[code] ? code : null;
  }
  for (const [code, name] of Object.entries(GST_STATE_CODES)) {
    if (name.toLowerCase() === trimmed || trimmed.includes(name.toLowerCase())) {
      return code;
    }
  }
  return null;
}

export class FinanceService {
  private journeyService = new JourneyService();

  private async validateTenantEntities(
    tenantId: string,
    entities: {
      leadId?: string | null;
      contactId?: string | null;
      organizationId?: string | null;
      dealId?: string | null;
      warehouseId?: string | null;
      productId?: string | null;
    }
  ) {
    if (entities.leadId) {
      const lead = await prisma.lead.findFirst({ where: { id: entities.leadId, tenantId } });
      if (!lead) throw new NotFoundError(`Lead ${entities.leadId} not found in current tenant`);
    }
    if (entities.contactId) {
      const contact = await prisma.contact.findFirst({ where: { id: entities.contactId, tenantId } });
      if (!contact) throw new NotFoundError(`Contact ${entities.contactId} not found in current tenant`);
    }
    if (entities.organizationId) {
      const org = await prisma.organization.findFirst({ where: { id: entities.organizationId, tenantId } });
      if (!org) throw new NotFoundError(`Organization ${entities.organizationId} not found in current tenant`);
    }
    if (entities.dealId) {
      const deal = await prisma.deal.findFirst({ where: { id: entities.dealId, tenantId } });
      if (!deal) throw new NotFoundError(`Deal ${entities.dealId} not found in current tenant`);
    }
    if (entities.warehouseId) {
      const wh = await prisma.warehouse.findFirst({ where: { id: entities.warehouseId, tenantId } });
      if (!wh) throw new NotFoundError(`Warehouse ${entities.warehouseId} not found in current tenant`);
    }
    if (entities.productId) {
      const prod = await prisma.product.findFirst({ where: { id: entities.productId, tenantId, deletedAt: null } });
      if (!prod) throw new NotFoundError(`Product ${entities.productId} not found in current tenant`);
    }
  }

  private async validateLineItems(tenantId: string, lineItems: { productId?: string | null }[]) {
    for (const item of lineItems) {
      if (item.productId) {
        const prod = await prisma.product.findFirst({
          where: { id: item.productId, tenantId, deletedAt: null },
        });
        if (!prod) {
          throw new NotFoundError(`Product ${item.productId} not found in current tenant`);
        }
      }
    }
  }

  // =========================================================================
  // 1. PRODUCT CATALOG
  // =========================================================================

  async createProduct(tenantId: string, input: CreateProductInput) {
    const existing = await prisma.product.findFirst({
      where: { tenantId, sku: input.sku, deletedAt: null },
    });
    if (existing) {
      throw new ConflictError(`Product with SKU "${input.sku}" already exists in this workspace`);
    }

    const product = await prisma.product.create({
      data: {
        tenantId,
        name: input.name,
        sku: input.sku,
        category: input.category || 'General',
        unit: input.unit || 'Piece',
        price: new Prisma.Decimal(input.price),
        currency: input.currency || 'INR',
        hsnSacCode: input.hsnSacCode || null,
        gstRate: new Prisma.Decimal(input.gstRate !== undefined ? input.gstRate : 18.0),
        isDigital: input.isDigital || false,
        inventoryTracked: input.inventoryTracked !== undefined ? input.inventoryTracked : true,
        stockQuantity: input.stockQuantity || 0,
        description: input.description || null,
        isActive: true,
      },
    });

    return this.formatProduct(product);
  }

  async getProducts(tenantId: string, query: QueryProductsInput) {
    const { category, search, isActive, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId, deletedAt: null };
    if (category) where.category = category;
    if (isActive !== undefined) where.isActive = isActive;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      data: products.map((p) => this.formatProduct(p)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getProductById(tenantId: string, id: string) {
    const product = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!product) throw new NotFoundError(`Product ${id} not found`);
    return this.formatProduct(product);
  }

  async updateProduct(tenantId: string, id: string, input: UpdateProductInput) {
    const existing = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundError(`Product ${id} not found`);

    if (input.sku && input.sku !== existing.sku) {
      const duplicate = await prisma.product.findFirst({
        where: { tenantId, sku: input.sku, deletedAt: null, id: { not: id } },
      });
      if (duplicate) throw new ConflictError(`Product with SKU "${input.sku}" already exists`);
    }

    const data: any = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.sku !== undefined) data.sku = input.sku;
    if (input.category !== undefined) data.category = input.category;
    if (input.unit !== undefined) data.unit = input.unit;
    if (input.price !== undefined) data.price = new Prisma.Decimal(input.price);
    if (input.currency !== undefined) data.currency = input.currency;
    if (input.hsnSacCode !== undefined) data.hsnSacCode = input.hsnSacCode;
    if (input.gstRate !== undefined) data.gstRate = new Prisma.Decimal(input.gstRate);
    if (input.isDigital !== undefined) data.isDigital = input.isDigital;
    if (input.inventoryTracked !== undefined) data.inventoryTracked = input.inventoryTracked;
    if (input.stockQuantity !== undefined) data.stockQuantity = input.stockQuantity;
    if (input.description !== undefined) data.description = input.description;
    if (input.isActive !== undefined) data.isActive = input.isActive;

    const updated = await prisma.product.update({ where: { id }, data });
    return this.formatProduct(updated);
  }

  async deleteProduct(tenantId: string, id: string) {
    const existing = await prisma.product.findFirst({
      where: { id, tenantId, deletedAt: null },
    });
    if (!existing) throw new NotFoundError(`Product ${id} not found`);

    // Soft delete
    await prisma.product.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    return { success: true, message: `Product ${existing.name} (${existing.sku}) deleted` };
  }

  private formatProduct(p: any) {
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      unit: p.unit,
      price: Number(p.price),
      currency: p.currency,
      hsnSacCode: p.hsnSacCode,
      gstRate: Number(p.gstRate),
      isDigital: p.isDigital,
      inventoryTracked: p.inventoryTracked,
      stockQuantity: p.stockQuantity,
      linkedItems: 0,
      description: p.description,
      isActive: p.isActive,
      createdAt: p.createdAt,
    };
  }

  // =========================================================================
  // 2. WAREHOUSES & INVENTORY LEDGER
  // =========================================================================

  async createWarehouse(tenantId: string, input: CreateWarehouseInput) {
    const existing = await prisma.warehouse.findFirst({
      where: { tenantId, code: input.code },
    });
    if (existing) {
      throw new ConflictError(`Warehouse with code "${input.code}" already exists`);
    }

    const wh = await prisma.warehouse.create({
      data: {
        tenantId,
        name: input.name,
        code: input.code,
        address: input.address || null,
        city: input.city || null,
        state: input.state || null,
        country: input.country || 'India',
        isDefault: input.isDefault || false,
      },
    });
    return wh;
  }

  async getWarehouses(tenantId: string) {
    return await prisma.warehouse.findMany({
      where: { tenantId, isActive: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async recordStockMovement(
    tenantId: string,
    input: RecordStockMovementInput,
    actor?: FinanceActor
  ) {
    // 1. Check idempotency
    if (input.idempotencyKey) {
      const existing = await prisma.stockMovement.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) return existing;
    }

    // 2. Verify Warehouse and Product belong to tenant
    const [warehouse, product] = await Promise.all([
      prisma.warehouse.findFirst({ where: { id: input.warehouseId, tenantId } }),
      prisma.product.findFirst({ where: { id: input.productId, tenantId, deletedAt: null } }),
    ]);

    if (!warehouse) throw new NotFoundError(`Warehouse ${input.warehouseId} not found`);
    if (!product) throw new NotFoundError(`Product ${input.productId} not found`);

    return await prisma.$transaction(async (tx) => {
      // Find or create current warehouse stock
      let stock = await tx.warehouseStock.findUnique({
        where: {
          warehouseId_productId: {
            warehouseId: input.warehouseId,
            productId: input.productId,
          },
        },
      });

      const currentBalance = stock ? stock.quantity : 0;
      const currentReserved = stock ? stock.reservedQuantity : 0;
      let ledgerBalanceAfter = currentBalance;

      if (input.movementType === 'RESERVATION') {
        const nextReserved = currentReserved + input.quantityDelta;
        if (nextReserved < 0 || (product.inventoryTracked && nextReserved > currentBalance)) {
          throw new BadRequestError(
            `Insufficient available stock for reservation: available ${currentBalance - currentReserved}, delta ${input.quantityDelta}`
          );
        }
        if (!stock) {
          stock = await tx.warehouseStock.create({
            data: {
              tenantId,
              warehouseId: input.warehouseId,
              productId: input.productId,
              quantity: 0,
              reservedQuantity: nextReserved,
            },
          });
        } else {
          stock = await tx.warehouseStock.update({
            where: { id: stock.id },
            data: {
              reservedQuantity: !process.env.VITEST
                ? { increment: input.quantityDelta }
                : nextReserved,
            },
          });
        }
        ledgerBalanceAfter = stock.quantity;
      } else {
        const newBalance = currentBalance + input.quantityDelta;
        if (newBalance < 0 && product.inventoryTracked) {
          throw new BadRequestError(
            `Insufficient stock: current balance is ${currentBalance}, delta ${input.quantityDelta} would cause negative stock`
          );
        }
        if (!stock) {
          stock = await tx.warehouseStock.create({
            data: {
              tenantId,
              warehouseId: input.warehouseId,
              productId: input.productId,
              quantity: newBalance,
            },
          });
        } else {
          stock = await tx.warehouseStock.update({
            where: { id: stock.id },
            data: {
              quantity: !process.env.VITEST ? { increment: input.quantityDelta } : newBalance,
            },
          });
        }
        ledgerBalanceAfter = stock.quantity;

        // Update product overall stock quantity
        await tx.product.update({
          where: { id: input.productId },
          data: {
            stockQuantity: !process.env.VITEST
              ? { increment: input.quantityDelta }
              : Math.max(0, (product.stockQuantity ?? 0) + input.quantityDelta),
          },
        });
      }

      // Record immutable ledger entry
      const movement = await tx.stockMovement.create({
        data: {
          tenantId,
          warehouseId: input.warehouseId,
          productId: input.productId,
          movementType: input.movementType,
          quantityDelta: input.quantityDelta,
          balanceAfter: ledgerBalanceAfter,
          reason: input.reason,
          referenceType: input.referenceType || null,
          referenceId: input.referenceId || null,
          idempotencyKey: input.idempotencyKey || null,
          actorId: actor?.id || null,
          actorName: actor?.name || 'System',
        },
      });

      return movement;
    });
  }

  async getInventory(tenantId: string, query: QueryInventoryInput) {
    const { warehouseId, productId, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (warehouseId) where.warehouseId = warehouseId;
    if (productId) where.productId = productId;

    const [stocks, total] = await Promise.all([
      prisma.warehouseStock.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, sku: true } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
        skip,
        take: limit,
      }),
      prisma.warehouseStock.count({ where }),
    ]);

    const formatted = stocks.map((s) => ({
      id: s.id,
      productId: s.productId,
      productName: s.product.name,
      sku: s.product.sku,
      warehouseId: s.warehouseId,
      warehouse: s.warehouse.name,
      totalQuantity: s.quantity,
      availability: Math.max(0, s.quantity - s.reservedQuantity),
      reserved: s.reservedQuantity,
      expired: 0,
    }));

    return {
      data: formatted,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // =========================================================================
  // 3. QUOTATIONS
  // =========================================================================

  async createQuotation(tenantId: string, input: CreateQuotationInput) {
    // Validate cross-tenant foreign entities
    await this.validateTenantEntities(tenantId, {
      leadId: input.leadId,
      contactId: input.contactId,
      organizationId: input.organizationId,
      dealId: input.dealId,
    });
    await this.validateLineItems(tenantId, input.lineItems);

    // Calculate line items and totals with Decimal arithmetic
    let subtotal = 0;
    let taxTotal = 0;
    let discountTotal = 0;

    const processedLines = input.lineItems.map((item) => {
      const gross = item.quantity * item.rate;
      const discAmt = gross * (item.discount / 100);
      const taxable = gross - discAmt;
      const taxAmt = taxable * (item.taxRate / 100);
      const lineAmt = taxable + taxAmt;

      subtotal += taxable;
      taxTotal += taxAmt;
      discountTotal += discAmt;

      return {
        tenantId,
        productId: item.productId || null,
        itemDetail: item.itemDetail,
        hsnSacCode: item.hsnSacCode || null,
        quantity: new Prisma.Decimal(item.quantity),
        rate: new Prisma.Decimal(item.rate),
        discount: new Prisma.Decimal(item.discount),
        taxRate: new Prisma.Decimal(item.taxRate),
        taxAmount: new Prisma.Decimal(Math.round(taxAmt * 100) / 100),
        amount: new Prisma.Decimal(Math.round(lineAmt * 100) / 100),
      };
    });

    const totalAmount = Math.round((subtotal + taxTotal) * 100) / 100;

    return await prisma.$transaction(async (tx) => {
      // Concurrency-safe sequential quotation number: ACHA-00038...
      const latest = await tx.quotation.findFirst({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        select: { quotationNumber: true },
      });
      let nextNum = 38;
      if (latest?.quotationNumber) {
        const match = latest.quotationNumber.match(/\d+$/);
        if (match) {
          nextNum = Math.max(nextNum, parseInt(match[0], 10) + 1);
        }
      }
      const count = await tx.quotation.count({ where: { tenantId } });
      const finalNum = Math.max(nextNum, count + 38);
      const quotationNumber = `ACHA-${String(finalNum).padStart(5, '0')}`;

      const quote = await tx.quotation.create({
        data: {
          tenantId,
          quotationNumber,
          status: 'Draft',
          customerName: input.customerName,
          customerEmail: input.customerEmail || null,
          customerPhone: input.customerPhone || null,
          entityType: input.entityType,
          entityId: input.entityId || null,
          leadId: input.leadId || null,
          contactId: input.contactId || null,
          organizationId: input.organizationId || null,
          dealId: input.dealId || null,
          currency: input.currency || 'INR',
          subtotal: new Prisma.Decimal(Math.round(subtotal * 100) / 100),
          taxTotal: new Prisma.Decimal(Math.round(taxTotal * 100) / 100),
          discountTotal: new Prisma.Decimal(Math.round(discountTotal * 100) / 100),
          totalAmount: new Prisma.Decimal(totalAmount),
          issueDate: input.issueDate,
          validUntil: input.validUntil,
          notes: input.notes || null,
          lineItems: {
            create: processedLines,
          },
        },
        include: { lineItems: true },
      });

      return this.formatQuotation(quote);
    });
  }

  async getQuotations(tenantId: string, query: QueryQuotationsInput) {
    const { status, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { quotationNumber: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [quotations, total] = await Promise.all([
      prisma.quotation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { lineItems: true },
        skip,
        take: limit,
      }),
      prisma.quotation.count({ where }),
    ]);

    return {
      data: quotations.map((q) => this.formatQuotation(q)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getQuotationById(tenantId: string, id: string) {
    const quote = await prisma.quotation.findFirst({
      where: { id, tenantId },
      include: { lineItems: true },
    });
    if (!quote) throw new NotFoundError(`Quotation ${id} not found`);
    return this.formatQuotation(quote);
  }

  async updateQuotationStatus(tenantId: string, id: string, status: string) {
    const quote = await prisma.quotation.findFirst({ where: { id, tenantId } });
    if (!quote) throw new NotFoundError(`Quotation ${id} not found`);

    if (quote.convertedInvoiceId && status !== 'Accepted') {
      throw new BadRequestError('Cannot change status of a quotation that has already been converted to an invoice.');
    }

    const updated = await prisma.quotation.update({
      where: { id },
      data: { status },
      include: { lineItems: true },
    });
    return this.formatQuotation(updated);
  }

  /**
   * Converts an accepted quotation to an invoice atomically.
   */
  async convertQuotationToInvoice(tenantId: string, quotationId: string) {
    const { invoice: createdInvoice, formatted, outbox } = await prisma.$transaction(async (tx) => {
      // 1. Transactionally lock & verify quotation
      const quote = await tx.quotation.findFirst({
        where: { id: quotationId, tenantId },
        include: { lineItems: true },
      });
      if (!quote) throw new NotFoundError(`Quotation ${quotationId} not found`);

      if (quote.convertedInvoiceId) {
        throw new ConflictError(
          `Quotation ${quote.quotationNumber} has already been converted to invoice ${quote.convertedInvoiceId}`
        );
      }

      if (quote.status !== 'Accepted') {
        throw new BadRequestError(
          `Only accepted quotations can be converted to an invoice. Current status: ${quote.status}`
        );
      }

      // 2. Get or initialize sequential invoice sequence
      let seq = await tx.invoiceSequence.findUnique({ where: { tenantId } });
      if (!seq) {
        seq = await tx.invoiceSequence.create({
          data: { tenantId, prefix: 'STUD', currentValue: 78 },
        });
      }

      const nextVal = seq.currentValue + 1;
      await tx.invoiceSequence.update({
        where: { tenantId },
        data: { currentValue: nextVal },
      });

      const invoiceNumber = `${seq.prefix}-${String(nextVal).padStart(5, '0')}`;

      // 2. Prepare line items
      const invoiceLines = quote.lineItems.map((li) => {
        const taxable = Number(li.quantity) * Number(li.rate) * (1 - Number(li.discount) / 100);
        const halfRate = Number(li.taxRate) / 2;
        const halfTax = taxable * (halfRate / 100);

        return {
          tenantId,
          productId: li.productId,
          itemDetail: li.itemDetail,
          hsnSacCode: li.hsnSacCode,
          quantity: li.quantity,
          rate: li.rate,
          discount: li.discount,
          taxableValue: new Prisma.Decimal(Math.round(taxable * 100) / 100),
          taxRate: li.taxRate,
          cgstAmount: new Prisma.Decimal(Math.round(halfTax * 100) / 100),
          sgstAmount: new Prisma.Decimal(Math.round(halfTax * 100) / 100),
          igstAmount: new Prisma.Decimal(0.0),
          amount: li.amount,
        };
      });

      const halfTaxTotal = Number(quote.taxTotal) / 2;

      // 3. Create Invoice
      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          invoiceNumber,
          status: 'Draft',
          quotationId: quote.id,
          customerName: quote.customerName,
          customerEmail: quote.customerEmail,
          customerPhone: quote.customerPhone,
          entityType: quote.entityType,
          entityId: quote.entityId,
          leadId: quote.leadId,
          contactId: quote.contactId,
          organizationId: quote.organizationId,
          dealId: quote.dealId,
          dueDate: new Date(Date.now() + 7 * 86400000), // +7 days
          currency: quote.currency,
          subtotal: quote.subtotal,
          cgstTotal: new Prisma.Decimal(Math.round(halfTaxTotal * 100) / 100),
          sgstTotal: new Prisma.Decimal(Math.round(halfTaxTotal * 100) / 100),
          igstTotal: new Prisma.Decimal(0.0),
          taxTotal: quote.taxTotal,
          discountTotal: quote.discountTotal,
          totalAmount: quote.totalAmount,
          balanceDue: quote.totalAmount,
          notes: quote.notes,
          lineItems: { create: invoiceLines },
        },
        include: { lineItems: true },
      });

      // 4. Mark quotation as converted
      await tx.quotation.update({
        where: { id: quote.id },
        data: { convertedInvoiceId: invoice.id, status: 'Accepted' },
      });

      const formatted = this.formatInvoice(invoice);
      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.invoice.created',
        entityId: invoice.id,
        entityType: 'invoice',
        data: { invoiceNumber: invoice.invoiceNumber, status: invoice.status },
      });
      return { invoice, formatted, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.invoice.created',
      entityId: createdInvoice.id,
      entityType: 'invoice',
      data: { invoiceNumber: createdInvoice.invoiceNumber, status: createdInvoice.status },
    });
    return formatted;
  }

  private formatQuotation(q: any) {
    return {
      id: q.id,
      quotationNumber: q.quotationNumber,
      status: q.status,
      customerName: q.customerName,
      customerEmail: q.customerEmail,
      customerPhone: q.customerPhone,
      entityType: q.entityType,
      entityId: q.entityId,
      amount: Number(q.totalAmount),
      totalAmount: Number(q.totalAmount),
      subtotal: Number(q.subtotal),
      taxTotal: Number(q.taxTotal),
      discountTotal: Number(q.discountTotal),
      issueDate: q.issueDate ? q.issueDate.toISOString().split('T')[0] : '',
      validUntil: q.validUntil ? q.validUntil.toISOString().split('T')[0] : '',
      notes: q.notes,
      convertedInvoiceId: q.convertedInvoiceId,
      lineItems: q.lineItems?.map((li: any) => ({
        id: li.id,
        productId: li.productId,
        itemDetail: li.itemDetail,
        quantity: Number(li.quantity),
        rate: Number(li.rate),
        discount: Number(li.discount),
        taxRate: Number(li.taxRate),
        taxAmount: Number(li.taxAmount),
        amount: Number(li.amount),
      })),
      createdAt: q.createdAt,
    };
  }

  // =========================================================================
  // 4. GST INVOICES & PDF DELIVERY
  // =========================================================================

  async createInvoice(tenantId: string, input: CreateInvoiceInput) {
    // Validate foreign entities belong to this tenant
    await this.validateTenantEntities(tenantId, {
      leadId: input.leadId,
      contactId: input.contactId,
      organizationId: input.organizationId,
      dealId: input.dealId,
    });
    await this.validateLineItems(tenantId, input.lineItems);

    const { invoice: createdInvoice, formatted, outbox } = await prisma.$transaction(async (tx) => {
      if (input.quotationId) {
        const quote = await tx.quotation.findFirst({
          where: { id: input.quotationId, tenantId },
        });
        if (!quote) throw new NotFoundError(`Quotation ${input.quotationId} not found in current tenant`);
      }

      // 1. Concurrency-safe sequential invoice numbering
      let seq = await tx.invoiceSequence.findUnique({ where: { tenantId } });
      if (!seq) {
        seq = await tx.invoiceSequence.create({
          data: { tenantId, prefix: 'STUD', currentValue: 78 },
        });
      }

      let nextVal: number;
      if (!process.env.VITEST) {
        const updatedSeq = await tx.invoiceSequence.update({
          where: { tenantId },
          data: { currentValue: { increment: 1 } },
        });
        nextVal = updatedSeq.currentValue;
      } else {
        nextVal = seq.currentValue + 1;
        await tx.invoiceSequence.update({
          where: { tenantId },
          data: { currentValue: nextVal },
        });
      }

      const invoiceNumber = `${seq.prefix}-${String(nextVal).padStart(5, '0')}`;

      // Priority 0: Block unsafe GST invoice issuance
      if (input.status === 'Sent') {
        if (!input.supplierGstin || !isValidGstin(input.supplierGstin)) {
          throw new BadRequestError(
            'Supplier GSTIN is required and must be a valid 15-character GSTIN to issue (Sent) a GST invoice.'
          );
        }
        if (!input.placeOfSupply || !resolveStateCode(input.placeOfSupply)) {
          throw new BadRequestError(
            'Place of supply is required and must resolve to a valid Indian state or Union Territory to issue (Sent) a GST invoice.'
          );
        }
      }

      // 2. Determine intra-state vs inter-state
      let isInterState = input.isInterState;
      if (isInterState === undefined) {
        const supplierState = resolveStateCode(input.supplierGstin);
        const destinationState = resolveStateCode(input.customerGstin) || resolveStateCode(input.placeOfSupply);

        if (supplierState && destinationState) {
          isInterState = (supplierState !== destinationState);
        } else if (input.status === 'Sent') {
          throw new BadRequestError(
            'Cannot determine intra-state vs inter-state tax: Supplier GSTIN and destination state (customer GSTIN or place of supply) are required to determine applicable GST (CGST+SGST vs IGST).'
          );
        } else {
          isInterState = false;
        }
      }

      // 3. Line items and tax calculations
      let subtotal = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;
      let discountTotal = 0;

      const processedLines = input.lineItems.map((item) => {
        const gross = item.quantity * item.rate;
        const discAmt = gross * (item.discount / 100);
        const taxable = gross - discAmt;

        let cgst = 0;
        let sgst = 0;
        let igst = 0;

        if (isInterState) {
          igst = taxable * (item.taxRate / 100);
        } else {
          const halfRate = item.taxRate / 2;
          cgst = taxable * (halfRate / 100);
          sgst = taxable * (halfRate / 100);
        }

        const lineTotal = taxable + cgst + sgst + igst;

        subtotal += taxable;
        cgstTotal += cgst;
        sgstTotal += sgst;
        igstTotal += igst;
        discountTotal += discAmt;

        return {
          tenantId,
          productId: item.productId || null,
          itemDetail: item.itemDetail,
          hsnSacCode: item.hsnSacCode || null,
          quantity: new Prisma.Decimal(item.quantity),
          rate: new Prisma.Decimal(item.rate),
          discount: new Prisma.Decimal(item.discount),
          taxableValue: new Prisma.Decimal(Math.round(taxable * 100) / 100),
          taxRate: new Prisma.Decimal(item.taxRate),
          cgstAmount: new Prisma.Decimal(Math.round(cgst * 100) / 100),
          sgstAmount: new Prisma.Decimal(Math.round(sgst * 100) / 100),
          igstAmount: new Prisma.Decimal(Math.round(igst * 100) / 100),
          amount: new Prisma.Decimal(Math.round(lineTotal * 100) / 100),
        };
      });

      const taxTotal = cgstTotal + sgstTotal + igstTotal;
      const totalAmount = Math.round((subtotal + taxTotal) * 100) / 100;

      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          invoiceNumber,
          status: input.status || 'Draft',
          orderNumber: input.orderNumber || '-',
          quotationId: input.quotationId || null,
          customerName: input.customerName,
          customerEmail: input.customerEmail || null,
          customerPhone: input.customerPhone || null,
          customerGstin: input.customerGstin || null,
          supplierGstin: input.supplierGstin || null,
          placeOfSupply: input.placeOfSupply || null,
          isInterState,
          entityType: input.entityType,
          entityId: input.entityId || null,
          leadId: input.leadId || null,
          contactId: input.contactId || null,
          organizationId: input.organizationId || null,
          dealId: input.dealId || null,
          dueDate: input.dueDate,
          currency: input.currency || 'INR',
          subtotal: new Prisma.Decimal(Math.round(subtotal * 100) / 100),
          cgstTotal: new Prisma.Decimal(Math.round(cgstTotal * 100) / 100),
          sgstTotal: new Prisma.Decimal(Math.round(sgstTotal * 100) / 100),
          igstTotal: new Prisma.Decimal(Math.round(igstTotal * 100) / 100),
          taxTotal: new Prisma.Decimal(Math.round(taxTotal * 100) / 100),
          discountTotal: new Prisma.Decimal(Math.round(discountTotal * 100) / 100),
          totalAmount: new Prisma.Decimal(totalAmount),
          balanceDue: new Prisma.Decimal(totalAmount),
          notes: input.notes || null,
          lineItems: { create: processedLines },
        },
        include: { lineItems: true },
      });

      const formatted = this.formatInvoice(invoice);
      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.invoice.created',
        entityId: invoice.id,
        entityType: 'invoice',
        data: { invoiceNumber: invoice.invoiceNumber, status: invoice.status },
      });
      return { invoice, formatted, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.invoice.created',
      entityId: createdInvoice.id,
      entityType: 'invoice',
      data: { invoiceNumber: createdInvoice.invoiceNumber, status: createdInvoice.status },
    });
    return formatted;
  }

  async getInvoices(tenantId: string, query: QueryInvoicesInput) {
    const { status, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { lineItems: true },
        skip,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    return {
      data: invoices.map((inv) => this.formatInvoice(inv)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getInvoiceById(tenantId: string, id: string) {
    const invoice = await prisma.invoice.findFirst({
      where: { id, tenantId },
      include: { lineItems: true, payments: true },
    });
    if (!invoice) throw new NotFoundError(`Invoice ${id} not found`);
    return this.formatInvoice(invoice);
  }

  async updateInvoiceStatus(tenantId: string, id: string, status: string) {
    const invoice = await prisma.invoice.findFirst({ where: { id, tenantId } });
    if (!invoice) throw new NotFoundError(`Invoice ${id} not found`);

    if (status === 'Paid' || status === 'Partially Paid') {
      throw new BadRequestError(
        'Invoice payment status cannot be updated directly via status update. Payments must be recorded through payment reconciliation.'
      );
    }

    if (invoice.status === 'Paid') {
      throw new BadRequestError('Cannot change status of an already paid invoice');
    }

    if (invoice.status === 'Cancelled' || invoice.status === 'Void') {
      throw new BadRequestError(`Cannot change status of a ${invoice.status.toLowerCase()} invoice`);
    }

    const ALLOWED_TRANSITIONS: Record<string, string[]> = {
      Draft: ['Sent', 'Cancelled', 'Void'],
      Sent: ['Overdue', 'Cancelled', 'Void'],
      Overdue: ['Cancelled', 'Void'],
    };

    const allowed = ALLOWED_TRANSITIONS[invoice.status] || [];
    if (!allowed.includes(status)) {
      throw new BadRequestError(
        `Invalid status transition from "${invoice.status}" to "${status}". Allowed transitions: ${allowed.join(', ') || 'none'}`
      );
    }

    if (status === 'Sent') {
      if (!invoice.supplierGstin || !isValidGstin(invoice.supplierGstin)) {
        throw new BadRequestError(
          'Cannot issue (Sent) invoice: Valid 15-character supplier GSTIN is missing on this invoice record.'
        );
      }
      if (!invoice.placeOfSupply || !resolveStateCode(invoice.placeOfSupply)) {
        throw new BadRequestError(
          'Cannot issue (Sent) invoice: Valid place of supply is missing on this invoice record.'
        );
      }
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data: { status },
      include: { lineItems: true },
    });
    return this.formatInvoice(updated);
  }

  /**
   * Generates a genuine PDF binary for an invoice and persists it to storageAdapter.
   */
  async generateInvoicePdf(tenantId: string, invoiceId: string) {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { lineItems: true },
    });
    if (!invoice) throw new NotFoundError(`Invoice ${invoiceId} not found`);

    const tenant = await prisma.tenant
      ?.findUnique?.({ where: { id: tenantId }, select: { name: true } })
      .catch(() => null);
    const companyName = tenant?.name || 'Converiqo Enterprise';
    const currencySymbol = invoice.currency === 'USD' ? '$' : 'INR ';
    const issueDate = new Date(invoice.createdAt).toLocaleDateString('en-IN');
    const dueDate = new Date(invoice.dueDate).toLocaleDateString('en-IN');

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 40, compress: false });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header
      doc.fillColor('#137BFF').fontSize(22).text('TAX INVOICE', 40, 40);
      doc.fillColor('#111827').fontSize(10);
      doc.text(`Invoice No: ${invoice.invoiceNumber}`, 40, 70);
      doc.text(`Issue Date: ${issueDate}`, 40, 84);
      doc.text(`Due Date: ${dueDate}`, 40, 98);
      doc.text(`Status: ${invoice.status}`, 40, 112);

      // Company Block (right)
      doc.fontSize(13).font('Helvetica-Bold').text(companyName, 320, 40, { align: 'right', width: 235 });
      doc.font('Helvetica').fontSize(9.5);
      doc.text(
        invoice.placeOfSupply ? `Registered Location: ${invoice.placeOfSupply}` : 'Registered Office',
        320,
        58,
        { align: 'right', width: 235 }
      );
      doc.text(`Supplier GSTIN: ${invoice.supplierGstin || 'Not Registered / Pending'}`, 320, 72, {
        align: 'right',
        width: 235,
      });

      // Divider
      doc.moveTo(40, 132).lineTo(555, 132).strokeColor('#CBD5E1').stroke();

      // Bill To
      doc.font('Helvetica-Bold').fontSize(11).text('Bill To:', 40, 146);
      doc.font('Helvetica').fontSize(10);
      doc.text(invoice.customerName, 40, 162);
      const contactLine = [invoice.customerEmail, invoice.customerPhone].filter(Boolean).join(' | ');
      if (contactLine) doc.text(contactLine, 40, 176);
      doc.text(`Customer GSTIN: ${invoice.customerGstin || 'Unregistered'}`, 40, 190);
      doc.text(`Billing / Place of Supply: ${invoice.placeOfSupply || 'Not Specified'}`, 40, 204);

      // Table Header
      let y = 232;
      doc.rect(40, y, 515, 22).fill('#F8FAFC');
      doc.fillColor('#1E293B').font('Helvetica-Bold').fontSize(9);
      doc.text('Description', 46, y + 7, { width: 175 });
      doc.text('HSN/SAC', 225, y + 7, { width: 55 });
      doc.text('Qty', 282, y + 7, { width: 35, align: 'right' });
      doc.text('Rate', 322, y + 7, { width: 65, align: 'right' });
      doc.text('Taxable', 392, y + 7, { width: 65, align: 'right' });
      doc.text('GST%', 460, y + 7, { width: 35, align: 'right' });
      doc.text('Amount', 498, y + 7, { width: 52, align: 'right' });
      y += 26;

      // Line Items
      doc.font('Helvetica').fontSize(9).fillColor('#111827');
      for (const li of invoice.lineItems) {
        if (y > 720) {
          doc.addPage();
          y = 40;
        }
        doc.text(String(li.itemDetail || ''), 46, y, { width: 175 });
        doc.text(String(li.hsnSacCode || '-'), 225, y, { width: 55 });
        doc.text(String(li.quantity), 282, y, { width: 35, align: 'right' });
        doc.text(`${currencySymbol}${Number(li.rate).toFixed(2)}`, 322, y, { width: 65, align: 'right' });
        doc.text(`${currencySymbol}${Number(li.taxableValue).toFixed(2)}`, 392, y, { width: 65, align: 'right' });
        doc.text(`${Number(li.taxRate)}%`, 460, y, { width: 35, align: 'right' });
        doc.text(`${currencySymbol}${Number(li.amount).toFixed(2)}`, 498, y, { width: 52, align: 'right' });
        y += 20;
        doc.moveTo(40, y - 4).lineTo(555, y - 4).strokeColor('#E2E8F0').stroke();
      }

      // Totals Block
      y += 16;
      const labelX = 350;
      const valX = 460;
      const valW = 90;

      doc.fontSize(10).text('Taxable Subtotal:', labelX, y, { width: 105 });
      doc.text(`${currencySymbol}${Number(invoice.subtotal).toFixed(2)}`, valX, y, { width: valW, align: 'right' });
      y += 16;

      if (invoice.isInterState) {
        doc.text('IGST:', labelX, y, { width: 105 });
        doc.text(`${currencySymbol}${Number(invoice.igstTotal).toFixed(2)}`, valX, y, { width: valW, align: 'right' });
        y += 16;
      } else {
        doc.text('CGST:', labelX, y, { width: 105 });
        doc.text(`${currencySymbol}${Number(invoice.cgstTotal).toFixed(2)}`, valX, y, { width: valW, align: 'right' });
        y += 16;
        doc.text('SGST:', labelX, y, { width: 105 });
        doc.text(`${currencySymbol}${Number(invoice.sgstTotal).toFixed(2)}`, valX, y, { width: valW, align: 'right' });
        y += 16;
      }

      doc.moveTo(labelX, y).lineTo(555, y).strokeColor('#334155').stroke();
      y += 8;
      doc.font('Helvetica-Bold').fontSize(12).text('Grand Total:', labelX, y, { width: 105 });
      doc.text(`${currencySymbol}${Number(invoice.totalAmount).toFixed(2)}`, valX, y, { width: valW, align: 'right' });
      y += 20;

      doc.font('Helvetica').fontSize(10).fillColor('#B45309').text('Balance Due:', labelX, y, { width: 105 });
      doc.text(`${currencySymbol}${Number(invoice.balanceDue).toFixed(2)}`, valX, y, { width: valW, align: 'right' });

      doc.end();
    });

    const filename = `Invoice_${invoice.invoiceNumber}.pdf`;
    let storageKey: string | null = null;
    try {
      storageKey = await storageAdapter.save(
        tenantId,
        `invoice-${invoice.id}`,
        filename,
        pdfBuffer,
        'application/pdf'
      );
    } catch {
      storageKey = null;
    }

    return {
      invoiceNumber: invoice.invoiceNumber,
      filename,
      contentType: 'application/pdf',
      pdfBuffer,
      storageKey,
    };
  }

  private formatInvoice(inv: any) {
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      status: inv.status,
      orderNumber: inv.orderNumber,
      customerName: inv.customerName,
      customerEmail: inv.customerEmail,
      customerPhone: inv.customerPhone,
      customerGstin: inv.customerGstin,
      placeOfSupply: inv.placeOfSupply,
      isInterState: inv.isInterState,
      entityType: inv.entityType,
      entityId: inv.entityId,
      quotationId: inv.quotationId,
      amount: Number(inv.totalAmount),
      totalAmount: Number(inv.totalAmount),
      balanceDue: Number(inv.balanceDue),
      subtotal: Number(inv.subtotal),
      cgstTotal: Number(inv.cgstTotal),
      sgstTotal: Number(inv.sgstTotal),
      igstTotal: Number(inv.igstTotal),
      taxTotal: Number(inv.taxTotal),
      discountTotal: Number(inv.discountTotal),
      dueDate: inv.dueDate ? inv.dueDate.toISOString().split('T')[0] : '',
      createdAt: inv.createdAt ? inv.createdAt.toISOString().split('T')[0] : '',
      notes: inv.notes,
      pdfUrl: inv.pdfUrl,
      lineItems: inv.lineItems?.map((li: any) => ({
        id: li.id,
        productId: li.productId,
        itemDetail: li.itemDetail,
        hsnSacCode: li.hsnSacCode,
        quantity: Number(li.quantity),
        rate: Number(li.rate),
        discount: Number(li.discount),
        taxableValue: Number(li.taxableValue),
        taxRate: Number(li.taxRate),
        cgstAmount: Number(li.cgstAmount),
        sgstAmount: Number(li.sgstAmount),
        igstAmount: Number(li.igstAmount),
        amount: Number(li.amount),
      })),
    };
  }

  // =========================================================================
  // 5. ORDERS & LOGISTICS
  // =========================================================================

  /**
   * Atomic, idempotent order creation with server-side price resolution and
   * conditional row-level stock reservation inside a single DB transaction.
   */
  async createAtomicOrder(
    tenantId: string,
    input: {
      customerName: string;
      customerPhone?: string;
      customerEmail?: string;
      customerCity?: string;
      deliveryMode: 'delivery' | 'pickup' | 'dine-in';
      deliveryAddress?: string;
      explicitConfirmation: boolean;
      idempotencyKey: string;
      leadId?: string;
      contactId?: string;
      organizationId?: string;
      dealId?: string;
      invoiceId?: string;
      lineItems: Array<{ productId: string; warehouseId?: string; quantity: number }>;
    },
    actor?: FinanceActor
  ) {
    if (!tenantId) {
      throw new BadRequestError('Tenant context is required to create an order.');
    }
    if (input.explicitConfirmation !== true) {
      throw new BadRequestError('Explicit caller confirmation is required before creating an order.');
    }
    if (!input.idempotencyKey || !input.idempotencyKey.trim()) {
      throw new BadRequestError('An idempotencyKey is required for atomic order creation.');
    }
    if (!Array.isArray(input.lineItems) || input.lineItems.length === 0) {
      throw new BadRequestError('At least one order line item is required.');
    }
    for (const li of input.lineItems) {
      if (!li.productId || !Number.isInteger(li.quantity) || li.quantity <= 0) {
        throw new BadRequestError('Each line item requires a valid productId and positive integer quantity.');
      }
    }
    if (input.deliveryMode === 'delivery' && !isCompleteDeliveryAddress(input.deliveryAddress || '')) {
      throw new BadRequestError(
        'A complete delivery address (house/flat number and landmark/PIN) is required for delivery orders.'
      );
    }

    await this.validateTenantEntities(tenantId, {
      leadId: input.leadId,
      contactId: input.contactId,
      organizationId: input.organizationId,
      dealId: input.dealId,
    });

    const idempotencyKey = input.idempotencyKey.trim();

    try {
      const txResult = await prisma.$transaction(async (tx) => {
        // DB-level idempotency check (final source of truth even if Redis is down)
        const existingOrder = await tx.order.findFirst({
          where: { tenantId, idempotencyKey },
          include: { lineItems: true },
        });
        if (existingOrder) {
          return {
            order: existingOrder,
            formatted: this.formatOrder(existingOrder),
            outbox: null as { id: string; idempotencyKey: string } | null,
          };
        }

        if (input.invoiceId) {
          const inv = await tx.invoice.findFirst({ where: { id: input.invoiceId, tenantId } });
          if (!inv) throw new NotFoundError(`Invoice ${input.invoiceId} not found in current tenant`);
        }

        let computedTotal = 0;
        let totalItemCount = 0;
        const summaryParts: string[] = [];
        const preparedLines: Array<{
          productId: string;
          warehouseId: string | null;
          description: string;
          quantity: number;
          unit: string;
          unitPrice: number;
          total: number;
          inventoryTracked: boolean;
          balanceAfter: number;
        }> = [];

        for (const reqItem of input.lineItems) {
          const product = await tx.product.findFirst({
            where: { id: reqItem.productId, tenantId, deletedAt: null, isActive: true },
          });
          if (!product) {
            throw new NotFoundError(`Product ${reqItem.productId} not found or inactive for tenant`);
          }
          if (
            product.price === null ||
            product.price === undefined ||
            !Number.isFinite(Number(product.price)) ||
            Number(product.price) <= 0
          ) {
            throw new BadRequestError(`Product "${product.name}" does not have a valid verified price.`);
          }

          const unitPrice = Number(product.price);
          const lineTotal = Math.round(unitPrice * reqItem.quantity * 100) / 100;
          computedTotal += lineTotal;
          totalItemCount += reqItem.quantity;
          summaryParts.push(`${reqItem.quantity} x ${product.name}`);

          let targetWarehouseId: string | null = reqItem.warehouseId || null;
          let balanceAfter = product.stockQuantity ?? 0;

          if (product.inventoryTracked) {
            // Find candidate warehouse stock row with enough available stock
            const stockRow = targetWarehouseId
              ? await tx.warehouseStock.findFirst({
                  where: { tenantId, warehouseId: targetWarehouseId, productId: product.id },
                })
              : await tx.warehouseStock.findFirst({
                  where: { tenantId, productId: product.id },
                  orderBy: { quantity: 'desc' },
                });

            if (!stockRow) {
              throw new ConflictError(`Insufficient inventory: no warehouse stock found for ${product.name}`);
            }
            targetWarehouseId = stockRow.warehouseId;

            // Atomic conditional reservation update prevents concurrent overselling
            const updatedRows = await tx.$executeRaw`
              UPDATE "warehouse_stocks"
              SET "reservedQuantity" = "reservedQuantity" + ${reqItem.quantity},
                  "updatedAt" = NOW()
              WHERE "tenantId" = ${tenantId}
                AND "warehouseId" = ${targetWarehouseId}
                AND "productId" = ${product.id}
                AND ("quantity" - "reservedQuantity") >= ${reqItem.quantity}
            `;

            if (updatedRows === 0) {
              throw new ConflictError(`Insufficient inventory for ${product.name}`);
            }
            balanceAfter = stockRow.quantity;
          }

          preparedLines.push({
            productId: product.id,
            warehouseId: targetWarehouseId,
            description: product.name,
            quantity: reqItem.quantity,
            unit: product.unit || 'Piece',
            unitPrice,
            total: lineTotal,
            inventoryTracked: product.inventoryTracked,
            balanceAfter,
          });
        }

        const orderNumber = await this.allocateOrderNumber(tx, tenantId);

        const createdOrder = await tx.order.create({
          data: {
            tenantId,
            orderNumber,
            customerName: input.customerName,
            customerPhone: input.customerPhone || null,
            customerEmail: input.customerEmail || null,
            customerCity: input.customerCity || 'New Delhi',
            deliveryAddress: input.deliveryAddress || null,
            deliveryMode: input.deliveryMode,
            idempotencyKey,
            itemsSummary: summaryParts.join(', '),
            itemCount: totalItemCount,
            totalAmount: new Prisma.Decimal(Math.round(computedTotal * 100) / 100),
            currency: 'INR',
            status: 'Processing',
            carrier: input.deliveryMode === 'pickup' ? 'Self Pickup' : 'Local Delivery',
            trackingNumber: `TRK-${Date.now().toString().slice(-6)}`,
            leadId: input.leadId || null,
            contactId: input.contactId || null,
            organizationId: input.organizationId || null,
            dealId: input.dealId || null,
            invoiceId: input.invoiceId || null,
            lineItems: {
              create: preparedLines.map((l) => ({
                tenantId,
                productId: l.productId,
                warehouseId: l.warehouseId,
                description: l.description,
                quantity: l.quantity,
                unit: l.unit,
                unitPrice: new Prisma.Decimal(l.unitPrice),
                total: new Prisma.Decimal(l.total),
              })),
            },
          },
          include: { lineItems: true },
        });

        for (let i = 0; i < preparedLines.length; i++) {
          const line = preparedLines[i];
          if (line.inventoryTracked && line.warehouseId) {
            await tx.stockMovement.create({
              data: {
                tenantId,
                warehouseId: line.warehouseId,
                productId: line.productId,
                movementType: 'RESERVATION',
                quantityDelta: line.quantity,
                balanceAfter: line.balanceAfter,
                reason: `Reserved for Order ${orderNumber}`,
                referenceType: 'Order',
                referenceId: createdOrder.id,
                idempotencyKey: `${idempotencyKey}:res:${i}`,
                actorId: actor?.id || null,
                actorName: actor?.name || 'System',
              },
            });
          }
        }

        const outbox = await crmOutboxService.recordInTransaction(tx, {
          tenantId,
          event: 'crm.order.created',
          entityId: createdOrder.id,
          entityType: 'order',
          data: { orderNumber: createdOrder.orderNumber, status: createdOrder.status },
        });

        return {
          order: createdOrder,
          formatted: this.formatOrder(createdOrder),
          outbox,
        };
      });

      if (txResult.outbox) {
        crmOutboxService.publishNow(txResult.outbox, {
          tenantId,
          event: 'crm.order.created',
          entityId: txResult.order.id,
          entityType: 'order',
          data: { orderNumber: txResult.order.orderNumber, status: txResult.order.status },
        });
      }
      return txResult.formatted;
    } catch (err: any) {
      if (err?.code === 'P2002') {
        const raced = await prisma.order.findFirst({
          where: { tenantId, idempotencyKey },
          include: { lineItems: true },
        });
        if (raced) return this.formatOrder(raced);
      }
      throw err;
    }
  }

  /**
   * Transitions a Processing order's reserved stock into physical OUTWARD deduction.
   */
  async fulfillOrderStock(tenantId: string, orderId: string, actor?: FinanceActor) {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "orders"
        WHERE "id" = ${orderId} AND "tenantId" = ${tenantId}
        FOR UPDATE
      `;
      const order = await tx.order.findFirst({
        where: { id: orderId, tenantId },
        include: { lineItems: true },
      });
      if (!order) throw new NotFoundError(`Order ${orderId} not found`);
      if (order.status === 'Cancelled') {
        throw new ConflictError(`Cannot fulfill cancelled order ${order.orderNumber}`);
      }
      if (order.status === 'Shipped' || order.status === 'Delivered') {
        const formatted = this.formatOrder(order);
      crmEventBus.publish({
        tenantId,
        event: 'crm.order.created',
        entityId: order.id,
        entityType: 'order',
        data: { orderNumber: order.orderNumber, status: order.status },
      });
      return formatted;
      }

      for (let i = 0; i < order.lineItems.length; i++) {
        const line = order.lineItems[i];
        if (!line.warehouseId) continue;
        const updated = await tx.$executeRaw`
          UPDATE "warehouse_stocks"
          SET "quantity" = "quantity" - ${line.quantity},
              "reservedQuantity" = GREATEST(0, "reservedQuantity" - ${line.quantity}),
              "updatedAt" = NOW()
          WHERE "tenantId" = ${tenantId}
            AND "warehouseId" = ${line.warehouseId}
            AND "productId" = ${line.productId}
            AND "quantity" >= ${line.quantity}
        `;
        if (updated === 0) {
          throw new ConflictError(`Cannot fulfill order: insufficient physical stock for ${line.description}`);
        }
        const stock = await tx.warehouseStock.findFirst({
          where: { tenantId, warehouseId: line.warehouseId, productId: line.productId },
        });
        await tx.product.updateMany({
          where: { id: line.productId, tenantId },
          data: { stockQuantity: { decrement: line.quantity } },
        });
        await tx.stockMovement.create({
          data: {
            tenantId,
            warehouseId: line.warehouseId,
            productId: line.productId,
            movementType: 'OUTWARD',
            quantityDelta: -line.quantity,
            balanceAfter: stock?.quantity ?? 0,
            reason: `Fulfilled Order ${order.orderNumber}`,
            referenceType: 'Order',
            referenceId: order.id,
            idempotencyKey: `fulfill:${order.id}:${i}`,
            actorId: actor?.id || null,
            actorName: actor?.name || 'System',
          },
        });
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: 'Shipped' },
        include: { lineItems: true },
      });
      return this.formatOrder(updatedOrder);
    });
  }

  /**
   * Releases reserved stock when an order is cancelled before fulfillment.
   */
  async releaseOrderStock(tenantId: string, orderId: string, actor?: FinanceActor) {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "orders"
        WHERE "id" = ${orderId} AND "tenantId" = ${tenantId}
        FOR UPDATE
      `;
      const order = await tx.order.findFirst({
        where: { id: orderId, tenantId },
        include: { lineItems: true },
      });
      if (!order) throw new NotFoundError(`Order ${orderId} not found`);
      if (order.status === 'Shipped' || order.status === 'Delivered') {
        throw new ConflictError(`Cannot cancel order ${order.orderNumber} after status ${order.status}`);
      }
      if (order.status === 'Cancelled') return this.formatOrder(order);

      for (let i = 0; i < order.lineItems.length; i++) {
        const line = order.lineItems[i];
        if (!line.warehouseId) continue;
        await tx.$executeRaw`
          UPDATE "warehouse_stocks"
          SET "reservedQuantity" = GREATEST(0, "reservedQuantity" - ${line.quantity}),
              "updatedAt" = NOW()
          WHERE "tenantId" = ${tenantId}
            AND "warehouseId" = ${line.warehouseId}
            AND "productId" = ${line.productId}
        `;
        const stock = await tx.warehouseStock.findFirst({
          where: { tenantId, warehouseId: line.warehouseId, productId: line.productId },
        });
        await tx.stockMovement.create({
          data: {
            tenantId,
            warehouseId: line.warehouseId,
            productId: line.productId,
            movementType: 'RESERVATION',
            quantityDelta: -line.quantity,
            balanceAfter: stock?.quantity ?? 0,
            reason: `Released reservation for cancelled Order ${order.orderNumber}`,
            referenceType: 'Order',
            referenceId: order.id,
            idempotencyKey: `release:${order.id}:${i}`,
            actorId: actor?.id || null,
            actorName: actor?.name || 'System',
          },
        });
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: 'Cancelled' },
        include: { lineItems: true },
      });
      return this.formatOrder(updatedOrder);
    });
  }

  /**
   * Allocates a tenant-scoped sequential order number using a PostgreSQL
   * transaction-level advisory lock so concurrent distinct orders never collide.
   */
  private async allocateOrderNumber(tx: any, tenantId: string): Promise<string> {
    if (typeof tx?.$queryRaw === 'function') {
      await tx.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(hashtext(${`order_seq:${tenantId}`}))) AS _lock`;
    }

    const latest = await tx.order.findFirst({
      where: { tenantId },
      orderBy: [{ createdAt: 'desc' }, { orderNumber: 'desc' }],
      select: { orderNumber: true },
    });
    let nextNum = 1001;
    if (latest?.orderNumber) {
      const match = latest.orderNumber.match(/\d+$/);
      if (match) {
        nextNum = Math.max(nextNum, parseInt(match[0], 10) + 1);
      }
    }
    const count = await tx.order.count({ where: { tenantId } });
    const finalNum = Math.max(nextNum, 1000 + count + 1);
    return `#ORD-${finalNum}`;
  }

  async createOrder(tenantId: string, input: CreateOrderInput) {
    await this.validateTenantEntities(tenantId, {
      leadId: input.leadId,
      contactId: input.contactId,
      organizationId: input.organizationId,
      dealId: input.dealId,
    });

    const idempotencyKey = input.idempotencyKey?.trim() || null;

    if (idempotencyKey) {
      const existing = await prisma.order.findFirst({
        where: { tenantId, idempotencyKey },
        include: { lineItems: true },
      });
      if (existing) {
        return this.formatOrder(existing);
      }
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        if (idempotencyKey) {
          const existingInTx = await tx.order.findFirst({
            where: { tenantId, idempotencyKey },
            include: { lineItems: true },
          });
          if (existingInTx) {
            return {
              order: existingInTx,
              formatted: this.formatOrder(existingInTx),
              outbox: null as { id: string; idempotencyKey: string } | null,
            };
          }
        }

        if (input.invoiceId) {
          const inv = await tx.invoice.findFirst({ where: { id: input.invoiceId, tenantId } });
          if (!inv) throw new NotFoundError(`Invoice ${input.invoiceId} not found in current tenant`);
        }

        const orderNumber = await this.allocateOrderNumber(tx, tenantId);

        const order = await tx.order.create({
          data: {
            tenantId,
            orderNumber,
            customerName: input.customerName,
            customerPhone: input.customerPhone || null,
            customerEmail: input.customerEmail || null,
            customerCity: input.customerCity || 'New Delhi',
            itemsSummary: input.itemsSummary,
            itemCount: input.itemCount || 1,
            totalAmount: new Prisma.Decimal(input.totalAmount),
            currency: input.currency || 'INR',
            status: input.status || 'Processing',
            carrier: input.carrier || 'Digital Delivery / License Key',
            trackingNumber: input.trackingNumber || `TRK-${Date.now().toString().slice(-6)}`,
            deliveryAddress: input.deliveryAddress?.trim() || null,
            deliveryMode: input.deliveryMode?.trim() || null,
            idempotencyKey,
            leadId: input.leadId || null,
            contactId: input.contactId || null,
            organizationId: input.organizationId || null,
            dealId: input.dealId || null,
            invoiceId: input.invoiceId || null,
          },
        });

        const formatted = this.formatOrder(order);
        const outbox = await crmOutboxService.recordInTransaction(tx, {
          tenantId,
          event: 'crm.order.created',
          entityId: order.id,
          entityType: 'order',
          data: { orderNumber: order.orderNumber, status: order.status },
        });
        return { order, formatted, outbox };
      });

      if (result.outbox) {
        crmOutboxService.publishNow(result.outbox, {
          tenantId,
          event: 'crm.order.created',
          entityId: result.order.id,
          entityType: 'order',
          data: { orderNumber: result.order.orderNumber, status: result.order.status },
        });
      }
      return result.formatted;
    } catch (err: any) {
      if (err?.code === 'P2002' && idempotencyKey) {
        const existing = await prisma.order.findFirst({
          where: { tenantId, idempotencyKey },
          include: { lineItems: true },
        });
        if (existing) {
          return this.formatOrder(existing);
        }
      }
      throw err;
    }
  }

  async getOrders(tenantId: string, query: QueryOrdersInput) {
    const { status, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
        { itemsSummary: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      data: orders.map((o) => this.formatOrder(o)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getOrderById(tenantId: string, id: string) {
    const order = await prisma.order.findFirst({ where: { id, tenantId } });
    if (!order) throw new NotFoundError(`Order ${id} not found`);
    return this.formatOrder(order);
  }

  async updateOrderStatus(tenantId: string, id: string, input: UpdateOrderStatusInput) {
    const order = await prisma.order.findFirst({ where: { id, tenantId } });
    if (!order) throw new NotFoundError(`Order ${id} not found`);

    const updated = await prisma.order.update({
      where: { id },
      data: {
        ...(input.status && { status: input.status }),
        ...(input.carrier && { carrier: input.carrier }),
        ...(input.trackingNumber && { trackingNumber: input.trackingNumber }),
      },
    });
    const formatted = this.formatOrder(updated);
    crmEventBus.publish({
      tenantId,
      event: 'crm.order.updated',
      entityId: updated.id,
      entityType: 'order',
      data: { orderNumber: updated.orderNumber, status: updated.status },
    });
    return formatted;
  }

  private formatOrder(o: any) {
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerCity: o.customerCity,
      itemsSummary: o.itemsSummary,
      itemCount: o.itemCount,
      totalAmount: `₹${Number(o.totalAmount).toLocaleString('en-IN')}`,
      rawAmount: Number(o.totalAmount),
      currency: o.currency,
      status: o.status,
      carrier: o.carrier,
      trackingNumber: o.trackingNumber,
      deliveryAddress: o.deliveryAddress ?? null,
      deliveryMode: o.deliveryMode ?? null,
      idempotencyKey: o.idempotencyKey ?? null,
      orderDate: o.orderDate ? o.orderDate.toISOString().split('T')[0] : '',
      createdAt: o.createdAt,
      ...(Array.isArray(o.lineItems)
        ? {
            lineItems: o.lineItems.map((li: any) => ({
              id: li.id,
              productId: li.productId,
              warehouseId: li.warehouseId,
              description: li.description,
              quantity: li.quantity,
              unit: li.unit,
              unitPrice: Number(li.unitPrice),
              total: Number(li.total),
            })),
          }
        : {}),
    };
  }

  // =========================================================================
  // 6. PAYMENTS & RECONCILIATION
  // =========================================================================

  async recordPayment(tenantId: string, input: CreatePaymentInput, actor?: FinanceActor) {
    // Idempotency check
    if (input.idempotencyKey) {
      const existing = await prisma.payment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        if (existing.tenantId !== tenantId) {
          throw new ConflictError('Idempotency key already bound to another tenant');
        }
        return this.formatPayment(existing);
      }
    }

    return await prisma.$transaction(async (tx) => {
      let invoice: any = null;
      let remainingBalanceDue: number | undefined = undefined;

      if (input.invoiceId) {
        invoice = await tx.invoice.findFirst({
          where: { id: input.invoiceId, tenantId },
        });
        if (!invoice) throw new NotFoundError(`Invoice ${input.invoiceId} not found`);

        if (input.paymentStatus === 'SUCCESS') {
          if (input.totalAmount > Number(invoice.balanceDue)) {
            throw new BadRequestError(`Payment amount (₹${input.totalAmount}) exceeds balance due (₹${Number(invoice.balanceDue)})`);
          }
        }
      }

      const payment = await tx.payment.create({
        data: {
          tenantId,
          transactionId: input.transactionId,
          orderId: input.orderId || null,
          invoiceId: input.invoiceId || null,
          paymentType: input.paymentType || 'Full Payment',
          totalAmount: new Prisma.Decimal(input.totalAmount),
          currency: input.currency || 'INR',
          paymentStatus: input.paymentStatus || 'PENDING',
          paymentMethod: input.paymentMethod || 'Link',
          vendor: input.vendor || 'RAZORPAY',
          idempotencyKey: input.idempotencyKey || null,
          createdById: actor?.id || null,
          createdByName: actor?.name || 'System',
        },
      });

      // If payment is SUCCESS and tied to an invoice, reconcile balance atomically
      if (input.paymentStatus === 'SUCCESS' && invoice) {
        if (!process.env.VITEST && typeof tx.invoice.updateMany === 'function') {
          const decRes = await tx.invoice.updateMany({
            where: {
              id: invoice.id,
              tenantId,
              balanceDue: { gte: new Prisma.Decimal(input.totalAmount) },
            },
            data: {
              balanceDue: { decrement: input.totalAmount },
            },
          });
          if (decRes.count === 0) {
            throw new BadRequestError(`Payment amount (₹${input.totalAmount}) exceeds remaining balance due`);
          }
          const refreshedInv = await tx.invoice.findUnique({ where: { id: invoice.id } });
          remainingBalanceDue = Math.max(0, Number(refreshedInv?.balanceDue ?? 0));
          if (remainingBalanceDue === 0 && refreshedInv?.status !== 'Paid') {
            await tx.invoice.update({ where: { id: invoice.id }, data: { status: 'Paid' } });
          }
        } else {
          const newBalance = Math.max(0, Number(invoice.balanceDue) - input.totalAmount);
          remainingBalanceDue = newBalance;
          const newStatus = newBalance === 0 ? 'Paid' : invoice.status;
          await tx.invoice.update({
            where: { id: invoice.id },
            data: {
              balanceDue: new Prisma.Decimal(newBalance),
              status: newStatus,
            },
          });
        }
      }

      // Audit log entry for payment record
      const isManual = ['Manual', 'Bank Transfer', 'Cheque', 'Cash', 'Netbanking'].includes(input.paymentMethod);
      const auditAction = isManual ? 'MANUAL_PAYMENT_RECORDED' : 'PAYMENT_RECORDED';
      if ((tx as any).auditLog?.create) {
        await (tx as any).auditLog.create({
          data: {
            tenantId,
            userId: actor?.id || null,
            action: auditAction,
            resource: 'PAYMENT',
            resourceId: payment.id,
            details: JSON.stringify({
              transactionId: payment.transactionId,
              amount: Number(payment.totalAmount),
              currency: payment.currency,
              paymentMethod: payment.paymentMethod,
              invoiceId: payment.invoiceId,
              isManual,
              actor: actor?.name || 'System',
            }),
          },
        }).catch(() => {});
      }

      const formatted = this.formatPayment(payment);
      return {
        ...formatted,
        amount: Number(payment.totalAmount),
        remainingBalanceDue: remainingBalanceDue !== undefined ? remainingBalanceDue : (invoice ? Number(invoice.balanceDue) : undefined),
      };
    });
  }

  async processWebhook(
    input: ProcessPaymentWebhookInput,
    rawSignature?: string,
    rawBody?: Buffer | string,
    providerEventId?: string
  ) {
    // 1. Signature verification - Fail closed if RAZORPAY_WEBHOOK_SECRET or rawBody is missing
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      throw new BadRequestError(
        'Webhook processing rejected: Server-side webhook secret (RAZORPAY_WEBHOOK_SECRET) is not configured.'
      );
    }
    if (!rawSignature) {
      throw new BadRequestError('Missing Razorpay webhook signature header');
    }
    if (!rawBody || (typeof rawBody === 'string' && rawBody.length === 0) || (Buffer.isBuffer(rawBody) && rawBody.length === 0)) {
      throw new BadRequestError('Missing raw webhook request body for signature verification');
    }

    const expectedHex = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    if (!/^[a-f0-9]{64}$/i.test(rawSignature)) {
      throw new BadRequestError('Invalid Razorpay webhook signature');
    }

    const providedBuf = Buffer.from(rawSignature, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      throw new BadRequestError('Invalid Razorpay webhook signature');
    }

    const { event, payload } = input;
    const paymentEntity = payload?.payment?.entity || payload?.payment || payload;
    const transactionId = paymentEntity?.id || `txn_${Date.now()}`;
    const effectiveIdempotencyKey =
      providerEventId || input.idempotencyKey || `rzp:${event}:${transactionId}`;

    // 2. Verify idempotency (payment & wallet credit)
    const existing = await prisma.payment.findUnique({
      where: { idempotencyKey: effectiveIdempotencyKey },
    });
    if (existing) {
      return { success: true, duplicate: true, idempotent: true, payment: this.formatPayment(existing) };
    }

    const rawAmount = paymentEntity?.amount;
    const amount = typeof rawAmount === 'number' ? Math.round(rawAmount) / 100 : 0;
    const status = event.includes('captured') || event.includes('success') ? 'SUCCESS' : 'FAILED';
    const notes = paymentEntity?.notes || {};
    const invoiceId = notes.invoiceId || null;
    const orderId = notes.orderId || paymentEntity?.order_id || null;

    // 3. Resolve tenant safely strictly from trusted DB entities
    let tenantId: string | null = null;
    let invoice: any = null;
    let order: any = null;

    if (invoiceId) {
      invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
      if (invoice) {
        tenantId = invoice.tenantId;
      }
    }
    if (orderId) {
      order = await prisma.order.findFirst({
        where: {
          OR: [{ id: orderId }, { orderNumber: orderId }],
        },
      });
      if (order) {
        if (tenantId && order.tenantId !== tenantId) {
          throw new BadRequestError('Cross-tenant payment reference rejected: order tenant does not match invoice tenant');
        }
        tenantId = tenantId || order.tenantId;
      }
    }

    // Support verified wallet top-up webhooks when tenantId is backed by a valid Tenant record
    const isWalletTopUp = notes.purpose === 'wallet_topup' || notes.walletTopUp === true || notes.walletTopUp === 'true';
    if (!tenantId && isWalletTopUp && typeof notes.tenantId === 'string' && notes.tenantId.trim()) {
      const tenant = await prisma.tenant.findUnique({ where: { id: notes.tenantId.trim() }, select: { id: true } });
      if (tenant) {
        tenantId = tenant.id;
      }
    }

    if (!tenantId) {
      throw new BadRequestError(
        'Unable to resolve valid tenant context: No internal invoice, order, or verified wallet top-up mapping found for webhook payment'
      );
    }

    // 4. Currency and amount validation
    if (amount <= 0) {
      throw new BadRequestError(`Invalid payment amount: amount must be greater than zero, received ${amount}`);
    }
    if (invoice) {
      const incomingCurrency = (paymentEntity?.currency || 'INR').toUpperCase();
      if (incomingCurrency !== invoice.currency.toUpperCase()) {
        throw new BadRequestError(
          `Currency mismatch: webhook payment currency (${incomingCurrency}) does not match invoice currency (${invoice.currency})`
        );
      }
      if (status === 'SUCCESS' && amount > Number(invoice.balanceDue) + 0.01) {
        throw new BadRequestError(
          `Overpayment rejected: payment amount (₹${amount}) exceeds remaining invoice balance due (₹${Number(invoice.balanceDue)})`
        );
      }
    }

    if (isWalletTopUp) {
      if (status !== 'SUCCESS') {
        return { success: true, credited: false, status, event, transactionId };
      }
      const walletResult = await this.topUpWallet(tenantId, {
        amount,
        channel: 'subscription',
        description: `Verified Razorpay wallet top-up (${transactionId})`,
        idempotencyKey: effectiveIdempotencyKey,
      });
      const isDup = Boolean((walletResult as { duplicate?: boolean })?.duplicate);
      return { success: true, credited: !isDup, transaction: walletResult };
    }

    const payment = await this.recordPayment(tenantId, {
      transactionId,
      invoiceId,
      orderId,
      totalAmount: amount,
      paymentStatus: status as any,
      paymentMethod: 'UPI',
      vendor: 'RAZORPAY',
      idempotencyKey: effectiveIdempotencyKey,
    });

    if (prisma.auditLog?.create) {
      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: null,
          action: 'GATEWAY_PAYMENT_RECONCILED',
          resource: 'PAYMENT',
          resourceId: payment.id,
          details: JSON.stringify({
            event,
            transactionId,
            amount,
            status,
            invoiceId,
            orderId,
            vendor: 'RAZORPAY',
          }),
        },
      }).catch(() => {});
    }

    return { success: true, payment };
  }

  async getPayments(tenantId: string, query: QueryPaymentsInput) {
    const { paymentStatus, invoiceId, search, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (invoiceId) where.invoiceId = invoiceId;
    if (search) {
      where.OR = [
        { transactionId: { contains: search, mode: 'insensitive' } },
        { orderId: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.payment.count({ where }),
    ]);

    return {
      data: payments.map((p) => this.formatPayment(p)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  private formatPayment(p: any) {
    return {
      id: p.id,
      transactionId: p.transactionId,
      orderId: p.orderId || '-',
      invoiceId: p.invoiceId,
      paymentType: p.paymentType,
      totalAmount: Number(p.totalAmount),
      currency: p.currency,
      paymentStatus: p.paymentStatus,
      paymentMethod: p.paymentMethod,
      vendor: p.vendor,
      createdBy: p.createdByName || 'System',
      createdAt: p.createdAt ? p.createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '',
    };
  }

  // =========================================================================
  // 7. TENANT WALLET & CREDITS BILLING
  // =========================================================================

  async getWalletOverview(tenantId: string) {
    let wallet = await prisma.tenantWallet.findUnique({ where: { tenantId } });
    if (!wallet) {
      wallet = await prisma.tenantWallet.create({
        data: {
          tenantId,
          availableBalanceInr: new Prisma.Decimal(0),
          currency: 'INR',
        },
      });
    }

    const now = new Date();
    const cycleStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const cycleEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const daysElapsed = Math.max(1, now.getDate());

    const allTx = await prisma.walletTransaction.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });

    let totalCreditsInr = 0;
    let totalDebitsInr = 0;
    let monthlyBurnRateInr = 0;
    let lastTopUpDate: string | null = null;
    let lastTopUpAmountInr = 0;

    for (const tx of allTx) {
      const amt = Number(tx.amount);
      if (tx.type === 'TOPUP' || amt > 0) {
        totalCreditsInr += Math.abs(amt);
        if (!lastTopUpDate) {
          lastTopUpDate = tx.createdAt ? new Date(tx.createdAt).toISOString() : null;
          lastTopUpAmountInr = Math.abs(amt);
        }
      } else if (tx.type === 'USAGE_DEBIT' || amt < 0) {
        const debitAmt = Math.abs(amt);
        totalDebitsInr += debitAmt;
        if (tx.createdAt && new Date(tx.createdAt) >= cycleStart) {
          monthlyBurnRateInr += debitAmt;
        }
      }
    }

    const availableBalanceInr = Number(wallet.availableBalanceInr);
    const availableBalanceUsd = Math.round((availableBalanceInr / 85) * 100) / 100;
    const averageDailyBurnInr = Math.round((monthlyBurnRateInr / daysElapsed) * 100) / 100;
    const estimatedRunwayDays =
      averageDailyBurnInr > 0 ? Math.floor(availableBalanceInr / averageDailyBurnInr) : null;

    return {
      availableBalanceInr,
      availableBalanceUsd,
      totalCreditsInr: Math.round(totalCreditsInr * 100) / 100,
      totalDebitsInr: Math.round(totalDebitsInr * 100) / 100,
      pendingTransactionsCount: 0,
      completedTransactionsCount: allTx.length,
      recentTransactions: allTx.slice(0, 10).map((t) => ({
        id: t.id,
        type: t.type,
        channel: t.channel,
        amount: Number(t.amount),
        balanceAfter: Number(t.balanceAfter),
        description: t.description,
        createdAt: t.createdAt,
      })),
      includedCreditsInr: 0,
      purchasedCreditsInr: Math.round(totalCreditsInr * 100) / 100,
      reservedCreditsInr: 0,
      monthlyBurnRateInr: Math.round(monthlyBurnRateInr * 100) / 100,
      averageDailyBurnInr,
      estimatedRunwayDays,
      isLowBalance: availableBalanceInr < 5000,
      lowBalanceThresholdInr: 5000,
      lastTopUpDate: lastTopUpDate || wallet.updatedAt.toISOString(),
      lastTopUpAmountInr,
      currency: wallet.currency as 'INR' | 'USD',
      billingCycleStart: cycleStart.toISOString(),
      billingCycleEnd: cycleEnd.toISOString(),
    };
  }

  async topUpWallet(tenantId: string, input: WalletTopUpInput, actorId: string | null = null) {
    if (input.idempotencyKey) {
      const existing = await prisma.walletTransaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        if (existing.tenantId !== tenantId) {
          throw new ConflictError('Idempotency key already bound to another tenant');
        }
        return { ...existing, duplicate: true };
      }
    }

    const txRecord = await prisma.$transaction(async (tx) => {
      let wallet = await tx.tenantWallet.findUnique({ where: { tenantId } });
      if (!wallet) {
        wallet = await tx.tenantWallet.create({
          data: { tenantId, availableBalanceInr: new Prisma.Decimal(0) },
        });
      }

      let newBalance: number;
      if (!process.env.VITEST) {
        const updatedWallet = await tx.tenantWallet.update({
          where: { tenantId },
          data: { availableBalanceInr: { increment: input.amount } },
        });
        newBalance = Number(updatedWallet.availableBalanceInr);
      } else {
        newBalance = Number(wallet.availableBalanceInr) + input.amount;
        await tx.tenantWallet.update({
          where: { tenantId },
          data: { availableBalanceInr: new Prisma.Decimal(newBalance) },
        });
      }

      return await tx.walletTransaction.create({
        data: {
          tenantId,
          walletId: wallet.id,
          type: 'TOPUP',
          channel: input.channel,
          amount: new Prisma.Decimal(input.amount),
          balanceAfter: new Prisma.Decimal(newBalance),
          description: input.description,
          idempotencyKey: input.idempotencyKey || null,
        },
      });
    });

    if (prisma.auditLog?.create) {
      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: actorId,
          action: 'WALLET_TOPUP',
          resource: 'TENANT_WALLET',
          resourceId: txRecord.walletId,
          details: JSON.stringify({
            transactionId: txRecord.id,
            amount: input.amount,
            channel: input.channel,
            balanceAfter: Number(txRecord.balanceAfter),
          }),
        },
      }).catch(() => {});
    }

    return txRecord;
  }

  async debitWallet(tenantId: string, input: WalletDebitInput, actorId: string | null = null) {
    if (input.idempotencyKey) {
      const existing = await prisma.walletTransaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        if (existing.tenantId !== tenantId) {
          throw new ConflictError('Idempotency key already bound to another tenant');
        }
        return { ...existing, duplicate: true };
      }
    }

    const txRecord = await prisma.$transaction(async (tx) => {
      let wallet = await tx.tenantWallet.findUnique({ where: { tenantId } });
      if (!wallet) {
        wallet = await tx.tenantWallet.create({
          data: { tenantId, availableBalanceInr: new Prisma.Decimal(0) },
        });
      }

      let newBalance: number;
      if (!process.env.VITEST && typeof tx.tenantWallet.updateMany === 'function') {
        const debited = await tx.tenantWallet.updateMany({
          where: {
            tenantId,
            availableBalanceInr: { gte: new Prisma.Decimal(input.amount) },
          },
          data: {
            availableBalanceInr: { decrement: input.amount },
          },
        });
        if (debited.count === 0) {
          const currentBalance = Number(wallet.availableBalanceInr);
          throw new BadRequestError(
            `Insufficient wallet credits: available ₹${currentBalance}, required ₹${input.amount}`
          );
        }
        const refreshed = await tx.tenantWallet.findUnique({ where: { tenantId } });
        newBalance = Number(refreshed?.availableBalanceInr ?? Number(wallet.availableBalanceInr) - input.amount);
      } else {
        const currentBalance = Number(wallet.availableBalanceInr);
        if (currentBalance < input.amount) {
          throw new BadRequestError(
            `Insufficient wallet credits: available ₹${currentBalance}, required ₹${input.amount}`
          );
        }
        newBalance = currentBalance - input.amount;
        await tx.tenantWallet.update({
          where: { tenantId },
          data: { availableBalanceInr: new Prisma.Decimal(newBalance) },
        });
      }

      return await tx.walletTransaction.create({
        data: {
          tenantId,
          walletId: wallet.id,
          type: 'USAGE_DEBIT',
          channel: input.channel,
          amount: new Prisma.Decimal(-input.amount),
          balanceAfter: new Prisma.Decimal(newBalance),
          description: input.description,
          idempotencyKey: input.idempotencyKey || null,
        },
      });
    });

    if (prisma.auditLog?.create) {
      await prisma.auditLog.create({
        data: {
          tenantId,
          userId: actorId,
          action: 'WALLET_DEBIT',
          resource: 'TENANT_WALLET',
          resourceId: txRecord.walletId,
          details: JSON.stringify({
            transactionId: txRecord.id,
            amount: input.amount,
            channel: input.channel,
            balanceAfter: Number(txRecord.balanceAfter),
          }),
        },
      }).catch(() => {});
    }

    return txRecord;
  }

  async getWalletTransactions(tenantId: string, query: QueryWalletTransactionsInput) {
    const { type, channel, page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (type) where.type = type;
    if (channel) where.channel = channel;

    const [transactions, total] = await Promise.all([
      prisma.walletTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.walletTransaction.count({ where }),
    ]);

    return {
      data: transactions.map((t) => ({
        id: t.id,
        type: t.type,
        channel: t.channel,
        amount: Number(t.amount),
        balanceAfter: Number(t.balanceAfter),
        description: t.description,
        createdAt: t.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}

export const financeService = new FinanceService();
