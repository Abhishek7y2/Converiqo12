"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  SlidersHorizontal,
  CheckCircle2,
  XCircle,
  MoreVertical,
  ExternalLink,
  ChevronDown,
  X,
} from "lucide-react";
import apiClient from "@/services/api/api-client";
import { whatsappService } from "@/services/whatsapp/whatsappService";
import { MessageSquare } from "lucide-react";

interface CrmContactRow {
  id: string;
  name: string;
  phoneNumber: string;
  email: string;
  chatInitiated: boolean;
  assignee: string;
  source: string;
  updatedAt: string;
}

export const WhatsAppContactsView: React.FC = () => {
  const router = useRouter();
  const [contacts, setContacts] = useState<CrmContactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [searchField, setSearchField] = useState("Name");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get("/api/v1/contacts", {
        params: { page: currentPage, limit: rowsPerPage, search: searchQuery.trim() || undefined },
      });
      const rawItems = Array.isArray(data.items) ? data.items : Array.isArray(data.contacts) ? data.contacts : [];
      const mapped: CrmContactRow[] = rawItems.map((c: any) => ({
        id: c.id,
        name: c.name || "Unnamed Contact",
        phoneNumber: c.phone || c.phoneNumber || "—",
        email: c.email || "—",
        chatInitiated: Boolean(c.chatInitiated),
        assignee: c.accountName || c.role || "Unassigned",
        source: c.source || "CRM",
        updatedAt: c.updatedAt ? new Date(c.updatedAt).toLocaleString() : "—",
      }));
      setContacts(mapped);
      setTotalCount(data.pagination?.totalCount ?? mapped.length);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load contacts.");
      setContacts([]);
    } finally {
      setLoading(false);
    }
  }, [currentPage, rowsPerPage, searchQuery]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const [visibleColumns, setVisibleColumns] = useState({
    name: true,
    phoneNumber: true,
    email: true,
    chatInitiated: true,
    assignee: true,
    source: true,
    updatedAt: true,
  });

  const handleAddContact = async () => {
    if (!newContactName.trim() || !newContactPhone.trim()) {
      setError("Please provide both name and phone number.");
      return;
    }
    try {
      await apiClient.post("/api/v1/contacts", {
        name: newContactName.trim(),
        phone: newContactPhone.startsWith("+") ? newContactPhone.trim() : `+91${newContactPhone.trim()}`,
      });
      setShowAddModal(false);
      setNewContactName("");
      setNewContactPhone("");
      await loadContacts();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to create contact.");
    }
  };

  const handleStartWhatsAppChat = async (contact: CrmContactRow) => {
    if (!contact.phoneNumber || contact.phoneNumber === "—") {
      setError("Contact does not have a valid phone number.");
      return;
    }
    try {
      const res = await whatsappService.startConversation({
        customerPhone: contact.phoneNumber,
        customerName: contact.name,
        contactId: contact.id,
      });
      const convId = res?.conversation?.id;
      router.push(convId ? `/whatsapp/inbox?conversationId=${encodeURIComponent(convId)}` : "/whatsapp/inbox");
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to start WhatsApp conversation.");
    }
  };

  const filtered = contacts.filter((c) => {
    const q = searchQuery.toLowerCase();
    if (searchField === "Name") return c.name.toLowerCase().includes(q);
    if (searchField === "Phone Number") return c.phoneNumber.includes(q);
    if (searchField === "Assignee") return c.assignee.toLowerCase().includes(q);
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Filter and Search Bar (Standard 32px height, 4px radius) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Search with dropdown */}
        <div className="flex items-center flex-1 max-w-lg bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-300 dark:border-gray-700 shadow-2xs overflow-hidden h-8">
          <select
            value={searchField}
            onChange={(e) => setSearchField(e.target.value)}
            className="h-full px-3 text-xs font-semibold text-gray-700 dark:text-gray-200 bg-gray-50 dark:bg-gray-800 border-r border-gray-300 dark:border-gray-700 focus:outline-none"
          >
            <option>Name</option>
            <option>Phone Number</option>
            <option>Assignee</option>
          </select>
          <div className="relative flex-1 h-full">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder={`Search by ${searchField}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-full pl-8 pr-3 text-xs text-gray-800 dark:text-gray-100 bg-transparent focus:outline-none"
            />
          </div>
        </div>

        {/* Buttons (32px controls, 4px radius) */}
        <div className="flex items-center gap-2.5 relative">
          <button
            onClick={() => setShowAddModal(true)}
            className="h-8 px-3.5 bg-[#008069] hover:bg-[#075E54] text-white rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Contact</span>
          </button>

          <button
            onClick={() => setShowColumnsModal(!showColumnsModal)}
            className="h-8 px-3 bg-white dark:bg-[#071A3B] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-[4px] text-xs font-semibold shadow-2xs flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-400" />
            <span>Columns</span>
          </button>

          {/* Columns Visibility dropdown */}
          {showColumnsModal && (
            <div className="absolute right-0 top-10 w-52 bg-white dark:bg-[#071A3B] rounded-[4px] shadow-xl border border-gray-200 dark:border-gray-800 p-3 z-30 space-y-1 text-xs">
              <div className="font-semibold text-gray-800 dark:text-gray-200 pb-1.5 border-b border-gray-100 dark:border-gray-800">
                Columns Visibility
              </div>
              {Object.entries(visibleColumns).map(([col, isVisible]) => (
                <label
                  key={col}
                  className="flex items-center justify-between p-1.5 rounded-[4px] hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                >
                  <span className="capitalize">{col.replace(/([A-Z])/g, " $1")}</span>
                  <input
                    type="checkbox"
                    checked={isVisible}
                    onChange={(e) =>
                      setVisibleColumns({ ...visibleColumns, [col]: e.target.checked })
                    }
                    className="rounded-[2px] text-[#008069] focus:ring-[#008069]"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-3 rounded-[4px] bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Contacts Table Card (32px row height, 4px radius) */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                {visibleColumns.name && (
                  <th className="px-3.5 whitespace-nowrap">Name</th>
                )}
                {visibleColumns.phoneNumber && (
                  <th className="px-3.5 whitespace-nowrap">Phone Number</th>
                )}
                {visibleColumns.email && (
                  <th className="px-3.5 whitespace-nowrap">Email</th>
                )}
                {visibleColumns.chatInitiated && (
                  <th className="px-3.5 whitespace-nowrap">Chat Initiated</th>
                )}
                {visibleColumns.assignee && (
                  <th className="px-3.5 whitespace-nowrap">Assignee</th>
                )}
                {visibleColumns.source && (
                  <th className="px-3.5 whitespace-nowrap">Source</th>
                )}
                {visibleColumns.updatedAt && (
                  <th className="px-3.5 whitespace-nowrap">Updated At</th>
                )}
                <th className="px-3.5 whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-3.5 py-8 text-center text-gray-400">
                    Loading contacts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3.5 py-8 text-center text-gray-400">
                    No contacts found. Click &quot;Add Contact&quot; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                <tr
                  key={c.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  {visibleColumns.name && (
                    <td className="px-3.5 font-semibold text-gray-900 dark:text-white">
                      <Link
                        href={`/whatsapp/contacts/${c.id}`}
                        className="hover:text-[#008069] hover:underline transition-colors"
                      >
                        {c.name}
                      </Link>
                    </td>
                  )}

                  {visibleColumns.phoneNumber && (
                    <td className="px-3.5 font-mono text-gray-700 dark:text-gray-300">
                      {c.phoneNumber}
                    </td>
                  )}

                  {visibleColumns.email && (
                    <td className="px-3.5 text-gray-400">{c.email}</td>
                  )}

                  {visibleColumns.chatInitiated && (
                    <td className="px-3.5">
                      {c.chatInitiated ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#E7F7EF] text-[#008069] font-semibold border border-[#A7F3D0] text-[10px]">
                          Yes
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium text-[10px]">
                          No
                        </span>
                      )}
                    </td>
                  )}

                  {visibleColumns.assignee && (
                    <td className="px-3.5 font-medium text-gray-800 dark:text-gray-200">
                      {c.assignee}
                    </td>
                  )}

                  {visibleColumns.source && (
                    <td className="px-3.5 text-gray-600 dark:text-gray-400 capitalize">
                      {c.source}
                    </td>
                  )}

                  {visibleColumns.updatedAt && (
                    <td className="px-3.5 font-mono text-[11px] text-gray-500">
                      {c.updatedAt}
                    </td>
                  )}

                  <td className="px-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleStartWhatsAppChat(c)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#E7F7EF] hover:bg-[#008069] text-[#008069] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                      title="Open in WhatsApp Inbox"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>Chat</span>
                    </button>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
          <div>Showing {filtered.length} of {totalCount} results</div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span>Rows per page</span>
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="h-7 border border-gray-300 dark:border-gray-700 rounded-[4px] px-2 bg-white dark:bg-gray-800 font-semibold"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div>Page {currentPage} of {totalPages}</div>

            <div className="flex items-center gap-1">
              <button className="h-7 px-2 rounded-[4px] text-gray-500 hover:text-gray-800">Previous</button>
              <button className="w-7 h-7 rounded-[4px] bg-[#008069] text-white font-semibold flex items-center justify-center shadow-2xs">
                1
              </button>
              {[2, 3, 4, 5].map((p) => (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className="w-7 h-7 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-center"
                >
                  {p}
                </button>
              ))}
              <span className="px-1 text-gray-400">...</span>
              <button
                onClick={() => setCurrentPage(1075)}
                className="h-7 px-2 rounded-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-center"
              >
                1075
              </button>
              <button className="h-7 px-2 rounded-[4px] text-gray-500 hover:text-gray-800">Next</button>
            </div>
          </div>
        </div>
      </div>

      {/* Add Contact Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#071A3B] rounded-[4px] p-6 max-w-md w-full shadow-2xl border border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
              <h3 className="font-semibold text-xs tracking-tight text-[#071A3B] dark:text-white">
                Add New Contact
              </h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded-[4px] text-gray-400 hover:text-gray-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 pt-4 mb-6">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Rahul Sharma"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Phone Number *
                </label>
                <input
                  type="text"
                  placeholder="+919876543210"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-gray-800 font-mono text-gray-800 dark:text-white focus:outline-none focus:border-[#008069]"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 h-8 text-xs font-semibold rounded-[4px] border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAddContact}
                className="flex-1 h-8 text-xs font-semibold rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white shadow-2xs transition-colors"
              >
                Save Contact
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
