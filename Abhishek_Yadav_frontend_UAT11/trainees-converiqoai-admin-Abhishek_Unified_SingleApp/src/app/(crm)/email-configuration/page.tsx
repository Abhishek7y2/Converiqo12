"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Eye,
  SlidersHorizontal,
  Plus,
  ChevronDown,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ArrowUpDown,
} from "lucide-react";
import { EmailTemplateRecord } from "./data/templatesData";
import { apiClient } from "@/services/api/api-client";

export default function EmailConfigurationPage() {
  const [templates, setTemplates] = useState<EmailTemplateRecord[]>([]);

  React.useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/config/email_templates")
      .then((res) => {
        const raw = res.data?.data;
        const list = Array.isArray(raw) ? raw : Array.isArray(raw?.templates) ? raw.templates : null;
        if (mounted && list) setTemplates(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<keyof EmailTemplateRecord>("name");
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (field: keyof EmailTemplateRecord) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const sortedTemplates = useMemo(() => {
    return [...templates].sort((a, b) => {
      const valA = a[sortField] || "";
      const valB = b[sortField] || "";
      if (typeof valA === "string" && typeof valB === "string") {
        return sortAsc
          ? valA.localeCompare(valB)
          : valB.localeCompare(valA);
      }
      return 0;
    });
  }, [templates, sortField, sortAsc]);

  return (
    <div className="w-full min-w-0 space-y-4 pb-12 animate-in fade-in">
      {/* Top Action Buttons matching Screenshot 4 */}
      <div className="flex items-center justify-end gap-3 pt-1">
        {/* View Toggle */}
        <button
          type="button"
          className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 hover:bg-gray-50 font-medium text-xs inline-flex items-center gap-1.5 shadow-2xs transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
          <span>View</span>
        </button>

        {/* Create New + */}
        <Link
          href="/create-email-template"
          className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0f6de3] text-white font-semibold text-xs inline-flex items-center gap-1 shadow-2xs transition-colors"
        >
          <span>Create New</span>
          <Plus className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Main Table Container */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0E1C33] text-gray-600 dark:text-gray-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 w-10 text-center"></th>
                <th
                  onClick={() => handleSort("name")}
                  className="py-3 px-4 cursor-pointer select-none hover:text-[#137BFF]"
                >
                  <div className="flex items-center gap-1">
                    <span>TEMPLATE NAME</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("subject")}
                  className="py-3 px-4 cursor-pointer select-none hover:text-[#137BFF]"
                >
                  <div className="flex items-center gap-1">
                    <span>SUBJECT</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("serviceBoards")}
                  className="py-3 px-4 text-center cursor-pointer select-none hover:text-[#137BFF]"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>SERVICE BOARDS</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("createdAt")}
                  className="py-3 px-4 cursor-pointer select-none hover:text-[#137BFF]"
                >
                  <div className="flex items-center gap-1">
                    <span>CREATED AT</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("createdBy")}
                  className="py-3 px-4 cursor-pointer select-none hover:text-[#137BFF]"
                >
                  <div className="flex items-center gap-1">
                    <span>CREATED BY</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("recipient")}
                  className="py-3 px-4 cursor-pointer select-none hover:text-[#137BFF]"
                >
                  <div className="flex items-center gap-1">
                    <span>RECIPIENT</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("updatedAt")}
                  className="py-3 px-4 cursor-pointer select-none hover:text-[#137BFF]"
                >
                  <div className="flex items-center gap-1">
                    <span>UPDATED AT</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {sortedTemplates.map((tpl, index) => {
                const isEven = index % 2 === 1;
                return (
                  <tr
                    key={tpl.id}
                    className={`transition-colors h-12 ${
                      isEven
                        ? "bg-[#F9FBFF] dark:bg-[#102038]"
                        : "bg-white dark:bg-[#0E1C33]"
                    } hover:bg-[#F0F7FF] dark:hover:bg-[#13243F]`}
                  >
                    {/* View Eye Icon linking to Edit template */}
                    <td className="py-2.5 px-4 text-center">
                      <Link
                        href={`/create-email-template?id=${tpl.id}&mode=update`}
                        className="text-[#137BFF] hover:text-blue-700 inline-block"
                        title="View / Edit Template"
                      >
                        <Eye className="w-4 h-4 stroke-[2]" />
                      </Link>
                    </td>

                    {/* Template Name (clickable) */}
                    <td className="py-2.5 px-4 font-medium text-gray-900 dark:text-gray-100">
                      <Link
                        href={`/create-email-template?id=${tpl.id}&mode=update`}
                        className="hover:text-[#137BFF] hover:underline"
                      >
                        {tpl.name}
                      </Link>
                    </td>

                    {/* Subject */}
                    <td className="py-2.5 px-4 text-gray-700 dark:text-gray-300">
                      {tpl.subject}
                    </td>

                    {/* Service Boards (number link) */}
                    <td className="py-2.5 px-4 text-center">
                      <Link
                        href="/service-board-management"
                        className="text-[#137BFF] hover:underline font-medium"
                      >
                        {tpl.serviceBoards}
                      </Link>
                    </td>

                    {/* Created At */}
                    <td className="py-2.5 px-4 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                      {tpl.createdAt}
                    </td>

                    {/* Created By */}
                    <td className="py-2.5 px-4 text-gray-800 dark:text-gray-200">
                      {tpl.createdBy}
                    </td>

                    {/* Recipient */}
                    <td className="py-2.5 px-4 text-gray-700 dark:text-gray-300">
                      {tpl.recipient}
                    </td>

                    {/* Updated At */}
                    <td className="py-2.5 px-4 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                      {tpl.updatedAt}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Footer matching Screenshot 4 */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-gray-600 dark:text-gray-400">
        <div>Count: {templates.length}</div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span>Rows per page</span>
            <div className="relative">
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="h-7 px-2 border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#0E1C33] text-xs appearance-none pr-6 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-1.5 top-2 pointer-events-none" />
            </div>
          </div>

          <div>Page 1 of 1</div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled
              className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-300 disabled:opacity-40"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled
              className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-300 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled
              className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-300 disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled
              className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-300 disabled:opacity-40"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Footer Copyright matching Screenshot */}
      <div className="pt-6 text-center text-xs text-gray-400">
        © 2026{" "}
        <span className="text-[#137BFF] font-medium">
          Converiqo. Powered by ORBIT Enterprise Technologies.
        </span>{" "}
        All Rights Reserved
      </div>
    </div>
  );
}
