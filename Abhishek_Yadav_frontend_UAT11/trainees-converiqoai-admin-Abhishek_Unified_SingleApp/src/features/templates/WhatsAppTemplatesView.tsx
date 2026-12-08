"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  MoreVertical,
  CheckCircle2,
  XCircle,
  Eye,
  Trash2,
  Copy,
  ChevronDown,
  Check,
  X,
} from "lucide-react";
import { whatsappService, type WhatsAppTemplateItem } from "@/services/whatsapp/whatsappService";

export const WhatsAppTemplatesView: React.FC = () => {
  const router = useRouter();
  const [templates, setTemplates] = useState<WhatsAppTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateCategory, setNewTemplateCategory] = useState("MARKETING");
  const [newTemplateLanguage, setNewTemplateLanguage] = useState("English");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await whatsappService.listTemplates({
        page: currentPage,
        limit: rowsPerPage,
        search: searchQuery.trim() || undefined,
      });
      setTemplates(Array.isArray(res.items) ? res.items : []);
    } catch (err: any) {
      setError(
        err?.response?.data?.message || err?.message || "Failed to load WhatsApp templates."
      );
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, [currentPage, rowsPerPage, searchQuery]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  // Column visibility state
  const [visibleColumns, setVisibleColumns] = useState({
    name: true,
    status: true,
    category: true,
    subCategory: false,
    languages: true,
    createdBy: false,
    updatedBy: false,
    updatedAt: true,
    inboxVisibility: false,
    createdAt: true,
    metaSyncedOn: false,
    actions: true,
  });

  const toggleColumn = (key: keyof typeof visibleColumns) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSyncWithMeta = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      await whatsappService.syncTemplatesFromMeta();
      await loadTemplates();
    } catch (err: any) {
      setError(
        err?.response?.data?.message || err?.message || "Failed to sync templates from Meta."
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await whatsappService.deleteTemplate(id);
      await loadTemplates();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to delete template.");
    }
  };

  const handleProceedToCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) {
      alert("Please enter a template name.");
      return;
    }
    setShowCreateModal(false);
    router.push(`/whatsapp/templates/create?name=${encodeURIComponent(newTemplateName)}&category=${newTemplateCategory}`);
  };

  const filtered = templates.filter((t) =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Top Action Header (32px Controls & 4px Radius) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search Templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-[#0E1C33] border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] text-[#181818] dark:text-white shadow-2xs focus:outline-none focus:ring-1 focus:ring-[#008069]"
          />
        </div>

        {/* Buttons (WhatsApp Emerald & 4px Radius) */}
        <div className="flex items-center gap-2 relative">
          <button
            onClick={() => setShowCreateModal(true)}
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Template</span>
          </button>

          <button
            onClick={handleSyncWithMeta}
            disabled={isSyncing}
            className="h-8 px-3 bg-white dark:bg-[#0E1C33] border border-[#C9C9C9] dark:border-[#34507A] text-[#181818] dark:text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-all disabled:opacity-50 hover:bg-[#F3F3F3] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#008069] ${isSyncing ? "animate-spin" : ""}`} />
            <span>Sync with Meta</span>
          </button>

          {/* View Columns Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowColumnsModal(!showColumnsModal)}
              className="h-8 px-3 bg-white dark:bg-[#0E1C33] border border-[#C9C9C9] dark:border-[#34507A] text-[#181818] dark:text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-all hover:bg-[#F3F3F3] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
              <span>View</span>
            </button>

            {showColumnsModal && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white dark:bg-[#0E1C33] rounded-[4px] shadow-xl border border-[#E5E5E5] dark:border-[#22365A] p-3 z-30 space-y-1">
                <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-[#E5E5E5] dark:border-[#22365A] text-[11px] font-bold text-gray-500">
                  <span>Columns Visibility</span>
                  <button
                    onClick={() => {
                      const allVisible = Object.keys(visibleColumns).reduce(
                        (acc, k) => ({ ...acc, [k]: true }),
                        {} as typeof visibleColumns
                      );
                      setVisibleColumns(allVisible);
                    }}
                    className="text-[#008069] hover:underline text-[10px]"
                  >
                    Show All
                  </button>
                </div>
                {[
                  { key: "name", label: "Template Name" },
                  { key: "status", label: "Status" },
                  { key: "category", label: "Category" },
                  { key: "subCategory", label: "Sub Category" },
                  { key: "languages", label: "Language(s)" },
                  { key: "createdBy", label: "Created By" },
                  { key: "updatedBy", label: "Updated By" },
                  { key: "updatedAt", label: "Updated At" },
                  { key: "inboxVisibility", label: "Inbox Visibility" },
                  { key: "createdAt", label: "Created At" },
                  { key: "metaSyncedOn", label: "Meta Synced On" },
                  { key: "actions", label: "Actions" },
                ].map((col) => (
                  <label
                    key={col.key}
                    className="flex items-center gap-2 px-1.5 py-1 rounded-[2px] hover:bg-gray-50 dark:hover:bg-gray-800 text-xs text-gray-700 dark:text-gray-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={visibleColumns[col.key as keyof typeof visibleColumns]}
                      onChange={() => toggleColumn(col.key as keyof typeof visibleColumns)}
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

      {/* Templates DataTable */}
      <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F3F3F3] dark:bg-[#13243F] border-b border-[#E5E5E5] dark:border-[#22365A] text-[#444444] dark:text-[#ACB9C8] font-semibold h-8 select-none">
                {visibleColumns.name && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Template Name <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.status && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Status <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.category && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Category <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.subCategory && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Sub Category <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.languages && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Language(s) <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.createdBy && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Created By <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.updatedBy && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Updated By <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.updatedAt && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Updated At <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.inboxVisibility && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Inbox Visibility
                  </th>
                )}
                {visibleColumns.createdAt && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Created At <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.metaSyncedOn && (
                  <th className="py-2 px-3 font-semibold whitespace-nowrap">
                    Meta Synced On <span className="text-[10px] text-gray-400">⇅</span>
                  </th>
                )}
                {visibleColumns.actions && (
                  <th className="py-2 px-3 font-semibold text-center whitespace-nowrap">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E5] dark:divide-[#22365A]">
              {loading ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-gray-500">
                    Loading WhatsApp templates...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-red-600 space-y-2">
                    <p>{error}</p>
                    <button
                      type="button"
                      onClick={loadTemplates}
                      className="px-3 py-1 rounded bg-[#008069] text-white text-xs font-semibold"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-gray-500">
                    No WhatsApp templates found.
                  </td>
                </tr>
              ) : (
              filtered.map((tpl) => (
                <tr
                  key={tpl.id}
                  className="hover:bg-[#F3F3F3]/60 dark:hover:bg-[#13243F]/30 transition-colors h-8"
                >
                  {visibleColumns.name && (
                    <td className="py-2 px-3 font-semibold text-[#181818] dark:text-white whitespace-nowrap">
                      <Link
                        href={`/whatsapp/templates/${tpl.id}`}
                        className="text-[#0B5CAB] dark:text-[#75B5FF] hover:underline"
                      >
                        {tpl.name}
                      </Link>
                    </td>
                  )}

                  {visibleColumns.status && (
                    <td className="py-2 px-3 whitespace-nowrap">
                      {tpl.status === "META_APPROVED" || tpl.status === "APPROVED" ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[11px] text-[#1F6E3B] dark:text-[#A4E7BD]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#008069]" />
                          <span>{tpl.status}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[11px] text-[#C5221F] dark:text-rose-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          <span>{tpl.status}</span>
                        </span>
                      )}
                    </td>
                  )}

                  {visibleColumns.category && (
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                        {tpl.category}
                      </span>
                    </td>
                  )}

                  {visibleColumns.subCategory && (
                    <td className="py-2 px-3 text-gray-400 font-mono text-[11px] whitespace-nowrap">
                      —
                    </td>
                  )}

                  {visibleColumns.languages && (
                    <td className="py-2 px-3 font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                      {tpl.language || "en_US"}
                    </td>
                  )}

                  {visibleColumns.createdBy && (
                    <td className="py-2 px-3 text-gray-700 dark:text-gray-200 whitespace-nowrap">
                      —
                    </td>
                  )}

                  {visibleColumns.updatedBy && (
                    <td className="py-2 px-3 text-gray-700 dark:text-gray-200 whitespace-nowrap">
                      —
                    </td>
                  )}

                  {visibleColumns.updatedAt && (
                    <td className="py-2 px-3 font-mono text-gray-500 text-[11px] whitespace-nowrap">
                      {tpl.updatedAt ? new Date(tpl.updatedAt).toLocaleString() : "—"}
                    </td>
                  )}

                  {visibleColumns.inboxVisibility && (
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="text-[11px] text-gray-400">—</span>
                    </td>
                  )}

                  {visibleColumns.createdAt && (
                    <td className="py-2 px-3 font-mono text-gray-500 text-[11px] whitespace-nowrap">
                      {tpl.createdAt ? new Date(tpl.createdAt).toLocaleString() : "—"}
                    </td>
                  )}

                  {visibleColumns.metaSyncedOn && (
                    <td className="py-2 px-3 font-mono text-gray-500 text-[11px] whitespace-nowrap">
                      —
                    </td>
                  )}

                  {visibleColumns.actions && (
                    <td className="py-2 px-3 text-center whitespace-nowrap">
                      <Link
                        href={`/whatsapp/templates/${tpl.id}`}
                        className="text-xs font-semibold text-[#008069] hover:underline"
                      >
                        Edit
                      </Link>
                    </td>
                  )}
                </tr>
              )))}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-3 border-t border-[#E5E5E5] dark:border-[#22365A] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <div>
            Showing 1 to {Math.min(filtered.length, rowsPerPage)} of {filtered.length} results
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span>Rows per page</span>
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="h-7 px-2 border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="flex items-center gap-1 font-mono">
              <span className="mr-2">Page 1 of 6</span>
              <button className="h-7 px-2 border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] hover:bg-gray-50 text-gray-400 cursor-not-allowed">
                Previous
              </button>
              {[1, 2, 3, 4, 5, 6].map((p) => (
                <button
                  key={p}
                  className={`w-7 h-7 rounded-[4px] flex items-center justify-center font-bold ${
                    p === 1
                      ? "bg-[#008069] text-white"
                      : "border border-[#E5E5E5] dark:border-[#22365A] hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200"
                  }`}
                >
                  {p}
                </button>
              ))}
              <button className="h-7 px-2 border border-[#E5E5E5] dark:border-[#22365A] rounded-[4px] hover:bg-gray-50 text-gray-700 dark:text-gray-200">
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Create Template Quick Modal (Screenshots 17_34_16.png & 17_40_30.png) */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(29,45,62,0.45)] dark:bg-black/70 backdrop-blur-2xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] shadow-2xl border border-[#E5E5E5] dark:border-[#22365A] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5] dark:border-[#22365A]">
              <h3 className="text-base font-bold text-[#181818] dark:text-white">
                Create New Template
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-7 h-7 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] text-gray-500 hover:text-gray-800 dark:hover:text-white flex items-center justify-center hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleProceedToCreate} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Template Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. spring_festive_offer"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-none focus:border-[#008069] font-mono"
                  required
                />
                <span className="text-[10px] text-gray-400 mt-0.5 block">
                  Lowercase alphanumeric and underscores only.
                </span>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Category *
                </label>
                <select
                  value={newTemplateCategory}
                  onChange={(e) => setNewTemplateCategory(e.target.value)}
                  className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-none focus:border-[#008069]"
                >
                  <option value="MARKETING">Marketing (Promotions, Offers, Re-engagement)</option>
                  <option value="UTILITY">Utility (Account Updates, Receipts, Alerts)</option>
                  <option value="AUTHENTICATION">Authentication (OTP Verification Codes)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Language *
                </label>
                <select
                  value={newTemplateLanguage}
                  onChange={(e) => setNewTemplateLanguage(e.target.value)}
                  className="w-full h-8 px-2 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#13243F] text-gray-800 dark:text-gray-100 focus:outline-none focus:border-[#008069]"
                >
                  <option value="English">English (en_US)</option>
                  <option value="Hindi">Hindi (hi)</option>
                  <option value="Spanish">Spanish (es)</option>
                </select>
              </div>

              <div className="pt-3 border-t border-[#E5E5E5] dark:border-[#22365A] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  Continue to Builder →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
