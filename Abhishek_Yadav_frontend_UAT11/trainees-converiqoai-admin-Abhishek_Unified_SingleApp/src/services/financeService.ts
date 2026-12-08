import apiClient from '@/services/api/api-client';

// =========================================================================
// FINANCE DOMAIN INTERFACES
// =========================================================================

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  price: string | number;
  currency: string;
  hsnSacCode?: string | null;
  gstRate: number | string;
  isDigital: boolean;
  inventoryTracked: boolean;
  stockQuantity: number;
  description?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductPayload {
  name: string;
  sku: string;
  category?: string;
  unit?: string;
  price: number | string;
  currency?: string;
  hsnSacCode?: string;
  gstRate?: number | string;
  isDigital?: boolean;
  inventoryTracked?: boolean;
  stockQuantity?: number;
  description?: string;
}

export interface WarehouseItem {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface InventoryItem {
  id: string;
  warehouseId: string;
  warehouseName: string;
  productId: string;
  productName: string;
  sku: string;
  category: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface StockMovementPayload {
  warehouseId: string;
  productId: string;
  movementType: 'INWARD' | 'OUTWARD' | 'ADJUSTMENT' | 'TRANSFER' | 'RETURN' | 'RESERVATION';
  quantityDelta: number;
  reason: string;
  referenceType?: string;
  referenceId?: string;
  idempotencyKey?: string;
}

export interface QuotationLineItem {
  id?: string;
  productId?: string;
  itemDetail: string;
  hsnSacCode?: string;
  quantity: number | string;
  rate: number | string;
  discount: number | string;
  taxRate: number | string;
  taxAmount?: number | string;
  amount?: number | string;
}

export interface QuotationItem {
  id: string;
  quotationNumber: string;
  status: 'Draft' | 'Sent' | 'Negotiating' | 'Accepted' | 'Rejected' | 'Expired';
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  entityType: string;
  currency: string;
  subtotal: number | string;
  taxTotal: number | string;
  discountTotal: number | string;
  totalAmount: number | string;
  issueDate: string;
  validUntil: string;
  notes?: string | null;
  convertedInvoiceId?: string | null;
  lineItems: QuotationLineItem[];
  createdAt: string;
}

export interface CreateQuotationPayload {
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  entityType?: 'Organization' | 'Contact' | 'Lead';
  entityId?: string;
  currency?: string;
  issueDate?: string;
  validUntil: string;
  notes?: string;
  lineItems: QuotationLineItem[];
}

export interface InvoiceLineItem {
  id?: string;
  productId?: string;
  itemDetail: string;
  hsnSacCode?: string;
  quantity: number | string;
  rate: number | string;
  discount: number | string;
  taxableValue?: number | string;
  taxRate: number | string;
  cgstAmount?: number | string;
  sgstAmount?: number | string;
  igstAmount?: number | string;
  amount?: number | string;
}

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  status: 'Draft' | 'Sent' | 'Paid' | 'Overdue' | 'Cancelled' | 'Void' | 'Partially Paid';
  orderNumber?: string | null;
  quotationId?: string | null;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerGstin?: string | null;
  supplierGstin?: string | null;
  placeOfSupply?: string | null;
  isInterState: boolean;
  dueDate: string;
  currency: string;
  subtotal: number | string;
  cgstTotal: number | string;
  sgstTotal: number | string;
  igstTotal: number | string;
  taxTotal: number | string;
  discountTotal: number | string;
  totalAmount: number | string;
  balanceDue: number | string;
  notes?: string | null;
  lineItems: InvoiceLineItem[];
  createdAt: string;
}

export interface CreateInvoicePayload {
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  customerGstin?: string;
  supplierGstin?: string;
  placeOfSupply?: string;
  isInterState?: boolean;
  entityType?: 'Organization' | 'Contact' | 'Lead';
  entityId?: string;
  quotationId?: string;
  orderNumber?: string;
  dueDate: string;
  currency?: string;
  notes?: string;
  lineItems: InvoiceLineItem[];
}

export interface OrderItem {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  customerCity?: string | null;
  itemsSummary: string;
  itemCount: number;
  totalAmount: number | string;
  currency: string;
  status: 'Processing' | 'Shipped' | 'Delivered' | 'Returned' | 'Cancelled';
  carrier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
}

export interface CreateOrderPayload {
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerCity?: string;
  itemsSummary: string;
  itemCount?: number;
  totalAmount: number | string;
  currency?: string;
  status?: 'Processing' | 'Shipped' | 'Delivered' | 'Returned' | 'Cancelled';
  carrier?: string;
  trackingNumber?: string;
}

export interface PaymentItem {
  id: string;
  transactionId: string;
  orderId?: string | null;
  invoiceId?: string | null;
  paymentType: string;
  totalAmount: number | string;
  currency: string;
  paymentStatus: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
  paymentMethod: 'Link' | 'Netbanking' | 'UPI' | 'Card';
  vendor: string;
  createdAt: string;
}

export interface CreatePaymentPayload {
  transactionId: string;
  invoiceId?: string;
  orderId?: string;
  paymentType?: string;
  totalAmount: number | string;
  currency?: string;
  paymentStatus?: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';
  paymentMethod?: 'Link' | 'Netbanking' | 'UPI' | 'Card';
  vendor?: string;
  idempotencyKey?: string;
}

export interface WalletOverview {
  tenantId: string;
  availableBalanceInr: number | string;
  currency: string;
  formattedBalance: string;
  thresholdWarning: boolean;
}

export interface WalletTransactionItem {
  id: string;
  type: string;
  channel: string;
  amount: number | string;
  balanceAfter: number | string;
  description: string;
  createdAt: string;
}

export interface PaginatedResult<T> {
  success: boolean;
  items: T[];
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function normalizePaginatedResponse<T>(resData: any): PaginatedResult<T> {
  const items: T[] = Array.isArray(resData?.data)
    ? resData.data
    : Array.isArray(resData?.items)
    ? resData.items
    : [];
  const pagination = resData?.pagination || {};
  const total = typeof resData?.total === 'number'
    ? resData.total
    : typeof pagination.total === 'number'
    ? pagination.total
    : items.length;
  const page = typeof resData?.page === 'number'
    ? resData.page
    : typeof pagination.page === 'number'
    ? pagination.page
    : 1;
  const limit = typeof resData?.limit === 'number'
    ? resData.limit
    : typeof pagination.limit === 'number'
    ? pagination.limit
    : 20;
  const totalPages = typeof resData?.totalPages === 'number'
    ? resData.totalPages
    : typeof pagination.totalPages === 'number'
    ? pagination.totalPages
    : Math.ceil(total / (limit || 20));

  return {
    success: resData?.success ?? true,
    items,
    data: items,
    total,
    page,
    limit,
    totalPages,
  };
}

// =========================================================================
// SHARED TYPED FINANCE SERVICE CLIENT
// =========================================================================

export const financeService = {
  // --- 1. Products ---
  async getProducts(params?: { category?: string; search?: string; isActive?: boolean; page?: number; limit?: number }) {
    const res = await apiClient.get<any>('/api/v1/products', { params });
    return normalizePaginatedResponse<ProductItem>(res.data);
  },

  async getProductById(id: string) {
    const res = await apiClient.get<{ success: boolean; data: ProductItem }>(`/api/v1/products/${id}`);
    return res.data.data;
  },

  async createProduct(payload: CreateProductPayload) {
    const res = await apiClient.post<{ success: boolean; data: ProductItem }>('/api/v1/products', payload);
    return res.data.data;
  },

  async updateProduct(id: string, payload: Partial<CreateProductPayload>) {
    const res = await apiClient.patch<{ success: boolean; data: ProductItem }>(`/api/v1/products/${id}`, payload);
    return res.data.data;
  },

  async deleteProduct(id: string) {
    const res = await apiClient.delete<{ success: boolean; message: string }>(`/api/v1/products/${id}`);
    return res.data;
  },

  // --- 2. Warehouses & Inventory ---
  async getWarehouses() {
    const res = await apiClient.get<{ success: boolean; data: WarehouseItem[] }>('/api/v1/inventory/warehouses');
    return res.data.data;
  },

  async createWarehouse(payload: { name: string; code: string; address?: string; city?: string; state?: string; country?: string; isDefault?: boolean }) {
    const res = await apiClient.post<{ success: boolean; data: WarehouseItem }>('/api/v1/inventory/warehouses', payload);
    return res.data.data;
  },

  async getInventory(params?: { warehouseId?: string; productId?: string; search?: string; page?: number; limit?: number }) {
    const res = await apiClient.get<any>('/api/v1/inventory', { params });
    return normalizePaginatedResponse<InventoryItem>(res.data);
  },

  async recordStockMovement(payload: StockMovementPayload) {
    const res = await apiClient.post<{ success: boolean; data: any }>('/api/v1/inventory/movements', payload);
    return res.data.data;
  },

  // --- 3. Quotations ---
  async getQuotations(params?: { status?: string; search?: string; page?: number; limit?: number }) {
    const res = await apiClient.get<any>('/api/v1/quotations', { params });
    return normalizePaginatedResponse<QuotationItem>(res.data);
  },

  async getQuotationById(id: string) {
    const res = await apiClient.get<{ success: boolean; data: QuotationItem }>(`/api/v1/quotations/${id}`);
    return res.data.data;
  },

  async createQuotation(payload: CreateQuotationPayload) {
    const res = await apiClient.post<{ success: boolean; data: QuotationItem }>('/api/v1/quotations', payload);
    return res.data.data;
  },

  async updateQuotationStatus(id: string, status: string) {
    const res = await apiClient.patch<{ success: boolean; data: QuotationItem }>(`/api/v1/quotations/${id}/status`, { status });
    return res.data.data;
  },

  async convertQuotationToInvoice(id: string) {
    const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>(`/api/v1/quotations/${id}/convert`);
    return res.data.data;
  },

  // --- 4. Invoices ---
  async getInvoices(params?: { status?: string; search?: string; page?: number; limit?: number }) {
    const res = await apiClient.get<any>('/api/v1/invoices', { params });
    return normalizePaginatedResponse<InvoiceItem>(res.data);
  },

  async getInvoiceById(id: string) {
    const res = await apiClient.get<{ success: boolean; data: InvoiceItem }>(`/api/v1/invoices/${id}`);
    return res.data.data;
  },

  async createInvoice(payload: CreateInvoicePayload) {
    const res = await apiClient.post<{ success: boolean; data: InvoiceItem }>('/api/v1/invoices', payload);
    return res.data.data;
  },

  async updateInvoiceStatus(id: string, status: string) {
    const res = await apiClient.patch<{ success: boolean; data: InvoiceItem }>(`/api/v1/invoices/${id}/status`, { status });
    return res.data.data;
  },

  async getInvoicePdfHtml(id: string) {
    const res = await apiClient.get<{ success: boolean; data: { invoiceNumber: string; filename: string; html: string; mimeType: string } }>(`/api/v1/invoices/${id}/pdf`);
    return res.data.data;
  },

  async downloadInvoicePdf(id: string): Promise<{ blob: Blob; filename: string }> {
    const res = await apiClient.get(`/api/v1/invoices/${id}/pdf`, {
      responseType: 'blob',
    });
    const disposition = (res.headers as Record<string, string | undefined>)['content-disposition'] || '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    const filename = match?.[1] || `Invoice_${id}.pdf`;
    return {
      blob: res.data as Blob,
      filename,
    };
  },

  // --- 5. Orders ---
  async getOrders(params?: { status?: string; search?: string; page?: number; limit?: number }) {
    const res = await apiClient.get<any>('/api/v1/orders', { params });
    return normalizePaginatedResponse<OrderItem>(res.data);
  },

  async createOrder(payload: CreateOrderPayload) {
    const res = await apiClient.post<{ success: boolean; data: OrderItem }>('/api/v1/orders', payload);
    return res.data.data;
  },

  async updateOrderStatus(id: string, payload: { status?: string; carrier?: string; trackingNumber?: string }) {
    const res = await apiClient.patch<{ success: boolean; data: OrderItem }>(`/api/v1/orders/${id}/status`, payload);
    return res.data.data;
  },

  // --- 6. Payments ---
  async getPayments(params?: { paymentStatus?: string; invoiceId?: string; search?: string; page?: number; limit?: number }) {
    const res = await apiClient.get<any>('/api/v1/payments', { params });
    return normalizePaginatedResponse<PaymentItem>(res.data);
  },

  async recordPayment(payload: CreatePaymentPayload) {
    const res = await apiClient.post<{ success: boolean; data: PaymentItem }>('/api/v1/payments', payload);
    return res.data.data;
  },

  // --- 7. Wallet & Billing ---
  async getWalletOverview() {
    const res = await apiClient.get<{ success: boolean; data: WalletOverview }>('/api/v1/billing/overview');
    return res.data.data;
  },

  async topUpWallet(payload: { amount: number | string; channel?: string; description?: string; idempotencyKey?: string }) {
    const res = await apiClient.post<{ success: boolean; data: any }>('/api/v1/billing/topup', payload);
    return res.data.data;
  },

  async debitWallet(payload: { amount: number | string; channel: string; description: string; idempotencyKey?: string }) {
    const res = await apiClient.post<{ success: boolean; data: any }>('/api/v1/billing/debit', payload);
    return res.data.data;
  },

  async getWalletTransactions(params?: { type?: string; channel?: string; page?: number; limit?: number }) {
    const res = await apiClient.get<any>('/api/v1/billing/transactions', { params });
    return normalizePaginatedResponse<WalletTransactionItem>(res.data);
  },
};

export default financeService;
