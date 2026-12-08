"use client";

import React, { useState } from "react";
import {
  SlidersHorizontal,
  Plus,
  Copy,
  Check,
  MoreVertical,
  ChevronDown,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ArrowUpDown,
  X,
} from "lucide-react";

interface GoogleConfigItem {
  id: string;
  formName: string;
  sourceName: string;
  inboundLocation: string;
  keyType: "SERVICE BOARD KEY" | "CHANNEL KEY";
  webhookUrl: string;
  googleKey: string;
  status: "Active" | "Inactive";
}

const INITIAL_CONFIGS: GoogleConfigItem[] = [
  {
    id: "1",
    formName: "Order",
    sourceName: "Justdial",
    inboundLocation: "AI Indian Startup",
    keyType: "SERVICE BOARD KEY",
    webhookUrl: "https://maglo-services.makunaiglobal.ai/api/v1/webhook/google/sb/order",
    googleKey: "maglo_23_61f90881",
    status: "Active",
  },
  {
    id: "2",
    formName: "fgwet",
    sourceName: "Tim Hortins",
    inboundLocation: "DataCentre",
    keyType: "CHANNEL KEY",
    webhookUrl: "https://maglo-services.makunaiglobal.ai/api/v1/webhook/google/ch/fgwet",
    googleKey: "maglo_23_7e82fc5e",
    status: "Active",
  },
  {
    id: "3",
    formName: "ABC",
    sourceName: "Google",
    inboundLocation: "Career Counseling Cell",
    keyType: "SERVICE BOARD KEY",
    webhookUrl: "https://maglo-services.makunaiglobal.ai/api/v1/webhook/google/sb/abc",
    googleKey: "maglo_23_245c4371",
    status: "Active",
  },
  {
    id: "4",
    formName: "Oxford Public School",
    sourceName: "Google",
    inboundLocation: "Career Counseling Cell",
    keyType: "SERVICE BOARD KEY",
    webhookUrl: "https://maglo-services.makunaiglobal.ai/api/v1/webhook/google/sb/oxford",
    googleKey: "maglo_23_e56ca2b2",
    status: "Active",
  },
];

export default function GoogleConfigurationOverviewPage() {
  const [configs, setConfigs] = useState<GoogleConfigItem[]>([]);

  React.useEffect(() => {
    let mounted = true;
    import("@/services/api/api-client")
      .then(({ apiClient }) => apiClient.get("/api/v1/admin/config/google_configs"))
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setConfigs(res.data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  // Modal form state
  const [formName, setFormName] = useState("");
  const [sourceName, setSourceName] = useState("Google");
  const [inboundLocation, setInboundLocation] = useState("Career Counseling Cell");
  const [keyType, setKeyType] = useState<"SERVICE BOARD KEY" | "CHANNEL KEY">("SERVICE BOARD KEY");

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(text);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const newConfig: GoogleConfigItem = {
      id: String(Date.now()),
      formName,
      sourceName,
      inboundLocation,
      keyType,
      webhookUrl: `https://maglo-services.makunaiglobal.ai/api/v1/webhook/google/${keyType === "SERVICE BOARD KEY" ? "sb" : "ch"}/${formName.toLowerCase().replace(/\s+/g, "-")}`,
      googleKey: `maglo_23_${Math.random().toString(36).substring(2, 10)}`,
      status: "Active",
    };

    setConfigs([...configs, newConfig]);
    setFormName("");
    setIsModalOpen(false);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC]">
      <div className="p-6 flex-1 flex flex-col">
        {/* Top Controls */}
        <div className="flex items-center justify-end gap-3 mb-5">
          <button className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-[13px] font-medium text-gray-700 hover:bg-gray-50 shadow-sm transition">
            <SlidersHorizontal className="w-4 h-4 text-gray-600" />
            <span>View</span>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#137BFF] hover:bg-[#0f6de3] text-white rounded-lg text-[13px] font-medium shadow-sm transition"
          >
            <span>Create New</span>
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm flex-1 flex flex-col overflow-hidden">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-gray-200 bg-white text-gray-600 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-5">
                    <div className="flex items-center gap-1 cursor-pointer select-none">
                      <span>FORM NAME</span>
                      <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3.5 px-5">SOURCE NAME</th>
                  <th className="py-3.5 px-5">INBOUND LOCATION</th>
                  <th className="py-3.5 px-5">KEY TYPE</th>
                  <th className="py-3.5 px-5">WEBHOOK URL</th>
                  <th className="py-3.5 px-5">GOOGLE KEY</th>
                  <th className="py-3.5 px-5">STATUS</th>
                  <th className="py-3.5 px-5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {configs.map((cfg, index) => (
                  <tr
                    key={cfg.id}
                    className={`hover:bg-[#F0F7FF] transition-colors ${
                      index % 2 === 1 ? "bg-[#F9FBFF]" : "bg-white"
                    }`}
                  >
                    <td className="py-3.5 px-5 font-medium text-[#137BFF] hover:underline cursor-pointer">
                      {cfg.formName}
                    </td>
                    <td className="py-3.5 px-5 text-gray-700">{cfg.sourceName}</td>
                    <td className="py-3.5 px-5 text-gray-700">
                      {cfg.inboundLocation}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="text-[11px] font-semibold text-[#137BFF]">
                        {cfg.keyType}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-1.5 text-gray-600 text-[12px]">
                        <span className="max-w-[140px] truncate">
                          {cfg.webhookUrl}
                        </span>
                        <button
                          onClick={() => handleCopy(cfg.webhookUrl)}
                          className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700 transition"
                          title="Copy URL"
                        >
                          {copiedKey === cfg.webhookUrl ? (
                            <Check className="w-3.5 h-3.5 text-green-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-1.5 text-gray-700 font-mono text-[12px]">
                        <span>{cfg.googleKey}</span>
                        <button
                          onClick={() => handleCopy(cfg.googleKey)}
                          className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-700 transition"
                          title="Copy Key"
                        >
                          {copiedKey === cfg.googleKey ? (
                            <Check className="w-3.5 h-3.5 text-green-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="text-[12px] font-medium text-[#10B981]">
                        {cfg.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button className="p-1 text-gray-400 hover:text-gray-700 rounded transition">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          <div className="flex flex-wrap items-center justify-between px-6 py-3.5 border-t border-gray-200 bg-white text-[13px] text-gray-600">
            <div>Count: 4</div>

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
              <span>Page 1 of 1</span>
              <div className="flex items-center gap-1">
                <button disabled className="p-1 rounded text-gray-400 opacity-40">
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button disabled className="p-1 rounded text-gray-400 opacity-40">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button disabled className="p-1 rounded text-gray-400 opacity-40">
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button disabled className="p-1 rounded text-gray-400 opacity-40">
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

      {/* Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-[500px] overflow-hidden border border-gray-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800 text-[16px]">
                Create Google Configuration
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Form Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lead Form"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Source Name
                </label>
                <input
                  type="text"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Inbound Location
                </label>
                <input
                  type="text"
                  value={inboundLocation}
                  onChange={(e) => setInboundLocation(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-gray-700 mb-1.5">
                  Key Type
                </label>
                <select
                  value={keyType}
                  onChange={(e) =>
                    setKeyType(e.target.value as "SERVICE BOARD KEY" | "CHANNEL KEY")
                  }
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-[13px] text-gray-800 outline-none focus:border-[#137BFF]"
                >
                  <option value="SERVICE BOARD KEY">SERVICE BOARD KEY</option>
                  <option value="CHANNEL KEY">CHANNEL KEY</option>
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
                  Create Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
