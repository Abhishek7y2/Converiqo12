"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/common/ThemeToggle";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  Users,
  ChevronDown,
  Bell,
  FolderKanban,
  Check,
  Search,
  RotateCw,
  Phone,
  Clock,
  MoreVertical,
  CalendarPlus,
  Pencil,
  Copy,
  MessageSquare,
  Mail,
  UserCheck,
  Trash2,
  Filter,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowUp,
  Globe,
  User,
  VolumeX,
  Share2,
  Trophy,
  GitFork,
  TrendingUp,
  X,
  Sparkles,
} from "lucide-react";
import {
  CATEGORY_TAGS,
  type MagloLead,
} from "./data/leadsData";
import { crmLeadService, mapBackendLeadToMagloLead, type BackendLeadStatus } from "@/services/crm/leadService";
import MagloLeadDetailModal from "./components/MagloLeadDetailModal";
import MagloScheduleFollowupModal from "./components/MagloScheduleFollowupModal";
import MagloSendEmailModal from "./components/MagloSendEmailModal";
import MagloWhatsappModal from "./components/MagloWhatsappModal";
import MagloCreateLeadModal from "./components/MagloCreateLeadModal";
import MagloAiCallModal from "./components/MagloAiCallModal";

export default function LeadsPage() {
  const router = useRouter();
  // Master leads dataset (live backend state only)
  const [leads, setLeads] = useState<MagloLead[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState<boolean>(false);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Top bar states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Category tags filter
  const [activeCategoryTag, setActiveCategoryTag] = useState("All intrested Data");

  // Primary filter bar states
  const [searchField, setSearchField] = useState<"Name" | "Phone" | "Email" | "Lead ID" | "Agent">("Name");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"Newest" | "Oldest" | "Score" | "Name">("Newest");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [showBulkActionsDropdown, setShowBulkActionsDropdown] = useState(false);

  // Secondary filter row states
  const [statusFilter, setStatusFilter] = useState("All");
  const [showStatusFilterDropdown, setShowStatusFilterDropdown] = useState(false);
  const [subStatusFilter, setSubStatusFilter] = useState("All");
  const [showSubStatusFilterDropdown, setShowSubStatusFilterDropdown] = useState(false);
  const [sourceFilter, setSourceFilter] = useState("All");
  const [showSourceFilterDropdown, setShowSourceFilterDropdown] = useState(false);
  const [channelFilter, setChannelFilter] = useState("All");
  const [showChannelFilterDropdown, setShowChannelFilterDropdown] = useState(false);
  const [agentFilter, setAgentFilter] = useState("All");
  const [showAgentFilterDropdown, setShowAgentFilterDropdown] = useState(false);
  const [locationFilter, setLocationFilter] = useState("All");
  const [showLocationFilterDropdown, setShowLocationFilterDropdown] = useState(false);
  const [dateFilter, setDateFilter] = useState("All Time");
  const [showDateFilterDropdown, setShowDateFilterDropdown] = useState(false);
  const [scoreFilter, setScoreFilter] = useState("All");
  const [showScoreFilterDropdown, setShowScoreFilterDropdown] = useState(false);

  // Quick Status Tab: TOTAL | FRESH | RE-ENQUIRED
  const [quickTab, setQuickTab] = useState<"TOTAL" | "FRESH" | "RE-ENQUIRED">("TOTAL");

  // Pagination states
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Active Kebab Menu ID
  const [activeKebabId, setActiveKebabId] = useState<string | null>(null);

  // Active Modals
  const [selectedLeadForDetail, setSelectedLeadForDetail] = useState<MagloLead | null>(null);
  const [selectedLeadForCall, setSelectedLeadForCall] = useState<MagloLead | null>(null);
  const [selectedLeadForSchedule, setSelectedLeadForSchedule] = useState<MagloLead | null>(null);
  const [selectedLeadForEmail, setSelectedLeadForEmail] = useState<MagloLead | null>(null);
  const [selectedLeadForWhatsapp, setSelectedLeadForWhatsapp] = useState<MagloLead | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Close kebab dropdown when clicking outside
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveKebabId(null);
      setShowStatusDropdown(false);
      setShowTeamDropdown(false);
      setShowCampaignDropdown(false);
      setShowSearchFieldDropdown(false);
      setShowSortDropdown(false);
      setShowBulkActionsDropdown(false);
      setShowStatusFilterDropdown(false);
      setShowSubStatusFilterDropdown(false);
      setShowSourceFilterDropdown(false);
      setShowChannelFilterDropdown(false);
      setShowAgentFilterDropdown(false);
      setShowLocationFilterDropdown(false);
      setShowDateFilterDropdown(false);
      setShowScoreFilterDropdown(false);
    };
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  const mapUiStatusToBackend = (uiStatus: string): BackendLeadStatus | "All" => {
    switch (uiStatus) {
      case "New":
        return "FRESH";
      case "Interested":
        return "INTERESTED";
      case "Re-Enquired":
        return "REVIVED";
      case "Payment Done":
        return "CONVERTED";
      default:
        return "All";
    }
  };

  const [reassignTargetLead, setReassignTargetLead] = useState<MagloLead | null>(null);
  const [reassignAgentInput, setReassignAgentInput] = useState("");
  const [isBulkReassign, setIsBulkReassign] = useState(false);
  const [isSavingReassign, setIsSavingReassign] = useState(false);

  const handleConfirmReassign = async () => {
    const trimmed = reassignAgentInput.trim();
    if (!trimmed) return;
    setIsSavingReassign(true);
    try {
      const { default: apiClient } = await import("@/services/api/api-client");
      const targets = isBulkReassign
        ? leads
        : reassignTargetLead
        ? [reassignTargetLead]
        : [];
      await Promise.allSettled(
        targets.map((t) =>
          apiClient.patch(`/api/v1/leads/${t.id}`, { assignedTo: trimmed })
        )
      );
      const targetIds = new Set(targets.map((t) => t.id));
      setLeads((prev) =>
        prev.map((l) => (targetIds.has(l.id) ? { ...l, agent: trimmed } : l))
      );
      setReassignTargetLead(null);
      setIsBulkReassign(false);
    } finally {
      setIsSavingReassign(false);
    }
  };

  // Load real leads from verified backend endpoint GET /api/v1/leads
  const fetchLeads = React.useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setError(null);
    setIsUnauthorized(false);
    try {
      const res = await crmLeadService.listLeads({
        page: currentPage,
        limit: pageSize,
        q: searchQuery.trim() || undefined,
        searchField,
        status: mapUiStatusToBackend(statusFilter),
        quickTab: quickTab === "TOTAL" ? "All" : quickTab,
        sortBy,
      });
      const mapped = Array.isArray(res.items) ? res.items.map(mapBackendLeadToMagloLead) : [];
      const uniqueLeads = Array.from(new Map(mapped.map((l) => [l.id, l])).values());
      setLeads(uniqueLeads);
      setTotalCount(res.pagination?.totalCount ?? mapped.length);
      setTotalPages(res.pagination?.totalPages ?? 1);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        setIsUnauthorized(true);
        setError(
          status === 401
            ? "Session expired or unauthorized. Please sign in again."
            : "You do not have permission (leads:read) to view CRM leads."
        );
        setLeads([]);
        setTotalCount(0);
        setTotalPages(1);
      } else if (!silent) {
        setError(err?.response?.data?.message || err?.message || "Failed to load leads from backend.");
        setLeads([]);
        setTotalCount(0);
        setTotalPages(1);
      }
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, [currentPage, pageSize, searchQuery, searchField, statusFilter, quickTab, sortBy]);

  useEffect(() => {
    fetchLeads(false);
    const onFocus = () => fetchLeads(true);
    window.addEventListener("focus", onFocus);
    const intervalId = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchLeads(true);
      }
    }, 10000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(intervalId);
    };
  }, [fetchLeads]);

  useCrmRealtimeEvent(["crm.lead.created", "crm.lead.updated"], () => {
    void fetchLeads(true);
  });

  // Filtered Leads calculation
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      // Quick Status Tab filter
      if (quickTab === "FRESH" && lead.status !== "FRESH") return false;
      if (quickTab === "RE-ENQUIRED" && lead.status !== "RE-ENQUIRED") return false;

      // Category Tag filter (Active Pill Selection)
      if (activeCategoryTag !== "All intrested Data") {
        if (activeCategoryTag === "Interested Profiles" || activeCategoryTag === "ingerestged") {
          const isInterested =
            lead.status === "INTERESTED" ||
            lead.statusLabel.toLowerCase().includes("interest") ||
            lead.subStatus.toLowerCase().includes("interest") ||
            lead.leadScore >= 70 ||
            lead.categoryTag === "Interested Profiles";
          if (!isInterested) return false;
        } else if (activeCategoryTag === "followup") {
          const isFollowup =
            lead.schedule !== "Not Scheduled" ||
            lead.lastFollowup !== "No Follow-up" ||
            lead.subStatus.toLowerCase().includes("follow") ||
            lead.subStatus.toLowerCase().includes("qualified") ||
            lead.categoryTag === "followup";
          if (!isFollowup) return false;
        } else if (activeCategoryTag === "walk in office") {
          const isWalkin =
            (lead.sourceName && lead.sourceName.toLowerCase().includes("walk")) ||
            (lead.channel && lead.channel.toLowerCase().includes("walk")) ||
            lead.subStatus.toLowerCase().includes("walk") ||
            lead.categoryTag === "walk in office";
          if (!isWalkin) return false;
        } else if (activeCategoryTag === "call not connected") {
          const isNotConnected =
            lead.subStatus.toLowerCase().includes("not connect") ||
            lead.statusLabel.toLowerCase().includes("call") ||
            lead.status === "CLOSED" ||
            lead.categoryTag === "call not connected";
          if (!isNotConnected) return false;
        } else if (activeCategoryTag === "last 3 months interested" || activeCategoryTag === "Int leads of 3 months") {
          const is3m =
            lead.leadScore >= 60 ||
            lead.statusLabel.toLowerCase().includes("interest") ||
            lead.status === "INTERESTED";
          if (!is3m) return false;
        } else if (activeCategoryTag === "New Customer...") {
          const isNew =
            lead.status === "FRESH" ||
            lead.statusLabel.toLowerCase().includes("new") ||
            lead.subStatus.toLowerCase().includes("untouched");
          if (!isNew) return false;
        } else if (lead.categoryTag !== activeCategoryTag) {
          return false;
        }
      }

      // Secondary Filters
      if (statusFilter !== "All" && lead.statusLabel !== statusFilter) return false;
      if (subStatusFilter !== "All" && lead.subStatus !== subStatusFilter) return false;
      if (sourceFilter !== "All" && lead.sourceName !== sourceFilter) return false;
      if (channelFilter !== "All" && lead.channel !== channelFilter) return false;
      if (agentFilter !== "All" && lead.agent !== agentFilter) return false;
      if (locationFilter !== "All" && lead.location !== locationFilter) return false;

      // Lead Score Filter
      if (scoreFilter === ">15 High" && lead.leadScore <= 15) return false;
      if (scoreFilter === "10-15 Medium" && (lead.leadScore < 10 || lead.leadScore > 15)) return false;
      if (scoreFilter === "<10 Low" && lead.leadScore >= 10) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        if (searchField === "Name") return lead.name.toLowerCase().includes(q);
        if (searchField === "Phone") return lead.phone.toLowerCase().includes(q);
        if (searchField === "Email") return lead.email ? lead.email.toLowerCase().includes(q) : false;
        if (searchField === "Lead ID") return lead.id.includes(q) || (lead.leadRequestId && lead.leadRequestId.includes(q));
        if (searchField === "Agent") return lead.agent.toLowerCase().includes(q);
      }

      return true;
    });
  }, [
    leads,
    quickTab,
    activeCategoryTag,
    statusFilter,
    subStatusFilter,
    sourceFilter,
    channelFilter,
    agentFilter,
    locationFilter,
    scoreFilter,
    searchQuery,
    searchField,
  ]);

  // Pagination calculation (backend-driven)
  const paginatedLeads = useMemo(() => {
    return filteredLeads.slice(0, pageSize);
  }, [filteredLeads, pageSize]);

  // Derived KPI metrics from live leads
  const kpiMetrics = useMemo(() => {
    const fresh = leads.filter((l) => l.status === "FRESH").length;
    const closed = leads.filter((l) => l.status === "CLOSED").length;
    const revived = leads.filter((l) => l.status === "RE-ENQUIRED").length;
    const converted = leads.filter((l) => l.status === "CONVERTED").length;
    const reEnquired = leads.filter((l) => (l.reenquired ?? 0) > 0).length;
    return {
      totalLeads: totalCount,
      freshLeads: fresh,
      closedLeads: closed,
      referredLeads: 0,
      revivedLeads: revived,
      reEnquiredLeads: reEnquired,
      convertedLeads: converted,
    };
  }, [leads, totalCount]);

  // Handlers
  const handleClearFilters = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchQuery("");
    setStatusFilter("All");
    setSubStatusFilter("All");
    setSourceFilter("All");
    setChannelFilter("All");
    setAgentFilter("All");
    setLocationFilter("All");
    setDateFilter("All Time");
    setScoreFilter("All");
    setQuickTab("TOTAL");
    setActiveCategoryTag("All intrested Data");
  };

  const handleCopyLink = (lead: MagloLead, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${window.location.origin}/crm-leads/${lead.id}`);
    alert(`Lead link copied for ${lead.name}`);
    setActiveKebabId(null);
  };

  const handleDeleteLead = async (lead: MagloLead, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveKebabId(null);
    try {
      const { default: apiClient } = await import("@/services/api/api-client");
      await apiClient.delete(`/api/v1/leads/${lead.id}`);
      setLeads((prev) => prev.filter((item) => item.id !== lead.id));
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || `Failed to delete "${lead.name}".`);
    }
  };

  const handleCreateLead = (newLead: MagloLead) => {
    setCurrentPage(1);
    setSortBy("Newest");
    setQuickTab("TOTAL");
    setLeads((prev) => {
      const exists = prev.some((l) => l.id === newLead.id);
      if (!exists) setTotalCount((c) => c + 1);
      return [newLead, ...prev.filter((l) => l.id !== newLead.id)];
    });
    setTimeout(() => {
      void fetchLeads(true);
    }, 300);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-3 pb-8 font-sans">
      {/* ─────────────────────────────────────────────────────────────
          1. CRM LEADS DIRECTORY HEADER
         ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 pb-1">
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <span>Leads Directory</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#137BFF] font-semibold border border-blue-200 dark:border-blue-800">
              {totalCount.toLocaleString()} Total Leads
            </span>
          </h1>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            Real-time multi-channel lead tracking, assignments, and conversation histories
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Campaign Selector Pill */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowCampaignDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-[6px] bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium text-xs shadow-2xs cursor-pointer"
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
                    {selectedCampaign === camp && <Check className="w-3 h-3 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Create Lead Button */}
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="h-8 px-3 rounded-[6px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Lead</span>
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. DATA NOTICE (*Data shown in these cards covers previous 90 days)
         ───────────────────────────────────────────────────────────── */}
      <div className="text-[11px] text-gray-500 dark:text-gray-400 italic">
        *Data shown in these cards covers the previous 90 days.
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. 7 KPI METRIC CARDS (Exact match to Maglo Leads Screenshot 1)
         ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {/* 1. Total Leads */}
        <div className="p-3.5 rounded-[8px] border border-gray-100 dark:border-gray-800 bg-[#F8F9FB] dark:bg-[#0E1C33] flex flex-col items-center justify-center text-center shadow-2xs hover:shadow-xs transition-shadow">
          <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Total Leads</span>
          <div className="w-10 h-10 rounded-full bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 flex items-center justify-center mb-2">
            <Globe className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-gray-900 dark:text-white">{kpiMetrics.totalLeads}</span>
        </div>

        {/* 2. Fresh Leads */}
        <div className="p-3.5 rounded-[8px] border border-gray-100 dark:border-gray-800 bg-[#F8F9FB] dark:bg-[#0E1C33] flex flex-col items-center justify-center text-center shadow-2xs hover:shadow-xs transition-shadow">
          <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Fresh Leads</span>
          <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center mb-2">
            <User className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-gray-900 dark:text-white">{kpiMetrics.freshLeads}</span>
        </div>

        {/* 3. Closed Leads */}
        <div className="p-3.5 rounded-[8px] border border-gray-100 dark:border-gray-800 bg-[#F8F9FB] dark:bg-[#0E1C33] flex flex-col items-center justify-center text-center shadow-2xs hover:shadow-xs transition-shadow">
          <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Closed Leads</span>
          <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 flex items-center justify-center mb-2">
            <VolumeX className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-gray-900 dark:text-white">{kpiMetrics.closedLeads}</span>
        </div>

        {/* 4. Referred Leads */}
        <div className="p-3.5 rounded-[8px] border border-gray-100 dark:border-gray-800 bg-[#F8F9FB] dark:bg-[#0E1C33] flex flex-col items-center justify-center text-center shadow-2xs hover:shadow-xs transition-shadow">
          <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Referred Leads</span>
          <div className="w-10 h-10 rounded-full bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 flex items-center justify-center mb-2">
            <Share2 className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-gray-900 dark:text-white">{kpiMetrics.referredLeads}</span>
        </div>

        {/* 5. Revived Leads */}
        <div className="p-3.5 rounded-[8px] border border-gray-100 dark:border-gray-800 bg-[#F8F9FB] dark:bg-[#0E1C33] flex flex-col items-center justify-center text-center shadow-2xs hover:shadow-xs transition-shadow">
          <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Revived Leads</span>
          <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center mb-2">
            <Trophy className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-gray-900 dark:text-white">{kpiMetrics.revivedLeads}</span>
        </div>

        {/* 6. Re-Enquired Leads */}
        <div className="p-3.5 rounded-[8px] border border-gray-100 dark:border-gray-800 bg-[#F8F9FB] dark:bg-[#0E1C33] flex flex-col items-center justify-center text-center shadow-2xs hover:shadow-xs transition-shadow">
          <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Re-Enquired Leads</span>
          <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center mb-2">
            <GitFork className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-gray-900 dark:text-white">{kpiMetrics.reEnquiredLeads}</span>
        </div>

        {/* 7. Converted Leads */}
        <div className="p-3.5 rounded-[8px] border border-gray-100 dark:border-gray-800 bg-[#F8F9FB] dark:bg-[#0E1C33] flex flex-col items-center justify-center text-center shadow-2xs hover:shadow-xs transition-shadow">
          <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Converted Leads</span>
          <div className="w-10 h-10 rounded-full bg-lime-50 dark:bg-lime-950/40 text-lime-700 flex items-center justify-center mb-2">
            <TrendingUp className="w-5 h-5" />
          </div>
          <span className="text-base font-bold text-gray-900 dark:text-white">{kpiMetrics.convertedLeads}</span>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. CATEGORY FILTER TABS (Pills row matching screenshot)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 no-scrollbar text-xs">
        {CATEGORY_TAGS.map((tag) => {
          const isActive = tag === activeCategoryTag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveCategoryTag(tag)}
              className={`px-3 py-1.5 rounded-full font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                isActive
                  ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] border-[#BFDBFE] dark:border-[#22365A] font-semibold"
                  : "bg-white dark:bg-[#0E1C33] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:bg-gray-50"
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          5. PRIMARY FILTER BAR (Search by Name + CS Filter, Bulk Actions, Sort By, Refresh)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        {/* Left: Search with dropdown selector */}
        <div className="flex items-center rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] overflow-hidden max-w-md w-full" onClick={(e) => e.stopPropagation()}>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSearchFieldDropdown((prev) => !prev)}
              className="h-8 px-2.5 bg-[#FAFBFD] dark:bg-[#13243F] border-r border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-1 cursor-pointer"
            >
              <span>{searchField}</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showSearchFieldDropdown && (
              <div className="absolute left-0 mt-1 w-32 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {(["Name", "Phone", "Email", "Lead ID", "Agent"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setSearchField(f);
                      setShowSearchFieldDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 flex items-center px-2.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search by ${searchField}`}
              className="w-full h-8 text-xs bg-transparent border-0 focus:outline-none text-gray-800 dark:text-gray-200 placeholder:text-gray-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right Action Buttons matching screenshot */}
        <div className="flex items-center gap-2 text-xs flex-wrap justify-end" onClick={(e) => e.stopPropagation()}>
          {/* CS Filter Pill */}
          <button
            type="button"
            className="h-8 px-3.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 hover:bg-gray-50 font-medium transition-colors shadow-2xs cursor-pointer"
          >
            CS Filter
          </button>

          {/* Bulk Actions Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowBulkActionsDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 hover:bg-gray-50 font-medium inline-flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <span>Bulk Actions</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showBulkActionsDropdown && (
              <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-40 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    alert("Exporting leads data to CSV...");
                    setShowBulkActionsDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  Export to CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsBulkReassign(true);
                    setReassignTargetLead(leads[0] || null);
                    setReassignAgentInput("");
                    setShowBulkActionsDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  Re-assign Agent
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(true);
                    setShowBulkActionsDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-[#137BFF] font-semibold"
                >
                  Add New Lead
                </button>
              </div>
            )}
          </div>

          {/* Sort By Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSortDropdown((prev) => !prev)}
              className="h-8 px-3 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 hover:bg-gray-50 font-medium inline-flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <span>⇅ Sort By</span>
            </button>
            {showSortDropdown && (
              <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {(["Newest", "Oldest", "Score", "Name"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setSortBy(s);
                      setShowSortDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between"
                  >
                    {s}
                    {sortBy === s && <Check className="w-3 h-3 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => fetchLeads()}
            disabled={isLoading}
            title="Refresh Leads Data"
            className="w-8 h-8 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 hover:bg-gray-50 flex items-center justify-center transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 text-gray-500 ${isLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          6. SECONDARY FILTER CHIPS ROW (Matching screenshot exactly)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs" onClick={(e) => e.stopPropagation()}>
        {/* Status Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowStatusFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <RotateCw className="w-3 h-3 text-gray-400" />
            <span>Status</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showStatusFilterDropdown && (
            <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All", "New", "Interested", "Payment Done", "Re-Enquired"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setShowStatusFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sub-Status Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowSubStatusFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-gray-400" />
            <span>Sub-Status</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showSubStatusFilterDropdown && (
            <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All", "Untouched", "Walkin to offic...", "Payment Received", "Follow-up Needed"].map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    setSubStatusFilter(sub);
                    setShowSubStatusFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {sub}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Source Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowSourceFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <Share2 className="w-3 h-3 text-gray-400" />
            <span>Source</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showSourceFilterDropdown && (
            <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All", "Website", "Justdial", "Walk-in", "Facebook", "LinkedIn"].map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => {
                    setSourceFilter(src);
                    setShowSourceFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {src}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Campaign Dropdown */}
        <div className="relative">
          <button
            type="button"
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <FolderKanban className="w-3 h-3 text-gray-400" />
            <span>Campaign</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
        </div>

        {/* Channel Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowChannelFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <GitFork className="w-3 h-3 text-gray-400" />
            <span>Channel</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showChannelFilterDropdown && (
            <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All", "Online", "Walk-in", "Telephony", "Social"].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setChannelFilter(ch);
                    setShowChannelFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {ch}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Lead Score Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowScoreFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <TrendingUp className="w-3 h-3 text-gray-400" />
            <span>Lead Score</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showScoreFilterDropdown && (
            <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All", ">15 High", "10-15 Medium", "<10 Low"].map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    setScoreFilter(sc);
                    setShowScoreFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {sc}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Agent Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowAgentFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <User className="w-3 h-3 text-gray-400" />
            <span>Agent</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showAgentFilterDropdown && (
            <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All", "Charles Hamilton", "Aastha Goyal", "Abhishek Gupta", "Arya Jha"].map((ag) => (
                <button
                  key={ag}
                  type="button"
                  onClick={() => {
                    setAgentFilter(ag);
                    setShowAgentFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {ag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Location Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowLocationFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <Globe className="w-3 h-3 text-gray-400" />
            <span>Location</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showLocationFilterDropdown && (
            <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All", "Gurgaon", "Noida", "Delhi", "Mumbai", "Bangalore"].map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    setLocationFilter(loc);
                    setShowLocationFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {loc}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Date Filters Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowDateFilterDropdown((prev) => !prev)}
            className="h-7 px-2.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
          >
            <Clock className="w-3 h-3 text-gray-400" />
            <span>Date Filters</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>
          {showDateFilterDropdown && (
            <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30">
              {["All Time", "Today", "Last 7 Days", "Last 30 Days", "Last 90 Days"].map((df) => (
                <button
                  key={df}
                  type="button"
                  onClick={() => {
                    setDateFilter(df);
                    setShowDateFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {df}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Clear Button matching screenshot (Salmon/Red pill) */}
        <button
          type="button"
          onClick={handleClearFilters}
          className="h-7 px-3 rounded-[4px] bg-[#F87171] hover:bg-[#EF4444] text-white font-semibold inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
        >
          <span>Clear</span>
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          7. QUICK STATUS FILTER TABS & TABLE CONTROLS (Above Table)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between pt-1">
        {/* Left: TOTAL | FRESH | RE-ENQUIRED */}
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setQuickTab("TOTAL")}
            className={`px-4 py-1.5 rounded-[4px] font-bold transition-colors cursor-pointer ${
              quickTab === "TOTAL"
                ? "bg-[#137BFF] text-white shadow-2xs"
                : "bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50"
            }`}
          >
            TOTAL
          </button>
          <button
            type="button"
            onClick={() => setQuickTab("FRESH")}
            className={`px-4 py-1.5 rounded-[4px] font-bold transition-colors cursor-pointer ${
              quickTab === "FRESH"
                ? "bg-[#137BFF] text-white shadow-2xs"
                : "bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50"
            }`}
          >
            FRESH
          </button>
          <button
            type="button"
            onClick={() => setQuickTab("RE-ENQUIRED")}
            className={`px-4 py-1.5 rounded-[4px] font-bold transition-colors cursor-pointer ${
              quickTab === "RE-ENQUIRED"
                ? "bg-[#137BFF] text-white shadow-2xs"
                : "bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50"
            }`}
          >
            RE-ENQUIRED
          </button>
        </div>

        {/* Right: Quick Filters & Table controls */}
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            className="h-8 px-3.5 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 hover:bg-gray-50 inline-flex items-center gap-1.5 font-medium shadow-2xs cursor-pointer"
          >
            <span>Quick Filters</span>
            <Filter className="w-3.5 h-3.5 text-gray-500" />
          </button>
          <button
            type="button"
            aria-label="Table View Settings"
            className="w-8 h-8 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 hover:bg-gray-50 flex items-center justify-center shadow-2xs cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          8. LEADS DATA TABLE (Matching Maglo Screenshot Rows exactly)
         ───────────────────────────────────────────────────────────── */}
      <div className="border border-gray-100 dark:border-gray-800 rounded-[8px] overflow-hidden bg-white dark:bg-[#0E1C33] shadow-xs">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-gray-500 dark:text-gray-400">
            Loading CRM leads from backend...
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fetchLeads()}
                className="px-3.5 py-1.5 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
              {isUnauthorized && (
                <Link
                  href="/login"
                  className="px-3.5 py-1.5 rounded-[4px] border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        ) : paginatedLeads.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
              No CRM leads found for the current filter.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="px-3.5 py-1.5 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold cursor-pointer"
            >
              Create New Lead
            </button>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
              {paginatedLeads.map((lead) => {
                const isKebabOpen = activeKebabId === lead.id;
                return (
                  <tr
                    key={lead.id}
                    className="hover:bg-[#F8FAFD] dark:hover:bg-[#13243F]/40 transition-colors group"
                  >
                    {/* Col 1: Action Icons (Phone, History, Kebab) */}
                    <td className="py-3 px-3 w-28 whitespace-nowrap">
                      <div className="flex items-center gap-2.5 text-gray-400">
                        {/* Phone call icon */}
                        <button
                          type="button"
                          onClick={() => setSelectedLeadForCall(lead)}
                          title="Call Lead with AI Agent"
                          className="p-1 rounded hover:bg-blue-50 text-[#137BFF] transition-colors cursor-pointer"
                        >
                          <Phone className="w-4 h-4" />
                        </button>

                        {/* History clock icon */}
                        <button
                          type="button"
                          onClick={() => setSelectedLeadForDetail(lead)}
                          title="View History"
                          className="p-1 rounded hover:bg-blue-50 text-[#137BFF] transition-colors cursor-pointer"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        {/* 3-dots Kebab Menu */}
                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveKebabId(isKebabOpen ? null : lead.id);
                            }}
                            className="p-1 rounded text-gray-500 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {/* Kebab Dropdown matching screenshot */}
                          {isKebabOpen && (
                            <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[6px] shadow-xl py-1 z-40 text-xs">
                              <button
                                type="button"
                                onClick={(e) => handleCopyLink(lead, e)}
                                className="w-full text-left px-3.5 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 text-gray-700 dark:text-gray-200"
                              >
                                <Copy className="w-3.5 h-3.5 text-gray-400" />
                                <span>Copy Link</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveKebabId(null);
                                  setSelectedLeadForWhatsapp(lead);
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 text-gray-700 dark:text-gray-200"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-[#08A69E]" />
                                <span>Send Whatsapp</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveKebabId(null);
                                  setSelectedLeadForEmail(lead);
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 text-gray-700 dark:text-gray-200"
                              >
                                <Mail className="w-3.5 h-3.5 text-amber-600" />
                                <span>Send Email</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  alert(`Refer Lead ${lead.name}`);
                                  setActiveKebabId(null);
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 text-gray-700 dark:text-gray-200"
                              >
                                <Users className="w-3.5 h-3.5 text-gray-400" />
                                <span>Refer Lead</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteLead(lead, e)}
                                className="w-full text-left px-3.5 py-2 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 text-red-600 font-medium"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                <span>Delete Lead</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Col 2: Name & Contact Details */}
                    <td className="py-3 px-4 min-w-[200px]">
                      <div
                        onClick={() => router.push(`/crm-leads/${lead.id}`)}
                        title="Open Full Lead Profile"
                        className="cursor-pointer group-hover:text-[#137BFF] transition-colors"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-gray-900 dark:text-white block text-[13px]">
                            {lead.name}
                          </span>
                          {lead.channel === "Voice AI" && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 font-bold border border-purple-200 dark:border-purple-800">
                              🎙️ Voice AI
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400 block mt-0.5">
                          {lead.email || lead.phone}
                        </span>
                      </div>
                    </td>

                    {/* Col 3: Status & Sub-Status matching screenshot */}
                    <td className="py-3 px-4 w-44">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-[4px] bg-[#E0F2FE] dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 font-semibold text-[11px] mb-0.5">
                          {lead.statusLabel}
                        </span>
                        <span className="block text-[11px] text-gray-500 dark:text-gray-400">
                          {lead.subStatus}
                        </span>
                      </div>
                    </td>

                    {/* Col 4: Schedule */}
                    <td className="py-3 px-4 w-44 text-gray-600 dark:text-gray-300 text-xs">
                      {lead.schedule}
                    </td>

                    {/* Col 5: Calendar Action Icon 📅+ */}
                    <td className="py-3 px-2 w-12 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedLeadForSchedule(lead)}
                        title="Schedule Follow-up"
                        className="p-1.5 rounded hover:bg-blue-50 text-[#137BFF] transition-colors cursor-pointer"
                      >
                        <CalendarPlus className="w-4 h-4" />
                      </button>
                    </td>

                    {/* Col 6: Agent with edit pencil */}
                    <td className="py-3 px-4 w-48">
                      <div className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 text-xs">
                        <span>{lead.agent}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsBulkReassign(false);
                            setReassignTargetLead(lead);
                            setReassignAgentInput(lead.agent || "");
                          }}
                          className="p-1 rounded text-gray-400 hover:text-[#137BFF] cursor-pointer"
                          title="Re-assign Agent"
                        >
                          <Pencil className="w-3 h-3 text-[#137BFF]" />
                        </button>
                      </div>
                    </td>

                    {/* Col 7: Referral / Team Icon matching screenshot */}
                    <td className="py-3 px-4 w-12 text-center">
                      <button
                        type="button"
                        onClick={() => alert(`Team details for ${lead.agent}`)}
                        className="p-1.5 rounded text-[#137BFF] hover:bg-blue-50 transition-colors"
                      >
                        <UserCheck className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          9. PAGINATION BAR (Items per page 20, Count: 42413, < [1] 2 3 ... 2121 >)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs text-gray-600 dark:text-gray-400">
        {/* Left: Items per page & Total count */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span>Items per page</span>
            <div className="relative">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-300 font-semibold cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>
          <span className="font-semibold text-gray-700 dark:text-gray-300">
            Count: {totalCount}
          </span>
        </div>

        {/* Right: Dynamic Pagination Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded-[4px] border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <span className="px-2.5 h-7 rounded-full bg-[#137BFF] text-white flex items-center justify-center font-bold text-xs shadow-2xs">
            {currentPage} / {totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="w-7 h-7 rounded-[4px] border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          10. BOTTOM COPYRIGHT WATERMARK matching screenshot
         ───────────────────────────────────────────────────────────── */}
      <div className="pt-6 pb-2 text-center text-xs text-gray-400">
        © 2026 <span className="font-semibold text-[#137BFF]">ORBIT</span>. Powered by ORBIT Enterprise Technologies. All Rights Reserved
      </div>

      {/* ─────────────────────────────────────────────────────────────
          11. FLOATING ACTION BUTTONS (+ FAB and ↑ Scroll to top)
         ───────────────────────────────────────────────────────────── */}
      <div className="fixed bottom-6 right-6 flex flex-col gap-2.5 z-30">
        {/* Blue + FAB (Add Lead) */}
        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          title="Create New Lead"
          className="w-12 h-12 rounded-full bg-[#137BFF] hover:bg-[#0B5FD3] text-white flex items-center justify-center shadow-xl hover:scale-105 transition-transform cursor-pointer"
        >
          <Plus className="w-6 h-6" />
        </button>

        {/* Blue ↑ FAB (Scroll to top) */}
        <button
          type="button"
          onClick={scrollToTop}
          title="Scroll to Top"
          className="w-12 h-12 rounded-full bg-[#137BFF] hover:bg-[#0B5FD3] text-white flex items-center justify-center shadow-xl hover:scale-105 transition-transform cursor-pointer"
        >
          <ArrowUp className="w-6 h-6" />
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          12. INTERACTIVE MODALS
         ───────────────────────────────────────────────────────────── */}
      {/* 1. Lead Detail Modal (matching screencapture-maglo-makunaiglobal-ai-leads-1484116-2026-10-22-18_33_35.png) */}
      {selectedLeadForDetail && (
        <MagloLeadDetailModal
          lead={selectedLeadForDetail}
          onClose={() => setSelectedLeadForDetail(null)}
          onCall={(lead) => {
            setSelectedLeadForDetail(null);
            setSelectedLeadForCall(lead);
          }}
          onSchedule={(lead) => {
            setSelectedLeadForDetail(null);
            setSelectedLeadForSchedule(lead);
          }}
          onEmail={(lead) => {
            setSelectedLeadForDetail(null);
            setSelectedLeadForEmail(lead);
          }}
          onWhatsapp={(lead) => {
            setSelectedLeadForDetail(null);
            setSelectedLeadForWhatsapp(lead);
          }}
        />
      )}

      {/* 2. Schedule Follow-up Modal (matching screencapture-maglo-makunaiglobal-ai-leads-1484116-2026-10-22-18_33_47.png) */}
      {selectedLeadForSchedule && (
        <MagloScheduleFollowupModal
          lead={selectedLeadForSchedule}
          onClose={() => setSelectedLeadForSchedule(null)}
          onSuccess={({ date, time }) => {
            setLeads((prev) =>
              prev.map((l) =>
                l.id === selectedLeadForSchedule.id ? { ...l, schedule: `${date} , ${time}` } : l
              )
            );
          }}
        />
      )}

      {/* 3. Send Email Modal (matching screencapture-maglo-makunaiglobal-ai-leads-1484116-2026-10-22-18_33_57.png) */}
      {selectedLeadForEmail && (
        <MagloSendEmailModal
          lead={selectedLeadForEmail}
          onClose={() => setSelectedLeadForEmail(null)}
        />
      )}

      {/* 4. WhatsApp Modal (matching screencapture-maglo-makunaiglobal-ai-leads-1484116-2026-10-22-18_34_04.png) */}
      {selectedLeadForWhatsapp && (
        <MagloWhatsappModal
          lead={selectedLeadForWhatsapp}
          onClose={() => setSelectedLeadForWhatsapp(null)}
        />
      )}

      {/* 5. Create Lead Modal */}
      {isCreateModalOpen && (
        <MagloCreateLeadModal
          onClose={() => setIsCreateModalOpen(false)}
          onSave={handleCreateLead}
        />
      )}

      {/* 6. AI Voice Outbound Telephony Dialer Modal */}
      {selectedLeadForCall && (
        <MagloAiCallModal
          lead={selectedLeadForCall}
          onClose={() => setSelectedLeadForCall(null)}
          onCallLogged={(leadId, remarks) => {
            setLeads((prev) =>
              prev.map((l) =>
                l.id === leadId ? { ...l, remarks, lastFollowup: "Today" } : l
              )
            );
          }}
        />
      )}

      {/* 7. Proper In-Page Re-assign Agent Modal */}
      {(reassignTargetLead || isBulkReassign) && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            setReassignTargetLead(null);
            setIsBulkReassign(false);
          }}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[8px] shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#22365A] pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {isBulkReassign
                    ? `Re-assign All ${leads.length} Visible Lead(s)`
                    : `Re-assign ${reassignTargetLead?.name}`}
                </h3>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  Select or enter the agent name to assign this lead.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Agent Name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={reassignAgentInput}
                  onChange={(e) => setReassignAgentInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleConfirmReassign();
                    if (e.key === "Escape") {
                      setReassignTargetLead(null);
                      setIsBulkReassign(false);
                    }
                  }}
                  placeholder="Enter agent name (e.g. Anshika, Priya, Rahul)..."
                  className="w-full h-9 px-3 text-xs rounded-[6px] border border-gray-300 dark:border-[#22365A] bg-white dark:bg-[#13243F] text-gray-900 dark:text-white outline-none focus:border-[#137BFF] focus:ring-2 focus:ring-[#137BFF]/20"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {["Anshika", "Priya", "Sales Ops", "Support Team"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReassignAgentInput(preset)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                      reassignAgentInput === preset
                        ? "bg-[#137BFF] text-white border-[#137BFF]"
                        : "bg-gray-50 dark:bg-[#13243F] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-[#22365A] hover:border-[#137BFF]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#22365A]">
              <button
                type="button"
                onClick={() => {
                  setReassignTargetLead(null);
                  setIsBulkReassign(false);
                }}
                className="h-8 px-3 rounded-[6px] border border-gray-300 dark:border-[#22365A] text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingReassign || !reassignAgentInput.trim()}
                onClick={() => void handleConfirmReassign()}
                className="h-8 px-4 rounded-[6px] bg-[#137BFF] hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {isSavingReassign ? "Saving..." : "Assign Agent"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
