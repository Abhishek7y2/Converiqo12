"use client";

import React, { useState, useMemo, useEffect } from "react";
import { apiClient } from "@/services/api/api-client";
import {
  Search,
  ChevronDown,
  SlidersHorizontal,
  MoreVertical,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Filter,
  X,
  Trash2,
  Edit2,
  Check,
} from "lucide-react";

export interface MViewItem {
  sNo: string;
  name: string;
  filtersApplied: number;
  createdOn: string;
  isActive: boolean;
}

export default function MViewsPage() {
  const [views, setViews] = useState<MViewItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("converiqo_mviews");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/config/saved_mviews")
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setViews(res.data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedView, setSelectedView] = useState<MViewItem | null>(null);

  const toggleStatus = (sNo: string) => {
    setViews((prev) => {
      const next = prev.map((v) => (v.sNo === sNo ? { ...v, isActive: !v.isActive } : v));
      try {
        localStorage.setItem("converiqo_mviews", JSON.stringify(next));
      } catch {}
      void apiClient.put("/api/v1/admin/config/saved_mviews", { data: next }).catch(() => {});
      return next;
    });
  };

  const filteredViews = useMemo(() => {
    return views.filter((v) =>
      v.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [views, searchQuery]);

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 flex-1 flex flex-col">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2 w-full max-w-md">
            <div className="relative">
              <select className="appearance-none border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-xs text-gray-700 outline-none pr-7">
                <option>Name</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-2 pointer-events-none" />
            </div>

            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search by Name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg outline-none bg-white focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <button className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white hover:bg-gray-50 transition shadow-sm">
              <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
              <span>View</span>
            </button>
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/60">
                  <th className="py-3 px-6 w-24">S.NO.</th>
                  <th className="py-3 px-6">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>VIEW NAME</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3 px-6 text-center">FILTERS APPLIED</th>
                  <th className="py-3 px-6">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>CREATED ON</span>
                      <span className="text-[10px] text-gray-400">⇅</span>
                    </div>
                  </th>
                  <th className="py-3 px-6 text-center">STATUS</th>
                  <th className="py-3 px-6 text-center">ACTIONS</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 text-xs text-gray-800">
                {filteredViews.map((item) => (
                  <tr
                    key={item.sNo}
                    className="hover:bg-blue-50/20 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium text-gray-700">
                      {item.sNo}
                    </td>
                    <td className="py-3.5 px-6 font-medium text-gray-900">
                      {item.name}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <button
                        onClick={() => setSelectedView(item)}
                        className="text-[#137BFF] hover:underline font-semibold"
                      >
                        {String(item.filtersApplied).padStart(2, "0")}
                      </button>
                    </td>
                    <td className="py-3.5 px-6 text-gray-600 text-xs">
                      {item.createdOn}
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleStatus(item.sNo)}
                          className={`relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                            item.isActive ? "bg-[#137BFF]" : "bg-gray-200"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out mt-0.25 ${
                              item.isActive ? "translate-x-4" : "translate-x-0.5"
                            }`}
                          />
                        </button>
                        <span
                          className={`text-xs font-medium ${
                            item.isActive ? "text-emerald-600" : "text-gray-400"
                          }`}
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-6 text-center">
                      <button className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4 text-xs text-gray-600">
            <div>Count: 25</div>

            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => setRowsPerPage(Number(e.target.value))}
                  className="border border-gray-200 rounded px-2 py-1 bg-white text-gray-700 outline-none"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <span>Page {currentPage} of 2</span>

              <div className="flex items-center gap-1 text-gray-400">
                <button
                  disabled
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  disabled
                  className="p-1 rounded hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage(2)}
                  className="p-1 rounded hover:bg-gray-100 text-gray-700"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage(2)}
                  className="p-1 rounded hover:bg-gray-100 text-gray-700"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Watermark Footer */}
        <div className="mt-8 text-center text-xs text-gray-400">
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>{" "}
          All Rights Reserved
        </div>
      </div>

      {/* Applied Filters Detail Modal */}
      {selectedView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-blue-50/50">
              <h3 className="text-sm font-semibold text-gray-800">
                Applied Filters — {selectedView.name}
              </h3>
              <button
                onClick={() => setSelectedView(null)}
                className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs hover:bg-blue-700"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2">
                <div className="font-semibold text-gray-700">Filter Criteria</div>
                <ul className="list-disc pl-4 space-y-1 text-gray-600">
                  <li>Lead Stage: High Priority</li>
                  <li>Created Range: Last 3 Months</li>
                  <li>Assignment: Active Sales Teams</li>
                </ul>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setSelectedView(null)}
                  className="px-4 py-2 bg-[#137BFF] text-white rounded-lg text-xs font-semibold hover:bg-blue-600"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
