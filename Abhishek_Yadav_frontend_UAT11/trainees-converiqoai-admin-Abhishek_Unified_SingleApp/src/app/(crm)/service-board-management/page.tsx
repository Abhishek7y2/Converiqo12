"use client";

import React, { useEffect, useState } from "react";
import { apiClient } from "@/services/api/api-client";
import {
  Search,
  ChevronDown,
  SlidersHorizontal,
  Plus,
  Pencil,
  Copy,
  Check,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  X,
} from "lucide-react";

interface ServiceBoardItem {
  id: string;
  name: string;
  category?: string;
  createdDate: string;
  agents: number;
  channels?: number;
  boardKey: string;
}

export default function ServiceBoardManagementPage() {
  const [boards, setBoards] = useState<ServiceBoardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    apiClient
      .get("/api/v1/admin/config/service_boards")
      .then((res) => {
        if (!mounted) return;
        const list = res.data?.data ?? res.data?.value ?? [];
        setBoards(Array.isArray(list) ? list : []);
      })
      .catch((err: any) => {
        if (!mounted) return;
        setError(err?.response?.data?.message || err?.message || "Failed to load service boards");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");
  const [newCategory, setNewCategory] = useState("Education");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const handleCopy = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleAddBoard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardName.trim()) return;

    const newEntry: ServiceBoardItem = {
      id: String(Date.now()),
      name: newBoardName,
      category: newCategory || undefined,
      createdDate: new Date().toLocaleDateString("en-GB"),
      agents: 1,
      boardKey: crypto.randomUUID ? crypto.randomUUID() : `${Math.random().toString(36).substring(2)}-${Date.now()}`,
    };

    setBoards([newEntry, ...boards]);
    setNewBoardName("");
    setIsModalOpen(false);
  };

  const filteredBoards = boards.filter((b) =>
    b.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 flex-1 flex flex-col">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          {/* Search container */}
          <div className="flex items-center bg-white border border-[#D1D5DB] rounded-lg shadow-sm h-10 px-3 w-full max-w-[420px]">
            <div className="flex items-center gap-1 text-[13px] text-gray-700 font-medium pr-3 border-r border-gray-200 cursor-pointer">
              <span>Service boards</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
            </div>
            <div className="flex items-center flex-1 pl-3">
              <Search className="w-4 h-4 text-gray-400 mr-2 shrink-0" />
              <input
                type="text"
                placeholder="Search by Service boards..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-[13px] bg-transparent outline-none placeholder:text-gray-400 text-gray-800"
              />
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-gray-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]"></span>
              <span>46 Active</span>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-gray-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]"></span>
              <span>1 Inactive</span>
            </div>

            <button className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-[13px] font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition">
              <SlidersHorizontal className="w-4 h-4 text-gray-600" />
              <span>View</span>
            </button>

            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium shadow-sm transition"
            >
              <span>Add Service Board</span>
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm flex-1 flex flex-col overflow-hidden">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-gray-200 bg-white text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-6">SERVICE BOARD NAME</th>
                  <th className="py-3.5 px-6">CATEGORY</th>
                  <th className="py-3.5 px-6">CREATED DATE</th>
                  <th className="py-3.5 px-6 text-center">AGENTS</th>
                  <th className="py-3.5 px-6 text-center">QUEUES / CHANNELS</th>
                  <th className="py-3.5 px-6">SERVICE BOARD KEY</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredBoards.map((b, index) => (
                  <tr
                    key={b.id}
                    className={`hover:bg-[#F0F7FF] transition-colors ${
                      index % 2 === 1 ? "bg-[#F9FBFF]" : "bg-white"
                    }`}
                  >
                    <td className="py-3.5 px-6 font-medium text-gray-900">
                      <div className="flex items-center gap-2">
                        <span>{b.name}</span>
                        <button
                          className="text-gray-400 hover:text-[#137BFF] transition"
                          title="Edit Service Board"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {b.category || "-"}
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {b.createdDate}
                    </td>
                    <td className="py-3.5 px-6 text-center text-gray-800 font-medium">
                      {b.agents}
                    </td>
                    <td className="py-3.5 px-6 text-center text-gray-800 font-medium">
                      {b.channels ? b.channels : "-"}
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2 text-gray-700 font-mono text-[12px]">
                        <span>{b.boardKey}</span>
                        <button
                          onClick={() => handleCopy(b.boardKey)}
                          className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700 transition"
                          title="Copy Key"
                        >
                          {copiedKey === b.boardKey ? (
                            <Check className="w-3.5 h-3.5 text-green-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          <div className="flex flex-wrap items-center justify-between px-6 py-3.5 border-t border-gray-200 bg-white text-[13px] text-gray-600">
            <div>Count: 47</div>

            <div className="flex items-center gap-2">
              <span>Rows per page</span>
              <div className="relative">
                <select
                  value={rowsPerPage}
                  onChange={(e) => setRowsPerPage(Number(e.target.value))}
                  className="bg-white border border-gray-200 rounded px-2.5 py-1 text-[13px] text-gray-700 pr-7 appearance-none cursor-pointer outline-none focus:border-[#137BFF]"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-2 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span>Page {page} of 3</span>
              <div className="flex items-center gap-1">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(1)}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={page === 3}
                  onClick={() => setPage((p) => Math.min(p + 1, 3))}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  disabled={page === 3}
                  onClick={() => setPage(3)}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Watermark */}
        <div className="mt-8 text-center text-xs text-gray-400">
          © 2026 <span className="text-[#137BFF] font-medium">Converiqo. Powered by ORBIT Enterprise Technologies.</span> All Rights Reserved
        </div>
      </div>

      {/* Add Service Board Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[480px] overflow-hidden border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800 text-[16px]">
                Add Service Board
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddBoard} className="p-6 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Service Board Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter service board name"
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Category
                </label>
                <input
                  type="text"
                  placeholder="e.g. Education"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-[13px] text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#137BFF] text-white rounded-lg text-[13px] font-medium hover:bg-[#0f6de3]"
                >
                  Add Board
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
