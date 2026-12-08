"use client";

import React, { useState, useEffect } from "react";
import apiClient from "@/services/api/api-client";
import {
  ChevronLeft,
  Plus,
  Trash2,
  Copy,
  Settings,
  Box,
} from "lucide-react";
import {
  InvoiceLineItem,
  InvoiceRecord,
  QuotationRecord,
  ProductRecord,
} from "@/types/billingCommerce";
import { INITIAL_PRODUCTS } from "../data/commerceData";

interface DocumentBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "Invoice" | "Quotation";
  onSave: (doc: InvoiceRecord | QuotationRecord) => void;
  onPreview: (doc: InvoiceRecord | QuotationRecord) => void;
}

export default function DocumentBuilderModal({
  isOpen,
  onClose,
  type,
  onSave,
  onPreview,
}: DocumentBuilderModalProps) {
  const [entityType, setEntityType] = useState<"Organization" | "Contact" | "Lead">(
    "Organization"
  );
  const [customerName, setCustomerName] = useState("Block D Education");
  const [templateOption, setTemplateOption] = useState("Standard Commercial Proposal");
  const defaultNum =
    type === "Invoice"
      ? `STUD-${Math.floor(79 + Math.random() * 20)
          .toString()
          .padStart(5, "0")}`
      : `ACHA-${Math.floor(38 + Math.random() * 20)
          .toString()
          .padStart(5, "0")}`;
  const [docNumber, setDocNumber] = useState(defaultNum);
  const [docDate, setDocDate] = useState("2026-10-22");
  const [dueDate, setDueDate] = useState("2026-11-05");
  const [docName, setDocName] = useState(
    type === "Invoice" ? "Enterprise CRM Subscription" : "Custom Cloud Voice Solution"
  );

  const [products, setProducts] = useState<ProductRecord[]>(INITIAL_PRODUCTS);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    apiClient
      .get("/api/v1/products")
      .then((res) => {
        const list = res.data?.data?.items || res.data?.data || res.data;
        if (mounted && Array.isArray(list) && list.length > 0) {
          setProducts(list);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isOpen]);

  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([
    {
      id: "li-1",
      itemDetail: "ORBIT CRM Enterprise User Licenses (Tier 1)",
      quantity: 1,
      rate: 7000.0,
      discount: 0,
      taxRate: 18,
      amount: 8260.0,
    },
  ]);

  const [isProductPickerOpen, setIsProductPickerOpen] = useState(false);

  if (!isOpen) return null;

  // Recalculate single line item amount
  const calculateLineAmount = (item: InvoiceLineItem) => {
    const base = item.quantity * item.rate;
    const discounted = base - (base * item.discount) / 100;
    const tax = (discounted * item.taxRate) / 100;
    return Number((discounted + tax).toFixed(2));
  };

  const handleUpdateItem = (
    id: string,
    field: keyof InvoiceLineItem,
    value: string | number
  ) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: value };
        updated.amount = calculateLineAmount(updated);
        return updated;
      })
    );
  };

  const handleAddRow = () => {
    const newItem: InvoiceLineItem = {
      id: `li-${Date.now()}`,
      itemDetail: "",
      quantity: 1,
      rate: 0,
      discount: 0,
      taxRate: 0,
      amount: 0,
    };
    setLineItems((prev) => [...prev, newItem]);
  };

  const handleDuplicateRow = (item: InvoiceLineItem) => {
    const duplicated: InvoiceLineItem = {
      ...item,
      id: `li-${Date.now()}`,
    };
    setLineItems((prev) => [...prev, duplicated]);
  };

  const handleDeleteRow = (id: string) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSelectProduct = (prod: ProductRecord) => {
    const newItem: InvoiceLineItem = {
      id: `li-${Date.now()}`,
      itemDetail: `${prod.name} (${prod.sku})`,
      quantity: 1,
      rate: prod.price,
      discount: 0,
      taxRate: 18,
      amount: Number((prod.price * 1.18).toFixed(2)),
    };
    setLineItems((prev) => [...prev, newItem]);
    setIsProductPickerOpen(false);
  };

  // Totals calculations
  const subTotal = lineItems.reduce((acc, item) => acc + item.quantity * item.rate, 0);
  const totalDiscount = lineItems.reduce(
    (acc, item) => acc + (item.quantity * item.rate * item.discount) / 100,
    0
  );
  const totalBeforeTax = subTotal - totalDiscount;
  const totalTax = lineItems.reduce((acc, item) => {
    const discounted = item.quantity * item.rate * (1 - item.discount / 100);
    return acc + (discounted * item.taxRate) / 100;
  }, 0);
  const grandTotal = totalBeforeTax + totalTax;

  const buildDocObject = (): InvoiceRecord | QuotationRecord => {
    if (type === "Invoice") {
      const inv: InvoiceRecord = {
        id: `inv-${Date.now()}`,
        invoiceNumber: docNumber,
        status: "Draft",
        orderNumber: "-",
        dueDate,
        amount: grandTotal,
        balanceDue: grandTotal,
        createdAt: docDate,
        customerName,
        entityType,
        lineItems,
        notes: docName,
      };
      return inv;
    } else {
      const q: QuotationRecord = {
        id: `q-${Date.now()}`,
        quotationNumber: docNumber,
        status: "Draft",
        amount: grandTotal,
        issueDate: docDate,
        validUntil: dueDate,
        customerName,
        entityType,
        lineItems,
        notes: docName,
      };
      return q;
    }
  };

  const handleSave = (status: "Draft" | "Sent") => {
    const doc = buildDocObject();
    if (status === "Sent") doc.status = "Sent";
    onSave(doc);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white rounded-[4px] shadow-2xl max-w-5xl w-full max-h-[95vh] flex flex-col border border-[#cbd5e1] overflow-hidden">
        {/* Top Header Actions matching screenshot */}
        <div className="px-5 py-3 border-b border-[#e2e8f0] bg-white flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563eb] hover:text-[#1d4ed8]"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPreview(buildDocObject())}
              className="px-3 py-1.5 border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#334155] text-[12px] font-medium rounded-[4px] transition-colors"
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => handleSave("Draft")}
              className="px-3 py-1.5 border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#334155] text-[12px] font-medium rounded-[4px] transition-colors"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={() => handleSave("Sent")}
              className="px-4 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-semibold rounded-[4px] transition-colors shadow-xs"
            >
              Save & Share
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-[#64748b] hover:text-[#0f172a] text-[12px] font-medium"
            >
              Cancel
            </button>
          </div>
        </div>

        {/* Builder Form Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-[12px]">
          {/* Row 1: Entity Type & Name */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-[#475569] mb-1">
                Entity Type *
              </label>
              <select
                value={entityType}
                onChange={(e) =>
                  setEntityType(e.target.value as "Organization" | "Contact" | "Lead")
                }
                className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
              >
                <option value="Organization">Organization</option>
                <option value="Contact">Contact</option>
                <option value="Lead">Lead</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[#475569] mb-1">
                Name *
              </label>
              <div className="flex items-center border border-[#cbd5e1] rounded-[4px] overflow-hidden focus-within:border-[#2563eb]">
                <span className="px-2.5 text-[#64748b] bg-[#f8fafc] border-r border-[#cbd5e1] text-[11px] font-medium">
                  Name ⌵
                </span>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Select customer or enterprise..."
                  className="w-full px-3 py-2 text-[12px] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Template Option & Document Number */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-[#475569] mb-1">
                Template Option *
              </label>
              <select
                value={templateOption}
                onChange={(e) => setTemplateOption(e.target.value)}
                className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
              >
                <option value="Standard Commercial Proposal">Standard Commercial Proposal</option>
                <option value="Enterprise SaaS Subscription">Enterprise SaaS Subscription</option>
                <option value="Telecom Trunk & Voice License">Telecom Trunk & Voice License</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[#475569] mb-1 flex items-center justify-between">
                <span>{type === "Invoice" ? "Invoice Number *" : "Quotation Number *"}</span>
                <Settings className="w-3.5 h-3.5 text-[#2563eb] cursor-pointer" />
              </label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white font-mono text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
              />
            </div>
          </div>

          {/* Row 3: Invoice Date, Due Date, Name */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium text-[#475569] mb-1">
                {type === "Invoice" ? "Invoice Date *" : "Issue Date *"}
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={docDate}
                  onChange={(e) => setDocDate(e.target.value)}
                  className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#475569] mb-1">
                {type === "Invoice" ? "Due Date *" : "Valid Until *"}
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#475569] mb-1">
                {type === "Invoice" ? "Invoice Name" : "Quotation Title"}
              </label>
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Enter title..."
                className="w-full px-3 py-2 border border-[#cbd5e1] rounded-[4px] bg-white text-[#0f172a] focus:outline-none focus:border-[#2563eb]"
              />
            </div>
          </div>

          {/* Item Table matching screenshot */}
          <div className="space-y-3 pt-2">
            <h3 className="font-bold text-[14px] text-[#0f172a]">
              Item Table
            </h3>

            <div className="border border-[#e2e8f0] rounded-[4px] overflow-x-auto">
              <table className="w-full text-left text-[12px] border-collapse min-w-[750px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-2 w-8 text-center"></th>
                    <th className="py-2.5 px-3 min-w-[220px]">ITEM DETAIL</th>
                    <th className="py-2.5 px-3 w-28 text-center">QUANTITY</th>
                    <th className="py-2.5 px-3 w-28">RATE (₹)</th>
                    <th className="py-2.5 px-3 w-24">DISCOUNT</th>
                    <th className="py-2.5 px-3 w-28">TAX</th>
                    <th className="py-2.5 px-3 w-32 text-right">AMOUNT (₹)</th>
                    <th className="py-2.5 px-2 w-16 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {lineItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#f8fafc] group">
                      <td className="py-2 px-2 text-center text-[#94a3b8] cursor-move">
                        :::
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={item.itemDetail}
                          onChange={(e) =>
                            handleUpdateItem(item.id, "itemDetail", e.target.value)
                          }
                          placeholder="Enter item description..."
                          className="w-full px-2 py-1 border border-[#cbd5e1] rounded-[4px] focus:outline-none focus:border-[#2563eb]"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center justify-center border border-[#cbd5e1] rounded-[4px] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateItem(
                                item.id,
                                "quantity",
                                Math.max(1, item.quantity - 1)
                              )
                            }
                            className="px-2 py-1 bg-[#f8fafc] hover:bg-[#e2e8f0] text-[#475569]"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) =>
                              handleUpdateItem(
                                item.id,
                                "quantity",
                                Math.max(1, Number(e.target.value) || 1)
                              )
                            }
                            className="w-10 text-center font-semibold text-[#0f172a] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateItem(item.id, "quantity", item.quantity + 1)
                            }
                            className="px-2 py-1 bg-[#f8fafc] hover:bg-[#e2e8f0] text-[#475569]"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.01"
                          value={item.rate}
                          onChange={(e) =>
                            handleUpdateItem(
                              item.id,
                              "rate",
                              Number(e.target.value) || 0
                            )
                          }
                          className="w-full px-2 py-1 border border-[#cbd5e1] rounded-[4px] focus:outline-none focus:border-[#2563eb] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center border border-[#cbd5e1] rounded-[4px] overflow-hidden">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.discount}
                            onChange={(e) =>
                              handleUpdateItem(
                                item.id,
                                "discount",
                                Number(e.target.value) || 0
                              )
                            }
                            className="w-full px-2 py-1 text-center focus:outline-none tabular-nums"
                          />
                          <span className="px-1.5 py-1 bg-[#f8fafc] text-[#64748b] text-[10px] border-l border-[#cbd5e1]">
                            %
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={item.taxRate}
                          onChange={(e) =>
                            handleUpdateItem(
                              item.id,
                              "taxRate",
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-1.5 py-1 border border-[#cbd5e1] rounded-[4px] bg-white focus:outline-none focus:border-[#2563eb]"
                        >
                          <option value="0">None (0%)</option>
                          <option value="5">GST 5%</option>
                          <option value="12">GST 12%</option>
                          <option value="18">GST 18%</option>
                          <option value="28">GST 28%</option>
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-[#0f172a] tabular-nums">
                        ₹{item.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <div className="flex items-center justify-center gap-1 opacity-80 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => handleDuplicateRow(item)}
                            title="Duplicate Row"
                            className="p-1 text-[#64748b] hover:text-[#2563eb]"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(item.id)}
                            title="Delete Row"
                            className="p-1 text-[#64748b] hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Buttons Below Table */}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#334155] rounded-[4px] text-[12px] font-medium"
              >
                <Plus className="w-3.5 h-3.5 text-[#2563eb]" />
                Add New Row
              </button>

              <button
                type="button"
                onClick={() => setIsProductPickerOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#cbd5e1] hover:bg-[#f8fafc] text-[#334155] rounded-[4px] text-[12px] font-medium"
              >
                <Box className="w-3.5 h-3.5 text-[#2563eb]" />
                Add Product Items
              </button>
            </div>
          </div>

          {/* Product Picker Modal Sub-drawer */}
          {isProductPickerOpen && (
            <div className="p-4 bg-[#f8fafc] border border-[#e2e8f0] rounded-[4px] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[13px] text-[#0f172a]">
                  Select From Product Catalog:
                </span>
                <button
                  type="button"
                  onClick={() => setIsProductPickerOpen(false)}
                  className="text-[11px] text-[#64748b] hover:text-[#0f172a]"
                >
                  Close
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {products.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleSelectProduct(prod)}
                    className="p-2.5 bg-white border border-[#cbd5e1] hover:border-[#2563eb] rounded-[4px] text-left transition-colors flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-[#0f172a] text-[12px]">
                        {prod.name}
                      </div>
                      <div className="text-[10px] text-[#64748b]">
                        SKU: {prod.sku} • {prod.category}
                      </div>
                    </div>
                    <span className="font-bold text-[#2563eb] text-[12px] tabular-nums">
                      ₹{prod.price.toLocaleString("en-IN")}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Summary Card (Right aligned) */}
          <div className="flex justify-end pt-4">
            <div className="w-80 bg-white border border-[#e2e8f0] rounded-[4px] p-4 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between text-[#64748b]">
                <span>Sub Total</span>
                <span className="font-medium text-[#0f172a] tabular-nums">
                  ₹{subTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex items-center justify-between text-rose-600">
                <span>Discount</span>
                <span className="font-medium tabular-nums">
                  - ₹{totalDiscount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex items-center justify-between text-[#64748b]">
                <span>Total Before Tax</span>
                <span className="font-medium text-[#0f172a] tabular-nums">
                  ₹{totalBeforeTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex items-center justify-between text-[#64748b]">
                <span>Tax</span>
                <span className="font-medium text-[#0f172a] tabular-nums">
                  ₹{totalTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>

              {/* Highlighted Total Box matching screenshot */}
              <div className="p-3 bg-[#eff6ff] border border-[#bfdbfe] rounded-[4px] flex items-center justify-between text-[#1e40af] font-bold text-[14px]">
                <span>Total</span>
                <span className="tabular-nums">
                  ₹{grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
