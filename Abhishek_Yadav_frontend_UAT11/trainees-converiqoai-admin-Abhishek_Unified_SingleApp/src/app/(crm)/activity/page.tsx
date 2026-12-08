"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  ChevronDown,
  X,
  SlidersHorizontal,
  ExternalLink,
  FileText,
  Filter,
  Check,
  Bell,
  FolderKanban,
  UserCheck,
  Clock,
  Phone,
  PhoneMissed,
  PhoneOutgoing,
  Handshake,
  SquareUser,
} from "lucide-react";
import { ActivityLogItem } from "./data/activityData";
import { voiceAgentService } from "@/services/voiceAgentService";
import { crmOperationsService } from "@/services/crmOperationsService";
import AudioPlayerCell from "./components/AudioPlayerCell";
import AttachmentModal from "./components/AttachmentModal";
import ColumnVisibilityModal, { ColumnConfig } from "./components/ColumnVisibilityModal";

const DEFAULT_COLUMNS: ColumnConfig[] = [
  { id: "type", label: "Type", visible: true },
  { id: "datetime", label: "Date & Time", visible: true },
  { id: "lead", label: "Lead / Contact Info", visible: true },
  { id: "performedBy", label: "Performed by", visible: true },
  { id: "callStatus", label: "Call Status", visible: true },
  { id: "callType", label: "Type", visible: true },
  { id: "meetingType", label: "Meeting Type", visible: true },
  { id: "duration", label: "Duration", visible: true },
  { id: "time", label: "Time", visible: true },
  { id: "method", label: "Method", visible: true },
  { id: "recording", label: "Recording", visible: true },
  { id: "attachment", label: "Attachment", visible: true },
];

export default function ActivityLogsPage() {
  // Activity master records
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadActivities = async () => {
      try {
        const [sessRes, fuRes, tasksRes] = await Promise.allSettled([
          voiceAgentService.getSessions(),
          crmOperationsService.getFollowUps({ limit: 100 }),
          crmOperationsService.getTasks({ limit: 100 }),
        ]);

        if (!mounted) return;
        const items: ActivityLogItem[] = [];
        const fmtDate = (d: Date) =>
          Number.isNaN(d.getTime())
            ? "N/A"
            : `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
        const fmtTime = (d: Date) =>
          Number.isNaN(d.getTime())
            ? "N/A"
            : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

        if (sessRes.status === "fulfilled") {
          const rawSessList = Array.isArray((sessRes.value as any)?.data)
            ? (sessRes.value as any).data
            : Array.isArray(sessRes.value)
            ? sessRes.value
            : [];
          rawSessList.forEach((s: any, idx: number) => {
            const dt = s.time ? new Date(s.time) : new Date();
            const dur = Number(s.durationSeconds) || 0;
            const statusNorm = String(s.status || "").toUpperCase();
            const isMissed = ["MISSED", "NO_ANSWER", "FAILED", "BUSY"].includes(statusNorm);
            items.push({
              id: String(s.callSid || `call-${idx}`),
              type: "call",
              iconType: isMissed ? "call-missed" : "call-incoming",
              createdDate: fmtDate(dt),
              createdTime: fmtTime(dt),
              leadName: String(s.callerName || s.caller || "Voice Caller"),
              leadId: String(s.leadId || s.callSid || `call-${idx}`),
              phone: s.caller || undefined,
              performedBy: String(s.agentName || "Voice AI"),
              createdBy: String(s.agentName || "Voice AI"),
              callStatus: isMissed ? "Missed" : dur > 0 || statusNorm === "COMPLETED" ? "Connected" : "Not Connected",
              callType: "INBOUND",
              meetingType: "N/A",
              duration: dur,
              talkTime: dur,
              scheduleTime: "N/A",
              method: "Cloud Dialer",
              recordingUrl: s.recordingUrl || null,
              recordingDuration: dur,
            });
          });
        }

        if (fuRes.status === "fulfilled" && Array.isArray(fuRes.value)) {
          fuRes.value.forEach((f: any, idx: number) => {
            const dt = f.scheduledAt || f.createdAt ? new Date(f.scheduledAt || f.createdAt) : new Date();
            items.push({
              id: String(f.id || `fu-${idx}`),
              type: "meeting",
              iconType: "meeting",
              createdDate: fmtDate(dt),
              createdTime: fmtTime(dt),
              leadName: String(f.leadName || f.contactName || "Lead Follow-up"),
              leadId: String(f.leadId || f.id || `fu-${idx}`),
              performedBy: String(f.assignedTo || "Sales Ops"),
              createdBy: String(f.assignedTo || "Sales Ops"),
              callStatus: "N/A",
              callType: "MEETING",
              meetingType: "In-Person",
              duration: 0,
              talkTime: 0,
              scheduleTime: Number.isNaN(dt.getTime()) ? "N/A" : `Scheduled: ${fmtDate(dt)} ${fmtTime(dt)}`,
              method: "Manual Entry (Web)",
              attachment: f.notes
                ? { name: "Follow-up Notes", type: "notes", content: String(f.notes) }
                : null,
            });
          });
        }

        if (tasksRes.status === "fulfilled" && Array.isArray(tasksRes.value)) {
          tasksRes.value.forEach((t: any, idx: number) => {
            const dt = t.createdAt ? new Date(t.createdAt) : new Date();
            items.push({
              id: String(t.id || `task-${idx}`),
              type: "meeting",
              iconType: "meeting",
              createdDate: fmtDate(dt),
              createdTime: fmtTime(dt),
              leadName: String(t.title || "CRM Task"),
              leadId: String(t.id || `task-${idx}`),
              performedBy: String(t.assignee || "Team"),
              createdBy: String(t.assignee || "Team"),
              callStatus: "N/A",
              callType: "MEETING",
              meetingType: "In-Person",
              duration: 0,
              talkTime: 0,
              scheduleTime: t.dueDate ? `Due: ${t.dueDate}` : "N/A",
              method: "Manual Entry (Web)",
              attachment: t.description
                ? { name: "Task Details", type: "notes", content: String(t.description) }
                : null,
            });
          });
        }

        setLogs(items);
      } catch {
        // Keep empty array on error
      }
    };
    void loadActivities();
    return () => {
      mounted = false;
    };
  }, []);

  // Top header status bar states matching screenshot
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Top-right Scope Button: All ⌵
  const [typeScope, setTypeScope] = useState<"All" | "Calls" | "Meetings" | "Recordings">("All");
  const [showTypeScopeDropdown, setShowTypeScopeDropdown] = useState(false);

  // Filter bar states
  const [searchField, setSearchField] = useState<"Id" | "Lead" | "Phone" | "Agent">("Id");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("All");
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [selectedCreatedBy, setSelectedCreatedBy] = useState("All");
  const [showCreatedByDropdown, setShowCreatedByDropdown] = useState(false);
  const [dateFilter, setDateFilter] = useState("All Time");
  const [showDateDropdown, setShowDateDropdown] = useState(false);

  // Pagination states matching screenshot (Items per page: 20, Count: 96)
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Columns & Modal states
  const [columns, setColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMNS);
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [activeAttachmentItem, setActiveAttachmentItem] = useState<ActivityLogItem | null>(null);

  // Table horizontal scroll synchronization
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0); // 0 to 1

  const handleTableScroll = () => {
    if (!tableContainerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = tableContainerRef.current;
    const maxScroll = scrollWidth - clientWidth;
    if (maxScroll > 0) {
      setScrollProgress(scrollLeft / maxScroll);
    }
  };

  // Close open dropdowns on outside click
  useEffect(() => {
    const handleGlobalClick = () => {
      setShowStatusDropdown(false);
      setShowTeamDropdown(false);
      setShowCampaignDropdown(false);
      setShowNotifications(false);
      setShowTypeScopeDropdown(false);
      setShowSearchFieldDropdown(false);
      setShowAgentDropdown(false);
      setShowCreatedByDropdown(false);
      setShowDateDropdown(false);
    };
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  const isColVisible = (colId: string) => columns.find((c) => c.id === colId)?.visible ?? true;

  // Filtered dataset
  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (typeScope === "Calls" && item.type !== "call") return false;
      if (typeScope === "Meetings" && item.type !== "meeting") return false;
      if (typeScope === "Recordings" && !item.recordingUrl) return false;

      if (selectedAgent !== "All" && item.performedBy !== selectedAgent) return false;
      if (selectedCreatedBy !== "All" && item.createdBy !== selectedCreatedBy) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        if (searchField === "Id") return item.id.includes(q) || item.leadId.includes(q);
        if (searchField === "Lead") return item.leadName.toLowerCase().includes(q);
        if (searchField === "Phone") return item.phone ? item.phone.toLowerCase().includes(q) : false;
        if (searchField === "Agent") return item.performedBy.toLowerCase().includes(q);
      }

      return true;
    });
  }, [logs, typeScope, selectedAgent, selectedCreatedBy, searchQuery, searchField]);

  const totalCount = filteredLogs.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, currentPage, pageSize]);

  const handleClearFilters = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchQuery("");
    setSelectedAgent("All");
    setSelectedCreatedBy("All");
    setDateFilter("All Time");
    setTypeScope("All");
    setCurrentPage(1);
  };

  const handleToggleColumn = (id: string) => {
    setColumns((prev) =>
      prev.map((col) => (col.id === id ? { ...col, visible: !col.visible } : col))
    );
  };

  const handleResetColumns = () => {
    setColumns(DEFAULT_COLUMNS);
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-3 pb-8 font-sans">
      {/* ─────────────────────────────────────────────────────────────
          1. TOP RIGHT STATUS BAR (Matching Screenshots 1, 2, 3 exactly)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-end sm:items-center justify-end gap-2 pt-0.5">
        <div className="flex items-center gap-2 text-xs">
          {/* Status Pill: ● Active ⌵ */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowStatusDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-2 hover:bg-gray-50 transition-colors font-medium shadow-2xs cursor-pointer"
            >
              <span className={`w-2 h-2 rounded-full ${activeStatus === "Active" ? "bg-emerald-500" : activeStatus === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
              <span>{activeStatus}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showStatusDropdown && (
              <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {(["Active", "Away", "In Call", "Offline"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setActiveStatus(st);
                      setShowStatusDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${st === "Active" ? "bg-emerald-500" : st === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
                    {st}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Team Pill: Enterprise Inbound ⌵ */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowTeamDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium shadow-2xs cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedTeam}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showTeamDropdown && (
              <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {["Enterprise Inbound", "Enterprise Sales", "Inbound Support", "VIP Field Ops"].map((team) => (
                  <button
                    key={team}
                    type="button"
                    onClick={() => {
                      setSelectedTeam(team);
                      setShowTeamDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between"
                  >
                    {team}
                    {selectedTeam === team && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notification Bell with red counter badge 1 */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowNotifications((prev) => !prev)}
              aria-label="Notifications"
              className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative hover:bg-gray-100 shadow-2xs cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[11px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
                1
              </span>
            </button>
            {showNotifications && (
              <div className="absolute right-0 mt-1 w-72 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-xl p-3 z-40 text-xs">
                <div className="font-semibold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-1.5 mb-2 flex items-center justify-between">
                  <span>Recent Activity Alerts</span>
                  <span className="text-[11px] text-[#137BFF] font-normal cursor-pointer">Mark all read</span>
                </div>
                <div className="p-2 rounded bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
                  <p className="font-medium text-blue-900 dark:text-blue-200">New call recording available</p>
                  <p className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">Lead #1454232 Books Enterprise call completed (34s).</p>
                </div>
              </div>
            )}
          </div>

          {/* Workspace / Campaign selector pill */}
          <div className="relative hidden sm:block" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowCampaignDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-[4px] bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium shadow-2xs cursor-pointer"
            >
              <FolderKanban className="w-3.5 h-3.5 text-gray-500" />
              <span>{selectedCampaign}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showCampaignDropdown && (
              <div className="absolute right-0 mt-1 w-52 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {["Career Counse...", "Voice AI Outbound", "BFSI Tech Support", "Enterprise Sales 2026"].map((camp) => (
                  <button
                    key={camp}
                    type="button"
                    onClick={() => {
                      setSelectedCampaign(camp);
                      setShowCampaignDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center justify-between"
                  >
                    {camp}
                    {selectedCampaign === camp && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. TOP-RIGHT BLUE SCOPE BUTTON: "All ⌵" matching screenshots
         ───────────────────────────────────────────────────────────── */}
      <div className="flex justify-end pt-1" onClick={(e) => e.stopPropagation()}>
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowTypeScopeDropdown((prev) => !prev)}
            className="h-9 px-6 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-bold text-xs inline-flex items-center gap-2 transition-all shadow-xs cursor-pointer"
          >
            <span>{typeScope}</span>
            <ChevronDown className="w-3.5 h-3.5 text-white" />
          </button>
          {showTypeScopeDropdown && (
            <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-40 text-xs">
              {(["All", "Calls", "Meetings", "Recordings"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    setTypeScope(sc);
                    setShowTypeScopeDropdown(false);
                    setCurrentPage(1);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between"
                >
                  <span>{sc}</span>
                  {typeScope === sc && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. FILTER SECTION (Exact outline & dimensions from Screenshot 1)
         ───────────────────────────────────────────────────────────── */}
      <div className="space-y-2.5">
        {/* Row 1: Search by Id with 1px solid blue border */}
        <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center border border-[#137BFF] rounded-[4px] overflow-hidden bg-white dark:bg-[#0E1C33] h-9 w-full max-w-sm shadow-2xs">
            {/* Field Selector Dropdown: ⌵ Id without divider border */}
            <div className="relative bg-white dark:bg-[#0E1C33] h-full flex items-center">
              <button
                type="button"
                onClick={() => setShowSearchFieldDropdown((prev) => !prev)}
                className="px-3 h-full text-xs font-semibold text-[#137BFF] flex items-center gap-1 hover:bg-blue-50/40 cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5 text-[#137BFF]" />
                <span>{searchField}</span>
              </button>
              {showSearchFieldDropdown && (
                <div className="absolute left-0 top-10 w-28 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-40 text-xs">
                  {(["Id", "Lead", "Phone", "Agent"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setSearchField(f);
                        setShowSearchFieldDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-blue-900/40"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Input placeholder: "Search by Id" */}
            <input
              type="text"
              placeholder={`Search by ${searchField}`}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2 text-xs flex-1 bg-transparent outline-none text-[#181818] dark:text-white placeholder:text-gray-400 font-sans"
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
        </div>

        {/* Row 2: Agent, Created By, Date Filters, Clear Button */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-center" onClick={(e) => e.stopPropagation()}>
          {/* Box 1: [ 🪪 Agent ] with blue border */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAgentDropdown((prev) => !prev)}
              className="w-full h-9 px-3 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#0E1C33] text-[#137BFF] text-xs font-semibold inline-flex items-center hover:bg-blue-50/30 transition-colors shadow-2xs cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <SquareUser className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="truncate">{selectedAgent === "All" ? "Agent" : selectedAgent}</span>
              </div>
            </button>
            {showAgentDropdown && (
              <div className="absolute left-0 mt-1 w-full bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {["All", "Charles Hamilton", "Arya Jha", "Tarun Bhagat", "Meherunissa Qadri"].map((ag) => (
                  <button
                    key={ag}
                    type="button"
                    onClick={() => {
                      setSelectedAgent(ag);
                      setShowAgentDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between"
                  >
                    <span>{ag}</span>
                    {selectedAgent === ag && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Box 2: [ 🪪 Created By ] with blue border */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCreatedByDropdown((prev) => !prev)}
              className="w-full h-9 px-3 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#0E1C33] text-[#137BFF] text-xs font-semibold inline-flex items-center hover:bg-blue-50/30 transition-colors shadow-2xs cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <SquareUser className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="truncate">{selectedCreatedBy === "All" ? "Created By" : selectedCreatedBy}</span>
              </div>
            </button>
            {showCreatedByDropdown && (
              <div className="absolute left-0 mt-1 w-full bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {["All", "Charles Hamilton", "Arya Jha", "Cloud Dialer"].map((cb) => (
                  <button
                    key={cb}
                    type="button"
                    onClick={() => {
                      setSelectedCreatedBy(cb);
                      setShowCreatedByDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between"
                  >
                    <span>{cb}</span>
                    {selectedCreatedBy === cb && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Box 3: [ 🕒 Date Filters ] with blue border */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDateDropdown((prev) => !prev)}
              className="w-full h-9 px-3 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#0E1C33] text-[#137BFF] text-xs font-semibold inline-flex items-center hover:bg-blue-50/30 transition-colors shadow-2xs cursor-pointer"
            >
              <div className="flex items-center gap-2 truncate">
                <Clock className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="truncate">{dateFilter === "All Time" ? "Date Filters" : dateFilter}</span>
              </div>
            </button>
            {showDateDropdown && (
              <div className="absolute left-0 mt-1 w-full bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {["All Time", "Today", "September 2026", "July 2026"].map((df) => (
                  <button
                    key={df}
                    type="button"
                    onClick={() => {
                      setDateFilter(df);
                      setShowDateDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between"
                  >
                    <span>{df}</span>
                    {dateFilter === df && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Box 4: [ Clear ⓧ ] Salmon/Coral background matching screenshot */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="w-full h-9 px-4 rounded-[4px] bg-[#E57373] hover:bg-[#EF5350] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-2xs cursor-pointer"
          >
            <span>Clear</span>
            <X className="w-4 h-4 rounded-full bg-white/20 p-0.5" />
          </button>
        </div>

        {/* Small Box below filter row on the right: [ 🎛 | [X] ] */}
        <div className="flex justify-end pt-0.5">
          <div className="inline-flex items-center border border-[#137BFF] rounded-[4px] overflow-hidden bg-white dark:bg-[#0E1C33] shadow-2xs">
            <button
              type="button"
              onClick={() => setIsColumnModalOpen(true)}
              title="Configure Columns"
              className="p-1.5 px-2 hover:bg-blue-50 text-[#137BFF] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              title="Reset Filters"
              className="p-1.5 px-2 bg-[#137BFF] hover:bg-[#0B5FD3] text-white transition-colors cursor-pointer flex items-center justify-center border-l border-[#137BFF]"
            >
              <X className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. ACTIVITY DATA TABLE (Matching Screenshots 1, 2, 3 exactly)
         ───────────────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-[#0E1C33] border border-gray-100 dark:border-gray-800 rounded-[4px] shadow-xs overflow-hidden">
        <div
          ref={tableContainerRef}
          onScroll={handleTableScroll}
          className="overflow-x-auto w-full no-scrollbar"
        >
          <table className="w-full text-left border-collapse text-xs">
            {/* Table Header: Headers in bold blue #137BFF matching Screenshot 3 */}
            <thead>
              <tr className="bg-white dark:bg-[#0E1C33] border-b border-gray-100 dark:border-gray-800 text-[12px] font-bold text-[#137BFF] whitespace-nowrap">
                {isColVisible("type") && <th className="py-2.5 px-3 w-12 text-center" />}
                {isColVisible("datetime") && <th className="py-2.5 px-3 w-36 text-gray-500 font-semibold" />}
                {isColVisible("lead") && <th className="py-2.5 px-4 min-w-[200px]" />}
                {isColVisible("performedBy") && <th className="py-2.5 px-3 min-w-[130px] text-[#137BFF]">Performed by</th>}
                {isColVisible("callStatus") && <th className="py-2.5 px-3 min-w-[110px] text-[#137BFF]">Call Status</th>}
                {isColVisible("callType") && <th className="py-2.5 px-3 min-w-[100px] text-[#137BFF]">Type</th>}
                {isColVisible("meetingType") && <th className="py-2.5 px-3 min-w-[120px] text-[#137BFF]">Meeting Type</th>}
                {isColVisible("duration") && <th className="py-2.5 px-3 w-20 text-center text-[#137BFF]">Duration</th>}
                {isColVisible("time") && <th className="py-2.5 px-3 min-w-[160px] text-[#137BFF]">Time</th>}
                {isColVisible("method") && <th className="py-2.5 px-3 min-w-[130px] text-[#137BFF]">Method</th>}
                {isColVisible("recording") && <th className="py-2.5 px-3 min-w-[240px] text-[#137BFF]">Recording</th>}
                {isColVisible("attachment") && <th className="py-2.5 px-3 min-w-[120px] text-[#137BFF]">Attachment</th>}
              </tr>
            </thead>

            {/* Alternating Row backgrounds matching screenshot */}
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
              {paginatedLogs.map((item, idx) => {
                const isEvenRow = idx % 2 === 1;
                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      isEvenRow ? "bg-[#F8FAFD] dark:bg-[#13243F]/30" : "bg-white dark:bg-[#0E1C33]"
                    } hover:bg-[#EEF4FF] dark:hover:bg-[#13243F]/60`}
                  >
                    {/* Col 1: Type Icon */}
                    {isColVisible("type") && (
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {item.type === "meeting" ? (
                          <div className="w-6 h-6 mx-auto rounded-full bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-[#137BFF]">
                            <Handshake className="w-3.5 h-3.5" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 mx-auto rounded-full bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-[#137BFF]">
                            <PhoneOutgoing className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </td>
                    )}

                    {/* Col 2: Date & Time */}
                    {isColVisible("datetime") && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="text-[12px] font-medium text-gray-800 dark:text-gray-200">
                          {item.createdDate}
                        </div>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400">
                          {item.createdTime}
                        </div>
                      </td>
                    )}

                    {/* Col 3: Lead Info */}
                    {isColVisible("lead") && (
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="flex items-start gap-1.5">
                          <Link
                            href={`/crm-leads/${item.leadId}`}
                            className="p-0.5 rounded text-gray-400 hover:text-[#137BFF] transition-colors mt-0.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                          <div>
                            {item.leadName ? (
                              <Link
                                href={`/crm-leads/${item.leadId}`}
                                className="font-semibold text-[#137BFF] hover:underline text-[12px] block"
                              >
                                {item.leadName}
                              </Link>
                            ) : null}
                            <div className="text-[11px] text-gray-500 dark:text-gray-400">
                              {item.phone && <span className="block text-[#137BFF]/80 font-medium">{item.phone}</span>}
                              <span>Lead ID: {item.leadId}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                    )}

                    {/* Col 4: Performed by */}
                    {isColVisible("performedBy") && (
                      <td className="py-3 px-3 whitespace-nowrap text-gray-700 dark:text-gray-300 font-medium">
                        {item.performedBy}
                      </td>
                    )}

                    {/* Col 5: Call Status */}
                    {isColVisible("callStatus") && (
                      <td className="py-3 px-3 whitespace-nowrap text-gray-700 dark:text-gray-300">
                        {item.callStatus}
                      </td>
                    )}

                    {/* Col 6: Type (e.g. Outgoing, OUTBOUND, MEETING) */}
                    {isColVisible("callType") && (
                      <td className="py-3 px-3 whitespace-nowrap text-gray-700 dark:text-gray-300">
                        {item.callType}
                      </td>
                    )}

                    {/* Col 7: Meeting Type (e.g. GOOGLE MEET, ZOOM, N/A) */}
                    {isColVisible("meetingType") && (
                      <td className="py-3 px-3 whitespace-nowrap text-gray-700 dark:text-gray-300">
                        {item.meetingType}
                      </td>
                    )}

                    {/* Col 8: Duration (0) */}
                    {isColVisible("duration") && (
                      <td className="py-3 px-3 text-center whitespace-nowrap text-gray-700 dark:text-gray-300 font-mono">
                        {item.duration}
                      </td>
                    )}

                    {/* Col 9: Time (N/A or Schedule) */}
                    {isColVisible("time") && (
                      <td className="py-3 px-3 text-[11px] text-gray-600 dark:text-gray-400 whitespace-pre-line leading-tight">
                        {item.scheduleTime}
                      </td>
                    )}

                    {/* Col 10: Method (Manual Entry, Manual Entry (Web)) */}
                    {isColVisible("method") && (
                      <td className="py-3 px-3 whitespace-nowrap text-gray-700 dark:text-gray-300">
                        {item.method}
                      </td>
                    )}

                    {/* Col 11: Recording Player (--:-- ━━━━━●━━━━━ --:-- 1x ↓ ▶) */}
                    {isColVisible("recording") && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <AudioPlayerCell
                          recordingUrl={item.recordingUrl}
                          durationSeconds={item.recordingDuration || item.duration}
                          recordId={item.id}
                        />
                      </td>
                    )}

                    {/* Col 12: Attachment (N/A or View Attachment) */}
                    {isColVisible("attachment") && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        {item.attachment ? (
                          <button
                            type="button"
                            onClick={() => setActiveAttachmentItem(item)}
                            className="text-[#137BFF] hover:underline font-semibold text-[11px] cursor-pointer"
                          >
                            View Attachment
                          </button>
                        ) : (
                          <span className="text-[12px] text-gray-400">N/A</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Custom Blue Horizontal Scroll Indicator matching Screenshot 1, 2, 3 */}
        <div className="h-1 w-full bg-gray-100 dark:bg-gray-800 relative">
          <div
            className="h-1 bg-[#137BFF] rounded-full transition-all duration-75"
            style={{
              width: "35%",
              marginLeft: `${scrollProgress * 65}%`,
            }}
          />
        </div>

        {/* Table Pagination Footer matching screenshot: Items per page 20, Count: 96, < [1] 2 3 ... 5 > */}
        <div className="p-3 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3 text-xs bg-white dark:bg-[#0E1C33]">
          {/* Left: Items per page & Total count 96 */}
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
            <span>Items per page</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 border border-gray-200 dark:border-gray-700 rounded-[4px] bg-white dark:bg-[#0E1C33] font-semibold outline-none cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="font-semibold ml-2 text-gray-700 dark:text-gray-300">
              Count: {totalCount}
            </span>
          </div>

          {/* Right: Circular pagination buttons */}
          <div className="flex items-center gap-1.5 select-none">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              aria-label="Previous Page"
              className="w-7 h-7 rounded-full border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
            >
              ‹
            </button>

            {[1, 2, 3].map((pageNum) => {
              const isActive = currentPage === pageNum;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#137BFF] text-white shadow-2xs"
                      : "border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100"
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <span className="px-1 text-gray-400">...</span>

            <button
              type="button"
              onClick={() => setCurrentPage(5)}
              className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center border border-gray-200 dark:border-gray-700 text-gray-700 hover:bg-gray-100 cursor-pointer ${
                currentPage === 5 ? "bg-[#137BFF] text-white shadow-2xs" : ""
              }`}
            >
              5
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              aria-label="Next Page"
              className="w-7 h-7 rounded-full border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40 cursor-pointer"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          5. BOTTOM WATERMARK COPYRIGHT matching screenshots
         ───────────────────────────────────────────────────────────── */}
      <div className="pt-6 pb-2 text-center text-xs text-[#94a3b8]">
        © 2026 <span className="font-semibold text-[#137BFF]">ORBIT</span>. Powered by ORBIT Enterprise Technologies.
        <div className="mt-0.5">All Rights Reserved</div>
      </div>

      {/* Attachment Preview Modal */}
      <AttachmentModal
        isOpen={!!activeAttachmentItem}
        onClose={() => setActiveAttachmentItem(null)}
        item={activeAttachmentItem}
      />

      {/* Column Visibility Customizer Modal */}
      <ColumnVisibilityModal
        isOpen={isColumnModalOpen}
        onClose={() => setIsColumnModalOpen(false)}
        columns={columns}
        onToggleColumn={handleToggleColumn}
        onResetColumns={handleResetColumns}
      />
    </div>
  );
}
