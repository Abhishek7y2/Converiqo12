"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  FileText,
  LayoutTemplate,
  Table as TableIcon,
  Edit3,
  Check,
  Eye,
} from "lucide-react";

export default function TemplateEditorPage() {
  const router = useRouter();

  // Tab State
  const [activeTab, setActiveTab] = useState<
    "Details" | "Header" | "Item Table" | "Footer"
  >("Details");

  // Details Tab State
  const [templateName, setTemplateName] = useState("Manu Mahraj");
  const [paperSize, setPaperSize] = useState<
    "A4" | "A3" | "A5" | "Letter" | "Legal"
  >("A4");
  const [orientation, setOrientation] = useState<"Portrait" | "Landscape">(
    "Portrait"
  );
  const [font, setFont] = useState("Inter");

  // Typography
  const [bodySize, setBodySize] = useState("203");
  const [headingSize, setHeadingSize] = useState("69");
  const [borderRadius, setBorderRadius] = useState("110");
  const [sectionPadding, setSectionPadding] = useState("100");
  const [headingWeight, setHeadingWeight] = useState("Extra Bold");

  // Colors
  const [colors, setColors] = useState({
    primary: "#2563eb",
    accent: "#0ea5e9",
    text: "#1e293b",
    muted: "#64748b",
    border: "#e2e8f0",
    background: "#f8fafc",
    tableHeader: "#1e293b",
  });

  const handleColorChange = (key: keyof typeof colors, value: string) => {
    setColors((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    alert("Template saved successfully as new version!");
    router.push("/templates");
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      {/* Top Navbar */}
      <div className="px-6 py-3 border-b border-gray-100 bg-white flex items-center justify-between">
        <Link
          href="/templates"
          className="inline-flex items-center gap-1 text-xs text-[#137BFF] font-medium hover:underline"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/templates"
            className="px-4 py-1.5 border border-gray-200 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-50 transition"
          >
            Cancel
          </Link>
          <button
            onClick={handleSave}
            className="px-5 py-1.5 bg-[#137BFF] hover:bg-blue-600 text-white rounded-lg text-xs font-semibold shadow-sm transition"
          >
            Save as New
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Sub-tab sidebar */}
        <div className="w-full lg:w-20 bg-white border-r border-gray-200 flex lg:flex-col items-center py-4 px-2 gap-3 shrink-0">
          <button
            onClick={() => setActiveTab("Details")}
            className={`w-full py-3 px-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-semibold transition ${
              activeTab === "Details"
                ? "bg-[#137BFF] text-white shadow-sm"
                : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            <FileText className="w-5 h-5" />
            <span>Details</span>
          </button>

          <button
            onClick={() => setActiveTab("Header")}
            className={`w-full py-3 px-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-semibold transition ${
              activeTab === "Header"
                ? "bg-[#137BFF] text-white shadow-sm"
                : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            <LayoutTemplate className="w-5 h-5" />
            <span>Header</span>
          </button>

          <button
            onClick={() => setActiveTab("Item Table")}
            className={`w-full py-3 px-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-semibold transition ${
              activeTab === "Item Table"
                ? "bg-[#137BFF] text-white shadow-sm"
                : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            <TableIcon className="w-5 h-5" />
            <span>Item Table</span>
          </button>

          <button
            onClick={() => setActiveTab("Footer")}
            className={`w-full py-3 px-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-semibold transition ${
              activeTab === "Footer"
                ? "bg-[#137BFF] text-white shadow-sm"
                : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            <Edit3 className="w-5 h-5" />
            <span>Footer</span>
          </button>
        </div>

        {/* Configuration Controls Panel (Middle) */}
        <div className="w-full lg:w-96 bg-white border-r border-gray-200 p-6 overflow-y-auto shrink-0 space-y-6">
          <h2 className="text-base font-bold text-gray-900">{activeTab}</h2>

          {activeTab === "Details" && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Template Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  PAPER SIZE
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(["A4", "A3", "A5", "Letter", "Legal"] as const).map(
                    (size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setPaperSize(size)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                          paperSize === size
                            ? "bg-[#137BFF] text-white border-[#137BFF]"
                            : "border-gray-200 text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {size}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  ORIENTATION
                </label>
                <div className="flex gap-2">
                  {(["Portrait", "Landscape"] as const).map((ori) => (
                    <button
                      key={ori}
                      type="button"
                      onClick={() => setOrientation(ori)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition ${
                        orientation === ori
                          ? "bg-[#137BFF] text-white border-[#137BFF]"
                          : "border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {ori}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                  FONT
                </label>
                <select
                  value={font}
                  onChange={(e) => setFont(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white focus:border-blue-500 text-gray-800"
                >
                  <option value="Inter">Inter</option>
                  <option value="Roboto">Roboto</option>
                  <option value="Open Sans">Open Sans</option>
                  <option value="Poppins">Poppins</option>
                </select>
              </div>

              {/* Typography */}
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  TYPOGRAPHY
                </label>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-700">Body Size</span>
                  <div className="flex items-center gap-1 border border-gray-200 rounded-lg px-2.5 py-1 bg-white">
                    <input
                      type="text"
                      value={bodySize}
                      onChange={(e) => setBodySize(e.target.value)}
                      className="w-12 text-xs text-right outline-none"
                    />
                    <span className="text-xs text-gray-400">px</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-700">Heading Size</span>
                  <div className="flex items-center gap-1 border border-gray-200 rounded-lg px-2.5 py-1 bg-white">
                    <input
                      type="text"
                      value={headingSize}
                      onChange={(e) => setHeadingSize(e.target.value)}
                      className="w-12 text-xs text-right outline-none"
                    />
                    <span className="text-xs text-gray-400">px</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-700">Border Radius</span>
                  <div className="flex items-center gap-1 border border-gray-200 rounded-lg px-2.5 py-1 bg-white">
                    <input
                      type="text"
                      value={borderRadius}
                      onChange={(e) => setBorderRadius(e.target.value)}
                      className="w-12 text-xs text-right outline-none"
                    />
                    <span className="text-xs text-gray-400">px</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-700">Section Padding</span>
                  <div className="flex items-center gap-1 border border-gray-200 rounded-lg px-2.5 py-1 bg-white">
                    <input
                      type="text"
                      value={sectionPadding}
                      onChange={(e) => setSectionPadding(e.target.value)}
                      className="w-12 text-xs text-right outline-none"
                    />
                    <span className="text-xs text-gray-400">px</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 mt-2">
                    HEADING WEIGHT
                  </label>
                  <select
                    value={headingWeight}
                    onChange={(e) => setHeadingWeight(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs outline-none bg-white focus:border-blue-500 text-gray-800"
                  >
                    <option value="Extra Bold">Extra Bold</option>
                    <option value="Bold">Bold</option>
                    <option value="Semi Bold">Semi Bold</option>
                    <option value="Medium">Medium</option>
                  </select>
                </div>
              </div>

              {/* Colors */}
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  COLORS
                </label>

                {[
                  { key: "primary", label: "Primary" },
                  { key: "accent", label: "Accent" },
                  { key: "text", label: "Text" },
                  { key: "muted", label: "Muted" },
                  { key: "border", label: "Border" },
                  { key: "background", label: "Background" },
                  { key: "tableHeader", label: "Table Header" },
                ].map(({ key, label }) => {
                  const val = colors[key as keyof typeof colors];
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="text-xs text-gray-700">{label}</span>
                      <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-2 py-1 bg-white">
                        <input
                          type="color"
                          value={val}
                          onChange={(e) =>
                            handleColorChange(
                              key as keyof typeof colors,
                              e.target.value
                            )
                          }
                          className="w-5 h-5 rounded cursor-pointer border-0 p-0"
                        />
                        <span className="text-xs font-mono text-gray-700">
                          {val}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "Header" && (
            <div className="space-y-4 text-xs text-gray-600">
              <p>Configure document branding, logo, and organization metadata.</p>
              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  defaultValue="INVOICE"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Company CIN / Tax
                </label>
                <input
                  type="text"
                  defaultValue="CIN No. - U62013UP2024PTC203332"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs"
                />
              </div>
            </div>
          )}

          {activeTab === "Item Table" && (
            <div className="space-y-3 text-xs text-gray-600">
              <p>Configure visible columns and formulas for line items.</p>
              {[
                "Description",
                "Standard Price",
                "Discounted Price",
                "Qty",
                "Total Investment",
              ].map((col) => (
                <label
                  key={col}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    defaultChecked
                    className="rounded text-blue-600 focus:ring-0"
                  />
                  <span>{col}</span>
                </label>
              ))}
            </div>
          )}

          {activeTab === "Footer" && (
            <div className="space-y-4 text-xs text-gray-600">
              <p>Configure sign-off blocks and legal payment terms.</p>
              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Payment Terms
                </label>
                <textarea
                  rows={3}
                  defaultValue="1. This PO is valid for 7 days only.&#10;2. Billing Cycle: Monthly&#10;3. Mode of Payment: Bank Transfer / UPI"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs resize-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Live A4 Rendered Preview (Right) */}
        <div className="flex-1 bg-[#F1F5F9] p-6 lg:p-10 overflow-y-auto flex items-center justify-center">
          <div
            className="w-full max-w-[800px] bg-white rounded-lg shadow-xl border border-gray-200 p-8 space-y-6 text-gray-900"
            style={{
              fontFamily: font,
              color: colors.text,
            }}
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-gray-200 pb-4">
              <div>
                <h1 className="text-xl font-black tracking-wider uppercase text-gray-900">
                  INVOICE
                </h1>
              </div>
              <div className="text-right text-xs text-gray-600 space-y-0.5">
                <div
                  className="font-bold text-sm"
                  style={{ color: colors.primary }}
                >
                  makunaiglobal.ai
                </div>
                <div className="text-[10px] text-gray-500">
                  CIN No. - U62013UP2024PTC203332
                </div>
              </div>
            </div>

            {/* Meta & Client Grid */}
            <div className="grid grid-cols-2 gap-6 text-xs">
              <div className="space-y-1 text-gray-700">
                <div className="font-semibold text-gray-900">
                  SaaS Services: Maglo CRM
                </div>
                <div>PO No: {"{{ Invoice.invoice_number }}"}</div>
                <div>PO Date: {"{{ Invoice.issue_date }}"}</div>
                <div>PO Validity: {"{{ Invoice.due_date }}"}</div>
              </div>

              <div className="space-y-1 text-gray-700">
                <div>
                  <span className="font-semibold">Business Name:</span>{" "}
                  {"{{ Organization.name }}"}
                </div>
                <div>
                  <span className="font-semibold">PoC:</span>{" "}
                  {"{{ Organization.email }}"}
                </div>
                <div>
                  <span className="font-semibold">Contact:</span>{" "}
                  {"{{ Organization.phone_number }}"}
                </div>
                <div>
                  <span className="font-semibold">Email:</span>{" "}
                  {"{{ Organization.email }}"}
                </div>
                <div>
                  <span className="font-semibold">State:</span>{" "}
                  {"{{ Organization.state }}"}
                </div>
                <div>
                  <span className="font-semibold">GST No:</span>{" "}
                  {"{{ Organization.gstin_cin_tan }}"}
                </div>
              </div>
            </div>

            {/* Proposal Overview */}
            <div className="space-y-1 text-xs">
              <div className="font-bold text-gray-900">Proposal Overview:</div>
              <p className="text-gray-600 leading-relaxed text-[11px]">
                We are pleased to confirm the purchase of a comprehensive CRM
                (Customer Relationship Management) / Lead Management System,
                designed to streamline our sales operations, enhance lead
                tracking, improve team productivity, and strengthen overall
                business performance. This solution has been carefully evaluated
                and selected to meet our operational and scalability requirements.
              </p>
            </div>

            {/* Table */}
            <div className="space-y-2">
              <div className="font-bold text-xs text-gray-900">
                Plan details & Pricing for different products
              </div>
              <table className="w-full border border-gray-200 text-[11px] border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 font-semibold text-gray-700 text-center">
                    <th className="p-2 border-r border-gray-200">Description</th>
                    <th className="p-2 border-r border-gray-200">
                      Standard Price
                    </th>
                    <th className="p-2 border-r border-gray-200">
                      Discounted Price
                    </th>
                    <th className="p-2 border-r border-gray-200">Qty</th>
                    <th className="p-2">Total Investment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-center text-gray-700 font-mono text-[10px]">
                  <tr>
                    <td className="p-2.5 border-r border-gray-200">
                      {"{{ InvoiceLineItem.item_name }}"}
                    </td>
                    <td className="p-2.5 border-r border-gray-200">
                      {"{{ InvoiceLineItem.unit_price }}"}
                    </td>
                    <td className="p-2.5 border-r border-gray-200">
                      {"{{ InvoiceLineItem.discount_price }}"}
                    </td>
                    <td className="p-2.5 border-r border-gray-200">
                      {"{{ InvoiceLineItem.quantity }}"}
                    </td>
                    <td className="p-2.5">
                      {"{{ InvoiceLineItem.line_total }}"}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Total lines */}
              <div className="border border-gray-200 divide-y divide-gray-200 text-xs">
                <div className="flex justify-between p-2 font-bold">
                  <span>Total Investment</span>
                  <span>{"{{ Invoice.amount_due }}"}</span>
                </div>
                <div className="flex justify-between p-2 font-bold bg-gray-50">
                  <span>
                    Total Investment Including GST (18% GST applicable)
                  </span>
                  <span>{"{{ Invoice.total_amount }}"}</span>
                </div>
              </div>
            </div>

            <div className="text-[10px] text-gray-500 italic">
              *Mutually Agreed Free Add On Features: meta integration, gogle
              integration
            </div>

            {/* Payment Terms & Approval */}
            <div className="grid grid-cols-2 gap-6 text-xs pt-2">
              <div className="space-y-1">
                <div className="font-bold text-gray-900">Payment Terms</div>
                <ol className="list-decimal pl-4 space-y-0.5 text-[10px] text-gray-600">
                  <li>This PO is valid for 7 days only.</li>
                  <li>Billing Cycle: Monthly</li>
                  <li>Mode of Payment: Bank Transfer / UPI / Cheque</li>
                  <li>
                    Any features or services not mentioned in this Purchase Order
                    will be billed separately.
                  </li>
                  <li>
                    Services and deliverables are limited strictly to agreed
                    scope.
                  </li>
                </ol>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-gray-900">Approval</div>
                <p className="text-[10px] text-gray-600 leading-snug">
                  If the above terms meet your expectations, kindly confirm your
                  approval by replying or signing below:
                </p>
                <div className="space-y-1.5 text-[10px] text-gray-700 pt-1">
                  <div>Accepted By: ________________________</div>
                  <div>Designation: ________________________</div>
                  <div>Date: ________________________</div>
                </div>
              </div>
            </div>

            {/* Footer Address */}
            <div className="border-t border-gray-200 pt-4 text-center text-[10px] text-gray-500 space-y-0.5">
              <div
                className="font-bold"
                style={{ color: colors.primary }}
              >
                Makunai Global Technologies Private Limited
              </div>
              <div>
                Regd. Address: 301 B, World Trade Tower (WTT), Sector 16, Noida,
                Gautam Buddh Nagar, Uttar Pradesh India - 201301.
              </div>
              <div>
                Contact Details: Phone: +91-8448399662 Email:
                info@makunaiglobal.ai Sales: sales@makunaiglobal.ai
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
