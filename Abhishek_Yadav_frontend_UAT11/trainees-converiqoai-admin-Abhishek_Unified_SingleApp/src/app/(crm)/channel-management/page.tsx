"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  ChevronDown,
  SlidersHorizontal,
  Plus,
  Copy,
  Check,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  MoreVertical,
  Pencil,
  Trash2,
  Eye,
  ArrowUpDown,
  X,
  Users,
  Bell,
  FolderKanban,
} from "lucide-react";
import { ChannelItem } from "./data/channelData";
import { apiClient } from "@/services/api/api-client";
import AddChannelModal from "./components/AddChannelModal";
import ServiceBoardCountModal from "./components/ServiceBoardCountModal";
import ChannelViewModal, { ChannelColumnConfig } from "./components/ChannelViewModal";
import DeleteConfirmModal from "./components/DeleteConfirmModal";

const DEFAULT_COLUMNS: ChannelColumnConfig[] = [
  { id: "channelName", label: "CHANNEL NAME", visible: true },
  { id: "serviceBoard", label: "SERVICE BOARD", visible: true },
  { id: "channelKey", label: "CHANNEL KEY", visible: true },
  { id: "actions", label: "ACTIONS", visible: true },
];

export default function ChannelManagementPage() {
  const [channels, setChannels] = useState<ChannelItem[]>([]);

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/admin/config/channels")
      .then((res) => {
        if (mounted && Array.isArray(res.data?.data)) setChannels(res.data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Top header status bar states matching Maglo CRM
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Toolbar filters
  const [selectedChannelFilter, setSelectedChannelFilter] = useState("Channel name");
  const [showChannelFilterDropdown, setShowChannelFilterDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Table Sorting
  const [sortField, setSortField] = useState<"channelName" | "serviceBoardCount" | "channelKey" | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Pagination
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // Modals & Action Menus
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<ChannelItem | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [columns, setColumns] = useState<ChannelColumnConfig[]>(DEFAULT_COLUMNS);
  const [activeBoardModalChannel, setActiveBoardModalChannel] = useState<ChannelItem | null>(null);
  const [deletingChannel, setDeletingChannel] = useState<ChannelItem | null>(null);
  const [activeActionMenuId, setActiveActionMenuId] = useState<string | null>(null);

  // Copy feedback tracking
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Close menus on outside click
  useEffect(() => {
    const handleGlobalClick = () => {
      setShowStatusDropdown(false);
      setShowTeamDropdown(false);
      setShowCampaignDropdown(false);
      setShowNotifications(false);
      setShowChannelFilterDropdown(false);
      setActiveActionMenuId(null);
    };
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  const isColVisible = (id: string) => columns.find((c) => c.id === id)?.visible ?? true;

  const handleToggleColumn = (id: string) => {
    setColumns((prev) =>
      prev.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c))
    );
  };

  const handleResetColumns = () => setColumns(DEFAULT_COLUMNS);

  const handleSort = (field: "channelName" | "serviceBoardCount" | "channelKey") => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  // Clipboard copy
  const handleCopyKey = (key: string, id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(key).then(() => {
      setCopiedKeyId(id);
      showToast("Channel Key copied to clipboard!");
      setTimeout(() => setCopiedKeyId(null), 2000);
    });
  };

  // Filter & Search
  const filteredChannels = useMemo(() => {
    return channels.filter((ch) => {
      if (
        selectedChannelFilter !== "Channel name" &&
        selectedChannelFilter !== "All" &&
        ch.channelName !== selectedChannelFilter
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          ch.channelName.toLowerCase().includes(q) ||
          ch.channelKey.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [channels, selectedChannelFilter, searchQuery]);

  // Sorted dataset
  const sortedChannels = useMemo(() => {
    if (!sortField) return filteredChannels;
    return [...filteredChannels].sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDirection === "asc"
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }
      return 0;
    });
  }, [filteredChannels, sortField, sortDirection]);

  // Pagination calculation
  const totalCount = sortedChannels.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const paginatedChannels = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedChannels.slice(start, start + pageSize);
  }, [sortedChannels, currentPage, pageSize]);

  // Create or Update Channel
  const handleSaveChannel = (data: { channelName: string; serviceBoards: string[] }) => {
    if (editingChannel) {
      setChannels((prev) =>
        prev.map((ch) =>
          ch.id === editingChannel.id
            ? {
                ...ch,
                channelName: data.channelName,
                serviceBoards: data.serviceBoards,
                serviceBoardCount: data.serviceBoards.length,
                updatedAt: new Date().toISOString(),
              }
            : ch
        )
      );
      setEditingChannel(null);
      showToast(`Channel "${data.channelName}" updated successfully!`);
    } else {
      const newChannel: ChannelItem = {
        id: `ch-${Date.now()}`,
        channelName: data.channelName,
        serviceBoards: data.serviceBoards,
        serviceBoardCount: data.serviceBoards.length,
        channelKey: crypto.randomUUID
          ? crypto.randomUUID()
          : `${Math.random().toString(16).slice(2, 10)}-${Math.random().toString(16).slice(2, 6)}-4000-8000-${Math.random().toString(16).slice(2, 14)}`,
        createdAt: new Date().toISOString().split("T")[0],
      };
      setChannels((prev) => [newChannel, ...prev]);
      showToast(`Channel "${data.channelName}" created successfully!`);
    }
  };

  // Delete Channel
  const handleDeleteChannel = () => {
    if (!deletingChannel) return;
    setChannels((prev) => prev.filter((ch) => ch.id !== deletingChannel.id));
    showToast(`Channel "${deletingChannel.channelName}" deleted.`);
    setDeletingChannel(null);
  };

  return (
    <div className="w-full text-[#1e293b] select-none font-sans space-y-4 pb-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#071A3B] text-white px-4 py-2.5 rounded-[6px] shadow-xl text-xs font-semibold flex items-center gap-2 animate-in slide-in-from-bottom duration-200">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1. TOP RIGHT STATUS BAR (Matching Screenshot 1 exactly)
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
              <span className={`w-2 h-2 rounded-full ${activeStatus === "Active" ? "bg-emerald-500" : "bg-amber-500"}`} />
              <span>{activeStatus}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showStatusDropdown && (
              <div className="absolute right-0 mt-1 w-32 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-40 text-xs">
                {(["Active", "Away", "Offline"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setActiveStatus(st);
                      setShowStatusDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 cursor-pointer"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${st === "Active" ? "bg-emerald-500" : "bg-amber-500"}`} />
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
                {["Enterprise Inbound", "Enterprise Sales", "Inbound Support"].map((team) => (
                  <button
                    key={team}
                    type="button"
                    onClick={() => {
                      setSelectedTeam(team);
                      setShowTeamDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between cursor-pointer"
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
                  <span>Channel Notifications</span>
                  <span className="text-[11px] text-[#137BFF] font-normal cursor-pointer">Mark read</span>
                </div>
                <div className="p-2 rounded bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
                  <p className="font-medium text-blue-900 dark:text-blue-200">New Channel Connected</p>
                  <p className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">M.Tech linked to 6 active service boards.</p>
                </div>
              </div>
            )}
          </div>

          {/* Workspace selector: Career Counse... ⌵ */}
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
                {["Career Counse...", "Voice AI Outbound", "BFSI Tech Support"].map((camp) => (
                  <button
                    key={camp}
                    type="button"
                    onClick={() => {
                      setSelectedCampaign(camp);
                      setShowCampaignDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center justify-between cursor-pointer"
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
          2. TOP TOOLBAR (Matching Screenshot 1 exactly)
         ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Left: [ Channel name ⌵ ] + [ 🔍 Search by Channel name... ] */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Channel Name Dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowChannelFilterDropdown((prev) => !prev)}
              className="h-9 px-3.5 rounded-[6px] border border-[#E2E8F0] dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 text-xs font-medium inline-flex items-center gap-2 hover:bg-gray-50 transition-colors shadow-2xs cursor-pointer min-w-[140px] justify-between"
            >
              <span className="truncate">{selectedChannelFilter}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            </button>

            {showChannelFilterDropdown && (
              <div className="absolute left-0 mt-1 w-56 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30 text-xs max-h-60 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedChannelFilter("Channel name");
                    setShowChannelFilterDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between font-medium cursor-pointer"
                >
                  <span>All Channels</span>
                  {selectedChannelFilter === "Channel name" && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                </button>
                {channels.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSelectedChannelFilter(ch.channelName);
                      setShowChannelFilterDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate">{ch.channelName}</span>
                    {selectedChannelFilter === ch.channelName && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search by Channel name input */}
          <div className="relative flex items-center h-9 w-64 sm:w-80 rounded-[6px] border border-[#E2E8F0] dark:border-gray-700 bg-white dark:bg-[#0E1C33] px-3 shadow-2xs">
            <Search className="w-4 h-4 text-gray-400 shrink-0 mr-2" />
            <input
              type="text"
              placeholder="Search by Channel name..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs bg-transparent outline-none text-gray-800 dark:text-gray-100 placeholder:text-gray-400"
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

        {/* Right: [ 🎛 View ] + [ Add Channel + ] */}
        <div className="flex items-center gap-2.5">
          {/* View Button */}
          <button
            type="button"
            onClick={() => setIsViewModalOpen(true)}
            className="h-9 px-3.5 rounded-[6px] border border-[#E2E8F0] dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-700 dark:text-gray-200 text-xs font-semibold inline-flex items-center gap-2 hover:bg-gray-50 transition-colors shadow-2xs cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
            <span>View</span>
          </button>

          {/* Add Channel Button matching Screenshot 1 */}
          <button
            type="button"
            onClick={() => {
              setEditingChannel(null);
              setIsAddModalOpen(true);
            }}
            className="h-9 px-4 rounded-[6px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <span>Add Channel</span>
            <Plus className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. CHANNEL DATA TABLE (Matching Screenshot 1 exactly)
         ───────────────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-800 rounded-[6px] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse text-xs">
            {/* Header matching Screenshot 1 */}
            <thead>
              <tr className="bg-white dark:bg-[#0E1C33] border-b border-gray-100 dark:border-gray-800 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider select-none">
                {isColVisible("channelName") && (
                  <th
                    onClick={() => handleSort("channelName")}
                    className="py-3 px-5 cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <span>CHANNEL NAME</span>
                      <ArrowUpDown className="w-3 h-3 text-gray-400" />
                    </div>
                  </th>
                )}

                {isColVisible("serviceBoard") && (
                  <th
                    onClick={() => handleSort("serviceBoardCount")}
                    className="py-3 px-4 cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 transition-colors text-center"
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <span>SERVICE BOARD</span>
                      <ArrowUpDown className="w-3 h-3 text-gray-400" />
                    </div>
                  </th>
                )}

                {isColVisible("channelKey") && (
                  <th
                    onClick={() => handleSort("channelKey")}
                    className="py-3 px-4 cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <span>CHANNEL KEY</span>
                      <ArrowUpDown className="w-3 h-3 text-gray-400" />
                    </div>
                  </th>
                )}

                {isColVisible("actions") && (
                  <th className="py-3 px-4 text-center w-24">
                    ACTIONS
                  </th>
                )}
              </tr>
            </thead>

            {/* Table Rows matching Screenshot 1 */}
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/80">
              {paginatedChannels.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-gray-400 text-xs">
                    No channels found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedChannels.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-gray-50/80 dark:hover:bg-gray-800/40 transition-colors"
                  >
                    {/* Col 1: CHANNEL NAME */}
                    {isColVisible("channelName") && (
                      <td className="py-3.5 px-5 font-semibold text-gray-800 dark:text-gray-100 whitespace-nowrap">
                        {item.channelName}
                      </td>
                    )}

                    {/* Col 2: SERVICE BOARD COUNT (Blue Underlined Clickable Link) */}
                    {isColVisible("serviceBoard") && (
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setActiveBoardModalChannel(item)}
                          title="View linked service boards"
                          className="text-[#137BFF] hover:underline font-semibold text-xs cursor-pointer inline-block"
                        >
                          {item.serviceBoardCount}
                        </button>
                      </td>
                    )}

                    {/* Col 3: CHANNEL KEY with Copy Icon */}
                    {isColVisible("channelKey") && (
                      <td className="py-3.5 px-4 font-mono text-[12px] text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span>{item.channelKey}</span>
                          <button
                            type="button"
                            onClick={(e) => handleCopyKey(item.channelKey, item.id, e)}
                            title="Copy Channel Key"
                            className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-800 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedKeyId === item.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500 stroke-[3]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    )}

                    {/* Col 4: ACTIONS (Three-dot Menu) */}
                    {isColVisible("actions") && (
                      <td className="py-3.5 px-4 text-center whitespace-nowrap relative">
                        <div className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveActionMenuId((prev) => (prev === item.id ? null : item.id))
                            }
                            title="Actions"
                            className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {activeActionMenuId === item.id && (
                            <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded-[4px] shadow-lg py-1 z-30 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  setEditingChannel(item);
                                  setIsAddModalOpen(true);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 text-gray-700 dark:text-gray-300 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-[#137BFF]" />
                                <span>Edit Channel</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  setActiveBoardModalChannel(item);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 text-gray-700 dark:text-gray-300 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-gray-500" />
                                <span>View Details</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  setActiveActionMenuId(null);
                                  handleCopyKey(item.channelKey, item.id, e);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2 text-gray-700 dark:text-gray-300 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5 text-gray-500" />
                                <span>Copy Key</span>
                              </button>

                              <div className="my-1 border-t border-gray-100 dark:border-gray-800" />

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveActionMenuId(null);
                                  setDeletingChannel(item);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 text-red-600 dark:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete Channel</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            4. PAGINATION FOOTER (Matching Screenshot 1 exactly)
           ───────────────────────────────────────────────────────────── */}
        <div className="p-3.5 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3 text-xs bg-white dark:bg-[#0E1C33]">
          {/* Left: Count: 7 */}
          <div className="text-gray-600 dark:text-gray-300 font-medium">
            Count: <span className="font-semibold text-gray-800 dark:text-gray-100">{totalCount}</span>
          </div>

          {/* Right Section: Rows per page + Page 1 of 1 + Navigation Chevrons */}
          <div className="flex items-center gap-4 sm:gap-6">
            {/* Rows per page 20 ⌵ */}
            <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
              <span>Rows per page</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-[4px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-gray-800 dark:text-gray-200 font-medium outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            {/* Page 1 of 1 */}
            <div className="text-gray-600 dark:text-gray-300">
              Page {currentPage} of {totalPages}
            </div>

            {/* Navigation buttons: << < > >> */}
            <div className="flex items-center gap-1 select-none">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                aria-label="First page"
                className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                aria-label="Next page"
                className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                aria-label="Last page"
                className="w-7 h-7 rounded border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          5. COPYRIGHT FOOTER (Matching Screenshot 1 exactly)
         ───────────────────────────────────────────────────────────── */}
      <div className="pt-6 pb-2 text-center text-xs text-[#94a3b8]">
        © 2026 <span className="font-semibold text-[#137BFF]">ORBIT</span>. Powered by ORBIT Enterprise Technologies.
        <div className="mt-0.5">All Rights Reserved</div>
      </div>

      {/* Modals */}
      <AddChannelModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingChannel(null);
        }}
        onSave={handleSaveChannel}
        editItem={editingChannel}
      />

      <ServiceBoardCountModal
        isOpen={!!activeBoardModalChannel}
        onClose={() => setActiveBoardModalChannel(null)}
        channel={activeBoardModalChannel}
      />

      <ChannelViewModal
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
        columns={columns}
        onToggleColumn={handleToggleColumn}
        onResetColumns={handleResetColumns}
      />

      <DeleteConfirmModal
        isOpen={!!deletingChannel}
        onClose={() => setDeletingChannel(null)}
        onConfirm={handleDeleteChannel}
        channel={deletingChannel}
      />
    </div>
  );
}
