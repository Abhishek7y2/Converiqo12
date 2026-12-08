"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import apiClient from "@/services/api/api-client";
import {
  Search,
  Plus,
  Clock,
  Filter,
  MoreVertical,
  CheckCircle2,
  GitBranch,
  Bot,
  Zap,
} from "lucide-react";

interface WhatsAppChatbotRow {
  id: string;
  name: string;
  phoneNumber: string;
  isActive: boolean;
  triggeredCount: number;
  finishedCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
}

export const WhatsAppAutomationView: React.FC = () => {
  const [chatbots, setChatbots] = useState<WhatsAppChatbotRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);

  const loadChatbots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get("/api/v1/automations");
      const raw = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.workflows)
        ? data.workflows
        : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data)
        ? data
        : [];
      const mapped: WhatsAppChatbotRow[] = raw.map((wf: any) => ({
        id: wf.id,
        name: wf.name || "Untitled Automation",
        phoneNumber: wf.phoneNumber || wf.channel || "WhatsApp",
        isActive: wf.status === "ACTIVE" || wf.isActive === true,
        triggeredCount: Number(wf.executionCount || wf._count?.executions || 0),
        finishedCount: Number(wf.completedCount || 0),
        createdBy: wf.createdBy || "System",
        createdAt: wf.createdAt ? new Date(wf.createdAt).toLocaleDateString() : "—",
        updatedAt: wf.updatedAt ? new Date(wf.updatedAt).toLocaleDateString() : "—",
        updatedBy: wf.updatedBy || "System",
      }));
      setChatbots(mapped);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load automations.");
      setChatbots([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChatbots();
  }, [loadChatbots]);

  const [columnsVisibility, setColumnsVisibility] = useState<Record<string, boolean>>({
    name: true,
    phoneNumber: true,
    isActive: true,
    triggered: true,
    finished: true,
    createdBy: true,
    createdAt: true,
    updatedAt: true,
    updatedBy: true,
    actions: true,
  });

  const toggleColumn = (key: string) => {
    setColumnsVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleBot = async (id: string) => {
    const target = chatbots.find((b) => b.id === id);
    if (!target) return;
    const nextActive = !target.isActive;
    setChatbots((prev) =>
      prev.map((b) => (b.id === id ? { ...b, isActive: nextActive } : b))
    );
    try {
      await apiClient.post(
        `/api/v1/automations/${encodeURIComponent(id)}/${nextActive ? "activate" : "deactivate"}`
      );
    } catch {
      setChatbots((prev) =>
        prev.map((b) => (b.id === id ? { ...b, isActive: !nextActive } : b))
      );
    }
  };

  const filtered = chatbots.filter((b) => {
    const matchesSearch = b.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesActive =
      activeFilter === "All" ||
      (activeFilter === "Active" && b.isActive) ||
      (activeFilter === "Inactive" && !b.isActive);
    return matchesSearch && matchesActive;
  });

  return (
    <div className="space-y-6">
      {/* Search and Action Bar (Standard 32px height, 4px radius) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 flex-1 max-w-xl">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search by chatbot name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 rounded-[4px] text-gray-800 dark:text-gray-100 shadow-2xs focus:outline-none focus:border-[#008069]"
            />
          </div>

          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="h-8 px-2.5 text-xs font-semibold border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#071A3B] text-gray-700 dark:text-gray-200 shadow-2xs focus:outline-none focus:border-[#008069]"
          >
            <option>Active</option>
            <option>All</option>
            <option>Inactive</option>
          </select>

          <button
            onClick={() => {
              setSearchQuery("");
              setActiveFilter("Active");
            }}
            className="h-8 px-2 text-xs text-gray-500 hover:text-gray-800 dark:hover:text-white"
          >
            Clear Filters
          </button>
        </div>

        {/* Buttons (32px Controls, 4px Radius) */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={loadChatbots}
            className="h-8 px-3 bg-white dark:bg-[#071A3B] hover:bg-gray-50 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span>Refresh Automations</span>
          </button>

          <Link
            href="/whatsapp/automation/create"
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Chatbot</span>
          </Link>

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
                  { key: "name", label: "Name" },
                  { key: "phoneNumber", label: "Phone Number" },
                  { key: "isActive", label: "Is Active" },
                  { key: "triggered", label: "Triggered" },
                  { key: "finished", label: "Finished" },
                  { key: "createdBy", label: "Created By" },
                  { key: "createdAt", label: "Created At" },
                  { key: "updatedAt", label: "Updated At" },
                  { key: "updatedBy", label: "Updated By" },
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

      {/* Chatbots Table (32px row height, 4px radius) */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                {columnsVisibility.name && <th className="px-3.5">Name</th>}
                {columnsVisibility.phoneNumber && <th className="px-3.5">Phone Number</th>}
                {columnsVisibility.isActive && <th className="px-3.5 text-center">Is Active</th>}
                {columnsVisibility.triggered && <th className="px-3.5">Triggered</th>}
                {columnsVisibility.finished && <th className="px-3.5">Finished</th>}
                {columnsVisibility.createdBy && <th className="px-3.5">Created By</th>}
                {columnsVisibility.createdAt && <th className="px-3.5">Created At</th>}
                {columnsVisibility.updatedAt && <th className="px-3.5">Updated At</th>}
                {columnsVisibility.updatedBy && <th className="px-3.5">Updated By</th>}
                {columnsVisibility.actions && <th className="px-3.5 text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-3.5 py-8 text-center text-gray-400">
                    Loading automations...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={10} className="px-3.5 py-6 text-center text-red-600">
                    {error}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-3.5 py-8 text-center text-gray-400">
                    No automations found. Click &quot;Create Chatbot&quot; to build one.
                  </td>
                </tr>
              ) : (
              filtered.map((b) => (
                <tr
                  key={b.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  {columnsVisibility.name && (
                    <td className="px-3.5 font-semibold text-gray-900 dark:text-white">
                      <Link
                        href={`/whatsapp/automation/${b.id}`}
                        className="hover:text-[#008069] hover:underline transition-colors"
                      >
                        {b.name}
                      </Link>
                    </td>
                  )}

                  {columnsVisibility.phoneNumber && (
                    <td className="px-3.5 font-mono text-gray-600 dark:text-gray-300">
                      {b.phoneNumber}
                    </td>
                  )}

                  {columnsVisibility.isActive && (
                    <td className="px-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => toggleBot(b.id)}
                          className={`w-8 h-4 rounded-full transition-colors relative p-0.5 inline-block ${
                            b.isActive ? "bg-[#008069]" : "bg-gray-300 dark:bg-gray-600"
                          }`}
                        >
                          <span
                            className={`w-3 h-3 rounded-full bg-white block transition-transform shadow-2xs ${
                              b.isActive ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                        <span className={`text-[10px] font-semibold ${b.isActive ? "text-[#008069]" : "text-gray-400"}`}>
                          {b.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </td>
                  )}

                  {columnsVisibility.triggered && (
                    <td className="px-3.5 font-semibold text-gray-800 dark:text-gray-200">
                      {b.triggeredCount.toLocaleString()}
                    </td>
                  )}

                  {columnsVisibility.finished && (
                    <td className="px-3.5 font-semibold text-gray-800 dark:text-gray-200">
                      {b.finishedCount.toLocaleString()}
                    </td>
                  )}

                  {columnsVisibility.createdBy && (
                    <td className="px-3.5 text-gray-700 dark:text-gray-300">
                      {b.createdBy}
                    </td>
                  )}

                  {columnsVisibility.createdAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-500">
                      {b.createdAt}
                    </td>
                  )}

                  {columnsVisibility.updatedAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-400">
                      {b.updatedAt}
                    </td>
                  )}

                  {columnsVisibility.updatedBy && (
                    <td className="px-3.5 text-gray-700 dark:text-gray-300">
                      {b.updatedBy}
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
              ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-3">
          <div className="flex items-center gap-4">
            <span>
              {filtered.length === 0
                ? "Showing 0 results"
                : `Showing 1 to ${filtered.length} of ${filtered.length} results`}
            </span>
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
