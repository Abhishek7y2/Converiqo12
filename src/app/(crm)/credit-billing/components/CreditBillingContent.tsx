"use client";

import React, { useState, useEffect, useCallback } from "react";
import financeService from "@/services/financeService";
import {
  FileText,
  DollarSign,
  CreditCard,
  Box,
  Layers,
  Plus,
  RotateCw,
  Eye,
  MoreVertical,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import {
  InvoiceRecord,
  QuotationRecord,
  PaymentRecord,
  ProductRecord,
  InventoryItemRecord,
} from "@/types/billingCommerce";
import {
  INITIAL_INVOICES,
  INITIAL_QUOTATIONS,
  INITIAL_PAYMENTS,
  INITIAL_PRODUCTS,
  INITIAL_INVENTORY,
} from "../data/commerceData";
import DocumentBuilderModal from "./DocumentBuilderModal";
import DocumentPreviewModal from "./DocumentPreviewModal";
import AddProductModal from "./AddProductModal";

export type ActiveCommerceTab = "Invoices" | "Quotations" | "Payments" | "Products" | "Inventory";

export function CreditBillingContent({
  initialTab = "Invoices",
}: {
  initialTab?: ActiveCommerceTab;
}) {
  const [activeTab, setActiveTab] = useState<ActiveCommerceTab>(initialTab);

  // Data states
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItemRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState<boolean>(false);

  const fetchCommerceData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsPermissionDenied(false);
    try {
      if (activeTab === "Invoices") {
        const res = await financeService.getInvoices();
        setInvoices((res?.items as any) || []);
      } else if (activeTab === "Quotations") {
        const res = await financeService.getQuotations();
        setQuotations((res?.items as any) || []);
      } else if (activeTab === "Payments") {
        const res = await financeService.getPayments();
        setPayments((res?.items as any) || []);
      } else if (activeTab === "Products") {
        const res = await financeService.getProducts();
        setProducts((res?.items as any) || []);
      } else if (activeTab === "Inventory") {
        const res = await financeService.getInventory();
        setInventory((res?.items as any) || []);
      }
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setIsPermissionDenied(true);
        setErrorMessage("Permission denied: You do not have permissions to access this financial resource.");
      } else {
        setErrorMessage(`Failed to load ${activeTab.toLowerCase()}: ${err?.message || "Internal server error"}`);
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchCommerceData();
  }, [fetchCommerceData]);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modals state
  const [builderModalType, setBuilderModalType] = useState<"Invoice" | "Quotation" | null>(null);
  const [previewDoc, setPreviewDoc] = useState<InvoiceRecord | QuotationRecord | null>(null);
  const [previewType, setPreviewType] = useState<"Invoice" | "Quotation">("Invoice");
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);

  // Handlers
  const handleSaveDocument = (doc: InvoiceRecord | QuotationRecord) => {
    if ("invoiceNumber" in doc) {
      setInvoices((prev) => [doc, ...prev]);
    } else {
      setQuotations((prev) => [doc, ...prev]);
    }
  };

  const handleOpenPreview = (doc: InvoiceRecord | QuotationRecord, type: "Invoice" | "Quotation") => {
    setPreviewDoc(doc);
    setPreviewType(type);
  };

  const handleSaveProduct = (prod: ProductRecord) => {
    setProducts((prev) => [prod, ...prev]);
  };

  return (
    <div className="w-full text-[#1e293b]">
      {/* Universal Ribbon Header */}
      <CrmSectionTabs activeTab="Finance" />

      <div className="max-w-[1600px] mx-auto px-4 py-3 space-y-4">
        {/* Module Sub-Header Tabs matching screenshot sidebar/finance menu */}
        <div className="bg-white border border-[#e2e8f0] rounded-[4px] p-2 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: "Invoices", label: "Invoices", icon: FileText, count: invoices.length },
                { id: "Quotations", label: "Quotations", icon: DollarSign, count: quotations.length },
                { id: "Payments", label: "Payments History", icon: CreditCard, count: payments.length },
                { id: "Products", label: "Products", icon: Box, count: products.length },
                { id: "Inventory", label: "Inventory", icon: Layers, count: inventory.length },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] text-[12px] font-semibold transition-all ${
                    isActive
                      ? "bg-[#2563eb] text-white shadow-xs"
                      : "text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums font-bold ${
                      isActive ? "bg-white/20 text-white" : "bg-[#f1f5f9] text-[#64748b]"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {activeTab === "Invoices" && (
              <button
                type="button"
                onClick={() => setBuilderModalType("Invoice")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-semibold rounded-[4px] shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create New +
              </button>
            )}
            {activeTab === "Quotations" && (
              <button
                type="button"
                onClick={() => setBuilderModalType("Quotation")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-semibold rounded-[4px] shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Create New +
              </button>
            )}
            {activeTab === "Products" && (
              <button
                type="button"
                onClick={() => setIsProductModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-semibold rounded-[4px] shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New Product +
              </button>
            )}
          </div>
        </div>

        {/* Error or Permission Denied Alert */}
        {errorMessage && (
          <div className={`p-3 rounded text-xs flex items-center justify-between mb-4 ${isPermissionDenied ? 'bg-amber-50 border border-amber-200 text-amber-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
            <span>{errorMessage}</span>
            <button type="button" onClick={fetchCommerceData} className="underline font-semibold ml-2">Retry</button>
          </div>
        )}

        {/* Global Tab Loading Spinner */}
        {isLoading && (
          <div className="py-4 flex items-center justify-center gap-2 text-xs text-blue-600 font-medium">
            <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span>Synchronizing live {activeTab.toLowerCase()} data...</span>
          </div>
        )}

        {/* ---------------- 1. INVOICES VIEW ---------------- */}
        {activeTab === "Invoices" && (
          <div className="space-y-4">
            <div className="text-[11px] text-[#64748b] italic">
              *Data shown in these cards covers the previous 90 days.
            </div>

            {/* 5 Invoice KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { title: "Total", count: invoices.length, icon: FileText, color: "text-[#2563eb]", bg: "bg-[#e0eeff]" },
                { title: "Sent", count: invoices.filter((i) => i.status === "Sent").length, icon: ArrowUpRight, color: "text-[#059669]", bg: "bg-[#d1fae5]" },
                { title: "Draft", count: invoices.filter((i) => i.status === "Draft").length, icon: Clock, color: "text-[#64748b]", bg: "bg-[#f1f5f9]" },
                { title: "Overdue", count: invoices.filter((i) => i.status === "Overdue").length, icon: AlertCircle, color: "text-[#f59e0b]", bg: "bg-[#fef3c7]" },
                { title: "Cancelled", count: invoices.filter((i) => i.status === "Cancelled").length, icon: XCircle, color: "text-[#e11d48]", bg: "bg-[#ffe4e6]" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="bg-white border border-[#e2e8f0] rounded-[4px] p-3 text-center flex flex-col items-center justify-between min-h-[130px] shadow-2xs"
                  >
                    <span className="text-[12px] font-medium text-[#475569]">{card.title}</span>
                    <div className={`w-10 h-10 rounded-full ${card.bg} ${card.color} flex items-center justify-center my-1`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[22px] font-bold text-[#0f172a] tabular-nums">{card.count}</span>
                  </div>
                );
              })}
            </div>

            {/* Invoices Filters */}
            <div className="bg-white border border-[#e2e8f0] rounded-[4px] p-3 flex flex-wrap items-center justify-between gap-3 text-[12px] shadow-2xs">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="flex items-center border border-[#cbd5e1] rounded-[4px] overflow-hidden w-64">
                  <span className="px-2 py-1 bg-[#f8fafc] text-[#64748b] text-[11px] border-r border-[#cbd5e1]">
                    Contact ID ⌵
                  </span>
                  <input
                    type="text"
                    placeholder="Search by Contact ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="px-2 py-1 text-[12px] w-full focus:outline-none"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 border border-[#cbd5e1] rounded-[4px] bg-white text-[#475569]"
                >
                  <option value="all">Invoice Status</option>
                  <option value="Draft">Draft</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Sent">Sent</option>
                  <option value="Cancelled">Cancelled</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                  className="px-2.5 py-1.5 bg-[#fef2f2] text-rose-600 hover:bg-[#fee2e2] rounded-[4px] font-medium text-[11px]"
                >
                  Clear ⓧ
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="p-1.5 border border-[#cbd5e1] rounded-[4px] text-[#64748b] hover:bg-[#f8fafc]"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Invoices Table */}
            <div className="bg-white border border-[#e2e8f0] rounded-[4px] overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-[12px] border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">INVOICE</th>
                    <th className="py-2.5 px-3">STATUS</th>
                    <th className="py-2.5 px-3">ORDER NUMBER</th>
                    <th className="py-2.5 px-3">DUE DATE</th>
                    <th className="py-2.5 px-3 text-right">AMOUNT</th>
                    <th className="py-2.5 px-3 text-right">BALANCE DUE</th>
                    <th className="py-2.5 px-3">CREATED AT</th>
                    <th className="py-2.5 px-3 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {invoices
                    .filter((inv) => {
                      const matchQ =
                        !searchQuery ||
                        inv.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        inv.customerName.toLowerCase().includes(searchQuery.toLowerCase());
                      const matchSt = statusFilter === "all" || inv.status === statusFilter;
                      return matchQ && matchSt;
                    })
                    .map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#f8fafc] group">
                        <td className="py-2.5 px-3 font-medium text-[#2563eb] flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(inv, "Invoice")}
                            title="Preview Invoice"
                            className="p-1 hover:bg-[#e0eeff] rounded"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <span>{inv.invoiceNumber}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-[4px] text-[11px] font-semibold border ${
                              inv.status === "Draft"
                                ? "border-blue-300 text-blue-700 bg-blue-50/50"
                                : inv.status === "Overdue"
                                ? "border-rose-300 text-rose-700 bg-rose-50/50"
                                : "border-slate-300 text-slate-700 bg-slate-50"
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b]">{inv.orderNumber}</td>
                        <td className="py-2.5 px-3 text-[#0f172a]">{inv.dueDate}</td>
                        <td className="py-2.5 px-3 text-right font-medium text-[#0f172a] tabular-nums">
                          ₹{inv.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-right font-medium text-[#0f172a] tabular-nums">
                          ₹{inv.balanceDue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b]">{inv.createdAt}</td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(inv, "Invoice")}
                            className="p-1 text-[#64748b] hover:text-[#0f172a]"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>

              <div className="p-3 border-t border-[#e2e8f0] flex items-center justify-between text-[11px] text-[#64748b]">
                <span>Items per page: 20 ⌵  Count: {invoices.length}</span>
                <span>Page 1 of 4</span>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- 2. QUOTATIONS VIEW ---------------- */}
        {activeTab === "Quotations" && (
          <div className="space-y-4">
            <div className="text-[11px] text-[#64748b] italic">
              *Data shown in these cards covers the previous 90 days.
            </div>

            {/* 6 Quotation KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {[
                { title: "Total", count: quotations.length, icon: FileText, color: "text-[#2563eb]", bg: "bg-[#e0eeff]" },
                { title: "Draft", count: quotations.filter((q) => q.status === "Draft").length, icon: Clock, color: "text-[#64748b]", bg: "bg-[#f1f5f9]" },
                { title: "Sent", count: quotations.filter((q) => q.status === "Sent").length, icon: ArrowUpRight, color: "text-[#059669]", bg: "bg-[#d1fae5]" },
                { title: "Negotiating", count: quotations.filter((q) => q.status === "Negotiating").length, icon: AlertCircle, color: "text-[#8b5cf6]", bg: "bg-[#f5f3ff]" },
                { title: "Accepted", count: quotations.filter((q) => q.status === "Accepted").length, icon: CheckCircle, color: "text-[#059669]", bg: "bg-[#d1fae5]" },
                { title: "Rejected", count: quotations.filter((q) => q.status === "Rejected").length, icon: XCircle, color: "text-[#e11d48]", bg: "bg-[#ffe4e6]" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="bg-white border border-[#e2e8f0] rounded-[4px] p-3 text-center flex flex-col items-center justify-between min-h-[130px] shadow-2xs"
                  >
                    <span className="text-[12px] font-medium text-[#475569]">{card.title}</span>
                    <div className={`w-10 h-10 rounded-full ${card.bg} ${card.color} flex items-center justify-center my-1`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[22px] font-bold text-[#0f172a] tabular-nums">{card.count}</span>
                  </div>
                );
              })}
            </div>

            {/* Quotations Table */}
            <div className="bg-white border border-[#e2e8f0] rounded-[4px] overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-[12px] border-collapse min-w-[850px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">QUOTATION</th>
                    <th className="py-2.5 px-3">STATUS</th>
                    <th className="py-2.5 px-3 text-right">AMOUNT</th>
                    <th className="py-2.5 px-3">ISSUE DATE</th>
                    <th className="py-2.5 px-3">VALID UNTIL</th>
                    <th className="py-2.5 px-3 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {quotations.map((q) => (
                    <tr key={q.id} className="hover:bg-[#f8fafc] group">
                      <td className="py-2.5 px-3 font-medium text-[#2563eb] flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(q, "Quotation")}
                          title="Preview Quotation"
                          className="p-1 hover:bg-[#e0eeff] rounded"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <span>{q.quotationNumber}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-[4px] text-[11px] font-semibold border ${
                            q.status === "Draft"
                              ? "border-blue-300 text-blue-700 bg-blue-50/50"
                              : q.status === "Expired"
                              ? "border-slate-300 text-slate-600 bg-slate-50"
                              : "border-emerald-300 text-emerald-700 bg-emerald-50"
                          }`}
                        >
                          {q.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#0f172a] tabular-nums">
                        ₹{q.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-[#0f172a]">{q.issueDate}</td>
                      <td className="py-2.5 px-3 text-[#64748b]">{q.validUntil}</td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(q, "Quotation")}
                          className="p-1 text-[#64748b] hover:text-[#0f172a]"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="p-3 border-t border-[#e2e8f0] flex items-center justify-between text-[11px] text-[#64748b]">
                <span>Items per page: 20 ⌵  Count: {quotations.length}</span>
                <span>Page 1 of 2</span>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- 3. PAYMENTS HISTORY VIEW ---------------- */}
        {activeTab === "Payments" && (
          <div className="space-y-4">
            {/* Header Title */}
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-[#0f172a] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#2563eb]" />
                Performance Overview
              </h2>
              <span className="text-[12px] bg-white border border-[#cbd5e1] px-2.5 py-1 rounded-[4px] font-medium text-[#475569]">
                Today ⌵
              </span>
            </div>

            {/* 5 Payments KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { title: "Total Payments", count: payments.length, icon: CreditCard, color: "text-[#2563eb]", bg: "bg-[#e0eeff]" },
                { title: "Paid/Captured", count: payments.filter((p) => p.paymentStatus === "SUCCESS").length, icon: CheckCircle, color: "text-[#059669]", bg: "bg-[#d1fae5]" },
                { title: "Pending", count: payments.filter((p) => p.paymentStatus === "PENDING").length, icon: Clock, color: "text-[#f59e0b]", bg: "bg-[#fef3c7]" },
                { title: "Refunded", count: payments.filter((p) => p.paymentStatus === "REFUNDED").length, icon: ArrowDownLeft, color: "text-[#8b5cf6]", bg: "bg-[#f5f3ff]" },
                { title: "Failed", count: payments.filter((p) => p.paymentStatus === "FAILED").length, icon: XCircle, color: "text-[#e11d48]", bg: "bg-[#ffe4e6]" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="bg-white border border-[#e2e8f0] rounded-[4px] p-3 text-center flex flex-col items-center justify-between min-h-[130px] shadow-2xs"
                  >
                    <span className="text-[12px] font-medium text-[#475569]">{card.title}</span>
                    <div className={`w-10 h-10 rounded-full ${card.bg} ${card.color} flex items-center justify-center my-1`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[22px] font-bold text-[#0f172a] tabular-nums">{card.count}</span>
                  </div>
                );
              })}
            </div>

            {/* Payments Table */}
            <div className="bg-white border border-[#e2e8f0] rounded-[4px] overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-[12px] border-collapse min-w-[950px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Transaction ID</th>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Payment Type</th>
                    <th className="py-2.5 px-3 text-right">Total Amount</th>
                    <th className="py-2.5 px-3">Payment Status</th>
                    <th className="py-2.5 px-3">Payment Method</th>
                    <th className="py-2.5 px-3">Vendor</th>
                    <th className="py-2.5 px-3">Created By</th>
                    <th className="py-2.5 px-3">Created At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[#f8fafc]">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#2563eb]">{p.transactionId}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0f172a]">{p.orderId}</td>
                      <td className="py-2.5 px-3 text-[#475569]">{p.paymentType}</td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#0f172a] tabular-nums">
                        ₹{p.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                            p.paymentStatus === "SUCCESS"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {p.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#475569]">{p.paymentMethod}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0f172a]">{p.vendor}</td>
                      <td className="py-2.5 px-3 text-[#64748b]">{p.createdBy}</td>
                      <td className="py-2.5 px-3 text-[#64748b]">{p.createdAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="p-3 border-t border-[#e2e8f0] flex items-center justify-between text-[11px] text-[#64748b]">
                <span>Items per page: 20 ⌵  Count: {payments.length}</span>
                <span>Page 1 of 2</span>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- 4. PRODUCTS VIEW ---------------- */}
        {activeTab === "Products" && (
          <div className="space-y-4">
            {/* 5 Product KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { title: "Total Product", count: products.length, icon: Box, color: "text-[#2563eb]", bg: "bg-[#e0eeff]" },
                { title: "Active Stock", count: products.filter((p) => p.stockQuantity > 0).length, icon: CheckCircle, color: "text-[#059669]", bg: "bg-[#d1fae5]" },
                { title: "Inactive Stock", count: products.filter((p) => p.stockQuantity <= 0).length, icon: AlertCircle, color: "text-[#e11d48]", bg: "bg-[#ffe4e6]" },
                { title: "Stock Tracked", count: products.filter((p) => p.inventoryTracked).length, icon: Layers, color: "text-[#8b5cf6]", bg: "bg-[#f5f3ff]" },
                { title: "No Tracking", count: products.filter((p) => !p.inventoryTracked).length, icon: Clock, color: "text-[#64748b]", bg: "bg-[#f1f5f9]" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="bg-white border border-[#e2e8f0] rounded-[4px] p-3 text-center flex flex-col items-center justify-between min-h-[130px] shadow-2xs"
                  >
                    <span className="text-[12px] font-medium text-[#475569]">{card.title}</span>
                    <div className={`w-10 h-10 rounded-full ${card.bg} ${card.color} flex items-center justify-center my-1`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[22px] font-bold text-[#0f172a] tabular-nums">{card.count}</span>
                  </div>
                );
              })}
            </div>

            {/* Products Table */}
            <div className="bg-white border border-[#e2e8f0] rounded-[4px] overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-[12px] border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Product Name</th>
                    <th className="py-2.5 px-3 text-center">Linked items</th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Unit</th>
                    <th className="py-2.5 px-3 text-right">Price</th>
                    <th className="py-2.5 px-3">Inventory</th>
                    <th className="py-2.5 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-[#f8fafc]">
                      <td className="py-2.5 px-3 font-semibold text-[#2563eb]">{prod.name}</td>
                      <td className="py-2.5 px-3 text-center text-[#64748b]">{prod.linkedItems}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#475569]">{prod.sku}</td>
                      <td className="py-2.5 px-3 text-[#475569]">{prod.category}</td>
                      <td className="py-2.5 px-3 text-[#475569]">{prod.unit}</td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#0f172a] tabular-nums">
                        ₹{prod.price.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            prod.inventoryTracked
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {prod.inventoryTracked ? "Tracked" : "Not Tracked"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button type="button" className="p-1 text-[#64748b] hover:text-[#0f172a]">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="p-3 border-t border-[#e2e8f0] flex items-center justify-between text-[11px] text-[#64748b]">
                <span>Items per page: 20 ⌵  Count: {products.length}</span>
                <span>Page 1 of 2</span>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- 5. INVENTORY VIEW ---------------- */}
        {activeTab === "Inventory" && (
          <div className="space-y-4">
            {/* 6 Inventory KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {[
                { title: "Unique Items", count: inventory.length, icon: Box, color: "text-[#059669]", bg: "bg-[#d1fae5]" },
                { title: "Active Warehouses", count: new Set(inventory.map((i) => i.warehouse)).size || (inventory.length ? 1 : 0), icon: Layers, color: "text-[#b45309]", bg: "bg-[#fef3c7]" },
                { title: "Total Variants", count: inventory.length, icon: Box, color: "text-[#2563eb]", bg: "bg-[#e0eeff]" },
                { title: "Expiring Soon", count: inventory.filter((i) => i.expired > 0).length, icon: Clock, color: "text-[#b45309]", bg: "bg-[#fef3c7]" },
                { title: "Damaged Units", count: 0, icon: AlertCircle, color: "text-[#059669]", bg: "bg-[#d1fae5]" },
                { title: "Reserved Items", count: inventory.reduce((sum, i) => sum + Math.max(0, i.totalQuantity - i.availability), 0), icon: CheckCircle, color: "text-[#7c3aed]", bg: "bg-[#ede9fe]" },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="bg-white border border-[#e2e8f0] rounded-[4px] p-3 text-center flex flex-col items-center justify-between min-h-[130px] shadow-2xs"
                  >
                    <span className="text-[12px] font-medium text-[#475569]">{card.title}</span>
                    <div className={`w-10 h-10 rounded-full ${card.bg} ${card.color} flex items-center justify-center my-1`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[22px] font-bold text-[#0f172a] tabular-nums">{card.count}</span>
                  </div>
                );
              })}
            </div>

            {/* Inventory Controls Sub-tabs */}
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-[#2563eb] text-white rounded-[4px] text-[11px] font-bold uppercase tracking-wider">
                STOCK VIEW
              </span>
              <span className="px-3 py-1 bg-white border border-[#cbd5e1] text-[#475569] rounded-[4px] text-[11px] font-semibold uppercase tracking-wider">
                MOVEMENT LOG
              </span>
              <span className="px-3 py-1 bg-white border border-[#cbd5e1] text-[#475569] rounded-[4px] text-[11px] font-semibold uppercase tracking-wider">
                BATCH VIEW
              </span>
              <span className="px-3 py-1 bg-white border border-[#cbd5e1] text-[#475569] rounded-[4px] text-[11px] font-semibold uppercase tracking-wider">
                TRANSFER
              </span>
            </div>

            {/* Inventory Table */}
            <div className="bg-white border border-[#e2e8f0] rounded-[4px] overflow-x-auto shadow-2xs">
              <table className="w-full text-left text-[12px] border-collapse min-w-[850px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[#64748b] font-semibold text-[11px] uppercase tracking-wider">
                    <th className="py-2.5 px-3">Product Name</th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Warehouse</th>
                    <th className="py-2.5 px-3 text-right">Total Quantity</th>
                    <th className="py-2.5 px-3 text-center">Availability</th>
                    <th className="py-2.5 px-3 text-center">Expired</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {inventory.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#f8fafc]">
                      <td className="py-2.5 px-3 font-semibold text-[#0f172a]">{inv.productName}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#475569]">{inv.sku}</td>
                      <td className="py-2.5 px-3 font-mono text-[#2563eb]">{inv.warehouse}</td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#0f172a] tabular-nums">
                        {inv.totalQuantity.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ecfdf5] text-[#059669]">
                          {inv.availability}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#fef9c3] text-[#ca8a04]">
                          {inv.expired}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="p-3 border-t border-[#e2e8f0] flex items-center justify-between text-[11px] text-[#64748b]">
                <span>Items per page: 20 ⌵  Count: {inventory.length}</span>
                <span>Page 1 of 1</span>
              </div>
            </div>
          </div>
        )}

        {/* Footer brand */}
        <div className="text-center text-[12px] text-[#94a3b8] py-4">
          © 2026 Converiqo. Powered by Converiqo Enterprise Technologies. All Rights Reserved
        </div>
      </div>

      {/* Modals */}
      {builderModalType && (
        <DocumentBuilderModal
          isOpen={!!builderModalType}
          type={builderModalType}
          onClose={() => setBuilderModalType(null)}
          onSave={handleSaveDocument}
          onPreview={(doc: InvoiceRecord | QuotationRecord) => handleOpenPreview(doc, builderModalType)}
        />
      )}

      {previewDoc && (
        <DocumentPreviewModal
          isOpen={!!previewDoc}
          type={previewType}
          document={previewDoc}
          onClose={() => setPreviewDoc(null)}
        />
      )}

      {isProductModalOpen && (
        <AddProductModal
          isOpen={isProductModalOpen}
          onClose={() => setIsProductModalOpen(false)}
          onSave={handleSaveProduct}
        />
      )}
    </div>
  );
}

export default CreditBillingContent;
