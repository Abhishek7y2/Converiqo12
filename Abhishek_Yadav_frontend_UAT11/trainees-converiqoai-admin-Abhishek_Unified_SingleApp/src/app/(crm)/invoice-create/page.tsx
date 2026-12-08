"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import apiClient from "@/services/api/api-client";
import {
  ChevronLeft,
  ChevronDown,
  Info,
  Settings,
  Calendar,
  GripVertical,
  Plus,
  Minus,
  Copy,
  Check,
  X,
} from "lucide-react";

interface InvoiceItemRow {
  id: string;
  itemDetail: string;
  quantity: number;
  rate: number;
  discount: number;
  tax: number;
}

export default function InvoiceCreatePage() {
  const router = useRouter();
  const [entityType, setEntityType] = useState("Organization");
  const [selectedEntity, setSelectedEntity] = useState("Block D Education");
  const [templateOption, setTemplateOption] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("AUTO-GENERATED");
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [invoiceName, setInvoiceName] = useState("");

  const [rows, setRows] = useState<InvoiceItemRow[]>([
    { id: "1", itemDetail: "", quantity: 1, rate: 0, discount: 0, tax: 18 },
  ]);

  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedInvoiceId, setSavedInvoiceId] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const buildValidLineItems = () =>
    rows
      .filter((r) => r.itemDetail.trim().length > 0 && Number(r.quantity) > 0)
      .map((r) => ({
        itemDetail: r.itemDetail.trim(),
        quantity: Number(r.quantity),
        rate: Number(r.rate) || 0,
        discount: Number(r.discount) || 0,
        taxRate: Number(r.tax) || 0,
      }));

  const submitInvoice = async (targetStatus: "Draft" | "Sent") => {
    setError(null);
    setShareMessage(null);
    const lineItems = buildValidLineItems();
    if (!selectedEntity.trim()) {
      setError("Please specify a Customer / Entity name.");
      return null;
    }
    if (lineItems.length === 0) {
      setError("Please add at least one line item with an Item Detail and Quantity > 0.");
      return null;
    }
    setSaving(true);
    try {
      const res = await apiClient.post("/api/v1/invoices", {
        customerName: selectedEntity.trim(),
        entityType: (["Organization", "Contact", "Lead"].includes(entityType)
          ? entityType
          : "Organization") as "Organization" | "Contact" | "Lead",
        dueDate: dueDate || new Date(Date.now() + 14 * 86400_000).toISOString(),
        status: targetStatus,
        notes: invoiceName || undefined,
        lineItems,
      });
      const created = res.data?.data || res.data?.invoice || res.data;
      if (created?.id) {
        setSavedInvoiceId(created.id);
        if (created.invoiceNumber) setInvoiceNumber(created.invoiceNumber);
      }
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
      return created;
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Failed to save invoice";
      setError(msg);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    setError(null);
    if (savedInvoiceId) {
      try {
        const res = await apiClient.get(
          `/api/v1/invoices/${encodeURIComponent(savedInvoiceId)}/pdf`,
          { responseType: "blob" }
        );
        const url = URL.createObjectURL(res.data);
        window.open(url, "_blank");
        return;
      } catch (err: any) {
        setError(err?.response?.data?.message || "Failed to load invoice PDF preview");
      }
    }
    setShowPreviewModal(true);
  };

  const handleSaveDraft = async () => {
    await submitInvoice("Draft");
  };

  const handleSaveAndShare = async () => {
    const created = await submitInvoice("Sent");
    if (!created?.id) return;
    const shareUrl = `${window.location.origin}/invoice?highlight=${encodeURIComponent(created.id)}`;
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setShareMessage(`Invoice ${created.invoiceNumber || created.id} saved & link copied!`);
    } catch {
      setShareMessage(`Invoice ${created.invoiceNumber || created.id} saved & marked as Sent.`);
    }
    setTimeout(() => {
      router.push("/invoice");
    }, 900);
  };

  const updateRow = (id: string, field: keyof InvoiceItemRow, value: any) => {
    setRows(
      rows.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    const newId = String(Date.now());
    setRows([
      ...rows,
      { id: newId, itemDetail: "", quantity: 1, rate: 0, discount: 0, tax: 0 },
    ]);
  };

  // Calculations
  const subTotal = rows.reduce(
    (sum, r) => sum + r.quantity * (r.rate || 0),
    0
  );
  const totalDiscount = rows.reduce(
    (sum, r) => sum + (r.quantity * (r.rate || 0) * (r.discount || 0)) / 100,
    0
  );
  const totalBeforeTax = Math.max(0, subTotal - totalDiscount);
  const totalTax = rows.reduce(
    (sum, r) =>
      sum +
      (Math.max(0, r.quantity * (r.rate || 0) * (1 - (r.discount || 0) / 100)) *
        (r.tax || 0)) /
        100,
    0
  );
  const grandTotal = totalBeforeTax + totalTax;

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 max-w-7xl mx-auto w-full flex-1 flex flex-col">
        {/* Top Header */}
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
          <Link
            href="/invoice"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#137BFF] hover:underline"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handlePreview()}
              className="px-4 py-2 border border-[#137BFF] text-[#137BFF] rounded-lg text-[13px] font-medium hover:bg-blue-50 transition shadow-sm disabled:opacity-50"
            >
              Preview
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveDraft()}
              className="px-4 py-2 border border-[#137BFF] text-[#137BFF] rounded-lg text-[13px] font-medium hover:bg-blue-50 transition shadow-sm disabled:opacity-50"
            >
              {saving ? "Saving..." : isSaved ? "Saved Draft!" : "Save Draft"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAndShare()}
              className="px-5 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium transition shadow-sm disabled:opacity-50"
            >
              {saving ? "Sending..." : "Save & Share"}
            </button>
            <Link
              href="/invoice"
              className="px-4 py-2 border border-gray-200 text-gray-700 rounded-lg text-[13px] font-medium hover:bg-gray-50 transition shadow-sm"
            >
              Cancel
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {shareMessage && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
            {shareMessage}
          </div>
        )}

        {/* Top Form Fields */}
        <div className="space-y-4 mb-6">
          {/* Row 1 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Entity Type <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] appearance-none cursor-pointer shadow-sm"
                >
                  <option value="Organization">Organization</option>
                  <option value="Contact">Contact</option>
                  <option value="Lead">Lead</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                &nbsp;
              </label>
              <div className="flex items-center justify-between border border-[#137BFF] rounded-lg bg-white px-3 py-2 shadow-sm">
                <div className="flex items-center gap-2 text-[13px] text-gray-700">
                  <span className="flex items-center gap-1 text-gray-500 font-medium">
                    <ChevronDown className="w-3.5 h-3.5" />
                    Name
                  </span>
                  <span className="w-px h-4 bg-gray-200"></span>
                  <span className="font-medium text-gray-800">
                    {selectedEntity}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-gray-400">
                  <ChevronDown className="w-4 h-4 cursor-pointer hover:text-gray-600" />
                  <X
                    className="w-4 h-4 cursor-pointer hover:text-gray-600"
                    onClick={() => setSelectedEntity("")}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Template Option <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={templateOption}
                  onChange={(e) => setTemplateOption(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] appearance-none cursor-pointer shadow-sm"
                >
                  <option value="">Select Template</option>
                  <option value="Monthly Makunai">Monthly Makunai</option>
                  <option value="Manu Mahraj">Manu Mahraj</option>
                  <option value="Half Yearly Makunai">Half Yearly Makunai</option>
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5 flex items-center gap-1">
                <span>Invoice Number</span>
                <span className="text-red-500">*</span>
                <Info className="w-3.5 h-3.5 text-gray-400" />
              </label>
              <div className="flex items-center justify-between px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-700 shadow-sm">
                <span>{invoiceNumber}</span>
                <button
                  type="button"
                  className="text-[#137BFF] hover:text-[#0f6de3]"
                  title="Configure numbering"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Invoice Date <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] shadow-sm cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Due Date <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] shadow-sm cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                Invoice Name
              </label>
              <input
                type="text"
                placeholder="Enter Invoice name"
                value={invoiceName}
                onChange={(e) => setInvoiceName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] shadow-sm"
              />
            </div>
          </div>
        </div>

        {/* Item Table & Summary Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Item Table (2 Columns wide) */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <h2 className="text-[15px] font-bold text-gray-800 mb-4">
              Item Table
            </h2>

            <div className="overflow-x-auto mb-4">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-2 w-8"></th>
                    <th className="py-2.5 px-3">ITEM DETAIL</th>
                    <th className="py-2.5 px-3 text-center">QUANTITY</th>
                    <th className="py-2.5 px-3">RATE</th>
                    <th className="py-2.5 px-3">DISCOUNT</th>
                    <th className="py-2.5 px-3">TAX</th>
                    <th className="py-2.5 px-3 text-right">AMOUNT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map((row) => {
                    const rowAmount =
                      row.quantity *
                      (row.rate || 0) *
                      (1 - (row.discount || 0) / 100) *
                      (1 + (row.tax || 0) / 100);

                    return (
                      <tr key={row.id}>
                        <td className="py-3 px-2 text-gray-300 cursor-grab">
                          <GripVertical className="w-4 h-4" />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="text"
                            placeholder="Item"
                            value={row.itemDetail}
                            onChange={(e) =>
                              updateRow(row.id, "itemDetail", e.target.value)
                            }
                            className="w-full px-2.5 py-1.5 border border-gray-200 rounded text-[12px] outline-none focus:border-[#137BFF]"
                          />
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center border border-gray-200 rounded w-24 mx-auto overflow-hidden">
                            <button
                              type="button"
                              onClick={() =>
                                updateRow(
                                  row.id,
                                  "quantity",
                                  Math.max(1, row.quantity - 1)
                                )
                              }
                              className="px-2 py-1 bg-gray-50 text-gray-500 hover:bg-gray-100 border-r border-gray-200"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="flex-1 text-center font-medium">
                              {row.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateRow(row.id, "quantity", row.quantity + 1)
                              }
                              className="px-2 py-1 bg-gray-50 text-gray-500 hover:bg-gray-100 border-l border-gray-200"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            value={row.rate || ""}
                            placeholder="0.00"
                            onChange={(e) =>
                              updateRow(row.id, "rate", Number(e.target.value))
                            }
                            className="w-20 px-2.5 py-1.5 border border-gray-200 rounded text-[12px] outline-none focus:border-[#137BFF]"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center border border-gray-200 rounded overflow-hidden w-20">
                            <input
                              type="number"
                              value={row.discount || ""}
                              placeholder="0"
                              onChange={(e) =>
                                updateRow(
                                  row.id,
                                  "discount",
                                  Number(e.target.value)
                                )
                              }
                              className="w-12 px-2 py-1.5 text-[12px] outline-none"
                            />
                            <span className="px-2 bg-blue-50 text-[#137BFF] text-xs font-semibold py-1.5 border-l border-gray-200">
                              %
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="relative">
                            <select
                              value={row.tax}
                              onChange={(e) =>
                                updateRow(row.id, "tax", Number(e.target.value))
                              }
                              className="w-28 px-2.5 py-1.5 border border-gray-200 rounded text-[12px] appearance-none outline-none focus:border-[#137BFF]"
                            >
                              <option value={0}>None (0%)</option>
                              <option value={5}>GST 5%</option>
                              <option value={12}>GST 12%</option>
                              <option value={18}>GST 18%</option>
                              <option value={28}>GST 28%</option>
                            </select>
                            <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2.5 pointer-events-none" />
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5 font-medium text-gray-800">
                            <span>₹{rowAmount.toFixed(2)}</span>
                            <Copy className="w-3.5 h-3.5 text-gray-400 hover:text-gray-600 cursor-pointer" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Blue Divider Bar */}
            <div className="w-full bg-[#137BFF] h-1.5 rounded-full mb-4"></div>

            {/* Bottom Actions */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleAddRow}
                className="px-3.5 py-1.5 border border-gray-200 rounded-md text-[12px] font-medium text-[#137BFF] hover:bg-blue-50 transition"
              >
                + Add New Row
              </button>
              <button
                type="button"
                className="px-3.5 py-1.5 border border-gray-200 rounded-md text-[12px] font-medium text-[#137BFF] hover:bg-blue-50 transition"
              >
                + Add Product Items
              </button>
            </div>
          </div>

          {/* Right Summary Card (1 Column wide) */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between text-[14px] text-gray-700">
              <span className="font-medium text-[#137BFF]">Sub Total</span>
              <span className="font-semibold text-gray-900">
                ₹{subTotal.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[14px]">
              <span className="text-gray-700">Discount</span>
              <span className="font-medium text-red-500">
                - ₹{totalDiscount.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[14px] text-gray-700">
              <span>Total Before Tax</span>
              <span className="font-semibold text-gray-900">
                ₹{totalBeforeTax.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[14px] text-gray-700">
              <span>Tax</span>
              <span className="font-semibold text-gray-900">
                ₹{totalTax.toFixed(2)}
              </span>
            </div>

            {/* Grand Total Box */}
            <div className="bg-[#EBF3FE] rounded-lg p-4 flex items-center justify-between">
              <span className="text-[15px] font-bold text-[#137BFF]">Total</span>
              <span className="text-[18px] font-extrabold text-[#137BFF]">
                ₹{grandTotal.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Watermark */}
        <div className="mt-12 text-center text-xs text-gray-400">
          © 2026 <span className="text-[#137BFF] font-medium">Converiqo. Powered by ORBIT Enterprise Technologies.</span> All Rights Reserved
        </div>
      </div>

      {showPreviewModal && (
        <div className="fixed inset-0 z-[99999] bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Invoice Preview</h3>
              <button type="button" onClick={() => setShowPreviewModal(false)}>
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="text-xs space-y-1 text-gray-700">
              <div><span className="font-semibold">Customer:</span> {selectedEntity || "—"} ({entityType})</div>
              <div><span className="font-semibold">Invoice #:</span> {invoiceNumber}</div>
              <div><span className="font-semibold">Due Date:</span> {dueDate || "—"}</div>
            </div>
            <div className="border rounded-lg divide-y text-xs">
              {buildValidLineItems().length === 0 ? (
                <div className="p-3 text-gray-400">No line items entered yet.</div>
              ) : (
                buildValidLineItems().map((it, idx) => (
                  <div key={idx} className="p-2.5 flex justify-between">
                    <span>{it.itemDetail} × {it.quantity}</span>
                    <span className="font-semibold">₹{(it.quantity * it.rate).toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-between text-sm font-bold text-[#137BFF] pt-2 border-t">
              <span>Grand Total</span>
              <span>₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
