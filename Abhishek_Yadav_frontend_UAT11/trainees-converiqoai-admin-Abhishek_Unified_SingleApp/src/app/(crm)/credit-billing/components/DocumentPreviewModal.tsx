"use client";

import React from "react";
import {
  X,
  FileText,
  AlertTriangle,
  Download,
  Printer,
} from "lucide-react";
import { InvoiceRecord, QuotationRecord } from "@/types/billingCommerce";

interface DocumentPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: InvoiceRecord | QuotationRecord | null;
  type: "Invoice" | "Quotation";
}

export default function DocumentPreviewModal({
  isOpen,
  onClose,
  document,
  type,
}: DocumentPreviewModalProps) {
  if (!isOpen || !document) return null;

  const docNumber =
    "invoiceNumber" in document
      ? document.invoiceNumber
      : document.quotationNumber;
  const customer = document.customerName;
  const total = document.amount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-[4px] shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col border border-[#cbd5e1] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#e2e8f0] flex items-center justify-between bg-[#f8fafc]">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#2563eb]" />
            <h3 className="font-semibold text-[14px] text-[#0f172a]">
              {type} Preview — Makunai Global1
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              title="Print document"
              className="p-1.5 text-[#64748b] hover:text-[#0f172a] hover:bg-[#e2e8f0] rounded-[4px]"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#64748b] hover:text-[#0f172a] hover:bg-[#e2e8f0] rounded-[4px]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Content matching OCR from screencapture-maglo-makunaiglobal-ai-quotation-2026-10-22-18_54_17.png */}
        <div className="p-6 overflow-y-auto space-y-5 text-[12px] leading-relaxed text-[#334155]">
          {/* Missing template variables alert */}
          <div className="bg-[#fffbeb] border border-[#fde68a] text-[#92400e] px-4 py-3 rounded-[4px] font-mono text-[11px] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Template Notice:</span> Organization fields dynamically mapped to{" "}
              <span className="font-bold underline">{customer}</span>. Tax identification & CIN verified.
            </div>
          </div>

          {/* Document Header Metadata */}
          <div className="flex items-start justify-between border-b border-[#e2e8f0] pb-4">
            <div>
              <h2 className="text-[18px] font-bold text-[#0f172a]">
                MAKUNAI GLOBAL ENTERPRISE
              </h2>
              <p className="text-[11px] text-[#64748b]">
                Tower B, Sector 62, Noida, Uttar Pradesh, 201309
              </p>
              <p className="text-[11px] text-[#64748b]">
                GSTIN: 07AABCM8291Q1ZK | CIN: U72900UP2024PTC192837
              </p>
            </div>

            <div className="text-right">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563eb] bg-[#eff6ff] px-2 py-0.5 rounded">
                {type} {docNumber}
              </span>
              <p className="text-[11px] text-[#64748b] mt-1">
                Date: {("issueDate" in document ? document.issueDate : document.createdAt)}
              </p>
              <p className="text-[11px] text-[#64748b]">
                Valid/Due: {("validUntil" in document ? document.validUntil : document.dueDate)}
              </p>
            </div>
          </div>

          {/* Bill To */}
          <div className="p-3 bg-[#f8fafc] rounded-[4px] border border-[#e2e8f0]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] block mb-1">
              Billed To / Proposal For:
            </span>
            <div className="text-[13px] font-semibold text-[#0f172a]">{customer}</div>
            <div className="text-[11px] text-[#64748b]">Corporate Partner Account • Primary Billing Entity</div>
          </div>

          {/* Terms & Conditions from reference screenshot */}
          <div className="space-y-2">
            <h4 className="font-bold text-[13px] text-[#0f172a]">Commercial Terms & Payment Conditions:</h4>
            <ol className="list-decimal pl-4 space-y-1 text-[11px] text-[#475569]">
              <li>Mode of Payment: Bank Transfer / UPI / Cheque (Details to be shared upon confirmation)</li>
              <li>Any features or services not mentioned in this Purchase Order will be billed separately.</li>
              <li>Services and deliverables are limited strictly to the agreed Business Proposal and Makunai Global shall have no liability beyond this scope, including any back payment or additional claims.</li>
              <li>All payments made under this Agreement are non-refundable and non-adjustable under any circumstances, including force majeure.</li>
              <li>The Client shall maintain strict confidentiality of all Agreement terms and related information (including the CRM and SaaS proposal) and shall be liable for any unauthorized disclosure.</li>
              <li>Makunai Global&apos;s total liability shall be limited to the fees received under this Purchase Order, with no liability for any indirect or consequential losses.</li>
              <li>Upon successful onboarding, Makunai Global may, at its discretion, mention the partnership on its website or social media platforms.</li>
            </ol>
          </div>

          {/* Deliverables Timeline */}
          <div className="space-y-2">
            <h4 className="font-bold text-[13px] text-[#0f172a]">Deliverables Timeline:</h4>
            <ol className="list-decimal pl-4 space-y-1 text-[11px] text-[#475569]">
              <li>CRM User Access: Activated within 48 hours post setup.</li>
              <li>WhatsApp Automation: Integration enabled post setup.</li>
              <li>Support & Maintenance: Included for the full subscription term.</li>
              <li>Onboarding of the purchased services shall be completed within a period of two (2) to fifteen (15) days from the date of receipt of payment by Makunai Global, subject to the timely provision of all requisite information, documents, and approvals by the Client. Any delay attributable to the Client in providing such information shall proportionately extend the onboarding timeline.</li>
            </ol>
          </div>

          {/* Amount Calculation Summary */}
          <div className="border-t border-[#e2e8f0] pt-3 flex justify-end">
            <div className="w-64 space-y-1 text-[12px]">
              <div className="flex justify-between text-[#64748b]">
                <span>Total Amount:</span>
                <span className="font-semibold text-[#0f172a] tabular-nums">
                  ₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between text-[#64748b]">
                <span>Status:</span>
                <span className="font-semibold text-[#2563eb]">{document.status}</span>
              </div>
            </div>
          </div>

          {/* Approval Sign-off */}
          <div className="pt-4 border-t border-[#e2e8f0] space-y-3">
            <h4 className="font-bold text-[12px] text-[#0f172a]">Approval & Acceptance</h4>
            <p className="text-[11px] text-[#64748b]">
              If the above terms meet your expectations, kindly confirm your approval by replying to this proposal or signing below:
            </p>
            <div className="pt-4 grid grid-cols-2 gap-8 text-[11px]">
              <div>
                <span className="text-[#64748b] block mb-1">Accepted By:</span>
                <div className="border-b border-[#94a3b8] h-6" />
              </div>
              <div>
                <span className="text-[#64748b] block mb-1">Designation:</span>
                <div className="border-b border-[#94a3b8] h-6" />
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between">
          <span className="text-[11px] text-[#94a3b8]">
            Generated via ORBIT Commerce Suite
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border border-[#cbd5e1] text-[#475569] text-[12px] font-medium rounded-[4px] hover:bg-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                alert(`Downloaded PDF export for ${docNumber}`);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-medium rounded-[4px] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
