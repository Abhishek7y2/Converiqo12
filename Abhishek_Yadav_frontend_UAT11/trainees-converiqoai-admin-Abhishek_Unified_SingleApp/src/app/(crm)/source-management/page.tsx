"use client";

import React, { useEffect, useState } from "react";
import { apiClient } from "@/services/api/api-client";
import {
  Search,
  ChevronDown,
  Copy,
  Check,
  SlidersHorizontal,
  Plus,
  X,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ArrowUpDown,
} from "lucide-react";

interface SourceItem {
  id: string;
  name: string;
  threshold: number;
  sourceKey: string;
  createdAt: string;
  createdBy: string;
  isActive: boolean;
}

const INITIAL_SOURCES: SourceItem[] = [
  {
    id: "1",
    name: "Ola Cola",
    threshold: 10000,
    sourceKey: "553dd10a-01a7-4e8a-8e38-8f2871852ce0",
    createdAt: "12/10/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "2",
    name: "Justdial",
    threshold: 10000,
    sourceKey: "bc4bf753-1cfd-46ae-9709-85106056566a",
    createdAt: "23/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "3",
    name: "Interior Design",
    threshold: 500,
    sourceKey: "cea9f51d-e41b-40e4-bed3-f9c6e5b80240",
    createdAt: "22/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "4",
    name: "Finance",
    threshold: 50000,
    sourceKey: "8fed9bab-bf84-406a-82d6-a2eb17ca9a55",
    createdAt: "22/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "5",
    name: "Meet",
    threshold: 5000,
    sourceKey: "6adad521-fccb-4a2f-934b-dbaa6c286a36",
    createdAt: "14/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "6",
    name: "Rawc",
    threshold: 100000,
    sourceKey: "dab7ac4c-3741-4519-b349-cd401dfaec74",
    createdAt: "09/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "7",
    name: "The Tribune",
    threshold: 30000,
    sourceKey: "53bb27fb-fedc-4fc9-adf8-32fda3bac416",
    createdAt: "08/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "8",
    name: "Punjab Kesari",
    threshold: 30000,
    sourceKey: "b3e7783e-4609-4ed8-beb0-16134751b96c",
    createdAt: "07/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "9",
    name: "Affinity.Com",
    threshold: 1000,
    sourceKey: "0f3bb6fe-e0eb-47a3-8df4-11ad073db753",
    createdAt: "07/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "10",
    name: "Makunai.Ai",
    threshold: 10000,
    sourceKey: "8f816e4d-2224-463e-8b4d-7d8f9c268e6b",
    createdAt: "07/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "11",
    name: "Cambridge Heights-Admistay Private Limited",
    threshold: 10000,
    sourceKey: "d52a7530-00b9-4617-9c08-9f22913d6238",
    createdAt: "02/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "12",
    name: "Cambridge Heights-Cambridge Publisher",
    threshold: 1000,
    sourceKey: "ad0941e9-5034-4620-ac5b-dbf887ac8980",
    createdAt: "02/09/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "13",
    name: "Cambridge Heights-Pavan Youtuber",
    threshold: 1000,
    sourceKey: "72eacabb-5c62-4c0d-8165-f36f075cac67",
    createdAt: "28/08/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "14",
    name: "Cambridge Heights-Vikas Test Affinity Education",
    threshold: 1000,
    sourceKey: "ff3e96ab-71f1-4357-8543-be70525e7860",
    createdAt: "25/08/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "15",
    name: "99 Acres",
    threshold: 5000,
    sourceKey: "612a7ee1-a314-4a81-a482-bc66c10e9f39",
    createdAt: "18/08/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "16",
    name: "Direct Digital Inbound",
    threshold: 50000,
    sourceKey: "3eeea78e-3e3e-48ed-975e-4239d23dae53",
    createdAt: "14/08/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "17",
    name: "Digital Marketing",
    threshold: 10000,
    sourceKey: "ab9fc929-e991-441f-a704-6283fd7cb2f8",
    createdAt: "10/08/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "18",
    name: "Meta Mg",
    threshold: 5000,
    sourceKey: "facff031-0d7e-4d27-b8e6-40a66b57abf1",
    createdAt: "24/07/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
  {
    id: "19",
    name: "Shivam Old Data Excel",
    threshold: 2000,
    sourceKey: "abbcf3d4-f856-4417-a3d8-c69da90a1716",
    createdAt: "09/06/2026",
    createdBy: "Prashant Abhishek (Inactive)",
    isActive: false,
  },
  {
    id: "20",
    name: "Chetan Old Data",
    threshold: 9000,
    sourceKey: "0fab08a7-6ef1-472b-99ae-933e2b858db1",
    createdAt: "08/06/2026",
    createdBy: "Charles Hamilton",
    isActive: true,
  },
];

export default function SourceManagementPage() {
  const [sources, setSources] = useState<SourceItem[]>([]);

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/sources")
      .then((res) => {
        if (!mounted || !Array.isArray(res.data?.items)) return;
        setSources(
          res.data.items.map((s: any) => ({
            id: s.id,
            name: s.name,
            threshold: 10000,
            sourceKey: s.id,
            createdAt: s.createdAt ? new Date(s.createdAt).toLocaleDateString() : "-",
            createdBy: s.channel || "Direct",
            isActive: s.isActive !== false,
          }))
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  // New Source Form State
  const [newSourceName, setNewSourceName] = useState("");
  const [newThreshold, setNewThreshold] = useState("");
  const [partner, setPartner] = useState("Cambridge Heights");
  const [integrationType, setIntegrationType] = useState("Others");

  const handleCopy = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim()) return;

    try {
      const res = await apiClient.post("/api/v1/admin/sources", {
        name: newSourceName.trim(),
        threshold: Number(newThreshold) || 1000,
      });
      const created = res.data?.data || res.data;
      const newEntry: SourceItem = {
        id: created?.id || String(Date.now()),
        name: created?.name || newSourceName,
        threshold: created?.threshold ?? (Number(newThreshold) || 1000),
        sourceKey: created?.sourceKey || (crypto.randomUUID ? crypto.randomUUID() : `${Math.random().toString(36).substring(2)}-${Date.now()}`),
        createdAt: new Date().toLocaleDateString("en-GB"),
        createdBy: created?.createdBy || "Workspace Admin",
        isActive: true,
      };
      setSources([newEntry, ...sources]);
      setNewSourceName("");
      setNewThreshold("");
      setIsModalOpen(false);
    } catch (err) {
      console.error("Failed to create source:", err);
    }
  };

  const filteredSources = sources.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 flex-1 flex flex-col">
        {/* Top Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          {/* Search container with left dropdown */}
          <div className="flex items-center bg-white border border-[#D1D5DB] rounded-lg shadow-sm h-10 px-3 w-full max-w-[420px]">
            <div className="flex items-center gap-1 text-[13px] text-gray-700 font-medium pr-3 border-r border-gray-200 cursor-pointer">
              <span>Source name</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
            </div>
            <div className="flex items-center flex-1 pl-3">
              <Search className="w-4 h-4 text-gray-400 mr-2 shrink-0" />
              <input
                type="text"
                placeholder="Search by Source name..."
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
              <span>130 Active</span>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-gray-700">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]"></span>
              <span>13 Inactive</span>
            </div>

            <button className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-[13px] font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition">
              <SlidersHorizontal className="w-4 h-4 text-gray-600" />
              <span>View</span>
            </button>

            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium shadow-sm transition"
            >
              <span>Add Source</span>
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
                  <th className="py-3.5 px-6">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>SOURCE NAME</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>THRESHOLD VALUE</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>SOURCE KEY</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>CREATED AT</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-6">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>CREATED BY</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSources.map((source, index) => (
                  <tr
                    key={source.id}
                    className={`hover:bg-[#F0F7FF] transition-colors ${
                      index % 2 === 1 ? "bg-[#F9FBFF]" : "bg-white"
                    }`}
                  >
                    <td className="py-3.5 px-6 font-medium text-gray-900">
                      {source.name}
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {source.threshold.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2 text-gray-700 font-mono text-[12px]">
                        <span>{source.sourceKey}</span>
                        <button
                          onClick={() => handleCopy(source.sourceKey)}
                          className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-gray-800 transition"
                          title="Copy Key"
                        >
                          {copiedKey === source.sourceKey ? (
                            <Check className="w-4 h-4 text-green-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {source.createdAt}
                    </td>
                    <td className="py-3.5 px-6 text-gray-700">
                      {source.createdBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Footer / Pagination */}
          <div className="flex flex-wrap items-center justify-between px-6 py-3.5 border-t border-gray-200 bg-white text-[13px] text-gray-600">
            <div>Count: 143</div>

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
              <span>Page {page} of 8</span>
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
                  disabled={page === 8}
                  onClick={() => setPage((p) => Math.min(p + 1, 8))}
                  className="p-1 rounded text-gray-500 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  disabled={page === 8}
                  onClick={() => setPage(8)}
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

      {/* Add Source Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[620px] overflow-hidden border border-gray-100 animate-in fade-in zoom-in duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2 text-gray-800 font-semibold text-[16px]">
                <span className="w-5 h-5 bg-[#137BFF] text-white rounded flex items-center justify-center text-xs font-bold">
                  +
                </span>
                <span>Add Source</span>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#137BFF] text-white flex items-center justify-center hover:bg-[#0f6de3] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleAddSource} className="p-6">
              <div className="grid grid-cols-2 gap-5 mb-8">
                <div>
                  <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                    Source Name<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter source"
                    value={newSourceName}
                    onChange={(e) => setNewSourceName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F9FBFC] border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                    Threshold Value<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="Enter value"
                    value={newThreshold}
                    onChange={(e) => setNewThreshold(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F9FBFC] border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF] focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                    Partner<span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={partner}
                    onChange={(e) => setPartner(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F3F4F6] border border-gray-200 rounded-lg text-[13px] text-gray-700 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                    Integration Type
                  </label>
                  <div className="relative">
                    <select
                      value={integrationType}
                      onChange={(e) => setIntegrationType(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-lg text-[13px] text-gray-700 outline-none focus:border-[#137BFF] appearance-none cursor-pointer"
                    >
                      <option value="Others">Others</option>
                      <option value="Webhook">Webhook</option>
                      <option value="API">API</option>
                      <option value="Direct">Direct</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2 border border-[#137BFF] text-[#137BFF] rounded-lg text-[13px] font-medium hover:bg-blue-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#137BFF] text-white rounded-lg text-[13px] font-medium hover:bg-[#0f6de3] shadow-sm transition"
                >
                  Add Source
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
