"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  MessageSquare,
  ShieldCheck,
  Plus,
  Search,
  Check,
  Copy,
  SlidersHorizontal,
  ChevronDown,
  Eye,
  Key,
  Server,
  Zap,
} from "lucide-react";

interface SmsTemplate {
  id: string;
  senderId: string;
  dltTemplateId: string;
  templateName: string;
  category: "Service Implicit" | "Transactional" | "Promotional";
  messageText: string;
  status: "Approved" | "Under Review" | "Rejected";
  updatedAt: string;
}

const INITIAL_SMS_TEMPLATES: SmsTemplate[] = [
  {
    id: "sms-001",
    senderId: "CNVQOI",
    dltTemplateId: "14071689230192348",
    templateName: "Lead Meeting Confirmation",
    category: "Service Implicit",
    messageText: "Dear {#var#}, your discovery session with ORBIT Enterprise is confirmed for {#var#}. Reference: {#var#}.",
    status: "Approved",
    updatedAt: "2026-11-18 10:24 AM",
  },
  {
    id: "sms-002",
    senderId: "CNVQOI",
    dltTemplateId: "14071689230192349",
    templateName: "Enterprise Quotation Dispatched",
    category: "Transactional",
    messageText: "Dear {#var#}, quotation {#var#} of amount INR {#var#} has been generated. View details: {#var#}. ORBIT Team.",
    status: "Approved",
    updatedAt: "2026-11-17 04:15 PM",
  },
  {
    id: "sms-003",
    senderId: "CNVQOI",
    dltTemplateId: "14071689230192350",
    templateName: "Executive Demo Reminder",
    category: "Service Implicit",
    messageText: "Reminder: Your enterprise product walkthrough starts in 15 minutes. Join link: {#var#}. Support: +91 7303393703.",
    status: "Approved",
    updatedAt: "2026-11-16 11:30 AM",
  },
  {
    id: "sms-004",
    senderId: "CNVQOP",
    dltTemplateId: "14071689230192351",
    templateName: "Q4 Enterprise Solutions Offer",
    category: "Promotional",
    messageText: "Accelerate your pipeline with ORBIT Omnichannel CRM & Voice AI. Get 20% credits on annual plans. T&C apply.",
    status: "Approved",
    updatedAt: "2026-11-15 02:45 PM",
  },
];

export default function SmsConfigurationPage() {
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);

  React.useEffect(() => {
    let mounted = true;
    import("@/services/api/api-client")
      .then(({ apiClient }) => apiClient.get("/api/v1/admin/config/sms_templates"))
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setTemplates(res.data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [activeGateway, setActiveGateway] = useState<"TATA Tele" | "Twilio" | "Gupshup">("TATA Tele");
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredTemplates = templates.filter(
    (t) =>
      t.templateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.senderId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.dltTemplateId.includes(searchTerm)
  );

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <MessageSquare className="w-6 h-6 text-[#137BFF]" />
            SMS Gateway & DLT Configuration
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure enterprise SMS providers, DLT registered headers (Entity ID), and transactional messaging templates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#137BFF] hover:bg-[#0F6BE0] text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Register DLT Template
          </button>
        </div>
      </div>

      {/* Gateway Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1C33] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Primary Provider</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              Active Connected
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Server className="w-5 h-5 text-slate-700 dark:text-slate-200" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{activeGateway} SMS Hub</h3>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 space-y-1">
            <div className="flex justify-between">
              <span>Throughput TPS:</span>
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">120 SMS/sec</span>
            </div>
            <div className="flex justify-between">
              <span>DLT Principal Entity ID:</span>
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">140156900281920</span>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1C33] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Delivery Success (24h)</span>
            <span className="text-emerald-600 font-bold text-xs">99.4%</span>
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 dark:text-white font-mono">
            48,920 <span className="text-xs font-normal text-slate-400">Sent</span>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 flex justify-between">
            <span>Average Latency:</span>
            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">1.8 seconds</span>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1C33] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Approved Sender Headers</span>
            <span className="text-blue-600 font-bold text-xs">2 Approved</span>
          </div>
          <div className="mt-2 flex gap-2">
            <span className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-mono font-bold text-xs text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
              CNVQOI
            </span>
            <span className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-mono font-bold text-xs text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
              CNVQOP
            </span>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 flex justify-between">
            <span>DLT Telemarketer:</span>
            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">Mobiloitte Cloud Desk</span>
          </div>
        </div>
      </div>

      {/* Templates Table Section */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1C33] shadow-xs overflow-hidden">
        {/* Table Search & Controls */}
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Template Name, Sender ID, or DLT ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#137BFF]"
            />
          </div>
          <div className="text-xs text-slate-500">
            Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredTemplates.length}</span> templates
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 text-[11px]">
              <tr>
                <th className="py-3 px-4">Template Name</th>
                <th className="py-3 px-3">Sender ID</th>
                <th className="py-3 px-3">DLT Template ID</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-4">Message Sample</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {filteredTemplates.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                    {item.templateName}
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      {item.senderId}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleCopy(item.dltTemplateId, item.id)}
                      className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors"
                      title="Click to copy DLT Template ID"
                    >
                      <span>{item.dltTemplateId}</span>
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </td>
                  <td className="py-3 px-3">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {item.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 max-w-xs truncate text-slate-500 text-[11px]" title={item.messageText}>
                    {item.messageText}
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      <ShieldCheck className="w-3 h-3" />
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400 text-[11px]">
                    {item.updatedAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer Branding */}
      <footer className="text-center text-xs text-slate-400 dark:text-slate-500 py-3 border-t border-slate-200 dark:border-slate-800">
        © 2026 Converiqo. Powered by ORBIT Enterprise Technologies. All Rights Reserved.
      </footer>
    </div>
  );
}
