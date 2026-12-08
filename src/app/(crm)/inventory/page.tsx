"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import financeService from "@/services/financeService";
import {
  Package,
  Building2,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Layers,
  XCircle,
  Search,
  Plus,
  ArrowUpDown,
  Download,
  RotateCcw,
  Boxes,
  Truck,
  Users,
  ChevronDown,
  Bell,
  Check,
  X,
  SlidersHorizontal,
} from "lucide-react";

interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  warehouse: "noida16" | "gurgoan21" | string;
  totalQty: string | number;
  available: string | number;
  expired: string | number;
  category?: string;
  current?: string | number;
  reserved?: string | number;
}

const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: "inv-01",
    name: "bsic avrient",
    sku: "kada-32-322",
    warehouse: "noida16",
    totalQty: "20",
    available: "0",
    expired: "20",
  },
  {
    id: "inv-02",
    name: "kada2",
    sku: "kada-344-2444",
    warehouse: "noida16",
    totalQty: "557",
    available: "0",
    expired: "557",
  },
  {
    id: "inv-03",
    name: "kada2",
    sku: "kada-344-2444",
    warehouse: "gurgoan21",
    totalQty: "12,609",
    available: "0",
    expired: "12609",
  },
  {
    id: "inv-04",
    name: "Car - Red",
    sku: "gsgu",
    warehouse: "gurgoan21",
    totalQty: "12",
    available: "10",
    expired: "0",
  },
  {
    id: "inv-05",
    name: "Maggie 1 pack",
    sku: "Mag_001",
    warehouse: "noida16",
    totalQty: "16",
    available: "0",
    expired: "16",
  },
  {
    id: "inv-06",
    name: "Maggie 1 pack",
    sku: "Mag_001",
    warehouse: "gurgoan21",
    totalQty: "23,333",
    available: "23,329",
    expired: "0",
  },
];

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"STOCK VIEW" | "MOVEMENT LOG" | "BATCH VIEW" | "TRANSFER">("STOCK VIEW");

  // Top header states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Sorting and pagination
  const [sortOrder, setSortOrder] = useState<"newest" | "name">("newest");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchInventory = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsPermissionDenied(false);
    try {
      const res = await financeService.getInventory({ page: currentPage, limit: pageSize });
      if (res && res.items) {
        const mapped: InventoryItem[] = res.items.map((it) => ({
          id: it.id,
          name: it.productName,
          sku: it.sku,
          warehouse: it.warehouseName,
          category: it.category || "General",
          totalQty: String(it.quantity),
          current: String(it.quantity),
          reserved: String(it.reservedQuantity),
          available: String(it.availableQuantity),
          expired: "0",
        }));
        setItems(mapped);
        setTotalCount(res.total ?? mapped.length);
      }
    } catch (err: any) {
      setItems([]);
      setTotalCount(0);
      if (err?.response?.status === 403) {
        setIsPermissionDenied(true);
        setErrorMessage("Permission denied: You do not have permissions to view inventory.");
      } else {
        setErrorMessage(err?.response?.data?.message || err?.message || "Failed to load inventory from server. Please retry.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.warehouse.toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery]);

  return (
    <div className="w-full text-[#1e293b] dark:text-[#E7ECF1] select-none space-y-4 pb-12">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2 rounded-[4px] shadow-lg text-xs font-semibold bg-[#071A3B] text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Top Header Bar matching Screenshot */}
      <div className="flex items-center justify-end gap-2 text-xs">
        {/* Status Pill: ● Active ⌵ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowStatusDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] transition-colors font-medium"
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
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs flex items-center gap-2"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${st === "Active" ? "bg-emerald-500" : st === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Team Pill: 👤 Enterprise Inbound ⌵ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowTeamDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] transition-colors font-medium"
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
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs flex items-center justify-between"
                >
                  {team}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notification Bell with Badge */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications((prev) => !prev)}
            aria-label="Notifications"
            className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative hover:bg-gray-100 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1]"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
              1
            </span>
          </button>
        </div>

        {/* Campaign Pill: 📁 Career Counse... ⌵ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowCampaignDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] transition-colors font-medium"
          >
            <span>{selectedCampaign}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
          {showCampaignDropdown && (
            <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
              {["Career Counse...", "Q4 Enterprise Push"].map((camp) => (
                <button
                  key={camp}
                  type="button"
                  onClick={() => {
                    setSelectedCampaign(camp);
                    setShowCampaignDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs flex items-center justify-between"
                >
                  {camp}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6 Top Metric Cards matching Screenshot 100% */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Card 1: Unique Items */}
        <div className="bg-[#FAFDFB] dark:bg-[#0E1C33] border border-[#A7F3D0] dark:border-emerald-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Unique Items</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E6F4EA] flex items-center justify-center text-[#1E7E34] mx-auto">
            <Package className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">8</div>
        </div>

        {/* Card 2: Active Warehouses */}
        <div className="bg-[#FFFBF7] dark:bg-[#0E1C33] border border-[#FED7AA] dark:border-amber-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Active Warehouses</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FEF3C7] flex items-center justify-center text-[#C05621] mx-auto">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">3</div>
        </div>

        {/* Card 3: Total Variants */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#BFDBFE] dark:border-blue-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Total Variants</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E8F0FE] flex items-center justify-center text-[#1A73E8] mx-auto">
            <Boxes className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">9</div>
        </div>

        {/* Card 4: Expiring Soon */}
        <div className="bg-[#FFFDF7] dark:bg-[#0E1C33] border border-[#FEF3C7] dark:border-amber-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Expiring Soon</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FEF7E0] flex items-center justify-center text-[#B06000] mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">1</div>
        </div>

        {/* Card 5: Damaged Units */}
        <div className="bg-[#FAFDFB] dark:bg-[#0E1C33] border border-[#A7F3D0] dark:border-emerald-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Damaged Units</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E6F4EA] flex items-center justify-center text-[#1E7E34] mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">31</div>
        </div>

        {/* Card 6: Reserved Items */}
        <div className="bg-[#FAF8FE] dark:bg-[#0E1C33] border border-[#E9D5FF] dark:border-purple-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Reserved Items</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#F3E8FD] flex items-center justify-center text-[#9334E6] mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">18</div>
        </div>
      </div>

      {/* Row 1: Search Input & Sort By / Download */}
      <div className="flex items-center justify-between gap-4">
        {/* Search Input with Name | Search by Name and Blue Border */}
        <div className="flex items-center border border-[#137BFF] rounded-[4px] bg-white dark:bg-[#0E1C33] h-9 px-3 w-80 shadow-2xs">
          <span className="text-xs font-medium text-[#137BFF] pr-2.5 mr-2.5 border-r border-gray-200 dark:border-gray-700">
            Name
          </span>
          <input
            type="text"
            placeholder="Search by Name"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
          />
        </div>

        {/* Right utility buttons: ↑↓ Sort By, ⬇ Download */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSortDropdown((p) => !p)}
              className="h-9 px-3.5 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] text-xs font-medium text-gray-700 dark:text-gray-200 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1]"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-500" />
              <span>Sort By</span>
            </button>
            {showSortDropdown && (
              <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setSortOrder("newest");
                    setShowSortDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs"
                >
                  Newest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortOrder("name");
                    setShowSortDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1] text-xs"
                >
                  Name
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => showToast("Exporting inventory report...")}
            className="w-9 h-9 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] flex items-center justify-center text-gray-500 hover:text-gray-800"
            title="Download Report"
          >
            <Download className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </button>
        </div>
      </div>

      {/* Row 2: View Mode Pills & Add Movement + */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {(["STOCK VIEW", "MOVEMENT LOG", "BATCH VIEW", "TRANSFER"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`h-8 px-4 rounded-[4px] text-xs font-semibold transition-colors ${
                viewMode === mode
                  ? "bg-[#137BFF] text-white shadow-xs"
                  : "bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Right Action Icons & Add Movement + */}
        <div className="flex items-center gap-2">
          {/* Column Visibility / Density Widget */}
          <div className="flex items-center border border-gray-300 dark:border-[#22365A] rounded-[4px] overflow-hidden bg-white dark:bg-[#0E1C33] h-8">
            <button
              type="button"
              className="px-2 h-full flex items-center justify-center text-gray-500 hover:text-gray-800 border-r border-gray-200 dark:border-[#22365A]"
              title="Column Visibility"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#137BFF]" />
            </button>
            <button
              type="button"
              className="px-2 h-full flex items-center justify-center text-white bg-[#137BFF] hover:bg-[#0B5FD3]"
              title="Reset View"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Add Movement + Button */}
          <button
            type="button"
            onClick={() => showToast("Opening Add Movement form...")}
            className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-semibold text-xs inline-flex items-center gap-1 shadow-xs transition-colors shrink-0"
          >
            <span>Add Movement</span>
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Error or Permission Denied Alert */}
      {errorMessage && (
        <div className={`p-3 rounded text-xs flex items-center justify-between ${isPermissionDenied ? 'bg-amber-50 border border-amber-200 text-amber-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
          <span>{errorMessage}</span>
          <button type="button" onClick={fetchInventory} className="underline font-semibold ml-2">Retry</button>
        </div>
      )}

      {/* Table matching Inventory Screenshot 100% */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border-t border-b border-gray-200 dark:border-[#22365A]">
        {isLoading && (
          <div className="py-8 flex flex-col items-center justify-center text-gray-500 text-xs">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
            <span>Loading live warehouse inventory...</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#FAFBFD] dark:bg-[#13243F] border-b border-gray-200 dark:border-[#22365A]">
              <tr className="h-10 text-[#137BFF] font-semibold text-xs">
                <th className="px-4 py-2">Product Name</th>
                <th className="px-4 py-2">SKU</th>
                <th className="px-4 py-2">Warehouse</th>
                <th className="px-4 py-2">Total Quantity</th>
                <th className="px-4 py-2 text-center">Availability</th>
                <th className="px-4 py-2 text-center">Expired</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item, index) => {
                const isEven = index % 2 === 1;
                return (
                  <tr
                    key={item.id}
                    className={`h-16 transition-colors border-b border-gray-100 dark:border-gray-800/60 ${
                      isEven ? "bg-[#F8FAFD] dark:bg-[#102038]" : "bg-white dark:bg-[#0E1C33]"
                    }`}
                  >
                    {/* Product Name */}
                    <td className="px-4 py-2 font-normal text-gray-800 dark:text-gray-100">
                      {item.name}
                    </td>

                    {/* SKU */}
                    <td className="px-4 py-2 font-normal text-gray-700 dark:text-gray-300">
                      {item.sku}
                    </td>

                    {/* Warehouse */}
                    <td className="px-4 py-2 font-normal text-gray-700 dark:text-gray-300">
                      {item.warehouse}
                    </td>

                    {/* Total Quantity */}
                    <td className="px-4 py-2 font-normal text-gray-800 dark:text-gray-100 tabular-nums">
                      {item.totalQty}
                    </td>

                    {/* Availability Pill */}
                    <td className="px-4 py-2 text-center">
                      <span className="inline-flex items-center justify-center min-w-[70px] px-3 py-1 rounded-full bg-[#E6F4EA] text-[#1E7E34] text-xs font-semibold tabular-nums">
                        {item.available}
                      </span>
                    </td>

                    {/* Expired Pill */}
                    <td className="px-4 py-2 text-center">
                      <span className="inline-flex items-center justify-center min-w-[70px] px-3 py-1 rounded-full bg-[#FEF7E0] text-[#B06000] text-xs font-semibold tabular-nums">
                        {item.expired}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls matching Screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-gray-600 dark:text-gray-400">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span>Items per page</span>
            <div className="relative">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 px-2.5 pr-6 bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-gray-700 rounded-[4px] text-xs appearance-none outline-none font-medium cursor-pointer"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2 pointer-events-none" />
            </div>
          </div>
          <span>Count: {totalCount}</span>
        </div>

        {/* Circular Pagination Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#13243F] disabled:opacity-30 disabled:pointer-events-none"
          >
            ‹
          </button>
          {Array.from({ length: Math.min(5, Math.max(1, Math.ceil(totalCount / pageSize))) }).map((_, i) => {
            const pageNum = i + 1;
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center transition-colors ${
                  currentPage === pageNum
                    ? "bg-[#137BFF] text-white"
                    : "border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
                }`}
              >
                {pageNum}
              </button>
            );
          })}
          <button
            type="button"
            disabled={currentPage >= Math.max(1, Math.ceil(totalCount / pageSize))}
            onClick={() => setCurrentPage((p) => Math.min(Math.ceil(totalCount / pageSize), p + 1))}
            className="w-7 h-7 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#13243F] disabled:opacity-30 disabled:pointer-events-none"
          >
            ›
          </button>
        </div>
      </div>

      {/* Footer Watermark */}
      <footer className="pt-8 pb-4 text-center text-xs text-gray-500 dark:text-gray-400 select-none">
        <p className="font-normal">
          © 2026 <span className="font-semibold text-[#137BFF]">Maglo</span>. Powered by{" "}
          <span className="font-semibold text-[#137BFF]">Converiqo Enterprise</span>.
        </p>
        <p className="text-[11px] text-gray-400 mt-0.5">All Rights Reserved</p>
      </footer>
    </div>
  );
}
