"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Clock,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MoreVertical,
  RotateCcw,
  RefreshCw,
} from "lucide-react";
import { whatsappService, type WhatsAppCampaignItem } from "@/services/whatsapp/whatsappService";

export const WhatsAppCampaignView: React.FC = () => {
  const [campaigns, setCampaigns] = useState<WhatsAppCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchField, setSearchField] = useState("Campaign Name");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Category");
  const [statusFilter, setStatusFilter] = useState("Status");
  const [executionTypeFilter, setExecutionTypeFilter] = useState("Execution Type");
  const [page, setPage] = useState(1);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappService.listCampaigns({
        page,
        limit: 20,
        status: statusFilter !== "Status" && statusFilter !== "Status: All" ? statusFilter : undefined,
        search: searchQuery.trim() || undefined,
      });
      setCampaigns(Array.isArray(res.items) ? res.items : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load WhatsApp campaigns.");
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, searchQuery]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const [columnsVisibility, setColumnsVisibility] = useState<Record<string, boolean>>({
    name: true,
    status: true,
    category: true,
    template: true,
    audience: true,
    sender: false,
    scheduledAt: true,
    createdAt: true,
    createdBy: false,
    actions: true,
  });

  const toggleColumn = (key: string) => {
    setColumnsVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filtered = campaigns.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase());
    const cat = c.template?.category || "";
    const matchesCat = categoryFilter === "Category" || cat === categoryFilter;
    const matchesStatus = statusFilter === "Status" || statusFilter === "Status: All" || c.status === statusFilter;
    const matchesExec =
      executionTypeFilter === "Execution Type" ||
      executionTypeFilter === "Execution: All" ||
      (executionTypeFilter === "Instant" && !c.scheduledAt) ||
      (executionTypeFilter === "Scheduled" && !!c.scheduledAt);
    return matchesSearch && matchesCat && matchesStatus && matchesExec;
  });

  return (
    <div className="space-y-4">
      {/* Top Action Bar (32px Control Height & 4px Radius) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Bar */}
        <div className="flex items-center bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] shadow-2xs overflow-hidden flex-1 max-w-md h-8">
          <select
            value={searchField}
            onChange={(e) => setSearchField(e.target.value)}
            className="h-full px-2.5 text-xs font-semibold text-[#444444] dark:text-[#ACB9C8] bg-[#F3F3F3] dark:bg-[#13243F] border-r border-[#E5E5E5] dark:border-[#22365A] focus:outline-none"
          >
            <option>Campaign Name</option>
            <option>Sender</option>
          </select>
          <div className="relative flex-1 h-full">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search campaigns..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-full pl-8 pr-2.5 text-xs text-[#181818] dark:text-white bg-transparent focus:outline-none"
            />
          </div>
        </div>

        {/* Action Buttons (WhatsApp Emerald & 4px Radius) */}
        <div className="flex items-center gap-2">
          <Link
            href="/whatsapp/upload-history"
            className="h-8 px-3 bg-white dark:bg-[#0E1C33] border border-[#C9C9C9] dark:border-[#34507A] text-[#181818] dark:text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 hover:bg-[#F3F3F3] transition-colors"
          >
            <Clock className="w-3.5 h-3.5 text-gray-500" />
            <span>Upload History</span>
          </Link>

          <Link
            href="/whatsapp/campaign/create"
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Campaign</span>
          </Link>

          {/* Columns Visibility Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowColumnsMenu(!showColumnsMenu)}
              className="h-8 px-2.5 bg-white dark:bg-[#0E1C33] border border-[#C9C9C9] dark:border-[#34507A] text-[#181818] dark:text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1 hover:bg-[#F3F3F3]"
            >
              <Filter className="w-3.5 h-3.5 text-gray-400" />
              <span>Columns</span>
            </button>

            {showColumnsMenu && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-[#0E1C33] rounded-[4px] shadow-lg border border-[#E5E5E5] dark:border-[#22365A] p-2.5 z-30 space-y-1">
                <div className="text-[10px] font-bold text-[#6B6B6B] uppercase tracking-wider px-1.5 pb-1 border-b border-[#E5E5E5] dark:border-[#22365A]">
                  Toggle Columns
                </div>
                {[
                  { key: "name", label: "Campaign Name" },
                  { key: "status", label: "Status" },
                  { key: "category", label: "Category" },
                  { key: "template", label: "Template" },
                  { key: "audience", label: "Audience" },
                  { key: "sender", label: "Sender" },
                  { key: "scheduledAt", label: "Scheduled At" },
                  { key: "createdAt", label: "Created At" },
                  { key: "createdBy", label: "Created By" },
                  { key: "actions", label: "Actions" },
                ].map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center gap-2 px-1.5 py-1 hover:bg-[#F3F3F3] dark:hover:bg-[#13243F] rounded-[2px] cursor-pointer text-xs text-[#444444] dark:text-gray-300"
                  >
                    <input
                      type="checkbox"
                      checked={columnsVisibility[col.key]}
                      onChange={() => toggleColumn(col.key)}
                      className="rounded-[2px] accent-[#008069] w-3.5 h-3.5"
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filter Row (32px Height) */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-8 px-2.5 text-xs font-semibold border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] bg-white dark:bg-[#0E1C33] text-[#444444] dark:text-gray-200 shadow-2xs"
        >
          <option>Category: All</option>
          <option value="MARKETING">MARKETING</option>
          <option value="UTILITY">UTILITY</option>
          <option value="AUTHENTICATION">AUTHENTICATION</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-8 px-2.5 text-xs font-semibold border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] bg-white dark:bg-[#0E1C33] text-[#444444] dark:text-gray-200 shadow-2xs"
        >
          <option>Status: All</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="RUNNING">RUNNING</option>
          <option value="SCHEDULED">SCHEDULED</option>
        </select>

        <select
          value={executionTypeFilter}
          onChange={(e) => setExecutionTypeFilter(e.target.value)}
          className="h-8 px-2.5 text-xs font-semibold border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] bg-white dark:bg-[#0E1C33] text-[#444444] dark:text-gray-200 shadow-2xs"
        >
          <option>Execution: All</option>
          <option value="Instant">Instant</option>
          <option value="Scheduled">Scheduled</option>
        </select>
      </div>

      {/* Campaigns DataTable (Strict 32px Row Height & 4px Radius) */}
      <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3F3F3] dark:bg-[#13243F] border-b border-[#E5E5E5] dark:border-[#22365A] text-[#444444] dark:text-[#ACB9C8] font-semibold h-8">
                {columnsVisibility.name && <th className="py-2 px-3 font-semibold">Campaign Name</th>}
                {columnsVisibility.status && <th className="py-2 px-3 font-semibold">Status</th>}
                {columnsVisibility.category && <th className="py-2 px-3 font-semibold">Category</th>}
                {columnsVisibility.template && <th className="py-2 px-3 font-semibold">Template</th>}
                {columnsVisibility.audience && <th className="py-2 px-3 font-semibold">Audience</th>}
                {columnsVisibility.sender && <th className="py-2 px-3 font-semibold">Sender</th>}
                {columnsVisibility.scheduledAt && <th className="py-2 px-3 font-semibold">Scheduled At</th>}
                {columnsVisibility.createdAt && <th className="py-2 px-3 font-semibold">Created At</th>}
                {columnsVisibility.createdBy && <th className="py-2 px-3 font-semibold">Created By</th>}
                {columnsVisibility.actions && <th className="py-2 px-3 font-semibold text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5] dark:divide-[#22365A]">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-gray-500">
                    Loading WhatsApp campaigns...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-red-600 space-y-2">
                    <p>{error}</p>
                    <button
                      type="button"
                      onClick={loadCampaigns}
                      className="px-3 py-1 rounded bg-[#008069] text-white text-xs font-semibold"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-gray-500">
                    No WhatsApp campaigns found.
                  </td>
                </tr>
              ) : (
              filtered.map((c) => {
                const cat = c.template?.category || "MARKETING";
                return (
                <tr
                  key={c.id}
                  className="hover:bg-[#F3F3F3]/60 dark:hover:bg-[#13243F]/30 transition-colors h-8"
                >
                  {columnsVisibility.name && (
                    <td className="py-2 px-3 font-semibold text-[#181818] dark:text-white">
                      <Link
                        href={`/whatsapp/campaign/${c.id}`}
                        className="text-[#0B5CAB] dark:text-[#75B5FF] hover:underline"
                      >
                        {c.name}
                      </Link>
                    </td>
                  )}

                  {columnsVisibility.status && (
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {c.status === "COMPLETED" ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#1F6E3B] dark:bg-emerald-950/40 dark:text-[#A4E7BD] font-semibold text-[10px] border border-[#2E844A]/30">
                            COMPLETED
                          </span>
                        ) : c.status === "CANCELLED" ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#FDEDEE] text-[#BA0517] dark:bg-rose-950/40 dark:text-[#FF6B6B] font-semibold text-[10px] border border-[#BA0517]/30">
                            CANCELLED
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#0B5FD3] font-semibold text-[10px] border border-blue-200">
                            {c.status}
                          </span>
                        )}
                      </div>
                    </td>
                  )}

                  {columnsVisibility.category && (
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          cat === "MARKETING"
                            ? "bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300 border border-pink-200"
                            : "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300 border border-cyan-200"
                        }`}
                      >
                        {cat}
                      </span>
                    </td>
                  )}

                  {columnsVisibility.template && (
                    <td className="py-2 px-3 text-[#444444] dark:text-gray-300 font-mono text-[11px]">
                      {c.template?.name || c.templateId}
                    </td>
                  )}

                  {columnsVisibility.audience && (
                    <td className="py-2 px-3 text-[#0B5CAB] dark:text-[#75B5FF] font-medium">
                      {c.validRecipients} / {c.totalRecipients}
                    </td>
                  )}

                  {columnsVisibility.sender && (
                    <td className="py-2 px-3 font-mono text-[11px] text-[#6B6B6B] dark:text-gray-300">
                      —
                    </td>
                  )}

                  {columnsVisibility.scheduledAt && (
                    <td className="py-2 px-3 font-mono text-[11px] text-[#6B6B6B]">
                      {c.scheduledAt ? new Date(c.scheduledAt).toLocaleString() : "Instant"}
                    </td>
                  )}

                  {columnsVisibility.createdAt && (
                    <td className="py-2 px-3 font-mono text-[11px] text-[#6B6B6B]">
                      {c.createdAt ? new Date(c.createdAt).toLocaleString() : "—"}
                    </td>
                  )}

                  {columnsVisibility.createdBy && (
                    <td className="py-2 px-3 text-[#444444] dark:text-gray-300">
                      —
                    </td>
                  )}

                  {columnsVisibility.actions && (
                    <td className="py-2 px-3 text-center">
                      <button className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white">
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              );
              }))}
            </tbody>
          </table>
        </div>

        {/* Pagination (32px Control Height) */}
        <div className="p-3 border-t border-[#E5E5E5] dark:border-[#22365A] flex flex-col sm:flex-row items-center justify-between text-xs text-[#6B6B6B] gap-2">
          <div className="flex items-center gap-3">
            <span>
              {filtered.length === 0
                ? "Showing 0 results"
                : `Showing 1 to ${filtered.length} of ${filtered.length} results`}
            </span>
            <div className="flex items-center gap-1">
              <span>Rows:</span>
              <select className="border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] px-1.5 py-0.5 bg-white dark:bg-[#13243F] text-[#444444] dark:text-white">
                <option>20</option>
                <option>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-1">Page {page} of 1</span>
            <button
              disabled
              className="h-7 px-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] text-gray-400 opacity-60 cursor-not-allowed"
            >
              Previous
            </button>
            <button
              className="h-7 w-7 rounded-[4px] font-bold text-xs flex items-center justify-center bg-[#008069] text-white shadow-2xs"
            >
              1
            </button>
            <button
              disabled
              className="h-7 px-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] text-gray-400 opacity-60 cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
