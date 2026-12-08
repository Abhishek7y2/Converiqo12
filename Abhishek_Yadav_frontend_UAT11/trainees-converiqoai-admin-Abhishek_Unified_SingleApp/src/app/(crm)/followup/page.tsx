"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  CalendarClock,
  Plus,
  Search,
  ChevronDown,
  X,
  Phone,
  Mail,
  Users,
  Check,
  Bell,
  Calendar,
  AlertTriangle,
  Clock,
  RefreshCw,
  SlidersHorizontal,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Building2,
  PhoneCall,
  Inbox,
} from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import { FollowUpRecord, FollowUpStatus } from "@/types/crmOperations";
import crmOperationsService from "@/services/crmOperationsService";
import NewFollowUpModal from "./components/NewFollowUpModal";

type ActiveTabScope = "PLANNED" | "RESCHEDULED" | "PENDING" | "MISSED" | "DONE" | "CANCELLED";

function normalizeFollowUpStatus(raw?: string): FollowUpStatus {
  const upper = (raw || "PLANNED").toUpperCase();
  const map: Record<string, FollowUpStatus> = {
    PLANNED: "Planned",
    RESCHEDULED: "Rescheduled",
    PENDING: "Pending",
    MISSED: "Missed",
    DONE: "Done",
    CANCELLED: "Cancelled",
  };
  return map[upper] || "Planned";
}

export default function FollowUpPage() {
  const [followups, setFollowups] = useState<FollowUpRecord[]>([]);

  const loadFollowUps = useCallback(async () => {
    try {
      const list = await crmOperationsService.getFollowUps({ limit: 100 });
      const mapped: FollowUpRecord[] = list.map((f) => {
        const ts = f.scheduledAt ? new Date(f.scheduledAt).getTime() : Date.now();
        const isOverdue = ts < Date.now() && normalizeFollowUpStatus(f.status) === "Planned";
        return {
          id: f.id,
          type: (f.type as FollowUpRecord["type"]) || "Call",
          status: normalizeFollowUpStatus(f.status),
          subStatus: f.status || "Scheduled",
          scheduledAt: f.scheduledAt ? new Date(f.scheduledAt).toLocaleString() : "",
          scheduledTimestamp: ts,
          ageCountdown: isOverdue ? "Overdue" : "Upcoming",
          isOverdue,
          agent: f.agent || "Agent",
          contactName: f.contactName || f.title || "Contact",
          contactPhone: f.contactPhone || "",
          contactEmail: f.contactEmail || "",
          createdAt: f.createdAt ? new Date(f.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
          createdBy: f.agent || "System",
          reason: f.reason || f.notes || "",
          location: "Office",
          linkedRecordName: f.contactName || f.title || "",
        };
      });
      setFollowups(mapped);
    } catch (err) {
      console.error("Failed to fetch follow-ups:", err);
    }
  }, []);

  useEffect(() => {
    void loadFollowUps();
  }, [loadFollowUps]);

  useCrmRealtimeEvent(
    ["crm.followup.scheduled", "crm.followup.updated", "crm.reminder.sent"],
    () => {
      void loadFollowUps();
    }
  );

  // Top bar dropdown states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Tab Scope matching screenshot
  const [activeTab, setActiveTab] = useState<ActiveTabScope>("PLANNED");

  // Filter toolbar states
  const [searchField, setSearchField] = useState<"Name" | "ID" | "Phone">("Name");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("All");
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [selectedSort, setSelectedSort] = useState("Scheduled Date");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState("All");
  const [showEntityDropdown, setShowEntityDropdown] = useState(false);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("All");
  const [showStatusFilterDropdown, setShowStatusFilterDropdown] = useState(false);
  const [selectedSubStatus, setSelectedSubStatus] = useState("All");
  const [showSubStatusDropdown, setShowSubStatusDropdown] = useState(false);
  const [selectedSource, setSelectedSource] = useState("All");
  const [showSourceDropdown, setShowSourceDropdown] = useState(false);
  const [dateFilter, setDateFilter] = useState("All Time");
  const [showDateDropdown, setShowDateDropdown] = useState(false);

  // Selection & Modal states
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Pagination states
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const metrics = useMemo(() => {
    return {
      total: followups.length,
      planned: followups.filter((f) => f.status === "Planned").length,
      pending: followups.filter((f) => f.status === "Pending").length,
      rescheduled: followups.filter((f) => f.status === "Rescheduled").length,
      cancelled: followups.filter((f) => f.status === "Cancelled").length,
      done: followups.filter((f) => f.status === "Done").length,
      missed: followups.filter((f) => f.status === "Missed").length,
    };
  }, [followups]);

  // Filtered dataset calculation
  const filteredFollowups = useMemo(() => {
    return followups.filter((item) => {
      // Tab scope filter
      if (activeTab === "PLANNED" && item.status !== "Planned") return false;
      if (activeTab === "RESCHEDULED" && item.status !== "Rescheduled") return false;
      if (activeTab === "PENDING" && item.status !== "Pending") return false;
      if (activeTab === "MISSED" && item.status !== "Missed") return false;
      if (activeTab === "DONE" && item.status !== "Done") return false;
      if (activeTab === "CANCELLED" && item.status !== "Cancelled") return false;

      // Status dropdown filter
      if (selectedStatusFilter !== "All" && item.status !== selectedStatusFilter) return false;

      // Agent filter
      if (selectedAgent !== "All" && item.agent !== selectedAgent) return false;

      // Entity filter
      if (selectedEntity !== "All" && (selectedEntity === "Lead" ? !item.leadId : !!item.leadId)) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        if (searchField === "Name") {
          return item.contactName.toLowerCase().includes(q);
        }
        if (searchField === "ID") {
          return item.id.toLowerCase().includes(q) || (item.leadId ? item.leadId.includes(q) : false);
        }
        if (searchField === "Phone") {
          return item.contactPhone.toLowerCase().includes(q);
        }
      }

      return true;
    });
  }, [
    followups,
    activeTab,
    selectedStatusFilter,
    selectedAgent,
    selectedEntity,
    searchQuery,
    searchField,
  ]);

  const totalCount = filteredFollowups.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const paginatedFollowups = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredFollowups.slice(start, start + pageSize);
  }, [filteredFollowups, currentPage, pageSize]);

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedAgent("All");
    setSelectedLocation("All");
    setSelectedSort("Scheduled Date");
    setSelectedEntity("All");
    setSelectedStatusFilter("All");
    setSelectedSubStatus("All");
    setSelectedSource("All");
    setDateFilter("All Time");
    setCurrentPage(1);
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(paginatedFollowups.map((f) => f.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleMarkAsDone = async (id: string, name: string) => {
    try {
      await crmOperationsService.completeFollowUp(id);
      setFollowups((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: "Done" as FollowUpStatus } : f))
      );
      showToast(`Follow-up for ${name} marked as Done.`);
    } catch (err) {
      console.error("Failed to complete follow-up:", err);
      showToast(`Failed to mark follow-up for ${name} as Done.`);
    }
  };

  const handleCancelFollowUp = async (id: string, name: string) => {
    try {
      await crmOperationsService.cancelFollowUp(id);
      setFollowups((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: "Cancelled" as FollowUpStatus } : f))
      );
      showToast(`Follow-up for ${name} cancelled.`);
    } catch (err) {
      console.error("Failed to cancel follow-up:", err);
      showToast(`Failed to cancel follow-up for ${name}.`);
    }
  };

  const handleCreateFollowUp = async (newRecord: FollowUpRecord) => {
    try {
      const scheduledAt = newRecord.scheduledTimestamp
        ? new Date(newRecord.scheduledTimestamp).toISOString()
        : newRecord.scheduledAt || new Date().toISOString();
      const created = await crmOperationsService.createFollowUp({
        title: `Follow-up with ${newRecord.contactName}`,
        type: (newRecord.type || "CALL").toUpperCase(),
        status: "PLANNED",
        scheduledAt,
        notes: newRecord.reason,
        reason: newRecord.reason,
        agent: newRecord.agent,
        contactName: newRecord.contactName,
        contactPhone: newRecord.contactPhone,
        contactEmail: newRecord.contactEmail,
      });
      setFollowups((prev) => [{ ...newRecord, id: created.id || newRecord.id }, ...prev]);
      showToast(`Scheduled new follow-up for ${newRecord.contactName}.`);
    } catch (err) {
      console.error("Failed to create follow-up:", err);
      showToast(`Failed to schedule follow-up for ${newRecord.contactName}.`);
    }
  };

  const getStatusBadge = (status: FollowUpStatus) => {
    const styles: Record<FollowUpStatus, string> = {
      Planned: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
      Rescheduled: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
      Pending: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
      Missed: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
      Done: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
      Cancelled: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700",
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${styles[status]}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-3 pb-8">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2 rounded-[4px] shadow-lg text-xs font-semibold bg-[#071A3B] text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Universal Ribbon Header */}
      <CrmSectionTabs activeTab="follow-up" />

      {/* Maglo Sub-Header Controls Row matching screenshot */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] px-4 py-2.5 flex items-center justify-between shadow-2xs">
        {/* Left Title with Branding */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-bold text-lg tracking-tight text-[#071A3B] dark:text-white">
            <span className="text-[#137BFF]">maglo</span>
            <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#0B5FD3] border border-blue-200 dark:border-blue-800">
              Follow-up Operations
            </span>
          </div>
        </div>

        {/* Right Topbar Action Pills */}
        <div className="flex items-center gap-2 text-xs">
          {/* Status Pill: ● Active ⌵ */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStatusDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-2 hover:bg-gray-50 transition-colors font-medium"
            >
              <span className={`w-2 h-2 rounded-full ${activeStatus === "Active" ? "bg-emerald-500" : activeStatus === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
              <span>{activeStatus}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showStatusDropdown && (
              <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {(["Active", "Away", "In Call", "Offline"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setActiveStatus(st);
                      setShowStatusDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center gap-2"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${st === "Active" ? "bg-emerald-500" : st === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
                    {st}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Team Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowTeamDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium"
            >
              <Users className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedTeam}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showTeamDropdown && (
              <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["Enterprise Inbound", "Enterprise Sales", "Inbound Support", "VIP Field Ops"].map((team) => (
                  <button
                    key={team}
                    type="button"
                    onClick={() => {
                      setSelectedTeam(team);
                      setShowTeamDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center justify-between"
                  >
                    {team}
                    {selectedTeam === team && <Check className="w-3 h-3 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Campaign Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCampaignDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium"
            >
              <span>{selectedCampaign}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showCampaignDropdown && (
              <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["Career Counse...", "Q4 Enterprise Push", "Inbound Callback 2026"].map((camp) => (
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
                    {selectedCampaign === camp && <Check className="w-3 h-3 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notification Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications((prev) => !prev)}
              aria-label="Notifications"
              className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative hover:bg-gray-100"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
                1
              </span>
            </button>
          </div>

          {/* Schedule Follow-up + Button */}
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-semibold text-xs inline-flex items-center gap-1 shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Schedule Follow-Up</span>
          </button>
        </div>
      </div>

      {/* Top Banner Notice matching screenshot */}
      <div className="text-[11px] text-gray-500 dark:text-gray-400 pl-1 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
        <span>Data shown in these cards covers the previous 90 days.</span>
      </div>

      {/* 7 Metric KPI Status Tiles matching screencapture-maglo-makunaiglobal-ai-followup-*.png */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {/* Card 1: Total */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
          <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Total</span>
          <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-[#137BFF] mx-auto">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">
            {metrics.total}
          </div>
        </div>

        {/* Card 2: Planned */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
          <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Planned</span>
          <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 mx-auto">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">
            {metrics.planned}
          </div>
        </div>

        {/* Card 3: Pending */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
          <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Pending</span>
          <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 mx-auto">
            <Clock className="w-5 h-5" />
          </div>
          <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">
            {metrics.pending}
          </div>
        </div>

        {/* Card 4: Rescheduled */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
          <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Rescheduled</span>
          <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 mx-auto">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">
            {metrics.rescheduled}
          </div>
        </div>

        {/* Card 5: Cancelled */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
          <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Cancelled</span>
          <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300 mx-auto">
            <X className="w-5 h-5" />
          </div>
          <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">
            {metrics.cancelled}
          </div>
        </div>

        {/* Card 6: Done */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
          <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Done</span>
          <div className="w-10 h-10 rounded-full bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center text-teal-600 mx-auto">
            <Check className="w-5 h-5" />
          </div>
          <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">
            {metrics.done}
          </div>
        </div>

        {/* Card 7: Missed */}
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-3 shadow-2xs flex flex-col justify-between h-28">
          <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">Missed</span>
          <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-center font-light text-2xl text-[#0B5C55] dark:text-[#5FD4C9] tabular-nums">
            {metrics.missed}
          </div>
        </div>
      </div>

      {/* Horizontal Sub-Tabs Row matching screenshot */}
      <div className="flex items-center gap-1.5 border-b border-[#e2e8f0] dark:border-[#22365A] pt-1">
        {[
          { id: "PLANNED", label: "PLANNED", count: metrics.planned },
          { id: "RESCHEDULED", label: "RESCHEDULED", count: metrics.rescheduled },
          { id: "PENDING", label: "PENDING", count: metrics.pending },
          { id: "MISSED", label: "MISSED", count: metrics.missed },
          { id: "DONE", label: "DONE", count: metrics.done },
          { id: "CANCELLED", label: "CANCELLED", count: metrics.cancelled },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as ActiveTabScope);
                setCurrentPage(1);
              }}
              className={`h-9 px-4 text-xs font-semibold rounded-t-[4px] inline-flex items-center gap-1.5 transition-colors border-t border-x ${
                isActive
                  ? "bg-white dark:bg-[#0E1C33] text-[#137BFF] border-[#e2e8f0] dark:border-[#22365A] border-b-white dark:border-b-[#0E1C33] -mb-px z-10"
                  : "bg-gray-50/60 dark:bg-[#13243F]/40 text-gray-600 dark:text-gray-400 border-transparent hover:text-gray-900 hover:bg-gray-100"
              }`}
            >
              <span>{tab.label}</span>
              <span className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums font-bold ${
                isActive ? "bg-blue-100 dark:bg-blue-900/60 text-[#137BFF]" : "bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar matching screenshot */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] p-2.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Search Input with Prefix Dropdown */}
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
                  {(["Name", "ID", "Phone"] as const).map((f) => (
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
              className="px-3 text-xs w-40 sm:w-52 outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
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

          {/* Agent Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAgentDropdown((prev) => !prev)}
              className="h-8 px-2.5 rounded-[4px] border border-[#137BFF] bg-white dark:bg-[#13243F] text-[#137BFF] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-blue-50/50"
            >
              <span>Agent: {selectedAgent}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {showAgentDropdown && (
              <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["All", "Charles Hamilton", "Aastha Goyal", "Abhishek Gupta", "Arya Jha"].map((ag) => (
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

          {/* Location Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLocationDropdown((prev) => !prev)}
              className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-gray-50"
            >
              <span>Location</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showLocationDropdown && (
              <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["All", "Noida", "Gurugram", "Delhi", "Mumbai"].map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => {
                      setSelectedLocation(loc);
                      setShowLocationDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sort By Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSortDropdown((prev) => !prev)}
              className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-gray-50"
            >
              <span>Sort By</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showSortDropdown && (
              <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["Scheduled Date", "Created Date", "Contact Name"].map((srt) => (
                  <button
                    key={srt}
                    type="button"
                    onClick={() => {
                      setSelectedSort(srt);
                      setShowSortDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {srt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Entity Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEntityDropdown((prev) => !prev)}
              className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-gray-50"
            >
              <span>Entity</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showEntityDropdown && (
              <div className="absolute left-0 mt-1 w-32 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["All", "Lead", "Contact"].map((ent) => (
                  <button
                    key={ent}
                    type="button"
                    onClick={() => {
                      setSelectedEntity(ent);
                      setShowEntityDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {ent}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Status Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStatusFilterDropdown((prev) => !prev)}
              className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-gray-50"
            >
              <span>Status</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showStatusFilterDropdown && (
              <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["All", "Planned", "Rescheduled", "Pending", "Missed", "Done", "Cancelled"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedStatusFilter(st);
                      setShowStatusFilterDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sub-Status Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSubStatusDropdown((prev) => !prev)}
              className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-gray-50"
            >
              <span>Sub-Status</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showSubStatusDropdown && (
              <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["All", "Interested", "Follow Up Needed", "Untouched"].map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => {
                      setSelectedSubStatus(sub);
                      setShowSubStatusDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Source Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSourceDropdown((prev) => !prev)}
              className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-gray-50"
            >
              <span>Source</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showSourceDropdown && (
              <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["All", "Website Organic", "WhatsApp", "Inbound Call", "Walk-in"].map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => {
                      setSelectedSource(src);
                      setShowSourceDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {src}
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
              className="h-8 px-2.5 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-700 dark:text-gray-300 text-xs font-medium inline-flex items-center gap-1 hover:bg-gray-50"
            >
              <span>Date Filters</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showDateDropdown && (
              <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                {["All Time", "Today", "September 2026", "July 2026"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDateFilter(d);
                      setShowDateDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Clear button */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="h-8 px-2.5 rounded-[4px] bg-red-50 hover:bg-red-100 text-[#BA0517] text-xs font-semibold inline-flex items-center gap-1 transition-colors border border-red-200"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Follow-up Table or Empty State matching screenshot */}
      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-2xs overflow-hidden">
        {paginatedFollowups.length === 0 ? (
          /* Exact "No Follow-up" empty state matching screenshot */
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-[#137BFF] mb-3">
              <CalendarClock className="w-8 h-8 opacity-60" />
            </div>
            <h3 className="text-base font-semibold text-gray-800 dark:text-gray-200">
              No Follow-up
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm">
              There are no follow-up records under the {activeTab.toLowerCase()} status tab matching your criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f8fafc] dark:bg-[#13243F] border-b border-[#e2e8f0] dark:border-[#22365A] text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                <tr className="h-9">
                  <th className="px-3 w-8">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === paginatedFollowups.length && paginatedFollowups.length > 0}
                      onChange={handleSelectAll}
                      className="rounded-[2px] border-gray-300 text-[#137BFF] focus:ring-0"
                    />
                  </th>
                  <th className="px-3">Contact Details</th>
                  <th className="px-3">Follow Up Type</th>
                  <th className="px-3">Scheduled At</th>
                  <th className="px-3">Countdown</th>
                  <th className="px-3">Status</th>
                  <th className="px-3">Agent</th>
                  <th className="px-3">Reason & Notes</th>
                  <th className="px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0] dark:divide-[#22365A]">
                {paginatedFollowups.map((item) => {
                  const isChecked = selectedIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-blue-50/30 dark:hover:bg-[#13243F]/50 transition-colors ${isChecked ? "bg-blue-50/50 dark:bg-blue-950/20" : ""}`}
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleSelectRow(item.id)}
                          className="rounded-[2px] border-gray-300 text-[#137BFF] focus:ring-0"
                        />
                      </td>

                      {/* Contact Details */}
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-gray-900 dark:text-white">
                          {item.contactName}
                        </div>
                        <div className="text-[11px] text-gray-500 font-mono">
                          {item.contactPhone}
                        </div>
                        {item.leadId && (
                          <Link
                            href={`/crm-leads/${item.leadId}`}
                            className="text-[11px] text-[#137BFF] hover:underline font-mono inline-flex items-center gap-0.5 mt-0.5"
                          >
                            <span>Lead ID: {item.leadId}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </Link>
                        )}
                      </td>

                      {/* Follow Up Type */}
                      <td className="px-3 py-2.5">
                        <span className="font-medium text-gray-800 dark:text-gray-200">
                          {item.type}
                        </span>
                        <div className="text-[11px] text-gray-400">Created: {item.createdAt}</div>
                      </td>

                      {/* Scheduled At */}
                      <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap text-gray-700 dark:text-gray-300">
                        {item.scheduledAt}
                      </td>

                      {/* Countdown */}
                      <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {item.isOverdue ? (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>{item.ageCountdown}</span>
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{item.ageCountdown}</span>
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-3 py-2.5">
                        <div className="space-y-0.5">
                          {getStatusBadge(item.status)}
                          <div className="text-[11px] text-gray-500">{item.subStatus}</div>
                        </div>
                      </td>

                      {/* Agent */}
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-gray-800 dark:text-gray-200">{item.agent}</div>
                        <div className="text-[11px] text-gray-400">By: {item.createdBy}</div>
                      </td>

                      {/* Reason */}
                      <td className="px-3 py-2.5 max-w-[200px]">
                        <p className="text-gray-700 dark:text-gray-300 text-[11px] line-clamp-2 m-0" title={item.reason}>
                          {item.reason}
                        </p>
                      </td>

                      {/* Actions */}
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {item.status !== "Done" && (
                            <button
                              type="button"
                              onClick={() => handleMarkAsDone(item.id, item.contactName)}
                              title="Mark As Done"
                              className="h-6 px-2 text-[11px] font-semibold rounded-[4px] bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 transition-colors"
                            >
                              Mark Done
                            </button>
                          )}
                          {item.status !== "Cancelled" && (
                            <button
                              type="button"
                              onClick={() => handleCancelFollowUp(item.id, item.contactName)}
                              title="Cancel Follow Up"
                              className="h-6 px-2 text-[11px] font-semibold rounded-[4px] bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200 transition-colors"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom Pagination Strip matching screenshot */}
        <div className="p-3 border-t border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-between text-xs text-gray-600 dark:text-gray-400 bg-white dark:bg-[#0E1C33]">
          <div className="flex items-center gap-1.5">
            <span>Items per page</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="h-7 px-2 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs font-semibold"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div className="font-semibold text-gray-700 dark:text-gray-300 tabular-nums">
            Count: {paginatedFollowups.length === 0 ? "0" : metrics.total}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-7 h-7 rounded-[4px] border border-gray-300 dark:border-gray-700 flex items-center justify-center hover:bg-gray-100 disabled:opacity-40"
            >
              &lt;
            </button>
            <span className="w-7 h-7 rounded-[4px] bg-[#137BFF] text-white font-bold flex items-center justify-center text-xs">
              {currentPage}
            </span>
            {totalPages > 1 && (
              <button
                type="button"
                onClick={() => setCurrentPage(2)}
                className="w-7 h-7 rounded-[4px] border border-gray-300 dark:border-gray-700 flex items-center justify-center hover:bg-gray-100"
              >
                2
              </button>
            )}
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-7 h-7 rounded-[4px] border border-gray-300 dark:border-gray-700 flex items-center justify-center hover:bg-gray-100 disabled:opacity-40"
            >
              &gt;
            </button>
          </div>
        </div>
      </div>

      {/* New Follow-up Modal */}
      <NewFollowUpModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleCreateFollowUp}
      />
    </div>
  );
}
