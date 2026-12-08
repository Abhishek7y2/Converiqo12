"use client";

import React, { useState, useEffect } from "react";
import { apiClient } from "@/services/api/api-client";
import {
  Search,
  ArrowUpDown,
  User,
  Calendar,
  X,
  Plus,
  Eye,
  MoreVertical,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface ReportItem {
  id: string;
  name: string;
  primaryEntity: "Lead" | "Deals" | "Contact" | "Organization";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("converiqo_reports");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/config/saved_reports")
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) {
          setReports(res.data.data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newReportName, setNewReportName] = useState("");
  const [newEntity, setNewEntity] = useState<"Lead" | "Deals" | "Contact" | "Organization">("Lead");

  const handleCreateReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReportName.trim()) return;

    const nowStr = new Date().toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    let creator = "Admin";
    try {
      const rawUser = localStorage.getItem("user");
      if (rawUser) {
        const u = JSON.parse(rawUser);
        creator = u.full_name || `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email || "Admin";
      }
    } catch {}

    const newReport: ReportItem = {
      id: String(Date.now()).slice(-6),
      name: newReportName.trim(),
      primaryEntity: newEntity,
      createdBy: creator,
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    const next = [newReport, ...reports];
    setReports(next);
    try {
      localStorage.setItem("converiqo_reports", JSON.stringify(next));
    } catch {}
    void apiClient.put("/api/v1/admin/config/saved_reports", { data: next }).catch(() => {});
    setNewReportName("");
    setIsModalOpen(false);
  };

  const filteredReports = reports.filter((r) =>
    r.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 flex-1 flex flex-col">
        {/* Top Filter & Action Bar */}
        <div className="flex flex-col gap-4 mb-5">
          {/* Row 1: Search & Sort */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center border border-[#137BFF] rounded-md bg-white px-3 py-1.5 w-72 shadow-sm">
              <span className="text-gray-500 text-[13px] mr-2">Name</span>
              <input
                type="text"
                placeholder="Search by Name"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-[13px] outline-none text-gray-800 placeholder:text-gray-400 bg-transparent"
              />
            </div>

            <button className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-md text-[13px] text-gray-700 hover:bg-gray-50 shadow-sm transition">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>Sort By</span>
            </button>
          </div>

          {/* Row 2: Filter Chips & Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-md text-[13px] text-gray-700 shadow-sm">
                <User className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Created By</span>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded-md text-[13px] text-gray-700 shadow-sm">
                <Calendar className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Date Filters</span>
              </div>

              <button
                onClick={() => setSearchTerm("")}
                className="flex items-center gap-1 px-3 py-1.5 bg-[#E57373] hover:bg-[#d9534f] text-white rounded-md text-[13px] font-medium shadow-sm transition"
              >
                <span>Clear</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* Columns Toggle Widget */}
              <div className="flex items-center border border-gray-200 rounded-md overflow-hidden bg-white shadow-sm">
                <button className="p-1.5 hover:bg-gray-50 border-r border-gray-200 text-gray-600">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
                <button className="p-1.5 hover:bg-gray-50 text-gray-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Create Report Button */}
              <button
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-md text-[13px] font-medium shadow-sm transition"
              >
                <span>Create New Report</span>
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Reports Table */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm flex-1 flex flex-col overflow-hidden">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-gray-200 bg-[#F8FAFD] text-gray-700 font-semibold text-[12px]">
                  <th className="py-3 px-6">Report ID</th>
                  <th className="py-3 px-6">Report Name</th>
                  <th className="py-3 px-6">Primary Entity</th>
                  <th className="py-3 px-6">Created By</th>
                  <th className="py-3 px-6">Created At</th>
                  <th className="py-3 px-6">Updated At</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredReports.map((r, index) => (
                  <tr
                    key={r.id}
                    className={`hover:bg-[#F0F7FF] transition-colors ${
                      index % 2 === 1 ? "bg-[#F9FBFF]" : "bg-white"
                    }`}
                  >
                    <td className="py-3.5 px-6 font-medium text-gray-700">
                      {r.id}
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-gray-400" />
                        <span className="text-[#137BFF] font-medium hover:underline cursor-pointer">
                          {r.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {r.primaryEntity}
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {r.createdBy}
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {r.createdAt}
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {r.updatedAt}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button className="p-1 text-gray-400 hover:text-gray-700 rounded transition">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer & Pagination */}
          <div className="flex flex-wrap items-center justify-between px-6 py-3.5 border-t border-gray-200 bg-white text-[13px] text-gray-600">
            <div className="flex items-center gap-2">
              <span>Items per page</span>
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

            <div className="flex items-center gap-4">
              <span>Count: 32</span>
              <div className="flex items-center gap-1">
                <button
                  disabled={page === 1}
                  onClick={() => setPage(1)}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage(1)}
                  className={`w-7 h-7 rounded-full text-xs font-medium flex items-center justify-center ${
                    page === 1
                      ? "bg-[#137BFF] text-white"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  1
                </button>
                <button
                  onClick={() => setPage(2)}
                  className={`w-7 h-7 rounded-full text-xs font-medium flex items-center justify-center ${
                    page === 2
                      ? "bg-[#137BFF] text-white"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  2
                </button>
                <button
                  disabled={page === 2}
                  onClick={() => setPage(2)}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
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

      {/* Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[480px] overflow-hidden border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800 text-[16px]">
                Create New Report
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateReport} className="p-6 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Report Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lead Status Report"
                  value={newReportName}
                  onChange={(e) => setNewReportName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Primary Entity
                </label>
                <select
                  value={newEntity}
                  onChange={(e) =>
                    setNewEntity(
                      e.target.value as "Lead" | "Deals" | "Contact" | "Organization"
                    )
                  }
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                >
                  <option value="Lead">Lead</option>
                  <option value="Deals">Deals</option>
                  <option value="Contact">Contact</option>
                  <option value="Organization">Organization</option>
                </select>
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
                  Create Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
