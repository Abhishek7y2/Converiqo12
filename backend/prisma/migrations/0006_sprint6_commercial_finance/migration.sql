-- =========================================================================
-- CONVERIQO ENTERPRISE SUITE - SPRINT 6 DATABASE MIGRATION
-- Commercial Finance: Product Catalog, Warehouses, Inventory Ledger,
-- Orders, Quotations, GST Invoices, Payments & Tenant Wallet Billing
-- =========================================================================

-- 1. Create Products Table
CREATE TABLE IF NOT EXISTS "products" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "sku" VARCHAR(100) NOT NULL,
    "category" VARCHAR(100) NOT NULL DEFAULT 'General',
    "unit" VARCHAR(50) NOT NULL DEFAULT 'Piece',
    "price" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "hsnSacCode" VARCHAR(50),
    "gstRate" DECIMAL(5, 2) NOT NULL DEFAULT 18.00,
    "isDigital" BOOLEAN NOT NULL DEFAULT false,
    "inventoryTracked" BOOLEAN NOT NULL DEFAULT true,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "products_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "products_tenantId_sku_key" ON "products"("tenantId", "sku");
CREATE INDEX IF NOT EXISTS "products_tenantId_category_idx" ON "products"("tenantId", "category");
CREATE INDEX IF NOT EXISTS "products_tenantId_isActive_idx" ON "products"("tenantId", "isActive");
CREATE INDEX IF NOT EXISTS "products_tenantId_deletedAt_idx" ON "products"("tenantId", "deletedAt");

-- 2. Create Warehouses Table
CREATE TABLE IF NOT EXISTS "warehouses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "address" TEXT,
    "city" VARCHAR(100),
    "state" VARCHAR(100),
    "country" VARCHAR(100) NOT NULL DEFAULT 'India',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "warehouses_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "warehouses_tenantId_code_key" ON "warehouses"("tenantId", "code");
CREATE INDEX IF NOT EXISTS "warehouses_tenantId_isActive_idx" ON "warehouses"("tenantId", "isActive");

-- 3. Create Warehouse Stock (Balance Table)
CREATE TABLE IF NOT EXISTS "warehouse_stocks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "warehouse_stocks_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "warehouse_stocks_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "warehouse_stocks_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "warehouse_stocks_warehouseId_productId_key" ON "warehouse_stocks"("warehouseId", "productId");
CREATE INDEX IF NOT EXISTS "warehouse_stocks_tenantId_warehouseId_idx" ON "warehouse_stocks"("tenantId", "warehouseId");
CREATE INDEX IF NOT EXISTS "warehouse_stocks_tenantId_productId_idx" ON "warehouse_stocks"("tenantId", "productId");

-- 4. Create Stock Movement (Immutable Stock Ledger)
CREATE TABLE IF NOT EXISTS "stock_movements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "movementType" VARCHAR(50) NOT NULL,
    "quantityDelta" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "reason" VARCHAR(255) NOT NULL,
    "referenceType" VARCHAR(50),
    "referenceId" VARCHAR(100),
    "idempotencyKey" VARCHAR(100) UNIQUE,
    "actorId" VARCHAR(36),
    "actorName" VARCHAR(150),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "stock_movements_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_movements_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_movements_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "stock_movements_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "stock_movements_tenantId_warehouseId_productId_idx" ON "stock_movements"("tenantId", "warehouseId", "productId");
CREATE INDEX IF NOT EXISTS "stock_movements_tenantId_movementType_idx" ON "stock_movements"("tenantId", "movementType");
CREATE INDEX IF NOT EXISTS "stock_movements_tenantId_createdAt_idx" ON "stock_movements"("tenantId", "createdAt");

-- 5. Create Quotations Table
CREATE TABLE IF NOT EXISTS "quotations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "quotationNumber" VARCHAR(50) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'Draft',
    "customerName" VARCHAR(200) NOT NULL,
    "customerEmail" VARCHAR(255),
    "customerPhone" VARCHAR(50),
    "entityType" VARCHAR(50) NOT NULL DEFAULT 'Organization',
    "entityId" VARCHAR(36),
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "dealId" TEXT,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "subtotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "taxTotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "discountTotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "totalAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "convertedInvoiceId" TEXT UNIQUE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "quotations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "quotations_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "quotations_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "quotations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "quotations_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "quotations_tenantId_quotationNumber_key" ON "quotations"("tenantId", "quotationNumber");
CREATE INDEX IF NOT EXISTS "quotations_tenantId_status_idx" ON "quotations"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "quotations_tenantId_validUntil_idx" ON "quotations"("tenantId", "validUntil");
CREATE INDEX IF NOT EXISTS "quotations_tenantId_createdAt_idx" ON "quotations"("tenantId", "createdAt");

-- 6. Create Quotation Line Items Table (Immutable Snapshot)
CREATE TABLE IF NOT EXISTS "quotation_line_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "productId" TEXT,
    "itemDetail" VARCHAR(255) NOT NULL,
    "hsnSacCode" VARCHAR(50),
    "quantity" DECIMAL(12, 2) NOT NULL DEFAULT 1.00,
    "rate" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "discount" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "taxRate" DECIMAL(5, 2) NOT NULL DEFAULT 18.00,
    "taxAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "amount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "quotation_line_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "quotation_line_items_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "quotation_line_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "quotation_line_items_tenantId_quotationId_idx" ON "quotation_line_items"("tenantId", "quotationId");

-- 7. Create Invoices Table
CREATE TABLE IF NOT EXISTS "invoices" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "invoiceNumber" VARCHAR(50) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'Draft',
    "orderNumber" VARCHAR(50),
    "quotationId" TEXT,
    "customerName" VARCHAR(200) NOT NULL,
    "customerEmail" VARCHAR(255),
    "customerPhone" VARCHAR(50),
    "customerGstin" VARCHAR(50),
    "supplierGstin" VARCHAR(50),
    "placeOfSupply" VARCHAR(100),
    "isInterState" BOOLEAN NOT NULL DEFAULT false,
    "entityType" VARCHAR(50) NOT NULL DEFAULT 'Organization',
    "entityId" VARCHAR(36),
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "dealId" TEXT,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "subtotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "cgstTotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "sgstTotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "igstTotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "taxTotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "discountTotal" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "totalAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "balanceDue" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "notes" TEXT,
    "pdfUrl" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invoices_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invoices_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "invoices_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "invoices_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "invoices_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "invoices_tenantId_invoiceNumber_key" ON "invoices"("tenantId", "invoiceNumber");
CREATE INDEX IF NOT EXISTS "invoices_tenantId_status_idx" ON "invoices"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "invoices_tenantId_dueDate_idx" ON "invoices"("tenantId", "dueDate");
CREATE INDEX IF NOT EXISTS "invoices_tenantId_createdAt_idx" ON "invoices"("tenantId", "createdAt");

-- 8. Create Invoice Line Items Table (Immutable Snapshot)
CREATE TABLE IF NOT EXISTS "invoice_line_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "productId" TEXT,
    "itemDetail" VARCHAR(255) NOT NULL,
    "hsnSacCode" VARCHAR(50),
    "quantity" DECIMAL(12, 2) NOT NULL DEFAULT 1.00,
    "rate" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "discount" DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    "taxableValue" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "taxRate" DECIMAL(5, 2) NOT NULL DEFAULT 18.00,
    "cgstAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "sgstAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "igstAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "amount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invoice_line_items_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invoice_line_items_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invoice_line_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "invoice_line_items_tenantId_invoiceId_idx" ON "invoice_line_items"("tenantId", "invoiceId");

-- 9. Create Invoice Sequence Table (Concurrency-Safe Counter)
CREATE TABLE IF NOT EXISTS "invoice_sequences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL UNIQUE,
    "prefix" VARCHAR(20) NOT NULL DEFAULT 'INV',
    "currentValue" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invoice_sequences_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 10. Create Orders Table
CREATE TABLE IF NOT EXISTS "orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "orderNumber" VARCHAR(50) NOT NULL,
    "customerName" VARCHAR(200) NOT NULL,
    "customerPhone" VARCHAR(50),
    "customerEmail" VARCHAR(255),
    "customerCity" VARCHAR(100),
    "itemsSummary" TEXT NOT NULL,
    "itemCount" INTEGER NOT NULL DEFAULT 1,
    "totalAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "status" VARCHAR(50) NOT NULL DEFAULT 'Processing',
    "carrier" VARCHAR(100),
    "trackingNumber" VARCHAR(100),
    "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leadId" TEXT,
    "contactId" TEXT,
    "organizationId" TEXT,
    "dealId" TEXT,
    "invoiceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "orders_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "orders_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "deals"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "orders_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "orders_tenantId_orderNumber_key" ON "orders"("tenantId", "orderNumber");
CREATE INDEX IF NOT EXISTS "orders_tenantId_status_idx" ON "orders"("tenantId", "status");
CREATE INDEX IF NOT EXISTS "orders_tenantId_createdAt_idx" ON "orders"("tenantId", "createdAt");

-- 11. Create Payments Table
CREATE TABLE IF NOT EXISTS "payments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "transactionId" VARCHAR(100) NOT NULL,
    "orderId" VARCHAR(100),
    "invoiceId" TEXT,
    "paymentType" VARCHAR(50) NOT NULL DEFAULT 'Full Payment',
    "totalAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "paymentStatus" VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    "paymentMethod" VARCHAR(50) NOT NULL DEFAULT 'Link',
    "vendor" VARCHAR(50) NOT NULL DEFAULT 'RAZORPAY',
    "idempotencyKey" VARCHAR(100) UNIQUE,
    "createdById" VARCHAR(36),
    "createdByName" VARCHAR(150),
    "rawPayload" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "payments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "payments_tenantId_paymentStatus_idx" ON "payments"("tenantId", "paymentStatus");
CREATE INDEX IF NOT EXISTS "payments_tenantId_transactionId_idx" ON "payments"("tenantId", "transactionId");
CREATE INDEX IF NOT EXISTS "payments_tenantId_invoiceId_idx" ON "payments"("tenantId", "invoiceId");
CREATE INDEX IF NOT EXISTS "payments_tenantId_createdAt_idx" ON "payments"("tenantId", "createdAt");

-- 12. Create Tenant Wallets Table
CREATE TABLE IF NOT EXISTS "tenant_wallets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL UNIQUE,
    "availableBalanceInr" DECIMAL(14, 4) NOT NULL DEFAULT 0.0000,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'INR',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tenant_wallets_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 13. Create Wallet Transactions Table (Append-only Ledger)
CREATE TABLE IF NOT EXISTS "wallet_transactions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "channel" VARCHAR(50) NOT NULL,
    "amount" DECIMAL(14, 4) NOT NULL,
    "balanceAfter" DECIMAL(14, 4) NOT NULL,
    "description" TEXT NOT NULL,
    "idempotencyKey" VARCHAR(100) UNIQUE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "wallet_transactions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "wallet_transactions_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "tenant_wallets"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "wallet_transactions_tenantId_type_idx" ON "wallet_transactions"("tenantId", "type");
CREATE INDEX IF NOT EXISTS "wallet_transactions_tenantId_channel_idx" ON "wallet_transactions"("tenantId", "channel");
CREATE INDEX IF NOT EXISTS "wallet_transactions_tenantId_createdAt_idx" ON "wallet_transactions"("tenantId", "createdAt");
