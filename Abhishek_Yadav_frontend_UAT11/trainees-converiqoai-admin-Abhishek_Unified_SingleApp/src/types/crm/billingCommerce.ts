export type InvoiceStatus = "Draft" | "Overdue" | "Sent" | "Cancelled" | "Paid";
export type QuotationStatus = "Draft" | "Expired" | "Accepted" | "Rejected" | "Negotiating" | "Sent";
export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";

export interface InvoiceLineItem {
  id: string;
  itemDetail: string;
  quantity: number;
  rate: number;
  discount: number; // percentage e.g. 0, 10
  taxRate: number; // 0, 5, 12, 18, 28
  amount: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string; // e.g. "STUD-00078"
  status: InvoiceStatus;
  orderNumber: string;
  dueDate: string;
  amount: number;
  balanceDue: number;
  createdAt: string;
  customerName: string;
  entityType: "Organization" | "Contact" | "Lead";
  lineItems?: InvoiceLineItem[];
  notes?: string;
}

export interface QuotationRecord {
  id: string;
  quotationNumber: string; // e.g. "ACHA-00037"
  status: QuotationStatus;
  amount: number;
  issueDate: string;
  validUntil: string;
  customerName: string;
  entityType: "Organization" | "Contact" | "Lead";
  lineItems?: InvoiceLineItem[];
  notes?: string;
}

export interface PaymentRecord {
  id: string;
  transactionId: string; // e.g. "order_Tqx5IKDJIPUY17"
  orderId: string; // e.g. "2197"
  paymentType: string; // e.g. "Full Payment"
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: "Link" | "Netbanking" | "UPI" | "Card";
  vendor: string; // e.g. "RAZORPAY"
  createdBy: string;
  createdAt: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  linkedItems: number;
  sku: string;
  category: string;
  unit: string;
  price: number;
  inventoryTracked: boolean;
  stockQuantity: number;
}

export interface InventoryItemRecord {
  id: string;
  productName: string;
  sku: string;
  warehouse: string;
  totalQuantity: number;
  availability: number;
  expired: number;
}
