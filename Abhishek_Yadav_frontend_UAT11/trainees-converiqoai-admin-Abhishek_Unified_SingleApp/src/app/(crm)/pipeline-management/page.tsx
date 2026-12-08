"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  Briefcase,
  Plus,
  Search,
  ChevronDown,
  Users,
  Bell,
  X,
  Calendar,
  Sparkles,
  Clock,
  History,
  Tag,
  Boxes,
  Package,
  IndianRupee,
  User,
  ArrowRight,
  Check,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import KanbanColumn, { PIPELINE_STAGES, PipelineStageDef } from "./components/KanbanColumn";
import OpportunityCard, { OpportunityItem, PipelineStageId, formatCurrency } from "./components/OpportunityCard";
import NewOpportunityModal from "./components/NewOpportunityModal";
import OpportunityDetailDrawer from "./components/OpportunityDetailDrawer";
import { demoAuth } from "@/services/demoAuth";
import apiClient from "@/services/api/api-client";

interface PipelineInfo {
  id: string;
  name: string;
  isDefault: boolean;
}

export default function PipelineManagementPage() {
  // Top header states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Pipeline selection
  const [pipelinesList, setPipelinesList] = useState<PipelineInfo[]>([]);
  const [currentPipelineId, setCurrentPipelineId] = useState<string>("");
  const [pipelineScope, setPipelineScope] = useState("Sales Pipeline");
  const [showPipelineDropdown, setShowPipelineDropdown] = useState(false);
  const [pipelineSearch, setPipelineSearch] = useState("");

  // View toggle: Planned vs Actual vs History
  const [activePipelineView, setActivePipelineView] = useState<"Planned" | "Actual" | "History">("Planned");
  const [lostDealsOnly, setLostDealsOnly] = useState(false);

  // Filter toolbar states
  const [searchField, setSearchField] = useState("Lead");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedEntity, setSelectedEntity] = useState("Entity");
  const [showEntityDropdown, setShowEntityDropdown] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState("Products");
  const [showProductsDropdown, setShowProductsDropdown] = useState(false);
  const [selectedProductCategory, setSelectedProductCategory] = useState("Product Ca...");
  const [showProductCatDropdown, setShowProductCatDropdown] = useState(false);
  const [selectedAmountFilter, setSelectedAmountFilter] = useState("Amount Filt...");
  const [showAmountDropdown, setShowAmountDropdown] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState("Agent");
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("Category");
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [selectedDateFilter, setSelectedDateFilter] = useState("Date Filters");
  const [showDateDropdown, setShowDateDropdown] = useState(false);

  // Board Data & Backend State
  const [loading, setLoading] = useState(true);
  const [boardStages, setBoardStages] = useState<any[]>([]);
  const [dealsList, setDealsList] = useState<OpportunityItem[]>([]);
  const [metrics, setMetrics] = useState({
    totalDeals: 0,
    totalRevenue: 0,
    weightedRevenue: 0,
    wonDeals: 0,
    lostDeals: 0,
    recentDealsCount: 0,
  });

  // Modals & Drawer
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newModalDefaultStage, setNewModalDefaultStage] = useState<PipelineStageId>("new_leads");
  const [selectedDealForDrawer, setSelectedDealForDrawer] = useState<OpportunityItem | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Toast feedback
  const [feedbackToast, setFeedbackToast] = useState<{ message: string; isError?: boolean } | null>(null);

  const showToast = useCallback((msg: string, isError = false) => {
    setFeedbackToast({ message: msg, isError });
    setTimeout(() => setFeedbackToast(null), 3500);
  }, []);

  // Fetch Board from Backend API
  const fetchBoard = useCallback(async (pipelineId?: string) => {
    try {
      setLoading(true);
      const url = pipelineId
        ? `/api/v1/pipelines/${pipelineId}/board`
        : `/api/v1/pipelines/board`;

      const res = await apiClient.get(url);
      const json = res.data;
      if (json.success && json.data) {
        const data = json.data;
        if (data.pipeline) {
          setCurrentPipelineId(data.pipeline.id);
          setPipelineScope(data.pipeline.name);
        }
        if (data.metrics) {
          setMetrics(data.metrics);
        }
        if (data.stages) {
          setBoardStages(data.stages);
          // Flatten all deals into local state with mapped stage codes
          const allDeals: OpportunityItem[] = [];
          data.stages.forEach((st: any) => {
            const stageCode = (st.code || st.name.toLowerCase().replace(/\s+/g, "_")) as PipelineStageId;
            (st.deals || []).forEach((d: any) => {
              allDeals.push({
                id: d.id,
                title: d.title || "Untitled Deal",
                companyName: d.companyName || d.organization?.name || "Company",
                leadName: d.leadName || d.lead?.name || d.contact?.name || "Lead Contact",
                leadId: d.leadId || d.lead?.id,
                amount: Number(d.amount) || 0,
                currency: d.currency || "₹",
                stage: stageCode,
                closeDate: d.closeDate ? new Date(d.closeDate).toLocaleDateString() : "30 Nov 2026",
                ownerName: d.ownerName || d.assignedUser?.firstName || "Abhishek Yadav",
                priority: (d.priority as any) || "Normal",
                probability: d.probability ?? 50,
                notes: d.notes || "",
                version: d.version || 1,
              });
            });
          });
          setDealsList(allDeals);
        }
      }
    } catch (err: any) {
      console.error("Board fetch error:", err);
      showToast(err.message || "Error loading pipeline board", true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  // Fetch Pipelines list
  const fetchPipelines = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/v1/pipelines`);
      const json = res.data;
      if (json?.success && Array.isArray(json.data)) {
        setPipelinesList(json.data);
      }
    } catch (err) {
      console.warn("Could not fetch pipelines list:", err);
    }
  }, []);

  useEffect(() => {
    fetchPipelines();
    fetchBoard();
  }, [fetchPipelines, fetchBoard]);

  useCrmRealtimeEvent(["crm.deal.updated", "crm.lead.updated"], () => {
    void fetchBoard();
  });

  // Filtered Deals
  const filteredDeals = useMemo(() => {
    return dealsList.filter((deal) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = deal.title.toLowerCase().includes(q);
        const matchesLead = deal.leadName.toLowerCase().includes(q);
        const matchesCompany = deal.companyName.toLowerCase().includes(q);
        if (!matchesTitle && !matchesLead && !matchesCompany) return false;
      }
      if (lostDealsOnly && deal.stage !== "closed_lost") {
        return false;
      }
      return true;
    });
  }, [dealsList, searchQuery, lostDealsOnly]);

  // Stage mapping helper: returns backend stage id for a given stage code
  const getBackendStageId = (stageCode: PipelineStageId): string | null => {
    const found = boardStages.find(
      (s: any) => s.code === stageCode || s.name.toLowerCase().replace(/\s+/g, "_") === stageCode
    );
    return found ? found.id : null;
  };

  // Drag-and-drop Transition with Optimistic Locking
  const handleDropCard = async (cardId: string, targetStage: PipelineStageId) => {
    const deal = dealsList.find((d) => d.id === cardId);
    if (!deal) return;
    if (deal.stage === targetStage) return; // Same column, no change

    const targetStageId = getBackendStageId(targetStage);
    if (!targetStageId) {
      showToast(`Target stage "${targetStage}" not found in current pipeline`, true);
      return;
    }

    const previousStage = deal.stage;
    const previousVersion = deal.version || 1;

    // 1. Optimistic Local Update
    setDealsList((prev) =>
      prev.map((d) => (d.id === cardId ? { ...d, stage: targetStage } : d))
    );

    // 2. Call Backend Stage Transition Endpoint
    try {
      const res = await apiClient.patch(`/api/v1/deals/${cardId}/stage`, {
        targetStageId,
        expectedVersion: previousVersion,
        reason: `Moved via Kanban to ${targetStage}`,
      });
      const resData = res.data;
      const updatedBackendDeal = resData.data;

      // Update version in local state
      setDealsList((prev) =>
        prev.map((d) =>
          d.id === cardId
            ? { ...d, version: updatedBackendDeal?.version || previousVersion + 1 }
            : d
        )
      );

      showToast(`Moved "${deal.title}" to ${targetStage.replace(/_/g, " ").toUpperCase()}`);
    } catch (err: any) {
      console.error("Deal stage transition failed:", err);
      // Revert optimistic update
      setDealsList((prev) =>
        prev.map((d) => (d.id === cardId ? { ...d, stage: previousStage } : d))
      );
      if (err?.response?.status === 409) {
        showToast(
          `⚠️ Concurrency Conflict: Deal "${deal.title}" was updated in another session. Refreshing board...`,
          true
        );
        fetchBoard(currentPipelineId);
        return;
      }
      showToast(err?.response?.data?.message || err.message || "Failed to move deal", true);
    }
  };

  // Card click -> Open Detail Drawer
  const handleCardClick = (item: OpportunityItem) => {
    setSelectedDealForDrawer(item);
    setIsDrawerOpen(true);
  };

  // Create Opportunity from Modal
  const handleCreateOpportunity = async (newOpp: OpportunityItem) => {
    try {
      const stageId = getBackendStageId(newOpp.stage) || boardStages[0]?.id;

      await apiClient.post("/api/v1/deals", {
        title: newOpp.title,
        companyName: newOpp.companyName,
        leadName: newOpp.leadName,
        amount: newOpp.amount,
        currency: "₹",
        pipelineId: currentPipelineId,
        stageId,
        priority: newOpp.priority,
        notes: newOpp.notes || "",
        ownerName: newOpp.ownerName,
      });

      showToast(`Deal "${newOpp.title}" created successfully!`);
      setIsNewModalOpen(false);
      fetchBoard(currentPipelineId);
    } catch (err: any) {
      showToast(err.message || "Could not create opportunity", true);
    }
  };

  // Save deal from Detail Drawer
  const handleSaveOpportunity = async (updated: OpportunityItem) => {
    try {
      await apiClient.patch(`/api/v1/deals/${updated.id}`, {
        title: updated.title,
        companyName: updated.companyName,
        leadName: updated.leadName,
        amount: updated.amount,
        priority: updated.priority,
        notes: updated.notes,
      });

      showToast(`Deal "${updated.title}" saved.`);
      setIsDrawerOpen(false);
      fetchBoard(currentPipelineId);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err.message || "Could not save deal", true);
    }
  };

  // Delete deal from Detail Drawer
  const handleDeleteOpportunity = async (id: string) => {
    try {
      await apiClient.delete(`/api/v1/deals/${id}`);

      showToast("Deal deleted successfully.");
      setIsDrawerOpen(false);
      fetchBoard(currentPipelineId);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err.message || "Could not delete deal", true);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setLostDealsOnly(false);
    setSelectedEntity("Entity");
    setSelectedProducts("Products");
    setSelectedProductCategory("Product Ca...");
    setSelectedAmountFilter("Amount Filt...");
    setSelectedAgent("Agent");
    setSelectedCategory("Category");
    setSelectedDateFilter("Date Filters");
  };

  return (
    <div className="w-full text-[#1e293b] select-none space-y-4 pb-12">
      {/* Toast Feedback */}
      {feedbackToast && (
        <div
          className={`fixed top-16 right-6 z-[99999] px-4 py-2.5 rounded-[4px] shadow-lg text-xs font-semibold flex items-center gap-2 border animate-in fade-in slide-in-from-top-2 ${
            feedbackToast.isError
              ? "bg-[#BA0517] text-white border-red-800"
              : "bg-[#071A3B] text-white border-gray-700"
          }`}
        >
          {feedbackToast.isError && <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedbackToast.message}</span>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="flex items-center justify-end gap-2 text-xs">
        {/* Refresh Button */}
        <button
          type="button"
          onClick={() => fetchBoard(currentPipelineId)}
          title="Refresh board data"
          className="h-8 px-2.5 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-gray-600 dark:text-gray-300 inline-flex items-center gap-1.5 hover:bg-gray-100 transition-colors font-medium cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#137BFF]" : ""}`} />
          <span>Sync</span>
        </button>

        {/* Status Pill: ● Active ⌵ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowStatusDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-2 hover:bg-gray-50 transition-colors font-medium cursor-pointer"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                activeStatus === "Active"
                  ? "bg-emerald-500"
                  : activeStatus === "Away"
                  ? "bg-amber-500"
                  : "bg-red-500"
              }`}
            />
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
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center gap-2 cursor-pointer"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      st === "Active"
                        ? "bg-emerald-500"
                        : st === "Away"
                        ? "bg-amber-500"
                        : "bg-red-500"
                    }`}
                  />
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
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedTeam}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
          {showTeamDropdown && (
            <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
              {["Enterprise Inbound", "Enterprise Sales", "Inbound Support"].map((team) => (
                <button
                  key={team}
                  type="button"
                  onClick={() => {
                    setSelectedTeam(team);
                    setShowTeamDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center justify-between cursor-pointer"
                >
                  {team}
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
            className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative hover:bg-gray-100 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
              {dealsList.length}
            </span>
          </button>
        </div>

        {/* Campaign Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowCampaignDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium cursor-pointer"
          >
            <span>{selectedCampaign}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>
      </div>

      {/* Top Right Selector: Pipeline Dropdown */}
      <div className="flex justify-end">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowPipelineDropdown((p) => !p)}
            className="h-9 px-4 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-medium text-xs flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <span>{pipelineScope}</span>
            <ChevronDown className="w-3.5 h-3.5 text-white/80" />
          </button>
          {showPipelineDropdown && (
            <div className="absolute right-0 mt-1 w-60 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[6px] shadow-xl py-1 z-30 animate-in fade-in duration-100">
              <div className="px-2.5 py-1.5 border-b border-gray-100 dark:border-[#22365A]">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-[4px] bg-gray-50 dark:bg-[#13243F] border border-gray-200 dark:border-gray-700">
                  <Search className="w-3 h-3 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search pipeline..."
                    value={pipelineSearch}
                    onChange={(e) => setPipelineSearch(e.target.value)}
                    className="w-full text-xs bg-transparent outline-none text-gray-800 dark:text-gray-200 placeholder-gray-400"
                  />
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto py-1">
                {(pipelinesList.length > 0
                  ? pipelinesList
                  : [{ id: currentPipelineId, name: pipelineScope, isDefault: true }]
                )
                  .filter((p) => p.name.toLowerCase().includes(pipelineSearch.toLowerCase()))
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setCurrentPipelineId(p.id);
                        setPipelineScope(p.name);
                        setShowPipelineDropdown(false);
                        fetchBoard(p.id);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-blue-50 dark:hover:bg-[#13243F] text-xs flex items-center justify-between text-gray-800 dark:text-gray-200 transition-colors cursor-pointer"
                    >
                      <span className={p.id === currentPipelineId ? "font-semibold" : ""}>
                        {p.name}
                      </span>
                      {p.id === currentPipelineId && (
                        <Check className="w-3.5 h-3.5 text-[#137BFF]" />
                      )}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6 Top Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Card 1: Total Deals */}
        <div className="bg-[#FAFDFB] dark:bg-[#0E1C33] border border-[#A7F3D0] dark:border-emerald-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">
            Total Deals
          </span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E6F4EA] flex items-center justify-center text-[#1E7E34] mx-auto">
            <Briefcase className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">
            {metrics.totalDeals}
          </div>
        </div>

        {/* Card 2: Total Revenue */}
        <div className="bg-[#FFFBFB] dark:bg-[#0E1C33] border border-[#FECDD3] dark:border-rose-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">
            Total Revenue
          </span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FCE8E6] flex items-center justify-center text-[#D93025] mx-auto">
            <IndianRupee className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">
            ₹{metrics.totalRevenue.toLocaleString("en-IN")}
          </div>
        </div>

        {/* Card 3: New Deals */}
        <div className="bg-[#FFFDF7] dark:bg-[#0E1C33] border border-[#FEF3C7] dark:border-amber-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">
            New Deals (7d)
          </span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FEF7E0] flex items-center justify-center text-[#B06000] mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">
            {metrics.recentDealsCount}
          </div>
        </div>

        {/* Card 4: Won Deals */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#BFDBFE] dark:border-blue-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">
            Won Deals
          </span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E8F0FE] flex items-center justify-center text-[#1A73E8] mx-auto">
            <Check className="w-6 h-6 font-bold" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">
            {metrics.wonDeals}
          </div>
        </div>

        {/* Card 5: Weighted Revenue */}
        <div className="bg-[#FAF8FE] dark:bg-[#0E1C33] border border-[#E9D5FF] dark:border-purple-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">
            Weighted Revenue
          </span>
          <div className="w-12 h-10 rounded-[4px] bg-[#F3E8FD] flex items-center justify-center text-[#9334E6] mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">
            ₹{metrics.weightedRevenue.toLocaleString("en-IN")}
          </div>
        </div>

        {/* Card 6: Pipeline Stages Count */}
        <div className="bg-[#FFF8F3] dark:bg-[#0E1C33] border border-[#FFEDD5] dark:border-orange-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">
            Pipeline Stages
          </span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FCEFE7] flex items-center justify-center text-[#E8710A] mx-auto">
            <Boxes className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">
            {PIPELINE_STAGES.length}
          </div>
        </div>
      </div>

      {/* Row 1: Search & View Toggles */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center border border-[#137BFF] rounded-[4px] bg-white dark:bg-[#0E1C33] h-9 px-3 w-80 shadow-2xs">
          <button
            type="button"
            onClick={() => setShowSearchFieldDropdown((p) => !p)}
            className="flex items-center gap-1.5 text-xs font-medium text-[#137BFF] pr-2.5 mr-2.5 border-r border-gray-200 dark:border-gray-700 cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{searchField}</span>
          </button>
          <input
            type="text"
            placeholder="Search deals, company, leads..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setLostDealsOnly(!lostDealsOnly)}
            className="flex items-center gap-1.5 text-xs text-gray-700 dark:text-gray-300 font-medium cursor-pointer"
          >
            <span
              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                lostDealsOnly
                  ? "border-[#137BFF] bg-[#137BFF]"
                  : "border-gray-400 bg-white dark:bg-gray-800"
              }`}
            >
              {lostDealsOnly && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
            </span>
            <span>Lost Deals only</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePipelineView("Planned")}
            className={`h-8 px-4 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              activePipelineView === "Planned"
                ? "bg-[#137BFF] text-white"
                : "border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 hover:bg-gray-50"
            }`}
          >
            Planned Pipeline
          </button>

          <button
            type="button"
            onClick={() => setActivePipelineView("Actual")}
            className={`h-8 px-4 rounded-[4px] text-xs font-medium transition-colors cursor-pointer ${
              activePipelineView === "Actual"
                ? "bg-[#137BFF] text-white"
                : "border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 hover:bg-gray-50"
            }`}
          >
            Actual Pipeline
          </button>

          <button
            type="button"
            onClick={() => setActivePipelineView("History")}
            className={`h-8 px-4 rounded-[4px] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              activePipelineView === "History"
                ? "bg-[#137BFF] text-white"
                : "border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 hover:bg-gray-50"
            }`}
          >
            <span>History</span>
            <Clock className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>
      </div>

      {/* Row 2: Filter Toolbar & Try Opportunity */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Entity */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEntityDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedEntity}</span>
            </button>
          </div>

          {/* Products */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowProductsDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <Package className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedProducts}</span>
            </button>
          </div>

          {/* Product Category */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowProductCatDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <Boxes className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedProductCategory}</span>
            </button>
          </div>

          {/* Amount Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAmountDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <IndianRupee className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedAmountFilter}</span>
            </button>
          </div>

          {/* Agent */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAgentDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedAgent}</span>
            </button>
          </div>

          {/* Category */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCategoryDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedCategory}</span>
            </button>
          </div>

          {/* Date Filters */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDateDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedDateFilter}</span>
            </button>
          </div>

          {/* Clear Button */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="h-8 px-3 rounded-[4px] bg-[#E57373] hover:bg-[#EF5350] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Clear</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Try Opportunity ✨ Button */}
        <button
          type="button"
          onClick={() => {
            setNewModalDefaultStage("new_leads");
            setIsNewModalOpen(true);
          }}
          className="h-8 px-3.5 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Opportunity</span>
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
        </button>
      </div>

      {/* Interactive Kanban Board */}
      <div className="overflow-x-auto pb-4 pt-1">
        <div className="flex gap-4 min-w-[1400px]">
          {PIPELINE_STAGES.filter((st) => (lostDealsOnly ? st.id === "closed_lost" : true)).map(
            (stageDef) => {
              const stageDeals = filteredDeals.filter((d) => d.stage === stageDef.id);
              return (
                <KanbanColumn
                  key={stageDef.id}
                  stage={stageDef}
                  opportunities={stageDeals}
                  onCardClick={handleCardClick}
                  onDragStart={() => {}}
                  onDropCard={handleDropCard}
                  onQuickAdd={(stId) => {
                    setNewModalDefaultStage(stId);
                    setIsNewModalOpen(true);
                  }}
                  onMoveStage={(dealId, stId) => handleDropCard(dealId, stId)}
                />
              );
            }
          )}
        </div>
      </div>

      {/* Blue Horizontal Scroll Tracker Indicator */}
      <div className="w-full h-1 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
        <div className="w-1/3 h-full bg-[#137BFF] rounded-full" />
      </div>

      {/* Footer */}
      <footer className="pt-8 pb-4 text-center text-xs text-gray-500 dark:text-gray-400 select-none">
        <p className="font-normal">
          © 2026 <span className="font-semibold text-[#137BFF]">Maglo</span>. Powered by{" "}
          <span className="font-semibold text-[#137BFF]">ORBIT Enterprise</span>.
        </p>
        <p className="text-[11px] text-gray-400 mt-0.5">All Rights Reserved</p>
      </footer>

      {/* New Opportunity Modal */}
      {isNewModalOpen && (
        <NewOpportunityModal
          isOpen={isNewModalOpen}
          onClose={() => setIsNewModalOpen(false)}
          onCreate={handleCreateOpportunity}
          defaultStage={newModalDefaultStage}
        />
      )}

      {/* Deal 360 Detail Drawer */}
      {isDrawerOpen && selectedDealForDrawer && (
        <OpportunityDetailDrawer
          isOpen={isDrawerOpen}
          onClose={() => {
            setIsDrawerOpen(false);
            setSelectedDealForDrawer(null);
          }}
          opportunity={selectedDealForDrawer}
          onSave={handleSaveOpportunity}
          onDelete={handleDeleteOpportunity}
        />
      )}
    </div>
  );
}
