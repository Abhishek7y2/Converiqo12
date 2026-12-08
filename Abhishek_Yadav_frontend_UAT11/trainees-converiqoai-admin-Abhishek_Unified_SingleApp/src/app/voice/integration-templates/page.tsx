"use client";

import React, { useState, useMemo } from "react";
import {
  Layers,
  Plus,
  Search,
  CheckCircle2,
  X,
  Edit2,
  ExternalLink,
  ChevronRight,
  Filter,
  Code,
  Globe,
  Database,
  Calendar,
  MessageSquare,
  Briefcase,
  CreditCard,
  Sliders,
  Settings,
  Shield,
  Trash2,
  Copy,
  Check,
} from "lucide-react";

export type TemplateCategory =
  | "All"
  | "Mcp"
  | "Accounting"
  | "Scheduler"
  | "Messaging"
  | "Productivity"
  | "Internal"
  | "Payments";

export interface IntegrationTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  categoryBadge: string;
  categoryColor: string;
  toolCount: number;
  status: "Active" | "Inactive";
  description: string;
  iconBg: string;
  iconColor: string;
  tools: {
    name: string;
    description: string;
    endpoint: string;
    method: "GET" | "POST" | "DELETE" | "PUT";
    authType: string;
  }[];
}

const TEMPLATES_DATA: IntegrationTemplate[] = [
  {
    id: "apollo",
    name: "Apollo",
    category: "Mcp",
    categoryBadge: "Mcp",
    categoryColor: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300",
    toolCount: 57,
    status: "Active",
    description: "B2B lead intelligence, verified email search, enriched contact prospecting and organization hierarchy data.",
    iconBg: "bg-indigo-50 dark:bg-indigo-950/60",
    iconColor: "text-indigo-600 dark:text-indigo-400",
    tools: [
      { name: "Search People", description: "Query Apollo database for enterprise decision makers", endpoint: "https://api.apollo.io/v1/people/search", method: "POST", authType: "API Key" },
      { name: "Enrich Organization", description: "Fetch firmographic data and headcount trends", endpoint: "https://api.apollo.io/v1/organizations/enrich", method: "GET", authType: "API Key" },
      { name: "Get Contact Details", description: "Retrieve direct mobile and work emails", endpoint: "https://api.apollo.io/v1/contacts/{id}", method: "GET", authType: "API Key" },
    ],
  },
  {
    id: "busy",
    name: "BUSY Accounting",
    category: "Accounting",
    categoryBadge: "Accounting",
    categoryColor: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300",
    toolCount: 9,
    status: "Active",
    description: "Enterprise GST billing, ledger entries, real-time inventory balances and automated outstanding payment follow-ups.",
    iconBg: "bg-blue-50 dark:bg-blue-950/60",
    iconColor: "text-blue-600 dark:text-blue-400",
    tools: [
      { name: "Get Customer Outstanding", description: "Fetch pending dues for calling agent", endpoint: "https://api.busy.in/v2/customer/outstanding", method: "GET", authType: "Headers Bundle" },
      { name: "Create Sales Voucher", description: "Record closed order automatically", endpoint: "https://api.busy.in/v2/vouchers/create", method: "POST", authType: "Headers Bundle" },
      { name: "Query Stock Status", description: "Real-time SKU availability check", endpoint: "https://api.busy.in/v2/inventory/sku", method: "GET", authType: "Headers Bundle" },
    ],
  },
  {
    id: "calendly",
    name: "Calendly",
    category: "Scheduler",
    categoryBadge: "Scheduler",
    categoryColor: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300",
    toolCount: 2,
    status: "Active",
    description: "Autonomous scheduling links, booking slot detection, round-robin sales agent appointment locking.",
    iconBg: "bg-sky-50 dark:bg-sky-950/60",
    iconColor: "text-sky-600 dark:text-sky-400",
    tools: [
      { name: "Get Available Slots", description: "Inspect calendar booking openings", endpoint: "https://api.calendly.com/user_availability_schedules", method: "GET", authType: "OAuth 2.0" },
      { name: "Create Invite", description: "Lock consultation meeting during live call", endpoint: "https://api.calendly.com/scheduled_events", method: "POST", authType: "OAuth 2.0" },
    ],
  },
  {
    id: "gmail",
    name: "Gmail",
    category: "Messaging",
    categoryBadge: "Messaging",
    categoryColor: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300",
    toolCount: 14,
    status: "Active",
    description: "Automated post-call summary emails, instant PDF quotation delivery, meeting confirmation dispatches.",
    iconBg: "bg-red-50 dark:bg-red-950/60",
    iconColor: "text-red-600 dark:text-red-400",
    tools: [
      { name: "Send Summary Email", description: "Deliver transcript recap to prospect", endpoint: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send", method: "POST", authType: "OAuth 2.0" },
      { name: "Search Threads", description: "Fetch past email history for context", endpoint: "https://gmail.googleapis.com/gmail/v1/users/me/threads", method: "GET", authType: "OAuth 2.0" },
    ],
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    category: "Productivity",
    categoryBadge: "Productivity",
    categoryColor: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300",
    toolCount: 4,
    status: "Active",
    description: "Two-way Google Calendar synchronization, automated schedule conflict resolution and reminders.",
    iconBg: "bg-blue-50 dark:bg-blue-950/60",
    iconColor: "text-blue-600 dark:text-blue-400",
    tools: [
      { name: "Delete Calendar Event", description: "Cancel or reschedule booked event", endpoint: "https://www.googleapis.com/calendar/v3/calendars/primary/events/{id}", method: "DELETE", authType: "OAuth 2.0" },
      { name: "Create Calendar Event", description: "Book new appointment slot", endpoint: "https://www.googleapis.com/calendar/v3/calendars/primary/events", method: "POST", authType: "OAuth 2.0" },
      { name: "List Calendar Events", description: "Check current day's bookings", endpoint: "https://www.googleapis.com/calendar/v3/calendars/primary/events", method: "GET", authType: "OAuth 2.0" },
    ],
  },
  {
    id: "google-meet",
    name: "Google Meet",
    category: "Internal",
    categoryBadge: "Internal",
    categoryColor: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
    toolCount: 13,
    status: "Active",
    description: "Instant video meeting link generation, live call escalation to video demo and transcript archiving.",
    iconBg: "bg-teal-50 dark:bg-teal-950/60",
    iconColor: "text-teal-600 dark:text-teal-400",
    tools: [
      { name: "List Transcript Entries", description: "Stream meeting transcript entries", endpoint: "https://meet.googleapis.com/v2/spaces/{id}/transcripts", method: "GET", authType: "OAuth 2.0" },
      { name: "Get Transcript Details", description: "Fetch speaker diarized speech", endpoint: "https://meet.googleapis.com/v2/transcripts/{id}", method: "GET", authType: "OAuth 2.0" },
      { name: "List Conference Transcripts", description: "Retrieve enterprise meeting logs", endpoint: "https://meet.googleapis.com/v2/conferenceRecords", method: "GET", authType: "OAuth 2.0" },
    ],
  },
  {
    id: "google-sheets",
    name: "Google Sheets",
    category: "Internal",
    categoryBadge: "Internal",
    categoryColor: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
    toolCount: 13,
    status: "Active",
    description: "Instant spreadsheet row append for captured leads, live lookup tables, and telemetry logging.",
    iconBg: "bg-emerald-50 dark:bg-emerald-950/60",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    tools: [
      { name: "Append Lead Row", description: "Insert captured caller details directly to sheet", endpoint: "https://sheets.googleapis.com/v4/spreadsheets/{id}/values:append", method: "POST", authType: "OAuth 2.0" },
      { name: "Lookup Row Values", description: "Search customer by phone number", endpoint: "https://sheets.googleapis.com/v4/spreadsheets/{id}/values/{range}", method: "GET", authType: "OAuth 2.0" },
    ],
  },
  {
    id: "razorpay",
    name: "Razorpay",
    category: "Payments",
    categoryBadge: "Payments",
    categoryColor: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
    toolCount: 8,
    status: "Active",
    description: "In-call payment link generation, UPI intent dispatch over SMS/WhatsApp, payment confirmation verification.",
    iconBg: "bg-blue-50 dark:bg-blue-950/60",
    iconColor: "text-blue-600 dark:text-blue-400",
    tools: [
      { name: "Refund Payment", description: "Initiate customer refund request", endpoint: "https://api.razorpay.com/v1/payments/{id}/refund", method: "POST", authType: "Basic Auth" },
      { name: "Fetch Payment Details", description: "Verify transaction completion status", endpoint: "https://api.razorpay.com/v1/payments/{id}", method: "GET", authType: "Basic Auth" },
      { name: "Create Order", description: "Generate unique payment invoice link", endpoint: "https://api.razorpay.com/v1/orders", method: "POST", authType: "Basic Auth" },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    category: "Messaging",
    categoryBadge: "Messaging",
    categoryColor: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300",
    toolCount: 31,
    status: "Active",
    description: "Urgent sales escalation notifications, human agent handoff pings, and call sentiment summaries.",
    iconBg: "bg-amber-50 dark:bg-amber-950/60",
    iconColor: "text-amber-600 dark:text-amber-400",
    tools: [
      { name: "Post Channel Message", description: "Notify sales team of hot lead", endpoint: "https://slack.com/api/chat.postMessage", method: "POST", authType: "OAuth 2.0" },
      { name: "Send Direct Message", description: "Alert assigned account executive", endpoint: "https://slack.com/api/chat.postEphemeral", method: "POST", authType: "OAuth 2.0" },
    ],
  },
];

const CATEGORIES: { id: TemplateCategory; label: string; count: number }[] = [
  { id: "All", label: "All", count: 9 },
  { id: "Mcp", label: "Mcp", count: 1 },
  { id: "Accounting", label: "Accounting", count: 1 },
  { id: "Scheduler", label: "Scheduler", count: 1 },
  { id: "Messaging", label: "Messaging", count: 2 },
  { id: "Productivity", label: "Productivity", count: 1 },
  { id: "Internal", label: "Internal", count: 2 },
  { id: "Payments", label: "Payments", count: 1 },
];

export default function IntegrationTemplatesPage() {
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTemplate, setActiveTemplate] = useState<IntegrationTemplate | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState<string | null>(null);

  // New Template Form State
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateCategory, setNewTemplateCategory] = useState<TemplateCategory>("Productivity");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");

  const filteredTemplates = useMemo(() => {
    return TEMPLATES_DATA.filter((tmpl) => {
      const matchCat = selectedCategory === "All" || tmpl.category === selectedCategory;
      const matchSearch =
        tmpl.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tmpl.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [selectedCategory, searchQuery]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEndpoint(text);
    setTimeout(() => setCopiedEndpoint(null), 2000);
  };

  return (
    <div className="w-full space-y-5 animate-in fade-in select-none">
      {/* Header Bar matching Screenshot */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Integration Templates
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pre-built action blueprints and tool catalogs for ORBIT Autonomous Voice Agents
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>+ New Template</span>
          </button>
        </div>
      </div>

      {/* Main Split View: Left Categories + Right Template Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Categories Filter Column (matches Screenshot 18_21_09) */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-blue-600" />
              Categories
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {filteredTemplates.length} visible
            </span>
          </div>

          <div className="space-y-1">
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isSelected ? "bg-white" : "bg-slate-300 dark:bg-slate-600"
                      }`}
                    />
                    <span>{cat.label}</span>
                  </div>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Templates Grid (matches Screenshot 18_21_09) */}
        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTemplates.map((template) => (
            <div
              key={template.id}
              className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs hover:shadow-md hover:border-blue-400/80 transition-all"
            >
              <div>
                {/* Card Top: Icon & Status Badge */}
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold text-sm ${template.iconBg} ${template.iconColor} ring-1 ring-slate-200/60 dark:ring-slate-700`}
                    >
                      {template.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                        {template.name}
                      </h3>
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold border mt-0.5 ${template.categoryColor}`}
                      >
                        {template.categoryBadge}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      {template.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTemplate(template)}
                      className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                      title="Inspect blueprint"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {template.description}
                </p>
              </div>

              {/* Card Footer: Tool count & View Button */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Code className="h-3 w-3 text-slate-400" />
                  {template.toolCount} tools ready
                </span>

                <button
                  type="button"
                  onClick={() => setActiveTemplate(template)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>View Details</span>
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Template Detail Drawer / Modal */}
      {activeTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/50 backdrop-blur-xs p-0 animate-in fade-in">
          <div className="h-full w-full max-w-xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-6 shadow-2xl overflow-y-auto space-y-5 animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl font-bold text-base ${activeTemplate.iconBg} ${activeTemplate.iconColor}`}
                >
                  {activeTemplate.name.charAt(0)}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {activeTemplate.name}
                  </h2>
                  <p className="text-xs text-slate-500">{activeTemplate.toolCount} Executable Tools</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTemplate(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {activeTemplate.description}
            </p>

            {/* Tools List */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Configured Tools &amp; Methods
              </h3>

              <div className="space-y-2">
                {activeTemplate.tools.map((t, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {t.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                          t.method === "POST"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300"
                            : t.method === "DELETE"
                            ? "bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300"
                        }`}
                      >
                        {t.method}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t.description}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1 font-mono text-[10px] text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 px-2 py-1 rounded border border-slate-200 dark:border-slate-800">
                      <span className="truncate">{t.endpoint}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(t.endpoint)}
                        className="text-blue-600 hover:text-blue-700 shrink-0 font-sans text-[11px]"
                      >
                        {copiedEndpoint === t.endpoint ? (
                          <span className="text-emerald-600 flex items-center gap-0.5">
                            <Check className="h-3 w-3" /> Copied
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5">
                            <Copy className="h-3 w-3" /> Copy
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveTemplate(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  alert(`Template ${activeTemplate.name} successfully deployed to live agents.`);
                  setActiveTemplate(null);
                }}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
              >
                Deploy to Agent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Template Modal */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Create New Integration Template
              </h2>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Template Name *
                </label>
                <input
                  type="text"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="e.g. HubSpot CRM Webhook"
                  className="w-full h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Category *
                </label>
                <select
                  value={newTemplateCategory}
                  onChange={(e) => setNewTemplateCategory(e.target.value as TemplateCategory)}
                  className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Productivity">Productivity</option>
                  <option value="Accounting">Accounting</option>
                  <option value="Scheduler">Scheduler</option>
                  <option value="Messaging">Messaging</option>
                  <option value="Payments">Payments</option>
                  <option value="Mcp">Mcp</option>
                  <option value="Internal">Internal</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={newTemplateDesc}
                  onChange={(e) => setNewTemplateDesc(e.target.value)}
                  placeholder="Describe what automated actions this blueprint executes..."
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newTemplateName) {
                    alert("Please provide a template name");
                    return;
                  }
                  alert(`Template "${newTemplateName}" created successfully!`);
                  setIsNewModalOpen(false);
                  setNewTemplateName("");
                  setNewTemplateDesc("");
                }}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
              >
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
