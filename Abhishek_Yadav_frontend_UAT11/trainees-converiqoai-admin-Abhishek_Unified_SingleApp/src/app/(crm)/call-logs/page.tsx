"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Phone,
  PhoneCall,
  PhoneMissed,
  Clock,
  Calendar,
  ChevronDown,
  X,
  Maximize2,
  Minimize2,
  Download,
  ExternalLink,
  Users,
  Building2,
  Check,
  Star,
  Activity,
  Filter,
  SlidersHorizontal,
  Bell,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import { CallLogRecord } from "./data/callLogsData";
import AudioPlayerCell from "@/app/activity/components/AudioPlayerCell";
import { voiceAgentService } from "@/services/voiceAgentService";

export default function CallLogsPage() {
  const [logs, setLogs] = useState<CallLogRecord[]>([]);
  const [callingRowId, setCallingRowId] = useState<string | null>(null);
  const [callToast, setCallToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadLiveCallLogs = useCallback(async () => {
    try {
      const res = await voiceAgentService.getSessions();
      const rows = Array.isArray(res?.data) ? res.data : [];
      const mapped: CallLogRecord[] = rows.map((s: any, idx: number) => {
        const dt = s.time ? new Date(s.time) : new Date();
        const durSec = Number(s.durationSeconds) || 0;
        return {
          id: s.callSid || s.id || `call-${idx}`,
          didNumber: s.didNumber || s.to || "Voice Trunk",
          createdDate: dt.toLocaleDateString("en-GB"),
          createdTime: dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
          displayName: s.callerName || "Voice Caller",
          entityType: "Lead",
          entityName: s.callerName || "Voice Caller",
          entityPhone: s.caller || "Unknown",
          entityId: s.leadId || s.id || String(idx + 1),
          agentName: s.agentName || "Annpurna",
          callStatus: s.status === "Completed" ? "Answered" : "Connected",
          leadCallStatus: "Connected",
          agentCallStatus: "Connected",
          callType: "Incoming",
          callDuration: durSec > 0 ? `${durSec} sec` : s.duration || "0 sec",
          talkTime: durSec > 0 ? `${durSec} sec` : "0 sec",
          recordingUrl: s.recordingUrl || null,
        };
      });
      setLogs(mapped);
    } catch (err) {
      console.error("[CallLogs] Failed to load live call logs:", err);
    }
  }, []);

  useEffect(() => {
    loadLiveCallLogs();
    const timer = setInterval(loadLiveCallLogs, 15000);
    window.addEventListener("focus", loadLiveCallLogs);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", loadLiveCallLogs);
    };
  }, [loadLiveCallLogs]);

  const handleTriggerAiCall = async (item: CallLogRecord) => {
    const cleanPhone = String(item.entityPhone || "").trim();
    if (!cleanPhone || cleanPhone.toLowerCase() === "unknown") {
      setCallToast({ type: "error", message: "No valid phone number found for this lead." });
      setTimeout(() => setCallToast(null), 4000);
      return;
    }
    if (callingRowId) return;
    setCallingRowId(item.id);
    setCallToast(null);
    try {
      const res = await voiceAgentService.initiateOutboundCall({
        toNumber: cleanPhone,
        leadName: item.entityName,
        agentName: item.agentName || "Neha",
      });
      if (res?.success) {
        setCallToast({
          type: "success",
          message: `AI Call initiated to ${cleanPhone} via ${item.agentName || "Neha"}`,
        });
        setTimeout(() => void loadLiveCallLogs(), 3000);
      } else {
        setCallToast({
          type: "error",
          message: (res as any)?.message || "Failed to initiate AI call.",
        });
      }
    } catch (err: any) {
      setCallToast({
        type: "error",
        message: err?.response?.data?.message || err?.message || "Failed to initiate AI call.",
      });
    } finally {
      setCallingRowId(null);
      setTimeout(() => setCallToast(null), 5000);
    }
  };

  // Filters state
  const [searchField, setSearchField] = useState<"Id" | "Lead" | "Phone" | "DID">("Id");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEntity, setSelectedEntity] = useState("All");
  const [showEntityDropdown, setShowEntityDropdown] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState("All");
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState("All");
  const [showDurationDropdown, setShowDurationDropdown] = useState(false);
  const [dateFilter, setDateFilter] = useState("All Time");
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [selectedCallType, setSelectedCallType] = useState("All");
  const [showCallTypeDropdown, setShowCallTypeDropdown] = useState(false);
  const [selectedDID, setSelectedDID] = useState("All");
  const [showDIDDropdown, setShowDIDDropdown] = useState(false);

  // Pagination & view states
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Dynamic filter calculation
  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (selectedEntity !== "All" && item.entityType !== selectedEntity) return false;
      if (selectedStatus !== "All" && item.callStatus !== selectedStatus) return false;
      if (selectedAgent !== "All" && item.agentName !== selectedAgent) return false;
      if (selectedCallType !== "All" && item.callType !== selectedCallType) return false;
      if (selectedDID !== "All" && !item.didNumber.includes(selectedDID)) return false;

      if (dateFilter === "August 2026" && !item.createdDate.includes("/08/2026")) return false;
      if (dateFilter === "July 2026" && !item.createdDate.includes("/07/2026")) return false;
      if (dateFilter === "October 2026" && !item.createdDate.includes("/10/2026")) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        if (searchField === "Id") {
          return String(item.id ?? "").toLowerCase().includes(q) || String(item.entityId ?? "").toLowerCase().includes(q);
        }
        if (searchField === "Lead") {
          return String(item.entityName ?? "").toLowerCase().includes(q);
        }
        if (searchField === "Phone") {
          return String(item.entityPhone ?? "").toLowerCase().includes(q);
        }
        if (searchField === "DID") {
          return String(item.didNumber ?? "").toLowerCase().includes(q);
        }
      }

      return true;
    });
  }, [
    logs,
    selectedEntity,
    selectedStatus,
    selectedAgent,
    selectedCallType,
    selectedDID,
    dateFilter,
    searchQuery,
    searchField,
  ]);

  const totalCount = filteredLogs.length;
  const totalPages = Math.ceil(totalCount / pageSize) || 1;

  const callKpis = useMemo(() => {
    const parseSec = (val?: string) => {
      if (!val) return 0;
      const m = val.match(/(\d+)\s*m/i);
      const s = val.match(/(\d+)\s*s/i);
      return (m ? Number(m[1]) * 60 : 0) + (s ? Number(s[1]) : 0);
    };
    const fmt = (sec: number) =>
      sec >= 60 ? `${Math.floor(sec / 60)}m ${sec % 60}s` : `${sec} sec`;

    const uniqueCalls = new Set(filteredLogs.map((l) => l.entityPhone).filter(Boolean)).size;
    const connectedCalls = filteredLogs.filter((l) =>
      /answer|connect|complete|resolved/i.test(l.callStatus || "")
    ).length;
    const missedCalls = Math.max(0, totalCount - connectedCalls);
    const totalTalkSec = filteredLogs.reduce((sum, l) => sum + parseSec(l.talkTime), 0);
    const totalDurSec = filteredLogs.reduce((sum, l) => sum + parseSec(l.callDuration), 0);

    return {
      totalCalls: totalCount,
      uniqueCalls,
      connectedCalls,
      missedCalls,
      totalTalkFormatted: fmt(totalTalkSec),
      totalDurationFormatted: fmt(totalDurSec),
    };
  }, [filteredLogs, totalCount]);
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedEntity("All");
    setSelectedStatus("All");
    setSelectedAgent("All");
    setSelectedDuration("All");
    setDateFilter("All Time");
    setSelectedCallType("All");
    setSelectedDID("All");
    setCurrentPage(1);
  };

  const handleExportCSV = () => {
    const headers = [
      "ID",
      "DID Number",
      "Date",
      "Time",
      "Display Name",
      "Lead / Contact",
      "Phone",
      "Type",
      "Agent",
      "Call Status",
      "Lead Call Status",
      "Agent Call Status",
      "Call Type",
      "Duration",
      "Talk Time",
    ];
    const rows = filteredLogs.map((item) => [
      item.id,
      item.didNumber,
      item.createdDate,
      item.createdTime,
      item.displayName,
      item.entityName,
      item.entityPhone,
      item.entityType,
      item.agentName,
      item.callStatus,
      item.leadCallStatus,
      item.agentCallStatus,
      item.callType,
      item.callDuration,
      item.talkTime,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Call_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`w-full text-[#1e293b] select-none ${isFullscreen ? "fixed inset-0 z-50 bg-white dark:bg-[#08111F] p-4 overflow-auto" : ""}`}>
      {/* Universal Ribbon */}
      <CrmSectionTabs activeTab="Call Logs" />

      <div className="max-w-[1700px] mx-auto space-y-3">
        {callToast && (
          <div
            className={`px-4 py-2.5 rounded-[6px] text-xs font-semibold border flex items-center justify-between ${
              callToast.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200"
                : "bg-red-50 border-red-200 text-red-800 dark:bg-red-950/50 dark:border-red-800 dark:text-red-200"
            }`}
          >
            <span>{callToast.message}</span>
            <button type="button" onClick={() => setCallToast(null)} className="ml-3 opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* Maglo Sub-Header Controls Row matching screenshot */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] px-4 py-2.5 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 font-bold text-lg tracking-tight text-[#071A3B] dark:text-white">
              <span className="text-[#137BFF]">maglo</span>
              <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0B5FD3] border border-blue-200 dark:border-blue-800">
                Call - Logs
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-2 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Active</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </div>

            <div className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 font-medium">
              <Users className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>Enterprise Inbound</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </div>

            <div className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 font-medium">
              <span>Career Counse...</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </div>

            <div className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative">
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
                1
              </span>
            </div>
          </div>
        </div>

        {/* Metric Cards Notice */}
        <div className="text-[11px] text-gray-500 dark:text-gray-400 pl-1 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          <span>Data shown in these cards covers the previous 90 days.</span>
        </div>

        {/* 6 Top Metric Cards matching Screenshot 9 */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Card 1: Total Calls */}
          <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
            <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Total Calls</span>
            <div className="w-10 h-10 rounded-full bg-[#E0F2FE] dark:bg-blue-950/60 flex items-center justify-center text-[#0284C7] mx-auto">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">{callKpis.totalCalls}</div>
          </div>

          {/* Card 2: Unique Calls */}
          <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
            <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Unique Calls</span>
            <div className="w-10 h-10 rounded-full bg-[#E0F7FA] dark:bg-cyan-950/60 flex items-center justify-center text-[#00838F] mx-auto">
              <Star className="w-5 h-5 fill-[#00838F]" />
            </div>
            <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">{callKpis.uniqueCalls}</div>
          </div>

          {/* Card 3: Connected Calls */}
          <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
            <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Connected Calls</span>
            <div className="w-10 h-10 rounded-full bg-[#E8F5E9] dark:bg-emerald-950/60 flex items-center justify-center text-[#2E7D32] mx-auto">
              <Phone className="w-5 h-5" />
            </div>
            <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">{callKpis.connectedCalls}</div>
          </div>

          {/* Card 4: Missed Calls */}
          <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
            <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Missed Calls</span>
            <div className="w-10 h-10 rounded-full bg-[#FFEBEE] dark:bg-red-950/60 flex items-center justify-center text-[#C62828] mx-auto">
              <PhoneMissed className="w-5 h-5" />
            </div>
            <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">{callKpis.missedCalls}</div>
          </div>

          {/* Card 5: Total Talk Time */}
          <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
            <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Total Talk Time</span>
            <div className="w-10 h-10 rounded-full bg-[#EDE7F6] dark:bg-purple-950/60 flex items-center justify-center text-[#512DA8] mx-auto">
              <Clock className="w-5 h-5" />
            </div>
            <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">{callKpis.totalTalkFormatted}</div>
          </div>

          {/* Card 6: Total Call Duration */}
          <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
            <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Total Call Duration</span>
            <div className="w-10 h-10 rounded-full bg-[#E0F2FE] dark:bg-blue-950/60 flex items-center justify-center text-[#0284C7] mx-auto">
              <Activity className="w-5 h-5" />
            </div>
            <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">{callKpis.totalDurationFormatted}</div>
          </div>
        </div>

        {/* 8 Filters Toolbar matching Screenshot 9 */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            {/* Search by Id */}
            <div className="flex items-center border border-[#137BFF] rounded-[4px] overflow-hidden bg-white dark:bg-[#13243F] h-8">
              <div className="relative border-r border-[#137BFF] bg-gray-50 dark:bg-[#0E1C33] h-full flex items-center">
                <button
                  type="button"
                  onClick={() => setShowSearchFieldDropdown((prev) => !prev)}
                  className="px-2.5 h-full text-[12px] font-semibold text-[#137BFF] flex items-center gap-1 hover:bg-gray-100 dark:hover:bg-[#13243F]"
                >
                  <ChevronDown className="w-3 h-3 text-[#137BFF]" />
                  <span>{searchField}</span>
                </button>
                {showSearchFieldDropdown && (
                  <div className="absolute left-0 top-9 w-28 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                    {(["Id", "Lead", "Phone", "DID"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          setSearchField(f);
                          setShowSearchFieldDropdown(false);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                      >
                        {f}
                        {searchField === f && <Check className="w-3 h-3 text-[#137BFF]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input
                type="text"
                placeholder={`Search by ${searchField}`}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 text-xs w-44 sm:w-56 outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="px-2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Entity Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowEntityDropdown((prev) => !prev)}
                className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
              >
                <Building2 className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Entity: {selectedEntity}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showEntityDropdown && (
                <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                  {["All", "Lead", "Contact"].map((ent) => (
                    <button
                      key={ent}
                      type="button"
                      onClick={() => {
                        setSelectedEntity(ent);
                        setShowEntityDropdown(false);
                        setCurrentPage(1);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                    >
                      {ent}
                      {selectedEntity === ent && <Check className="w-3 h-3 text-[#137BFF]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Status Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowStatusDropdown((prev) => !prev)}
                className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
              >
                <Activity className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Status: {selectedStatus}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showStatusDropdown && (
                <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                  {["All", "Missed", "Connected", "Not Connected", "Answered"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setSelectedStatus(st);
                        setShowStatusDropdown(false);
                        setCurrentPage(1);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                    >
                      {st}
                      {selectedStatus === st && <Check className="w-3 h-3 text-[#137BFF]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Agent Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAgentDropdown((prev) => !prev)}
                className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
              >
                <Users className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Agent: {selectedAgent}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showAgentDropdown && (
                <div className="absolute left-0 mt-1 w-48 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                  {["All", "Charles Hamilton", "Abhishek Gupta", "Dheeraj Chauhan", "Aarav Sharma", "Viraj", "Arya Jha"].map((ag) => (
                    <button
                      key={ag}
                      type="button"
                      onClick={() => {
                        setSelectedAgent(ag);
                        setShowAgentDropdown(false);
                        setCurrentPage(1);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                    >
                      {ag}
                      {selectedAgent === ag && <Check className="w-3 h-3 text-[#137BFF]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Duration Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDurationDropdown((prev) => !prev)}
                className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
              >
                <Clock className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Duration</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showDurationDropdown && (
                <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                  {["All", "> 0 sec", "> 10 sec", "> 30 sec"].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setSelectedDuration(d);
                        setShowDurationDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                    >
                      {d}
                      {selectedDuration === d && <Check className="w-3 h-3 text-[#137BFF]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Date Filters */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDateDropdown((prev) => !prev)}
                className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
              >
                <Calendar className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Date: {dateFilter}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showDateDropdown && (
                <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                  {["All Time", "August 2026", "July 2026", "October 2026"].map((df) => (
                    <button
                      key={df}
                      type="button"
                      onClick={() => {
                        setDateFilter(df);
                        setShowDateDropdown(false);
                        setCurrentPage(1);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                    >
                      {df}
                      {dateFilter === df && <Check className="w-3 h-3 text-[#137BFF]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Call Type Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowCallTypeDropdown((prev) => !prev)}
                className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
              >
                <Phone className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>Call Type: {selectedCallType}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showCallTypeDropdown && (
                <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                  {["All", "Outgoing", "Incoming"].map((ct) => (
                    <button
                      key={ct}
                      type="button"
                      onClick={() => {
                        setSelectedCallType(ct);
                        setShowCallTypeDropdown(false);
                        setCurrentPage(1);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                    >
                      {ct}
                      {selectedCallType === ct && <Check className="w-3 h-3 text-[#137BFF]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* DID Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDIDDropdown((prev) => !prev)}
                className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
              >
                <PhoneCall className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>DID: {selectedDID}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showDIDDropdown && (
                <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                  {["All", "+917965802931", "917965802931"].map((did) => (
                    <button
                      key={did}
                      type="button"
                      onClick={() => {
                        setSelectedDID(did);
                        setShowDIDDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between"
                    >
                      {did}
                      {selectedDID === did && <Check className="w-3 h-3 text-[#137BFF]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Clear Button */}
            <button
              type="button"
              onClick={handleClearFilters}
              className="h-8 px-3.5 rounded-[4px] bg-[#E57373] hover:bg-[#EF5350] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <span>Clear</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right Action Icons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              title="Download CSV"
              className="w-8 h-8 rounded-[4px] border border-[#cbd5e1] dark:border-[#22365A] bg-[#f8fafc] dark:bg-[#13243F] text-gray-700 dark:text-gray-200 flex items-center justify-center hover:bg-gray-100"
            >
              <Download className="w-4 h-4 text-gray-600 dark:text-gray-300" />
            </button>
            <button
              type="button"
              title="Customize Columns"
              className="w-8 h-8 rounded-[4px] border border-[#cbd5e1] dark:border-[#22365A] bg-[#f8fafc] dark:bg-[#13243F] text-gray-700 dark:text-gray-200 flex items-center justify-center hover:bg-gray-100"
            >
              <SlidersHorizontal className="w-4 h-4 text-gray-600 dark:text-gray-300" />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((p) => !p)}
              title="Fullscreen"
              className="w-8 h-8 rounded-[4px] border border-[#137BFF] bg-[#137BFF] text-white flex items-center justify-center hover:bg-[#0B5FD3]"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Call Logs Data Table matching Screenshot 9 & 10 */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-2xs overflow-hidden">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#13243F] border-b border-[#e2e8f0] dark:border-[#22365A] text-[12px] font-semibold text-[#1e293b] dark:text-[#E7ECF1] whitespace-nowrap">
                  <th className="py-2.5 px-3 w-10 text-center"></th>
                  <th className="py-2.5 px-4 min-w-[200px]">Lead/Contact</th>
                  <th className="py-2.5 px-3 min-w-[140px]">Agent</th>
                  <th className="py-2.5 px-3 min-w-[110px]">Call Status</th>
                  <th className="py-2.5 px-3 min-w-[120px]">Lead Call Status</th>
                  <th className="py-2.5 px-3 min-w-[120px]">Agent Status</th>
                  <th className="py-2.5 px-3 min-w-[100px]">Call Type</th>
                  <th
                    id="tour-call-duration-metric"
                    className="py-2.5 px-3 min-w-[110px] bg-blue-50/50 dark:bg-blue-950/30 text-[#137BFF]"
                  >
                    Call Duration
                  </th>
                  <th className="py-2.5 px-3 min-w-[100px]">Talk Time</th>
                  <th className="py-2.5 px-4 min-w-[240px]">Call Recording</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#22365A]">
                {paginatedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Filter className="w-8 h-8 text-gray-300" />
                        <span className="font-semibold text-sm">No call logs found</span>
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="mt-2 px-3 py-1 bg-blue-50 text-blue-600 rounded text-xs font-medium"
                        >
                          Clear Filters
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedLogs.map((item, index) => {
                    const isConnected = item.callStatus === "Connected" || item.callStatus === "Answered";
                    const isMissed = item.callStatus === "Missed";

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#f8fafc] dark:hover:bg-[#13243F]/60 transition-colors"
                      >
                        {/* Call direction icon — click to trigger AI outbound call */}
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => void handleTriggerAiCall(item)}
                            disabled={callingRowId === item.id}
                            title={`Trigger AI Call to ${item.entityPhone} via ${item.agentName || "Neha"}`}
                            className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center transition-all cursor-pointer hover:scale-110 active:scale-95 disabled:opacity-50 ${
                              isMissed
                                ? "bg-red-50 dark:bg-red-950 text-red-500 hover:bg-red-100"
                                : "bg-blue-50 dark:bg-blue-950 text-[#137BFF] hover:bg-blue-100"
                            }`}
                          >
                            {callingRowId === item.id ? (
                              <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : isMissed ? (
                              <PhoneMissed className="w-3.5 h-3.5" />
                            ) : (
                              <PhoneCall className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>

                        {/* Lead / Contact Info */}
                        <td className="py-2 px-4">
                          <div className="flex items-start gap-1.5">
                            <Link
                              href={`/crm-leads/${item.entityId}`}
                              className="p-0.5 rounded text-gray-400 hover:text-[#0B5CAB] transition-colors mt-0.5"
                              title="Open Record"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            <div>
                              <Link
                                href={`/crm-leads/${item.entityId}`}
                                className="font-semibold text-[#0B5CAB] hover:underline text-[12px] flex items-center gap-1"
                              >
                                <span>{item.entityName}</span>
                              </Link>
                              <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1.5 flex-wrap">
                                <a
                                  href={`tel:${String(item.entityPhone).replace(/\s+/g, "")}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300 active:scale-95 transition-all duration-150"
                                  title={`Call: ${item.entityPhone}`}
                                >
                                  <span>{item.entityPhone}</span>
                                </a>
                                <span className="text-gray-400">· {item.entityType} ID: {item.entityId}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Agent Name */}
                        <td className="py-2 px-3 whitespace-nowrap font-medium text-gray-700 dark:text-gray-300">
                          {item.agentName}
                        </td>

                        {/* Call Status */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              isConnected
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                : isMissed
                                ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
                                : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                            }`}
                          >
                            {item.callStatus}
                          </span>
                        </td>

                        {/* Lead Call Status */}
                        <td className="py-2 px-3 whitespace-nowrap text-[12px] text-gray-600 dark:text-gray-400">
                          {item.leadCallStatus}
                        </td>

                        {/* Agent Status */}
                        <td className="py-2 px-3 whitespace-nowrap text-[12px] text-gray-600 dark:text-gray-400">
                          {item.agentCallStatus}
                        </td>

                        {/* Call Type */}
                        <td className="py-2 px-3 whitespace-nowrap text-[12px] text-gray-700 dark:text-gray-300">
                          {item.callType}
                        </td>

                        {/* Call Duration (Target for Tour Step 14) */}
                        <td className="py-2 px-3 whitespace-nowrap font-mono text-[12px] text-gray-800 dark:text-gray-200">
                          {item.callDuration}
                        </td>

                        {/* Talk Time */}
                        <td className="py-2 px-3 whitespace-nowrap font-mono text-[12px] text-gray-600 dark:text-gray-400">
                          {item.talkTime}
                        </td>

                        {/* Call Recording Audio Player (Target for Tour Step 15) */}
                        <td
                          className="py-2 px-4 whitespace-nowrap min-w-[240px]"
                          id={index === 0 ? "tour-call-recording-player" : undefined}
                        >
                          <AudioPlayerCell
                            recordingUrl={item.recordingUrl}
                            durationSeconds={
                              item.callDuration ? parseInt(item.callDuration.replace(/[^0-9]/g, "")) || 0 : 0
                            }
                            recordId={item.id}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Bottom Pagination Bar */}
          <div className="p-3 border-t border-[#e2e8f0] dark:border-[#22365A] flex flex-wrap items-center justify-between gap-3 text-xs bg-white dark:bg-[#0E1C33]">
            <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
              <span>Items per page</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 border border-[#e2e8f0] dark:border-[#22365A] rounded bg-white dark:bg-[#13243F] font-semibold outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span className="font-semibold ml-2">Count: {totalCount}</span>
            </div>

            <div className="flex items-center gap-1.5 select-none">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="w-7 h-7 rounded-full border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40"
              >
                ‹
              </button>

              {Array.from({ length: totalPages }, (_, i) => {
                const pageNum = i + 1;
                const isActive = currentPage === pageNum;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center ${
                      isActive
                        ? "bg-[#137BFF] text-white shadow-xs"
                        : "border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="w-7 h-7 rounded-full border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40"
              >
                ›
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-[12px] text-[#94a3b8] py-4">
          © 2026 Converiqo. Powered by ORBIT Enterprise Technologies. All Rights Reserved
        </div>
      </div>
    </div>
  );
}
