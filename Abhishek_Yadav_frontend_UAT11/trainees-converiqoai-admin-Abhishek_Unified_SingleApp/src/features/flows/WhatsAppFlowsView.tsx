"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Clock,
  RefreshCw,
  Filter,
  MoreVertical,
  CheckCircle2,
  GitBranch,
} from "lucide-react";
import { whatsappService, type WhatsAppFlowItem } from "@/services/whatsapp/whatsappService";

export const WhatsAppFlowsView: React.FC = () => {
  const [flows, setFlows] = useState<WhatsAppFlowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Status");
  const [isSyncing, setIsSyncing] = useState(false);
  const [page, setPage] = useState(1);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);

  const loadFlows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappService.listFlows();
      setFlows(Array.isArray(res.items) ? res.items : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load WhatsApp flows.");
      setFlows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlows();
  }, [loadFlows]);

  const [columnsVisibility, setColumnsVisibility] = useState<Record<string, boolean>>({
    name: true,
    flowId: true,
    attachedTemplates: false,
    flowSent: false,
    responses: false,
    status: true,
    category: true,
    createdBy: false,
    createdAt: true,
    updatedAt: true,
    metaSyncedAt: false,
    actions: true,
  });

  const toggleColumn = (key: string) => {
    setColumnsVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSyncMeta = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      await whatsappService.syncFlowsFromMeta();
      await loadFlows();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to sync flows from Meta.");
    } finally {
      setIsSyncing(false);
    }
  };

  const filtered = flows.filter((f) => {
    const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "Status" || f.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Search and Action Row (Standard 32px height controls, 4px radius) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search by flow name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 rounded-[4px] text-gray-800 dark:text-gray-100 shadow-2xs focus:outline-none focus:border-[#008069]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 text-xs font-semibold border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#071A3B] text-gray-700 dark:text-gray-200 shadow-2xs focus:outline-none focus:border-[#008069]"
          >
            <option>Status</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="DRAFT">DRAFT</option>
            <option value="DEPRECATED">DEPRECATED</option>
          </select>
        </div>

        {/* Buttons (32px Enterprise Controls) */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/whatsapp/flows/create"
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Flow</span>
          </Link>

          <Link
            href="/whatsapp/flows/responses"
            className="h-8 px-3.5 bg-white dark:bg-[#071A3B] hover:bg-gray-50 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span>Flow Response History</span>
          </Link>

          <button
            onClick={handleSyncMeta}
            disabled={isSyncing}
            className="h-8 px-3.5 bg-white dark:bg-[#071A3B] hover:bg-gray-50 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            <span>Sync with Meta</span>
          </button>

          {/* Columns Visibility Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowColumnsMenu(!showColumnsMenu)}
              className="h-8 px-3 bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Filter className="w-3.5 h-3.5 text-gray-400" />
              <span>Columns</span>
            </button>

            {showColumnsMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#071A3B] rounded-[4px] shadow-xl border border-gray-200 dark:border-gray-800 p-3 z-30 space-y-1.5">
                <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider px-2 pb-1 border-b border-gray-100 dark:border-gray-800">
                  Columns Visibility
                </div>
                {[
                  { key: "name", label: "Flow Name" },
                  { key: "flowId", label: "Flow ID" },
                  { key: "attachedTemplates", label: "Attached Templates" },
                  { key: "flowSent", label: "Flow Sent" },
                  { key: "responses", label: "Responses" },
                  { key: "status", label: "Status" },
                  { key: "category", label: "Category" },
                  { key: "createdBy", label: "Created By" },
                  { key: "createdAt", label: "Created At" },
                  { key: "updatedAt", label: "Updated At" },
                  { key: "metaSyncedAt", label: "Meta Synced At" },
                  { key: "actions", label: "Actions" },
                ].map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center gap-2.5 px-2 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800/60 rounded-[4px] cursor-pointer text-xs text-gray-700 dark:text-gray-300"
                  >
                    <input
                      type="checkbox"
                      checked={columnsVisibility[col.key]}
                      onChange={() => toggleColumn(col.key)}
                      className="rounded-[2px] text-[#008069] focus:ring-[#008069] w-3.5 h-3.5"
                    />
                    <span>{col.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Flows Table (Compact 32px rows, 4px radius) */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                {columnsVisibility.name && <th className="px-3.5">Flow Name</th>}
                {columnsVisibility.flowId && <th className="px-3.5">Flow ID</th>}
                {columnsVisibility.attachedTemplates && <th className="px-3.5 text-center">Attached Templates</th>}
                {columnsVisibility.flowSent && <th className="px-3.5 text-center">Flow Sent</th>}
                {columnsVisibility.responses && <th className="px-3.5 text-center">Responses</th>}
                {columnsVisibility.status && <th className="px-3.5">Status</th>}
                {columnsVisibility.category && <th className="px-3.5">Category</th>}
                {columnsVisibility.createdBy && <th className="px-3.5">Created By</th>}
                {columnsVisibility.createdAt && <th className="px-3.5">Created At</th>}
                {columnsVisibility.updatedAt && <th className="px-3.5">Updated At</th>}
                {columnsVisibility.metaSyncedAt && <th className="px-3.5">Meta Synced At</th>}
                {columnsVisibility.actions && <th className="px-3.5 text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-gray-500">
                    Loading WhatsApp flows...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-red-600 space-y-2">
                    <p>{error}</p>
                    <button
                      type="button"
                      onClick={loadFlows}
                      className="px-3 py-1 rounded bg-[#008069] text-white text-xs font-semibold"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-gray-500">
                    No WhatsApp flows found.
                  </td>
                </tr>
              ) : (
              filtered.map((fl) => (
                <tr
                  key={fl.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  {columnsVisibility.name && (
                    <td className="px-3.5 font-semibold text-gray-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <GitBranch className="w-3.5 h-3.5 text-[#008069]" />
                        <span className="hover:text-[#008069] transition-colors cursor-pointer">
                          {fl.name}
                        </span>
                      </div>
                    </td>
                  )}

                  {columnsVisibility.flowId && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-500">
                      {fl.metaFlowId || fl.id}
                    </td>
                  )}

                  {columnsVisibility.attachedTemplates && (
                    <td className="px-3.5 text-center font-semibold text-gray-700 dark:text-gray-300">
                      0
                    </td>
                  )}

                  {columnsVisibility.flowSent && (
                    <td className="px-3.5 text-center font-semibold text-gray-700 dark:text-gray-300">
                      0
                    </td>
                  )}

                  {columnsVisibility.responses && (
                    <td className="px-3.5 text-center font-semibold text-[#008069]">
                      0
                    </td>
                  )}

                  {columnsVisibility.status && (
                    <td className="px-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          fl.status === "PUBLISHED"
                            ? "bg-[#E7F7EF] text-[#008069] dark:bg-[#008069]/20 dark:text-emerald-300 border border-[#A7F3D0]"
                            : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                        }`}
                      >
                        {fl.status}
                      </span>
                    </td>
                  )}

                  {columnsVisibility.category && (
                    <td className="px-3.5 text-gray-600 dark:text-gray-300">
                      {fl.categories?.join(", ") || "OTHER"}
                    </td>
                  )}

                  {columnsVisibility.createdBy && (
                    <td className="px-3.5 text-gray-700 dark:text-gray-300">
                      —
                    </td>
                  )}

                  {columnsVisibility.createdAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-500">
                      {fl.createdAt ? new Date(fl.createdAt).toLocaleString() : "—"}
                    </td>
                  )}

                  {columnsVisibility.updatedAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-400">
                      {fl.updatedAt ? new Date(fl.updatedAt).toLocaleString() : "—"}
                    </td>
                  )}

                  {columnsVisibility.metaSyncedAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-400">
                      —
                    </td>
                  )}

                  {columnsVisibility.actions && (
                    <td className="px-3.5 text-center">
                      <button className="p-1 rounded-[4px] text-gray-400 hover:text-gray-700 dark:hover:text-white">
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              )))}
            </tbody>
          </table>
        </div>

        {/* Pagination matching standard */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-3">
          <div className="flex items-center gap-4">
            <span>Showing 1 to {filtered.length} of 4 results</span>
            <div className="flex items-center gap-1.5">
              <span>Rows per page</span>
              <select className="h-7 border border-gray-300 dark:border-gray-700 rounded-[4px] px-2 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200">
                <option>20</option>
                <option>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span>Page {page} of 1</span>
            <div className="flex items-center gap-1">
              <button
                disabled
                className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-400 opacity-60 cursor-not-allowed"
              >
                Previous
              </button>
              <button
                className="w-7 h-7 rounded-[4px] font-semibold text-xs flex items-center justify-center bg-[#008069] text-white shadow-2xs"
              >
                1
              </button>
              <button
                disabled
                className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-400 opacity-60 cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
