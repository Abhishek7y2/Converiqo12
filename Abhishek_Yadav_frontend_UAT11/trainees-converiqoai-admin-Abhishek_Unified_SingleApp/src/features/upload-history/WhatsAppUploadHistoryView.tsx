"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Download, CheckCircle2, XCircle, FileSpreadsheet, Eye } from "lucide-react";
import { whatsappService } from "@/services/whatsapp/whatsappService";

export const WhatsAppUploadHistoryView: React.FC = () => {
  const [page, setPage] = useState(1);
  const [uploadBatches, setUploadBatches] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    whatsappService
      .listCampaigns({ limit: 50 })
      .then((res) => {
        if (!mounted || !Array.isArray(res?.items)) return;
        setUploadBatches(
          res.items.map((c: any) => ({
            id: c.id,
            fileName: `${c.name}.csv`,
            audience: c.template?.category || "Campaign",
            uploadedBy: "Workspace",
            createdAt: c.createdAt ? new Date(c.createdAt).toLocaleString() : "—",
            updatedAt: c.updatedAt ? new Date(c.updatedAt).toLocaleString() : "—",
            noOfContacts: Number(c.totalRecipients || 0),
            successful: Number(c.sentCount || 0),
            failed: Number(c.failedCount || 0),
            status: c.status || "DRAFT",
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
      {/* Top Header / Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Link
          href="/whatsapp/audience"
          className="flex items-center gap-1 font-semibold text-gray-700 dark:text-gray-200 hover:text-[#008069] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Audiences</span>
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#071A3B] dark:text-white tracking-tight">
            Audience Upload History
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Audit log of contact spreadsheet batch ingests and validations.
          </p>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white dark:bg-[#071A3B] rounded-[4px] border border-gray-200 dark:border-gray-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50/70 dark:bg-gray-800/40 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-semibold h-9">
                <th className="px-3.5">Uploaded File Name</th>
                <th className="px-3.5">Audience</th>
                <th className="px-3.5">Uploaded By</th>
                <th className="px-3.5">Created At</th>
                <th className="px-3.5">Updated At</th>
                <th className="px-3.5">No. of Contacts</th>
                <th className="px-3.5">Successful</th>
                <th className="px-3.5">Failed</th>
                <th className="px-3.5">Status</th>
                <th className="px-3.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {uploadBatches.map((b) => (
                <tr
                  key={b.id}
                  className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors h-8"
                >
                  <td className="px-3.5 font-medium text-gray-900 dark:text-white">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#008069] shrink-0" />
                      <span className="font-semibold">{b.fileName}</span>
                    </div>
                  </td>

                  <td className="px-3.5">
                    <Link
                      href="/whatsapp/audience"
                      className="text-[#071A3B] dark:text-[#75B5FF] hover:text-[#008069] hover:underline font-semibold"
                    >
                      {b.audience}
                    </Link>
                  </td>

                  <td className="px-3.5 text-gray-700 dark:text-gray-300">
                    {b.uploadedBy}
                  </td>

                  <td className="px-3.5 font-mono text-[11px] text-gray-500">
                    {b.createdAt}
                  </td>

                  <td className="px-3.5 font-mono text-[11px] text-gray-400">
                    {b.updatedAt}
                  </td>

                  <td className="px-3.5 font-semibold text-gray-800 dark:text-gray-200">
                    {b.noOfContacts.toLocaleString()}
                  </td>

                  <td className="px-3.5">
                    <div className="flex items-center gap-1.5 text-[#008069] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{b.successful.toLocaleString()}</span>
                    </div>
                  </td>

                  <td className="px-3.5">
                    <div className="flex items-center gap-1.5 text-rose-500 font-semibold">
                      {b.failed > 0 ? (
                        <>
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{b.failed}</span>
                        </>
                      ) : (
                        <span className="text-gray-400 font-normal">0</span>
                      )}
                    </div>
                  </td>

                  <td className="px-3.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#E7F7EF] text-[#008069] dark:bg-[#008069]/20 dark:text-emerald-300 font-semibold text-[10px] border border-[#A7F3D0]">
                      {b.status}
                    </span>
                  </td>

                  <td className="px-3.5 text-center">
                    <button
                      onClick={() => alert(`Downloading file/log for ${b.fileName}`)}
                      title="Download file"
                      className="p-1 rounded-[4px] text-gray-500 hover:text-[#008069] hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors inline-flex items-center justify-center"
                    >
                      <Download className="w-3.5 h-3.5" />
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
            <span>Showing 1 to {uploadBatches.length} of {uploadBatches.length} results</span>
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
