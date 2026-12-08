import { z } from 'zod';

// =========================================================================
// 1. PRODUCT CATALOG SCHEMAS
// =========================================================================

export const CreateProductSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(255),
  sku: z.string().min(1, 'SKU is required').max(100),
  category: z.string().default('General').optional(),
  unit: z.string().default('Piece').optional(),
  price: z.coerce.number().finite().min(0, 'Price must be non-negative'),
  currency: z.string().default('INR').optional(),
  hsnSacCode: z.string().max(50).optional(),
  gstRate: z.coerce.number().finite().min(0).max(100).default(18.0).optional(),
  isDigital: z.boolean().default(false).optional(),
  inventoryTracked: z.boolean().default(true).optional(),
  stockQuantity: z.coerce.number().int().min(0).default(0).optional(),
  description: z.string().optional(),
});

export const UpdateProductSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  sku: z.string().min(1).max(100).optional(),
  category: z.string().optional(),
  unit: z.string().optional(),
  price: z.coerce.number().finite().min(0).optional(),
  currency: z.string().optional(),
  hsnSacCode: z.string().max(50).optional(),
  gstRate: z.coerce.number().finite().min(0).max(100).optional(),
  isDigital: z.boolean().optional(),
  inventoryTracked: z.boolean().optional(),
  stockQuantity: z.coerce.number().int().min(0).optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const QueryProductsSchema = z.object({
  category: z.string().optional(),
  search: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateProductInput = z.infer<typeof CreateProductSchema>;
export type UpdateProductInput = z.infer<typeof UpdateProductSchema>;
export type QueryProductsInput = z.infer<typeof QueryProductsSchema>;

// =========================================================================
// 2. WAREHOUSE & INVENTORY SCHEMAS
// =========================================================================

export const CreateWarehouseSchema = z.object({
  name: z.string().min(1, 'Warehouse name is required').max(100),
  code: z.string().min(1, 'Warehouse code is required').max(50),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().default('India').optional(),
  isDefault: z.boolean().default(false).optional(),
});

export const StockMovementTypeEnum = z.enum([
  'INWARD',
  'OUTWARD',
  'ADJUSTMENT',
  'TRANSFER',
  'RETURN',
  'RESERVATION',
]);

export const RecordStockMovementSchema = z.object({
  warehouseId: z.string().min(1, 'Warehouse ID is required'),
  productId: z.string().min(1, 'Product ID is required'),
  movementType: StockMovementTypeEnum,
  quantityDelta: z.coerce.number().int().refine((val) => val !== 0, 'Quantity delta cannot be zero'),
  reason: z.string().min(1, 'Reason is required').max(255),
  referenceType: z.string().optional(),
  referenceId: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export const QueryInventorySchema = z.object({
  warehouseId: z.string().optional(),
  productId: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateWarehouseInput = z.infer<typeof CreateWarehouseSchema>;
export type RecordStockMovementInput = z.infer<typeof RecordStockMovementSchema>;
export type QueryInventoryInput = z.infer<typeof QueryInventorySchema>;

// =========================================================================
// 3. QUOTATIONS SCHEMAS
// =========================================================================

export const LineItemInputSchema = z.object({
  productId: z.string().optional(),
  itemDetail: z.string().min(1, 'Item detail is required'),
  hsnSacCode: z.string().optional(),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  rate: z.coerce.number().min(0, 'Rate must be non-negative'),
  discount: z.coerce.number().min(0).max(100).default(0), // percentage
  taxRate: z.coerce.number().min(0).default(18), // percentage
});

export const CreateQuotationSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  customerEmail: z.string().email().optional().or(z.literal('')),
  customerPhone: z.string().optional(),
  entityType: z.enum(['Organization', 'Contact', 'Lead']).default('Organization'),
  entityId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
  currency: z.string().default('INR').optional(),
  issueDate: z.coerce.date().default(() => new Date()),
  validUntil: z.coerce.date(),
  notes: z.string().optional(),
  lineItems: z.array(LineItemInputSchema).min(1, 'At least one line item is required'),
});

export const UpdateQuotationStatusSchema = z.object({
  status: z.enum(['Draft', 'Sent', 'Negotiating', 'Accepted', 'Rejected', 'Expired']),
});

export const QueryQuotationsSchema = z.object({
  status: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateQuotationInput = z.infer<typeof CreateQuotationSchema>;
export type UpdateQuotationStatusInput = z.infer<typeof UpdateQuotationStatusSchema>;
export type QueryQuotationsInput = z.infer<typeof QueryQuotationsSchema>;

// =========================================================================
// 4. GST INVOICES SCHEMAS
// =========================================================================

export const CreateInvoiceSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  customerEmail: z.string().email().optional().or(z.literal('')),
  customerPhone: z.string().optional(),
  customerGstin: z.string().optional(),
  supplierGstin: z.string().optional(),
  placeOfSupply: z.string().optional(), // State name e.g. "Uttar Pradesh", "Maharashtra"
  isInterState: z.boolean().optional(),
  entityType: z.enum(['Organization', 'Contact', 'Lead']).default('Organization'),
  entityId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
  quotationId: z.string().optional(),
  orderNumber: z.string().optional(),
  dueDate: z.coerce.date(),
  currency: z.string().default('INR').optional(),
  status: z.enum(['Draft', 'Sent', 'Paid', 'Overdue', 'Cancelled', 'Void']).default('Draft'),
  notes: z.string().optional(),
  lineItems: z.array(LineItemInputSchema).min(1, 'At least one line item is required'),
});

export const UpdateInvoiceStatusSchema = z.object({
  status: z.enum(['Draft', 'Sent', 'Paid', 'Overdue', 'Cancelled', 'Void']),
});

export const QueryInvoicesSchema = z.object({
  status: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateInvoiceInput = z.infer<typeof CreateInvoiceSchema>;
export type UpdateInvoiceStatusInput = z.infer<typeof UpdateInvoiceStatusSchema>;
export type QueryInvoicesInput = z.infer<typeof QueryInvoicesSchema>;

// =========================================================================
// 5. ORDERS SCHEMAS
// =========================================================================

export const CreateOrderSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  customerPhone: z.string().optional(),
  customerEmail: z.string().email().optional().or(z.literal('')),
  customerCity: z.string().optional(),
  itemsSummary: z.string().min(1, 'Items summary is required'),
  itemCount: z.coerce.number().int().positive().default(1),
  totalAmount: z.coerce.number().min(0),
  currency: z.string().default('INR').optional(),
  status: z.enum(['Processing', 'Shipped', 'Delivered', 'Returned', 'Cancelled']).default('Processing'),
  carrier: z.string().optional(),
  trackingNumber: z.string().optional(),
  deliveryAddress: z.string().max(2000).optional(),
  deliveryMode: z.string().max(30).optional(),
  idempotencyKey: z.string().min(1).max(100).optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  organizationId: z.string().optional(),
  dealId: z.string().optional(),
  invoiceId: z.string().optional(),
});

export const UpdateOrderStatusSchema = z.object({
  status: z.enum(['Processing', 'Shipped', 'Delivered', 'Returned', 'Cancelled']).optional(),
  carrier: z.string().optional(),
  trackingNumber: z.string().optional(),
});

export const QueryOrdersSchema = z.object({
  status: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusSchema>;
export type QueryOrdersInput = z.infer<typeof QueryOrdersSchema>;

// =========================================================================
// 6. PAYMENTS & WEBHOOKS SCHEMAS
// =========================================================================

export const CreatePaymentSchema = z.object({
  transactionId: z.string().min(1, 'Transaction ID is required'),
  orderId: z.string().optional(),
  invoiceId: z.string().optional(),
  paymentType: z.string().default('Full Payment').optional(),
  totalAmount: z.coerce.number().positive('Total amount must be greater than zero'),
  currency: z.string().default('INR').optional(),
  paymentStatus: z.enum(['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']).default('PENDING'),
  paymentMethod: z
    .enum(['Link', 'Netbanking', 'UPI', 'Card', 'Manual', 'Bank Transfer', 'Cheque', 'Cash'])
    .default('Link'),
  vendor: z.string().default('RAZORPAY').optional(),
  idempotencyKey: z.string().optional(),
});

export const ProcessPaymentWebhookSchema = z.object({
  event: z.string().min(1, 'Webhook event is required'),
  payload: z.any(),
  idempotencyKey: z.string().min(1).optional(),
});

export const QueryPaymentsSchema = z.object({
  paymentStatus: z.string().optional(),
  invoiceId: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreatePaymentInput = z.infer<typeof CreatePaymentSchema>;
export type ProcessPaymentWebhookInput = z.infer<typeof ProcessPaymentWebhookSchema>;
export type QueryPaymentsInput = z.infer<typeof QueryPaymentsSchema>;

// =========================================================================
// 7. TENANT WALLET & CREDITS BILLING SCHEMAS
// =========================================================================

export const WalletTopUpSchema = z.object({
  amount: z.coerce.number().positive('Top-up amount must be positive'),
  channel: z.enum(['manual', 'subscription', 'voice', 'llm', 'whatsapp', 'email']).default('manual'),
  description: z.string().default('Wallet Top-Up credit'),
  idempotencyKey: z.string().optional(),
});

export const WalletDebitSchema = z.object({
  amount: z.coerce.number().positive('Debit amount must be positive'),
  channel: z.enum(['voice', 'llm', 'whatsapp', 'email', 'subscription', 'manual']),
  description: z.string().min(1, 'Description of usage debit is required'),
  idempotencyKey: z.string().optional(),
});

export const QueryWalletTransactionsSchema = z.object({
  type: z.string().optional(),
  channel: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type WalletTopUpInput = z.infer<typeof WalletTopUpSchema>;
export type WalletDebitInput = z.infer<typeof WalletDebitSchema>;
export type QueryWalletTransactionsInput = z.infer<typeof QueryWalletTransactionsSchema>;
