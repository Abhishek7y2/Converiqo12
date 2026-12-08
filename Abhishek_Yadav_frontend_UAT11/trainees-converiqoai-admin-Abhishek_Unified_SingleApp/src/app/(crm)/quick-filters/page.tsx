"use client";

import React, { useState, useMemo, useEffect } from "react";
import { apiClient } from "@/services/api/api-client";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  MoreVertical,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  Users,
  Bell,
  FolderOpen,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";

export interface QuickFilterRow {
  sNo: string;
  name: string;
  filtersApplied: string;
  columns: number;
  createdOn: string;
  status: boolean;
}

export default function QuickFiltersPage() {
  const [filters, setFilters] = useState<QuickFilterRow[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("converiqo_quick_filters");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/config/quick_filters")
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setFilters(res.data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [searchName, setSearchName] = useState("");
  const [activeMenuIndex, setActiveMenuIndex] = useState<number | null>(null);

  const filteredData = useMemo(() => {
    if (!searchName.trim()) return filters;
    return filters.filter((f) =>
      f.name.toLowerCase().includes(searchName.toLowerCase())
    );
  }, [filters, searchName]);

  const toggleStatus = (index: number) => {
    setFilters((prev) => {
      const next = prev.map((f, i) => (i === index ? { ...f, status: !f.status } : f));
      try {
        localStorage.setItem("converiqo_quick_filters", JSON.stringify(next));
      } catch {}
      void apiClient.put("/api/v1/admin/config/quick_filters", { data: next }).catch(() => {});
      return next;
    });
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-3 pb-12">
      {/* Top Universal CRM Ribbon */}
      <CrmSectionTabs activeTab="Quick Filters" />

      {/* Top Header Bar matching Screenshot 18_57_21 */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] px-4 py-2 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold tracking-tight text-[#071A3B] dark:text-white">
            Quick Filters
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#137BFF] font-medium border border-blue-200 dark:border-blue-900">
            Saved Search Presets
          </span>
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-2.5">
          {/* Active status pill */}
          <div className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center gap-1.5 text-xs font-medium text-gray-700 dark:text-gray-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Active</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </div>

          {/* Enterprise Inbound pill */}
          <div className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center gap-1.5 text-xs font-medium text-gray-700 dark:text-gray-300">
            <Users className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>Enterprise Inbound</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </div>

          {/* Bell with notification */}
          <div className="relative w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300">
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#E11D48] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
              1
            </span>
          </div>

          {/* Career Counse... dropdown */}
          <div className="h-8 px-3 rounded-[6px] bg-white dark:bg-[#13243F] border border-[#cbd5e1] dark:border-[#22365A] flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-200 shadow-2xs cursor-pointer hover:border-blue-400">
            <FolderOpen className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>Career Counse...</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </div>
        </div>
      </div>

      {/* Filter and View Action Header matching Screenshot 18_57_21 */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-full max-w-[420px]">
          {/* Name Dropdown */}
          <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer shadow-2xs">
            <span>Name</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </div>

          {/* Search by Name... */}
          <div className="flex items-center h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] w-full bg-white dark:bg-[#13243F] shadow-2xs text-xs">
            <Search className="w-3.5 h-3.5 text-gray-400 mr-2 shrink-0" />
            <input
              type="text"
              placeholder="Search by Name..."
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
              className="w-full bg-transparent text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:outline-none"
            />
          </div>
        </div>

        {/* View Button */}
        <button
          type="button"
          className="h-9 px-3.5 rounded-[6px] border border-[#cbd5e1] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-2 hover:bg-gray-50 shadow-2xs"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
          <span>View</span>
        </button>
      </div>

      {/* Table Card matching Screenshot 18_57_21 */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-700 dark:text-gray-300 border-collapse">
            <thead className="bg-[#f8fafc] dark:bg-[#13243F]/60 text-gray-500 dark:text-gray-400 uppercase text-[11px] font-semibold tracking-wider border-b border-[#e2e8f0] dark:border-[#22365A]">
              <tr>
                <th className="py-3 px-4 w-16">S.NO.</th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>QUICK FILTER NAME</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-center">FILTERS APPLIED</th>
                <th className="py-3 px-4 text-center">COLUMNS</th>
                <th className="py-3 px-4 text-center">
                  <div className="flex items-center justify-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>CREATED ON</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-center">STATUS</th>
                <th className="py-3 px-4 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] dark:divide-[#22365A]">
              {filteredData.map((filter, index) => (
                <tr
                  key={filter.sNo}
                  className="hover:bg-gray-50/70 dark:hover:bg-[#13243F]/40 transition-colors"
                >
                  <td className="py-3 px-4 text-gray-600 dark:text-gray-400 font-medium">
                    {filter.sNo}
                  </td>
                  <td className="py-3 px-4 font-semibold text-gray-900 dark:text-white">
                    {filter.name}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="text-[#137BFF] underline cursor-pointer font-medium hover:text-blue-700">
                      {filter.filtersApplied}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-medium text-gray-700 dark:text-gray-300">
                    {filter.columns}
                  </td>
                  <td className="py-3 px-4 text-center text-gray-600 dark:text-gray-400">
                    {filter.createdOn}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleStatus(index)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          filter.status ? "bg-[#137BFF]" : "bg-gray-300 dark:bg-gray-600"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            filter.status ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                      <span
                        className={`text-xs font-semibold ${
                          filter.status ? "text-emerald-500" : "text-red-500"
                        }`}
                      >
                        {filter.status ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center relative">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMenuIndex(activeMenuIndex === index ? null : index)
                      }
                      className="p-1 rounded text-[#137BFF] hover:bg-blue-50 dark:hover:bg-gray-800"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {activeMenuIndex === index && (
                      <div className="absolute right-4 top-10 w-32 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[6px] shadow-lg py-1 z-20 text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveMenuIndex(null)}
                          className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                        >
                          Apply Preset
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveMenuIndex(null)}
                          className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                        >
                          Edit Filter
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFilters(filters.filter((_, i) => i !== index));
                            setActiveMenuIndex(null);
                          }}
                          className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-600 font-medium"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination matching Screenshot 18_57_21 */}
        <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <div>Count: {filteredData.length}</div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span>Rows per page</span>
              <div className="border border-[#e2e8f0] dark:border-[#22365A] rounded px-2 py-1 flex items-center gap-1 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300">
                <span>20</span>
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </div>
            </div>

            <div>Page 1 of 1</div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="p-1 rounded text-gray-400 hover:text-gray-600 disabled:opacity-50"
                disabled
              >
                <ChevronsRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Maglo Global Footer */}
      <footer className="pt-6 pb-2 text-xs text-gray-500 text-left border-t border-gray-100 dark:border-gray-800">
        <div>
          © 2026{" "}
          <span className="text-[#137BFF] font-medium">
            Converiqo. Powered by ORBIT Enterprise Technologies.
          </span>
        </div>
        <div>All Rights Reserved</div>
      </footer>
    </div>
  );
}
