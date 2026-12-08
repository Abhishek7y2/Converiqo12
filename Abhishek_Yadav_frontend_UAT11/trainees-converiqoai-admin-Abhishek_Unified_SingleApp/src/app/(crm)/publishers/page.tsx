"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Copy,
  Check,
  MoreVertical,
  ChevronsLeft,
  ChevronsRight,
  ChevronRight,
  ArrowUpDown,
  FolderOpen,
  Plus,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";

export interface PublisherItem {
  id: string;
  publisher: string;
  userName: string;
  emailId: string;
  status: "Active" | "Onboarding Incompleted" | "Inactive";
  sourceKey: string;
  createdAt: string;
}

const INITIAL_PUBLISHERS: PublisherItem[] = [
  {
    id: "658",
    publisher: "Admistay Private Limited",
    userName: "Ashish Kumar",
    emailId: "ashish.kumar1@admistay.com",
    status: "Active",
    sourceKey: "d52a7530-00b9-4617-9c08-9f22913d6238",
    createdAt: "17/09/2026",
  },
  {
    id: "574",
    publisher: "Pavan Youtuber",
    userName: "Pavan Kumar",
    emailId: "pavan.kumar@makunaiglobal.ai",
    status: "Active",
    sourceKey: "72eacabb-5c62-4c0d-8165-f36f075cac67",
    createdAt: "12/09/2026",
  },
  {
    id: "573",
    publisher: "Vikas test Affinity Education",
    userName: "Vikas Kesar",
    emailId: "vikas.kesar@makunaiglobal.ai",
    status: "Active",
    sourceKey: "ff3e96ab-71f1-4357-8543-be70525e7860",
    createdAt: "12/09/2026",
  },
  {
    id: "556",
    publisher: "Cambridge Publisher",
    userName: "Shivam Sharma",
    emailId: "shivam.shaaarrma@example.com",
    status: "Onboarding Incompleted",
    sourceKey: "ad0941e9-5034-4620-ac5b-dbf887ac8980",
    createdAt: "08/09/2026",
  },
  {
    id: "551",
    publisher: "Digitalb LLP",
    userName: "Shivam",
    emailId: "shivam.m@digitalbuzz.co.in",
    status: "Active",
    sourceKey: "4e5704b6-3275-4c56-8e50-2783afc89099",
    createdAt: "06/09/2026",
  },
  {
    id: "253",
    publisher: "Meta Apps",
    userName: "John charles",
    emailId: "jhn23@gmail.com",
    status: "Active",
    sourceKey: "2dbbdcf4-982d-4a22-bf61-5404d3b74164",
    createdAt: "22/08/2026",
  },
  {
    id: "201",
    publisher: "Info Edge (India) Ltd - Shiksha",
    userName: "Shiksha India",
    emailId: "crm@shiksha.com",
    status: "Active",
    sourceKey: "c1d7902a-118a-4f5a-9f51-7c7bf2fd75aa",
    createdAt: "18/08/2026",
  },
  {
    id: "25",
    publisher: "Collegedunia",
    userName: "Collegedunia",
    emailId: "crm@collegedunia.com",
    status: "Active",
    sourceKey: "e7f0ca57-e9b3-43a1-b6d4-fe96ed9c15eb",
    createdAt: "04/08/2026",
  },
  {
    id: "24",
    publisher: "Facebook",
    userName: "Charles Hamilton",
    emailId: "charles@cambridge.co.uk",
    status: "Active",
    sourceKey: "911cbaed-a0a2-42e1-ba57-7d4d5cb3426b",
    createdAt: "01/08/2026",
  },
  {
    id: "20",
    publisher: "Vedantu Innovations Pvt Ltd",
    userName: "Vedantu Innovations",
    emailId: "sumedha.sonu@vedantu.com",
    status: "Active",
    sourceKey: "c6cb6741-eaa4-4a3b-961a-a55cab5c1594",
    createdAt: "28/07/2026",
  },
  {
    id: "18",
    publisher: "Motion Education",
    userName: "Motion Education",
    emailId: "ankit.lahoty@motioniitjee.com",
    status: "Active",
    sourceKey: "8f3bf804-1d61-4b87-b448-05484634238f",
    createdAt: "24/07/2026",
  },
  {
    id: "15",
    publisher: "Publisher company",
    userName: "publisher",
    emailId: "publishertest@gmail.com",
    status: "Active",
    sourceKey: "bf37dca2-a733-4d76-a677-2c488c4eb801",
    createdAt: "20/07/2026",
  },
];

export default function PublishersPage() {
  const [publishers, setPublishers] = useState<PublisherItem[]>([]);

  React.useEffect(() => {
    let mounted = true;
    import("@/services/api/api-client")
      .then(({ apiClient }) => apiClient.get("/api/v1/admin/config/publishers"))
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setPublishers(res.data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [searchPublisher, setSearchPublisher] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  const filteredPublishers = useMemo(() => {
    if (!searchPublisher.trim()) return publishers;
    return publishers.filter(
      (p) =>
        p.publisher.toLowerCase().includes(searchPublisher.toLowerCase()) ||
        p.userName.toLowerCase().includes(searchPublisher.toLowerCase()) ||
        p.emailId.toLowerCase().includes(searchPublisher.toLowerCase()) ||
        p.id.includes(searchPublisher)
    );
  }, [publishers, searchPublisher]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(text);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-3 pb-12">
      {/* Universal Ribbon Header */}
      <CrmSectionTabs activeTab="Settings" />

      {/* Top Header Row matching Screenshot 19_12_42 */}
      <div className="flex items-center justify-between">
        {/* < Back button */}
        <Link
          href="/publisherOnboarding"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#137BFF] hover:underline"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </Link>

        {/* Career Counse... Selector */}
        <div className="h-8 px-3 rounded-[6px] bg-white dark:bg-[#13243F] border border-[#cbd5e1] dark:border-[#22365A] flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-200 shadow-2xs cursor-pointer hover:border-blue-400">
          <FolderOpen className="w-3.5 h-3.5 text-[#137BFF]" />
          <span>Career Counse...</span>
          <ChevronDown className="w-3 h-3 text-gray-400" />
        </div>
      </div>

      {/* Filter Bar & Action Buttons matching Screenshot 19_12_42 */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-full max-w-[420px]">
          {/* Publisher Dropdown */}
          <div className="h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] bg-white dark:bg-[#13243F] flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer shadow-2xs">
            <span>Publisher</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </div>

          {/* Search by Publisher... */}
          <div className="flex items-center h-9 px-3 border border-[#cbd5e1] dark:border-[#22365A] rounded-[6px] w-full bg-white dark:bg-[#13243F] shadow-2xs text-xs">
            <Search className="w-3.5 h-3.5 text-gray-400 mr-2 shrink-0" />
            <input
              type="text"
              placeholder="Search by Publisher..."
              value={searchPublisher}
              onChange={(e) => setSearchPublisher(e.target.value)}
              className="w-full bg-transparent text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:outline-none"
            />
          </div>
        </div>

        {/* View and Onboarding Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            className="h-9 px-3.5 rounded-[6px] border border-[#cbd5e1] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-2 hover:bg-gray-50 shadow-2xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
            <span>View</span>
          </button>

          <Link
            href="/publisherOnboarding"
            className="h-9 px-4 rounded-[6px] bg-[#137BFF] hover:bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <span>Onboarding</span>
          </Link>
        </div>
      </div>

      {/* Publishers Table matching Screenshot 19_12_42 */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-700 dark:text-gray-300 border-collapse">
            <thead className="bg-[#f8fafc] dark:bg-[#13243F]/60 text-gray-500 dark:text-gray-400 uppercase text-[11px] font-semibold tracking-wider border-b border-[#e2e8f0] dark:border-[#22365A]">
              <tr>
                <th className="py-3 px-4 w-16">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>ID</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>PUBLISHER</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>USER NAME</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>EMAIL ID</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-center">
                  <div className="flex items-center justify-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>STATUS</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4">
                  <div className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>SOURCE KEY</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-center">
                  <div className="flex items-center justify-center gap-1 cursor-pointer hover:text-gray-800">
                    <span>CREATED AT</span>
                    <ArrowUpDown className="w-3 h-3 text-gray-400" />
                  </div>
                </th>
                <th className="py-3 px-4 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] dark:divide-[#22365A]">
              {filteredPublishers.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-gray-50/70 dark:hover:bg-[#13243F]/40 transition-colors"
                >
                  <td className="py-3.5 px-4 text-gray-800 dark:text-gray-200 font-medium">
                    {item.id}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-gray-900 dark:text-white">
                    {item.publisher}
                  </td>
                  <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300">
                    {item.userName}
                  </td>
                  <td className="py-3.5 px-4 text-gray-600 dark:text-gray-400 font-mono text-[11px]">
                    {item.emailId}
                  </td>
                  <td className="py-3.5 px-4 text-center font-medium">
                    <span
                      className={`text-xs ${
                        item.status === "Active"
                          ? "text-emerald-500 font-semibold"
                          : item.status === "Onboarding Incompleted"
                          ? "text-red-500 font-medium"
                          : "text-gray-400"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600 dark:text-gray-400">
                    <div className="flex items-center gap-2">
                      <span className="truncate max-w-[220px]">{item.sourceKey}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(item.sourceKey)}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded text-gray-500 hover:text-gray-900"
                        title="Copy Source Key"
                      >
                        {copiedKey === item.sourceKey ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center text-gray-600 dark:text-gray-400">
                    {item.createdAt}
                  </td>
                  <td className="py-3.5 px-4 text-center relative">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMenuId(activeMenuId === item.id ? null : item.id)
                      }
                      className="p-1 rounded text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {activeMenuId === item.id && (
                      <div className="absolute right-4 top-10 w-32 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[6px] shadow-lg py-1 z-20 text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveMenuId(null)}
                          className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveMenuId(null)}
                          className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveMenuId(null)}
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

        {/* Pagination matching Screenshot 19_12_42 */}
        <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <div>Count: 19</div>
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
