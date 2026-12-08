"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import financeService from "@/services/financeService";
import {
  ShoppingCart,
  PackageCheck,
  Hourglass,
  FileEdit,
  Ban,
  Search,
  ArrowUpDown,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  Bell,
  Users,
  X,
  IndianRupee,
  User,
  Calendar,
  Pencil,
  Check,
} from "lucide-react";

interface OrderItem {
  id: string;
  orderId: string;
  status: "Draft" | "Delivered" | "Pending Payment" | "Cancelled";
  totalAmount: string;
  createdBy: string;
  assignee: string;
  createdOn: string;
}

const INITIAL_ORDERS: OrderItem[] = [
  {
    id: "ord-05",
    orderId: "ORD-23-20261022-000005",
    status: "Draft",
    totalAmount: "₹100.00",
    createdBy: "Charles Hamilton",
    assignee: "Charles Hamilton",
    createdOn: "22 Oct 2026, 06:27 pm",
  },
  {
    id: "ord-04",
    orderId: "ORD-23-20261022-000004",
    status: "Draft",
    totalAmount: "₹10,000.00",
    createdBy: "Charles Hamilton",
    assignee: "Aastha Goyal",
    createdOn: "22 Oct 2026, 05:50 pm",
  },
  {
    id: "ord-03",
    orderId: "ORD-23-20261022-000003",
    status: "Draft",
    totalAmount: "₹10,000.00",
    createdBy: "Charles Hamilton",
    assignee: "Aastha Goyal",
    createdOn: "22 Oct 2026, 05:49 pm",
  },
  {
    id: "ord-02",
    orderId: "ORD-23-20261022-000002",
    status: "Draft",
    totalAmount: "₹400.00",
    createdBy: "Charles Hamilton",
    assignee: "Charles Hamilton",
    createdOn: "22 Oct 2026, 12:18 pm",
  },
  {
    id: "ord-01",
    orderId: "ORD-23-20261022-000001",
    status: "Draft",
    totalAmount: "₹200.00",
    createdBy: "Charles Hamilton",
    assignee: "Charles Hamilton",
    createdOn: "22 Oct 2026, 11:53 am",
  },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderItem[]>(INITIAL_ORDERS);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Top header states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Filters
  const [selectedAssignee, setSelectedAssignee] = useState("Assignee");
  const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false);
  const [selectedAmountFilter, setSelectedAmountFilter] = useState("Amount Filter");
  const [selectedDateFilter, setSelectedDateFilter] = useState("Date Filters");

  const [sortOrder, setSortOrder] = useState<"newest" | "id">("newest");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsPermissionDenied(false);
    try {
      const res = await financeService.getOrders({ page: currentPage, limit: pageSize });
      if (res && res.items) {
        const mapped: OrderItem[] = res.items.map((o) => ({
          id: o.id,
          orderId: o.orderNumber,
          status: o.status === 'Processing' ? 'Draft' : o.status === 'Delivered' ? 'Delivered' : 'Pending Payment',
          totalAmount: typeof o.totalAmount === 'number' ? `₹${o.totalAmount.toLocaleString('en-IN')}` : `₹${o.totalAmount}`,
          createdBy: o.customerName || "Customer",
          assignee: o.carrier || "Standard Delivery",
          createdOn: new Date(o.createdAt).toLocaleDateString('en-GB'),
        }));
        setOrders(mapped);
        setTotalCount(res.total ?? mapped.length);
      }
    } catch (err: any) {
      setOrders([]);
      setTotalCount(0);
      if (err?.response?.status === 403) {
        setIsPermissionDenied(true);
        setErrorMessage("Permission denied: You do not have permissions to view orders.");
      } else {
        setErrorMessage(err?.response?.data?.message || err?.message || "Failed to load orders from server. Please retry.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(orders.map((o) => o.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedAssignee("Assignee");
    setSelectedAmountFilter("Amount Filter");
    setSelectedDateFilter("Date Filters");
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.assignee.toLowerCase().includes(q) ||
        o.createdBy.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery]);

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
        </div>
      </div>

      {/* 5 Top Metric Cards matching Orders Screenshot 100% */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: All Orders (blue border) */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#BFDBFE] dark:border-blue-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">All Orders</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E8F0FE] dark:bg-blue-950/60 flex items-center justify-center text-[#1A73E8] dark:text-[#4C9BFF] mx-auto">
            <ShoppingCart className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">2,116</div>
        </div>

        {/* Card 2: Delivered (tan border) */}
        <div className="bg-[#FFFBF7] dark:bg-[#0E1C33] border border-[#FED7AA] dark:border-amber-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Delivered</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FEF3C7] dark:bg-amber-950/60 flex items-center justify-center text-[#C05621] dark:text-[#FF9F43] mx-auto">
            <PackageCheck className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">3</div>
        </div>

        {/* Card 3: Pending Payment (green border) */}
        <div className="bg-[#FAFDFB] dark:bg-[#0E1C33] border border-[#A7F3D0] dark:border-emerald-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Pending Payment</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E6F4EA] dark:bg-emerald-950/60 flex items-center justify-center text-[#1E7E34] dark:text-[#65C58A] mx-auto">
            <Hourglass className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">2,095</div>
        </div>

        {/* Card 4: Draft (teal/slate border) */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#CBD5E1] dark:border-gray-700 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Draft</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E2E8F0] dark:bg-slate-800 flex items-center justify-center text-gray-600 dark:text-gray-300 mx-auto">
            <FileEdit className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">2,093</div>
        </div>

        {/* Card 5: Cancelled (rose border) */}
        <div className="bg-[#FFFBFB] dark:bg-[#0E1C33] border border-[#FECDD3] dark:border-rose-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Cancelled</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FCE8E6] dark:bg-rose-950/60 flex items-center justify-center text-[#D93025] dark:text-[#FF6B6B] mx-auto">
            <Ban className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">0</div>
        </div>
      </div>

      {/* Row 1: Search Input with CANCEL, SELECT ALL, Sort By, Refresh */}
      <div className="flex items-center justify-between gap-4">
        {/* Search Input with Order ID | Search by Order ID and Blue Border */}
        <div className="flex items-center border border-[#137BFF] rounded-[4px] bg-white dark:bg-[#0E1C33] h-9 px-3 w-80 shadow-2xs">
          <span className="text-xs font-medium text-[#137BFF] pr-2.5 mr-2.5 border-r border-gray-200 dark:border-gray-700">
            Order ID
          </span>
          <input
            type="text"
            placeholder="Search by Order ID"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
          />
        </div>

        {/* Right utility buttons: CANCEL | SELECT ALL | Sort By | Refresh */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => showToast("Cancelled action.")}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 uppercase"
          >
            CANCEL
          </button>

          <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              onChange={handleSelectAll}
              checked={selectedIds.length === orders.length && orders.length > 0}
              className="rounded text-[#137BFF]"
            />
            <span>SELECT ALL</span>
          </label>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSortDropdown((p) => !p)}
              className="h-9 px-3.5 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] text-xs font-medium text-gray-700 dark:text-gray-200 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-[#13243F] dark:hover:text-[#E7ECF1]"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-500" />
              <span>Sort By</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleClearFilters}
            className="w-9 h-9 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] flex items-center justify-center text-gray-500 hover:text-gray-800"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4 text-[#137BFF]" />
          </button>
        </div>
      </div>

      {/* Row 2: Filter Chips & Column Visibility Widget */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Assignee */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <User className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedAssignee}</span>
          </div>

          {/* Amount Filter */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <IndianRupee className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedAmountFilter}</span>
          </div>

          {/* Date Filters */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <span>{selectedDateFilter}</span>
          </div>

          {/* Clear Button */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="h-8 px-3 rounded-[4px] bg-[#E57373] hover:bg-[#EF5350] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
          >
            <span>Clear</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Column Visibility Widget */}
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
      </div>

      {/* Error or Permission Denied Alert */}
      {errorMessage && (
        <div className={`p-3 rounded text-xs flex items-center justify-between ${isPermissionDenied ? 'bg-amber-50 border border-amber-200 text-amber-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
          <span>{errorMessage}</span>
          <button type="button" onClick={fetchOrders} className="underline font-semibold ml-2">Retry</button>
        </div>
      )}

      {/* Table matching Orders Screenshot 100% */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border-t border-b border-gray-200 dark:border-[#22365A]">
        {isLoading && (
          <div className="py-8 flex flex-col items-center justify-center text-gray-500 text-xs">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
            <span>Loading live orders...</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#FAFBFD] dark:bg-[#13243F] border-b border-gray-200 dark:border-[#22365A]">
              <tr className="h-10 text-[#137BFF] font-semibold text-xs">
                <th className="px-4 py-2 w-10 text-center">
                  <input
                    type="checkbox"
                    onChange={handleSelectAll}
                    checked={selectedIds.length === orders.length && orders.length > 0}
                    className="rounded text-[#137BFF]"
                  />
                </th>
                <th className="px-4 py-2">Order ID</th>
                <th className="px-4 py-2">Order Status</th>
                <th className="px-4 py-2">Total Amount</th>
                <th className="px-4 py-2">Created By</th>
                <th className="px-4 py-2">Assignee</th>
                <th className="px-4 py-2">Created On</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((ord, index) => {
                const isEven = index % 2 === 1;
                return (
                  <tr
                    key={ord.id}
                    className={`h-16 transition-colors border-b border-gray-100 dark:border-gray-800/60 ${
                      isEven ? "bg-[#F8FAFD] dark:bg-[#102038]" : "bg-white dark:bg-[#0E1C33]"
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="px-4 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(ord.id)}
                        onChange={() => handleSelectRow(ord.id)}
                        className="rounded text-[#137BFF]"
                      />
                    </td>

                    {/* Order ID Link */}
                    <td className="px-4 py-2">
                      <Link href={`#`} className="text-[#137BFF] hover:underline font-medium text-xs">
                        {ord.orderId}
                      </Link>
                    </td>

                    {/* Order Status Pill */}
                    <td className="px-4 py-2">
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-[#137BFF] font-medium text-xs border border-blue-100 dark:border-blue-900">
                        {ord.status}
                      </span>
                    </td>

                    {/* Total Amount */}
                    <td className="px-4 py-2 text-gray-800 dark:text-gray-100 font-medium">
                      {ord.totalAmount}
                    </td>

                    {/* Created By */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {ord.createdBy}
                    </td>

                    {/* Assignee with Pencil */}
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-1.5 text-gray-800 dark:text-gray-200">
                        <span>{ord.assignee}</span>
                        <Pencil className="w-3.5 h-3.5 text-[#8B5CF6] cursor-pointer hover:text-purple-700" />
                      </div>
                    </td>

                    {/* Created On */}
                    <td className="px-4 py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                      {ord.createdOn}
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
                    : "border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-[#E7ECF1] hover:bg-gray-100 dark:hover:bg-[#13243F]"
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
