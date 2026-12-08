"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, DollarSign, Eye, Edit2, Check } from "lucide-react";

interface TemplateCard {
  id: string;
  name: string;
  isDefault?: boolean;
  type: "Invoice" | "Quotation";
  title: string;
}

const INVOICE_TEMPLATES: TemplateCard[] = [
  { id: "inv-1", name: "Manu Mahraj", isDefault: true, type: "Invoice", title: "INVOICE" },
  { id: "inv-2", name: "Monthly Makunai", isDefault: true, type: "Invoice", title: "INVOICE" },
  { id: "inv-3", name: "Manu Mahraj", type: "Invoice", title: "INVOICE" },
  { id: "inv-4", name: "Manu Mahraj", type: "Invoice", title: "INVOICE" },
  { id: "inv-5", name: "Half Yearly Makunai10987", type: "Invoice", title: "Purchase Order" },
  { id: "inv-6", name: "Half Yearly Makunai67", type: "Invoice", title: "Purchase Order" },
  { id: "inv-7", name: "Half Yearly Makunai01123", type: "Invoice", title: "Purchase Order" },
  { id: "inv-8", name: "Half Yearly Makunai091", type: "Invoice", title: "Purchase Order" },
  { id: "inv-9", name: "Half Yearly Makunai2357", type: "Invoice", title: "Purchase Order" },
  { id: "inv-10", name: "Half Yearly Makunai09", type: "Invoice", title: "Purchase Order" },
  { id: "inv-11", name: "Half Yearly Makunai112", type: "Invoice", title: "Purchase Order" },
  { id: "inv-12", name: "Half Yearly Makunai12", type: "Invoice", title: "Purchase Order" },
];

const QUOTATION_TEMPLATES: TemplateCard[] = [
  { id: "qt-1", name: "Standard Commercial Quotation", isDefault: true, type: "Quotation", title: "Purchase Order" },
  { id: "qt-2", name: "Standard Commercial Quotation", type: "Quotation", title: "Purchase Order" },
  { id: "qt-3", name: "Standard Commercial Quotation", type: "Quotation", title: "Purchase Order" },
  { id: "qt-4", name: "Standard Commercial Quotation", type: "Quotation", title: "Purchase Order" },
  { id: "qt-5", name: "Standard Commercial Quotation", type: "Quotation", title: "Purchase Order" },
  { id: "qt-6", name: "Standard Commercial Quotation", type: "Quotation", title: "Purchase Order" },
  { id: "qt-7", name: "Standard Commercial Quotation", type: "Quotation", title: "Purchase Order" },
  { id: "qt-8", name: "SFRI", type: "Quotation", title: "QUOTATION" },
  { id: "qt-9", name: "SFRI", type: "Quotation", title: "QUOTATION" },
  { id: "qt-10", name: "Makunai Global1", type: "Quotation", title: "Quotation" },
  { id: "qt-11", name: "Standard Commercial Quotation", type: "Quotation", title: "Purchase Order" },
  { id: "qt-12", name: "Quarterly Makunai", type: "Quotation", title: "Purchase Order" },
];

export default function TemplatesPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"Invoice" | "Quotation">("Invoice");
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateCard | null>(null);

  const currentList = activeTab === "Invoice" ? INVOICE_TEMPLATES : QUOTATION_TEMPLATES;

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 flex-1 flex flex-col md:flex-row gap-6">
        {/* Left Sub-Navigation */}
        <div className="w-full md:w-56 shrink-0 bg-white border border-gray-200 rounded-xl p-4 shadow-sm self-start">
          <h2 className="text-[15px] font-bold text-gray-800 mb-4 px-2">
            Templates
          </h2>
          <div className="space-y-1">
            <button
              onClick={() => setActiveTab("Quotation")}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition ${
                activeTab === "Quotation"
                  ? "bg-[#137BFF] text-white shadow-sm"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <DollarSign className="w-4 h-4" />
              <span>Quotation</span>
            </button>

            <button
              onClick={() => setActiveTab("Invoice")}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-[13px] font-medium transition ${
                activeTab === "Invoice"
                  ? "bg-[#137BFF] text-white shadow-sm"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Invoice</span>
            </button>
          </div>
        </div>

        {/* Right Templates Grid */}
        <div className="flex-1 flex flex-col">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {currentList.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition flex flex-col group relative"
              >
                {/* Visual Document Preview Frame */}
                <div className="p-5 flex-1 bg-white border-b border-gray-100 relative min-h-[300px] flex flex-col justify-between select-none">
                  {/* Top Branding / Title */}
                  <div className="space-y-1 text-center">
                    <div className="text-[10px] text-gray-400 font-mono">
                      CIN No. - U62013UP2024PTC203332
                    </div>
                    <div className="font-extrabold text-sm tracking-wide text-gray-900 uppercase">
                      {tpl.title}
                    </div>
                  </div>

                  {/* Body Content Dummy Lines */}
                  <div className="space-y-2 my-auto py-2 text-[9px] text-gray-500 font-mono">
                    <div>
                      <span className="font-semibold text-gray-700">Client:</span>{" "}
                      {"{{ Organization.name }}"}
                    </div>
                    <div>
                      <span className="font-semibold text-gray-700">Email:</span>{" "}
                      {"{{ Organization.email }}"}
                    </div>
                    <div>
                      <span className="font-semibold text-gray-700">PO Date:</span>{" "}
                      {"{{ Invoice.issue_date }}"}
                    </div>
                    <div className="pt-2 border-t border-gray-100">
                      <div className="flex justify-between font-bold text-gray-800">
                        <span>Grand Total</span>
                        <span>{"{{ Pricing.total_amount }}"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Watermark Logo in Background */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none font-black text-3xl tracking-tighter uppercase">
                    makunai global
                  </div>

                  {tpl.isDefault && (
                    <span className="absolute top-3 right-3 text-[10px] font-semibold text-[#137BFF] bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      Default
                    </span>
                  )}
                </div>

                {/* Footer Bar */}
                <div className="px-4 py-3 bg-gray-50/50 flex items-center justify-between border-t border-gray-100">
                  <div className="flex items-center gap-2 truncate pr-2">
                    <FileText className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span className="text-xs font-semibold text-gray-800 truncate">
                      {tpl.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setSelectedTemplate(tpl)}
                      className="p-1 text-gray-400 hover:text-[#137BFF] transition"
                      title="Preview Template"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <Link
                      href="/templates/edit"
                      className="p-1 text-gray-400 hover:text-[#137BFF] transition"
                      title="Edit Template"
                    >
                      <Edit2 className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Watermark */}
          <div className="mt-12 text-center text-xs text-gray-400">
            © 2026{" "}
            <span className="text-[#137BFF] font-medium">
              Converiqo. Powered by ORBIT Enterprise Technologies.
            </span>{" "}
            All Rights Reserved
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {selectedTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[650px] overflow-hidden border border-gray-100 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-800 text-base">
                {selectedTemplate.name} — {selectedTemplate.title}
              </h3>
              <button
                onClick={() => setSelectedTemplate(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-semibold"
              >
                ✕
              </button>
            </div>
            <div className="py-6 text-center text-gray-600 text-sm">
              <p className="mb-2">Document template configured with dynamic placeholders.</p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 font-mono text-xs text-left max-h-60 overflow-y-auto">
                <p>{"{{ Invoice.invoice_number }}"} - Unique Identifier</p>
                <p>{"{{ Organization.name }}"} - Client Organization</p>
                <p>{"{{ Organization.gstin_cin_tan }}"} - Tax / CIN identifier</p>
                <p>{"{{ Pricing.total_amount }}"} - Net Payable Total</p>
              </div>
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
              <Link
                href="/templates/edit"
                className="px-4 py-2 border border-blue-200 text-[#137BFF] hover:bg-blue-50 rounded-lg text-xs font-medium"
              >
                Open in Editor
              </Link>
              <button
                onClick={() => setSelectedTemplate(null)}
                className="px-4 py-2 bg-[#137BFF] text-white rounded-lg text-xs font-medium hover:bg-[#0f6de3]"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
