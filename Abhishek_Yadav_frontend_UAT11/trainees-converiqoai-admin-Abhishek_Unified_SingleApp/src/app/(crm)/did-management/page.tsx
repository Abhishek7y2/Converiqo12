"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  RotateCcw,
  Building2,
  X,
  SlidersHorizontal,
  MoreVertical,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  Trash2,
  RefreshCw,
} from "lucide-react";
import MagloHeaderControls from "@/components/layout/MagloHeaderControls";
import apiClient from "@/services/api/api-client";

export interface DidNumberRecord {
  id: string;
  didNumber: string;
  status: "Mapped" | "Unmapped" | "Active" | "Inactive";
  serviceBoard: string;
  vendorId: string;
  assignedDate: string;
  statusChangedAt: string;
}

export default function DidManagementPage() {
  const [dids, setDids] = useState<DidNumberRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadRealDids = useCallback(async () => {
    setIsLoading(true);
    try {
      const [twilioRes, agentsRes] = await Promise.all([
        apiClient.get("/api/v1/voice/telephony/twilio/status").catch(() => null),
        apiClient.get("/api/v1/voice/agents").catch(() => null),
      ]);

      const records: DidNumberRecord[] = [];
      const seenNumbers = new Set<string>();
      const todayStr = new Date().toLocaleDateString("en-GB");

      const agentsList: any[] = Array.isArray(agentsRes?.data?.data) ? agentsRes.data.data : [];
      const agentByPhone = new Map<string, any>();
      for (const ag of agentsList) {
        if (ag?.phone) {
          agentByPhone.set(String(ag.phone).trim(), ag);
        }
      }

      const twilioData = twilioRes?.data?.data;
      if (twilioData?.phoneNumber) {
        const num = String(twilioData.phoneNumber).trim();
        seenNumbers.add(num);
        const mappedAgent = agentByPhone.get(num);
        records.push({
          id: `twilio-trunk-${num}`,
          didNumber: num,
          status: mappedAgent ? "Mapped" : "Active",
          serviceBoard: mappedAgent ? `${mappedAgent.name} (${mappedAgent.role || "Voice AI"})` : "Twilio Outbound Trunk",
          vendorId: twilioData.accountSid || "Twilio",
          assignedDate: mappedAgent?.createdAt ? new Date(mappedAgent.createdAt).toLocaleDateString("en-GB") : todayStr,
          statusChangedAt: todayStr,
        });
      }

      if (Array.isArray(twilioData?.verifiedCallerIds)) {
        for (const v of twilioData.verifiedCallerIds) {
          const num = String(v?.phoneNumber || "").trim();
          if (!num || seenNumbers.has(num)) continue;
          seenNumbers.add(num);
          const mappedAgent = agentByPhone.get(num);
          records.push({
            id: `twilio-verified-${num}`,
            didNumber: num,
            status: mappedAgent ? "Mapped" : "Active",
            serviceBoard: mappedAgent ? `${mappedAgent.name}` : (v.friendlyName || "Verified Caller ID"),
            vendorId: twilioData.accountSid || "Twilio",
            assignedDate: todayStr,
            statusChangedAt: todayStr,
          });
        }
      }

      for (const ag of agentsList) {
        const num = String(ag?.phone || "").trim();
        if (!num || seenNumbers.has(num)) continue;
        seenNumbers.add(num);
        records.push({
          id: `agent-did-${ag.id}`,
          didNumber: num,
          status: "Mapped",
          serviceBoard: ag.name || "Voice Agent",
          vendorId: ag.provider || "Twilio",
          assignedDate: ag.createdAt ? new Date(ag.createdAt).toLocaleDateString("en-GB") : todayStr,
          statusChangedAt: ag.updatedAt ? new Date(ag.updatedAt).toLocaleDateString("en-GB") : todayStr,
        });
      }

      setDids(records);
    } catch {
      setDids([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRealDids();
  }, [loadRealDids]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("Status");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedServiceBoard, setSelectedServiceBoard] = useState("Service Board");
  const [showBoardDropdown, setShowBoardDropdown] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedStatus("Status");
    setSelectedServiceBoard("Service Board");
    setCurrentPage(1);
  };

  const filteredDids = useMemo(() => {
    return dids.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          item.didNumber.toLowerCase().includes(q) ||
          item.vendorId.toLowerCase().includes(q) ||
          item.serviceBoard.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (selectedStatus !== "Status" && item.status !== selectedStatus) {
        return false;
      }
      if (
        selectedServiceBoard !== "Service Board" &&
        item.serviceBoard !== selectedServiceBoard
      ) {
        return false;
      }
      return true;
    });
  }, [dids, searchQuery, selectedStatus, selectedServiceBoard]);

  return (
    <div className="w-full min-w-0 space-y-4 pb-12 animate-in fade-in select-none">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2.5 rounded-[4px] shadow-lg text-xs font-semibold bg-gray-900 text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* 1. Global Header Controls: Active, Enterprise Inbound, Bell, Career Counselling */}
      <MagloHeaderControls />

      {/* 2. Filters Section matching Screenshot 9 */}
      <div className="w-full space-y-2.5">
        {/* Row 1: Search by DID No with prefix [ DID No | Search by DID No ] */}
        <div className="w-full max-w-sm">
          <div className="flex items-center border border-gray-300 dark:border-[#22365A] rounded-[4px] overflow-hidden bg-white dark:bg-[#0E1C33] h-9 shadow-2xs">
            <span className="px-3 bg-gray-50 dark:bg-[#13243F] border-r border-gray-200 dark:border-[#22365A] text-xs font-semibold text-gray-700 dark:text-gray-300 shrink-0">
              DID No
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by DID No"
              className="w-full h-full px-3 text-xs bg-transparent outline-none text-gray-800 dark:text-gray-100 placeholder:text-gray-400"
            />
          </div>
        </div>

        {/* Row 2: Status & Service Board Dropdowns + Clear Salmon Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowStatusDropdown((p) => !p);
                  setShowBoardDropdown(false);
                }}
                className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 inline-flex items-center gap-2 hover:bg-gray-50 min-w-[140px] justify-between shadow-2xs"
              >
                <div className="flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
                  <span>{selectedStatus}</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>
              {showStatusDropdown && (
                <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                  {["Status", "Mapped", "Unmapped", "Active", "Inactive"].map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setSelectedStatus(st);
                          setShowStatusDropdown(false);
                          setCurrentPage(1);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs"
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Service Board Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowBoardDropdown((p) => !p);
                  setShowStatusDropdown(false);
                }}
                className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 inline-flex items-center gap-2 hover:bg-gray-50 min-w-[170px] justify-between shadow-2xs"
              >
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-gray-400" />
                  <span className="truncate">{selectedServiceBoard}</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>
              {showBoardDropdown && (
                <div className="absolute left-0 mt-1 w-56 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                  {[
                    "Service Board",
                    "Digital Marketing 1",
                    "Terra Verde Infra Holdings",
                    "KEI",
                  ].map((board) => (
                    <button
                      key={board}
                      type="button"
                      onClick={() => {
                        setSelectedServiceBoard(board);
                        setShowBoardDropdown(false);
                        setCurrentPage(1);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs truncate"
                    >
                      {board}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Clear Button (Salmon color matching Screenshot 9) */}
            <button
              type="button"
              onClick={handleClearFilters}
              className="h-8 px-3 rounded-[4px] bg-[#E57373] hover:bg-[#EF5350] text-white text-xs font-semibold inline-flex items-center gap-1 shadow-2xs transition-colors"
            >
              <span>Clear</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right Column Density / Reset View Widget */}
          <div className="flex items-center border border-gray-300 dark:border-[#22365A] rounded-[4px] overflow-hidden bg-white dark:bg-[#0E1C33] h-8 shadow-2xs">
            <button
              type="button"
              className="px-2 h-full flex items-center justify-center text-gray-500 hover:text-gray-800 border-r border-gray-200 dark:border-[#22365A]"
              title="Column Visibility"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#137BFF]" />
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-2 h-full flex items-center justify-center text-white bg-[#137BFF] hover:bg-[#0B5FD3]"
              title="Reset View"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. DID Table matching Screenshot 9 */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 bg-[#F8FAFD] dark:bg-[#13243F]">
                <th className="py-3 px-4 font-bold text-[#137BFF]">DID Number</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Status</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Service Board</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Vendor Id</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Assigned Date</th>
                <th className="py-3 px-4 font-bold text-[#137BFF]">Status Changed At</th>
                <th className="py-3 px-4 font-bold text-[#137BFF] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredDids.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-400">
                    No DID numbers found.
                  </td>
                </tr>
              ) : (
                filteredDids.map((item, index) => {
                  const isEven = index % 2 === 1;
                  return (
                    <tr
                      key={item.id}
                      className={`h-12 transition-colors ${
                        isEven
                          ? "bg-[#F8FAFD] dark:bg-[#102038]"
                          : "bg-white dark:bg-[#0E1C33]"
                      } hover:bg-[#F0F7FF] dark:hover:bg-[#13243F]`}
                    >
                      {/* DID Number */}
                      <td className="py-2.5 px-4 font-medium text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        {item.didNumber}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-4 text-gray-700 dark:text-gray-300">
                        {item.status}
                      </td>

                      {/* Service Board */}
                      <td className="py-2.5 px-4 text-gray-800 dark:text-gray-200 font-medium">
                        {item.serviceBoard}
                      </td>

                      {/* Vendor Id */}
                      <td className="py-2.5 px-4 font-mono text-[11px] text-gray-600 dark:text-gray-400">
                        {item.vendorId}
                      </td>

                      {/* Assigned Date */}
                      <td className="py-2.5 px-4 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                        {item.assignedDate}
                      </td>

                      {/* Status Changed At */}
                      <td className="py-2.5 px-4 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                        {item.statusChangedAt}
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-4 text-right relative">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveMenuId(activeMenuId === item.id ? null : item.id)
                          }
                          className="p-1 rounded text-gray-400 hover:text-gray-700 transition-colors"
                        >
                          <MoreVertical className="w-4 h-4 text-[#137BFF]" />
                        </button>

                        {activeMenuId === item.id && (
                          <div className="absolute right-4 top-10 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-xl py-1 z-30 text-xs text-left animate-in fade-in">
                            <button
                              type="button"
                              onClick={() => {
                                showToast(`Viewing DID ${item.didNumber}`);
                                setActiveMenuId(null);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <Eye className="w-3.5 h-3.5 text-gray-500" />
                              <span>View Details</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                showToast(`Editing mapping for ${item.didNumber}`);
                                setActiveMenuId(null);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <Edit className="w-3.5 h-3.5 text-gray-500" />
                              <span>Edit Mapping</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                showToast(`Synced records for ${item.didNumber}`);
                                setActiveMenuId(null);
                              }}
                              className="w-full px-3 py-1.5 hover:bg-gray-50 flex items-center gap-2"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
                              <span>Sync Records</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Pagination Footer matching Screenshot 9 */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-gray-600 dark:text-gray-400">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span>Items per page</span>
            <div className="relative">
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="h-7 px-2 border border-gray-300 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#0E1C33] text-xs appearance-none pr-6 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-1.5 top-2 pointer-events-none" />
            </div>
          </div>

          <span className="font-medium">Count: {filteredDids.length}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-400 disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="w-7 h-7 rounded bg-[#137BFF] text-white font-bold flex items-center justify-center text-xs shadow-2xs"
          >
            1
          </button>
          <button
            type="button"
            disabled
            className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-400 disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Footer Copyright */}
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
