"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, Plus, Clock, Filter, MoreVertical, Trash2, Users } from "lucide-react";
import { whatsappService, type WhatsAppSuppressionItem } from "@/services/whatsapp/whatsappService";
import apiClient from "@/services/api/api-client";

interface AudienceRow {
  id: string;
  name: string;
  contactCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export const WhatsAppAudienceView: React.FC = () => {
  const [audiences, setAudiences] = useState<AudienceRow[]>([]);
  const [suppressions, setSuppressions] = useState<WhatsAppSuppressionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);

  const loadAudiencesAndSuppressions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [supRes, contactsRes] = await Promise.allSettled([
        whatsappService.listSuppressions(),
        apiClient.get("/api/v1/contacts", { params: { limit: 100 } }),
      ]);

      const supItems =
        supRes.status === "fulfilled" && Array.isArray(supRes.value?.items)
          ? supRes.value.items
          : [];
      setSuppressions(supItems);

      if (contactsRes.status === "fulfilled") {
        const raw = contactsRes.value.data;
        const contacts = Array.isArray(raw?.items)
          ? raw.items
          : Array.isArray(raw?.contacts)
          ? raw.contacts
          : [];
        const groups = new Map<string, { count: number; createdAt: string; updatedAt: string }>();
        contacts.forEach((c: any) => {
          const groupName = String(c.source || c.accountName || "All CRM Contacts").trim() || "All CRM Contacts";
          const existing = groups.get(groupName);
          const created = c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "—";
          const updated = c.updatedAt ? new Date(c.updatedAt).toLocaleDateString() : "—";
          if (existing) {
            existing.count += 1;
          } else {
            groups.set(groupName, { count: 1, createdAt: created, updatedAt: updated });
          }
        });

        const built: AudienceRow[] = Array.from(groups.entries()).map(([name, info], idx) => ({
          id: `aud-${idx + 1}`,
          name,
          contactCount: info.count,
          createdAt: info.createdAt,
          updatedAt: info.updatedAt,
          createdBy: "CRM Sync",
        }));

        if (supItems.length > 0) {
          built.push({
            id: "aud-suppressed",
            name: "Opt-Out / Suppressed Numbers",
            contactCount: supItems.length,
            createdAt: supItems[0]?.createdAt ? new Date(supItems[0].createdAt).toLocaleDateString() : "—",
            updatedAt: supItems[0]?.createdAt ? new Date(supItems[0].createdAt).toLocaleDateString() : "—",
            createdBy: "WhatsApp Compliance",
          });
        }
        setAudiences(built);
      } else {
        setError("Failed to load audience contacts from backend.");
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load audiences.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAudiencesAndSuppressions();
  }, [loadAudiencesAndSuppressions]);
  const [columnsVisibility, setColumnsVisibility] = useState<Record<string, boolean>>({
    audienceName: true,
    contactCount: true,
    createdAt: true,
    updatedAt: true,
    createdBy: true,
    actions: true,
  });

  const toggleColumn = (key: string) => {
    setColumnsVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filtered = audiences.filter((a) =>
    a.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Action Bar (Standard 32px height controls, 4px radius) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search by Audience Name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 rounded-[4px] text-gray-800 dark:text-gray-100 shadow-2xs focus:outline-none focus:border-[#008069]"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/whatsapp/audience/create"
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Audience</span>
          </Link>

          <Link
            href="/whatsapp/upload-history"
            className="h-8 px-3.5 bg-white dark:bg-[#071A3B] hover:bg-gray-50 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors"
          >
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span>View Upload History</span>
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
                  { key: "audienceName", label: "Audience Name" },
                  { key: "contactCount", label: "No. of Contacts" },
                  { key: "createdAt", label: "Created At" },
                  { key: "updatedAt", label: "Updated At" },
                  { key: "createdBy", label: "Created By" },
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

      {/* Audiences Table (32px row height, 4px radius) */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                {columnsVisibility.audienceName && <th className="px-3.5">Audience Name</th>}
                {columnsVisibility.contactCount && <th className="px-3.5">No. of Contacts</th>}
                {columnsVisibility.createdAt && <th className="px-3.5">Created At</th>}
                {columnsVisibility.updatedAt && <th className="px-3.5">Updated At</th>}
                {columnsVisibility.createdBy && <th className="px-3.5">Created By</th>}
                {columnsVisibility.actions && <th className="px-3.5 text-center">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3.5 py-8 text-center text-gray-400">
                    Loading audiences...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-3.5 py-6 text-center text-red-600">
                    {error}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3.5 py-8 text-center text-gray-400">
                    No audiences found.
                  </td>
                </tr>
              ) : (
              filtered.slice((page - 1) * rowsPerPage, page * rowsPerPage).map((aud) => (
                <tr
                  key={aud.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  {columnsVisibility.audienceName && (
                    <td className="px-3.5 font-semibold text-gray-900 dark:text-white">
                      <span className="hover:text-[#008069] hover:underline cursor-pointer transition-colors">
                        {aud.name}
                      </span>
                    </td>
                  )}

                  {columnsVisibility.contactCount && (
                    <td className="px-3.5 font-semibold text-gray-800 dark:text-gray-200">
                      {aud.contactCount.toLocaleString()}
                    </td>
                  )}

                  {columnsVisibility.createdAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-500">
                      {aud.createdAt}
                    </td>
                  )}

                  {columnsVisibility.updatedAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-400">
                      {aud.updatedAt}
                    </td>
                  )}

                  {columnsVisibility.createdBy && (
                    <td className="px-3.5 text-gray-700 dark:text-gray-300">
                      {aud.createdBy}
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
        {(() => {
          const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
          const safePage = Math.min(page, totalPages);
          const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * rowsPerPage + 1;
          const endIdx = Math.min(safePage * rowsPerPage, filtered.length);
          return (
            <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-3">
              <div className="flex items-center gap-4">
                <span>Showing {startIdx} to {endIdx} of {filtered.length} results</span>
                <div className="flex items-center gap-1.5">
                  <span>Rows per page</span>
                  <select
                    value={rowsPerPage}
                    onChange={(e) => {
                      setRowsPerPage(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-7 border border-gray-300 dark:border-gray-700 rounded-[4px] px-2 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
                  >
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span>Page {safePage} of {totalPages}</span>
                <div className="flex items-center gap-1">
                  <button
                    disabled={safePage <= 1}
                    onClick={() => setPage(Math.max(1, safePage - 1))}
                    className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                    className="h-7 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
