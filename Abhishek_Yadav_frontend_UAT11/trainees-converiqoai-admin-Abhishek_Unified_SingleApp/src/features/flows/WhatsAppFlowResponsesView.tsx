"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Download, Eye, FileText, CheckCircle2 } from "lucide-react";
import { whatsappService } from "@/services/whatsapp/whatsappService";

export const WhatsAppFlowResponsesView: React.FC = () => {
  const [page, setPage] = useState(1);
  const [flowDownloads, setFlowDownloads] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    whatsappService
      .listFlows()
      .then((res) => {
        if (!mounted || !Array.isArray(res?.items)) return;
        setFlowDownloads(
          res.items.map((f: any) => ({
            id: f.id,
            downloadedDateTime: f.updatedAt ? new Date(f.updatedAt).toLocaleString() : "—",
            flowName: f.name,
            downloadedBy: "System",
            dateRange: f.status || "DRAFT",
            recordsCount: 0,
          }))
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/flows"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Flows</span>
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#071A3B] dark:text-white tracking-tight">
            Flow Response History
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Audit log of downloaded WhatsApp native interactive form submissions.
          </p>
        </div>
      </div>

      {/* Responses Table */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                <th className="px-3.5">Downloaded Date &amp; Time</th>
                <th className="px-3.5">Flow Name</th>
                <th className="px-3.5">Downloaded By</th>
                <th className="px-3.5">Date Range</th>
                <th className="px-3.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {flowDownloads.map((d) => (
                <tr
                  key={d.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  <td className="px-3.5 font-mono text-[11px] text-gray-600 dark:text-gray-300">
                    {d.downloadedDateTime}
                  </td>

                  <td className="px-3.5 font-semibold text-gray-900 dark:text-white">
                    {d.flowName}
                  </td>

                  <td className="px-3.5 text-gray-700 dark:text-gray-300">
                    {d.downloadedBy}
                  </td>

                  <td className="px-3.5 font-mono text-[11px] text-gray-500">
                    {d.dateRange}
                  </td>

                  <td className="px-3.5 text-center">
                    <button
                      onClick={() => alert(`Downloading CSV responses for ${d.flowName} (${d.recordsCount} submissions)`)}
                      className="text-xs font-semibold text-[#008069] hover:underline inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-3">
          <div className="flex items-center gap-4">
            <span>Showing 1 to {flowDownloads.length} of {flowDownloads.length} results</span>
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
