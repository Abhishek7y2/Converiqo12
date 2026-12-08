"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import financeService from "@/services/financeService";
import {
  Wallet,
  Lightbulb,
  Hourglass,
  RotateCcw,
  XCircle,
  Search,
  ArrowUpDown,
  SlidersHorizontal,
  ChevronDown,
  Bell,
  Users,
  X,
  IndianRupee,
  User,
  Calendar,
  GitFork,
  FileBarChart2,
} from "lucide-react";

interface PaymentItem {
  id: string;
  transactionId: string;
  orderId: string;
  paymentType: string;
  totalAmount: string;
  status: "PENDING" | "SUCCESS" | "FAILED";
  method: string;
  vendor: string;
  createdBy: string;
  createdAt: string;
}

const INITIAL_PAYMENTS: PaymentItem[] = [
  {
    id: "pay-01",
    transactionId: "order_Tqx5IKDJIPUY17",
    orderId: "2197",
    paymentType: "Full Payment",
    totalAmount: "₹10,000.00",
    status: "PENDING",
    method: "Link",
    vendor: "RAZORPAY",
    createdBy: "Charles Hamilton",
    createdAt: "22/10/2026, 05:51",
  },
  {
    id: "pay-02",
    transactionId: "order_ToZTxV5Pd5kJlg",
    orderId: "2186",
    paymentType: "Full Payment",
    totalAmount: "₹10,100.00",
    status: "PENDING",
    method: "Link",
    vendor: "RAZORPAY",
    createdBy: "Charles Hamilton",
    createdAt: "16/10/2026, 05:27",
  },
  {
    id: "pay-03",
    transactionId: "order_ToZScBIbeYCqjD",
    orderId: "2185",
    paymentType: "Full Payment",
    totalAmount: "₹300.00",
    status: "PENDING",
    method: "Link",
    vendor: "RAZORPAY",
    createdBy: "Charles Hamilton",
    createdAt: "16/10/2026, 05:26",
  },
  {
    id: "pay-04",
    transactionId: "order_Tnr00khanQzIPn",
    orderId: "2182",
    paymentType: "Full Payment",
    totalAmount: "₹11,000.00",
    status: "PENDING",
    method: "Link",
    vendor: "RAZORPAY",
    createdBy: "Charles Hamilton",
    createdAt: "14/10/2026, 09:57",
  },
  {
    id: "pay-05",
    transactionId: "order_TngfIGYtKNCLEW",
    orderId: "2181",
    paymentType: "Full Payment",
    totalAmount: "₹10,100.00",
    status: "SUCCESS",
    method: "Netbanking",
    vendor: "RAZORPAY",
    createdBy: "Charles Hamilton",
    createdAt: "14/10/2026, 11:50",
  },
];

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentItem[]>(INITIAL_PAYMENTS);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState<boolean>(false);
  const [searchField, setSearchField] = useState("Order ID");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);

  // Top header states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Time scope
  const [timeScope, setTimeScope] = useState("Today");
  const [showTimeDropdown, setShowTimeDropdown] = useState(false);

  // Filters
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState("Payment Status");
  const [selectedPaymentType, setSelectedPaymentType] = useState("Payment Type");
  const [selectedAmountFilter, setSelectedAmountFilter] = useState("Amount Filter");
  const [selectedCreatedBy, setSelectedCreatedBy] = useState("Created By");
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

  const fetchPayments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsPermissionDenied(false);
    try {
      const res = await financeService.getPayments({ page: currentPage, limit: pageSize });
      if (res && res.items) {
        const mapped: PaymentItem[] = res.items.map((p) => ({
          id: p.id,
          transactionId: p.transactionId,
          orderId: p.orderId || p.invoiceId || "—",
          paymentType: p.paymentType || "Full Payment",
          totalAmount: typeof p.totalAmount === 'number' ? `₹${p.totalAmount.toLocaleString('en-IN')}` : `₹${p.totalAmount}`,
          status: p.paymentStatus as any,
          method: p.paymentMethod || "UPI",
          vendor: p.vendor || "RAZORPAY",
          createdBy: "Admin",
          createdAt: new Date(p.createdAt).toLocaleDateString('en-GB'),
        }));
        setPayments(mapped);
        setTotalCount(res.total ?? mapped.length);
      }
    } catch (err: any) {
      setPayments([]);
      setTotalCount(0);
      if (err?.response?.status === 403) {
        setIsPermissionDenied(true);
        setErrorMessage("Permission denied: You do not have permissions to view payments.");
      } else {
        setErrorMessage(err?.response?.data?.message || err?.message || "Failed to load payments from server. Please retry.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedPaymentStatus("Payment Status");
    setSelectedPaymentType("Payment Type");
    setSelectedAmountFilter("Amount Filter");
    setSelectedCreatedBy("Created By");
    setSelectedDateFilter("Date Filters");
  };

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return p.orderId.toLowerCase().includes(q) || p.transactionId.toLowerCase().includes(q);
    });
  }, [payments, searchQuery]);

  return (
    <div className="w-full text-[#1e293b] select-none space-y-4 pb-12">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-[99999] px-4 py-2 rounded-[4px] shadow-lg text-xs font-semibold bg-[#071A3B] text-white border border-gray-700 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* Top Header Bar matching Screenshot */}
      <div className="flex items-center justify-end gap-2 text-xs">
        {/* Status Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowStatusDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-[#E7ECF1] inline-flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-[#1A335C] transition-colors font-medium"
          >
            <span className={`w-2 h-2 rounded-full ${activeStatus === "Active" ? "bg-emerald-500" : activeStatus === "Away" ? "bg-amber-500" : "bg-red-500"}`} />
            <span>{activeStatus}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>

        {/* Team Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowTeamDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-[#E7ECF1] inline-flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#1A335C] transition-colors font-medium"
          >
            <Users className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedTeam}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>

        {/* Notification Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications((prev) => !prev)}
            aria-label="Notifications"
            className="w-8 h-8 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] flex items-center justify-center text-gray-600 dark:text-gray-300 relative hover:bg-gray-100 dark:hover:bg-[#1A335C]"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#BA0517] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0E1C33]">
              1
            </span>
          </button>
        </div>

        {/* Campaign Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowCampaignDropdown((prev) => !prev)}
            className="h-8 px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-[#E7ECF1] inline-flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#1A335C] transition-colors font-medium"
          >
            <span>{selectedCampaign}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>
      </div>

      {/* Performance Overview Header with Today ⌵ */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-[#137BFF] flex items-center justify-center text-white">
            <FileBarChart2 className="w-3.5 h-3.5" />
          </div>
          <span className="font-semibold text-sm text-gray-800 dark:text-gray-200">
            Performance Overview
          </span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowTimeDropdown((p) => !p)}
            className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs font-medium text-gray-700 dark:text-[#E7ECF1] flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F]"
          >
            <span>{timeScope}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
          </button>
        </div>
      </div>

      {/* 5 Top Metric Cards matching Payments Screenshot 100% */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Total Payments (blue border) */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#BFDBFE] dark:border-blue-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Total Payments</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E8F0FE] flex items-center justify-center text-[#1A73E8] mx-auto">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">1</div>
        </div>

        {/* Card 2: Paid/Captured (green border) */}
        <div className="bg-[#FAFDFB] dark:bg-[#0E1C33] border border-[#A7F3D0] dark:border-emerald-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Paid/Captured</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E6F4EA] flex items-center justify-center text-[#1E7E34] mx-auto">
            <Lightbulb className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">0</div>
        </div>

        {/* Card 3: Pending (tan border) */}
        <div className="bg-[#FFFDF7] dark:bg-[#0E1C33] border border-[#FEF3C7] dark:border-amber-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Pending</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FEF7E0] flex items-center justify-center text-[#B06000] mx-auto">
            <Hourglass className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">1</div>
        </div>

        {/* Card 4: Refunded (teal/slate border) */}
        <div className="bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#CBD5E1] dark:border-gray-700 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Refunded</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E2E8F0] flex items-center justify-center text-gray-600 mx-auto">
            <RotateCcw className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">0</div>
        </div>

        {/* Card 5: Failed (rose border) */}
        <div className="bg-[#FFFBFB] dark:bg-[#0E1C33] border border-[#FECDD3] dark:border-rose-900/60 rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Failed</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FCE8E6] flex items-center justify-center text-[#D93025] mx-auto">
            <XCircle className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">0</div>
        </div>
      </div>

      {/* Row 1: Search Input with Order ID & Sort By / Refresh */}
      <div className="flex items-center justify-between gap-4">
        {/* Search Input with ⌵ Order ID and Blue Border */}
        <div className="flex items-center border border-[#137BFF] rounded-[4px] bg-white dark:bg-[#0E1C33] h-9 px-3 w-80 shadow-2xs">
          <button
            type="button"
            onClick={() => setShowSearchFieldDropdown((p) => !p)}
            className="flex items-center gap-1.5 text-xs font-medium text-[#137BFF] pr-2.5 mr-2.5 border-r border-gray-200 dark:border-gray-700"
          >
            <ChevronDown className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{searchField}</span>
          </button>
          <input
            type="text"
            placeholder="Search by Order ID"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
          />
        </div>

        {/* Right utility buttons: ↑↓ Sort By, 🔄 Refresh */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSortDropdown((p) => !p)}
              className="h-9 px-3.5 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] text-xs font-medium text-gray-700 dark:text-[#E7ECF1] flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-[#13243F]"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-500" />
              <span>Sort By</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleClearFilters}
            className="w-9 h-9 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] flex items-center justify-center text-gray-500 hover:text-gray-800 dark:hover:text-[#E7ECF1] hover:bg-gray-50 dark:hover:bg-[#13243F]"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4 text-[#137BFF]" />
          </button>
        </div>
      </div>

      {/* Row 2: Filter Chips & Column Visibility Widget */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Payment Status */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <IndianRupee className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedPaymentStatus}</span>
          </div>

          {/* Payment Type */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <GitFork className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedPaymentType}</span>
          </div>

          {/* Amount Filter */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <IndianRupee className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedAmountFilter}</span>
          </div>

          {/* Created By */}
          <div className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 cursor-pointer">
            <User className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{selectedCreatedBy}</span>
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
          <button type="button" onClick={fetchPayments} className="underline font-semibold ml-2">Retry</button>
        </div>
      )}

      {/* Table matching Payments Screenshot 100% */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border-t border-b border-gray-200 dark:border-[#22365A]">
        {isLoading && (
          <div className="py-8 flex flex-col items-center justify-center text-gray-500 text-xs">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
            <span>Loading live payments ledger...</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#FAFBFD] dark:bg-[#13243F] border-b border-gray-200 dark:border-[#22365A]">
              <tr className="h-10 text-[#137BFF] font-semibold text-xs">
                <th className="px-4 py-2">Transaction ID</th>
                <th className="px-4 py-2">Order ID</th>
                <th className="px-4 py-2">Payment Type</th>
                <th className="px-4 py-2">Total Amount</th>
                <th className="px-4 py-2">Payment Status</th>
                <th className="px-4 py-2">Payment Method</th>
                <th className="px-4 py-2">Vendor</th>
                <th className="px-4 py-2">Created By</th>
                <th className="px-4 py-2 text-right">Created At</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p, index) => {
                const isEven = index % 2 === 1;
                return (
                  <tr
                    key={p.id}
                    className={`h-16 transition-colors border-b border-gray-100 dark:border-gray-800/60 ${
                      isEven ? "bg-[#F8FAFD] dark:bg-[#102038]" : "bg-white dark:bg-[#0E1C33]"
                    }`}
                  >
                    {/* Transaction ID */}
                    <td className="px-4 py-2 font-normal text-gray-800 dark:text-gray-200">
                      {p.transactionId}
                    </td>

                    {/* Order ID */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.orderId}
                    </td>

                    {/* Payment Type */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.paymentType}
                    </td>

                    {/* Total Amount */}
                    <td className="px-4 py-2 text-gray-800 dark:text-gray-100 font-medium">
                      {p.totalAmount}
                    </td>

                    {/* Payment Status */}
                    <td className="px-4 py-2 font-medium">
                      <span
                        className={
                          p.status === "SUCCESS"
                            ? "text-emerald-600 font-semibold"
                            : "text-gray-600 dark:text-gray-400"
                        }
                      >
                        {p.status}
                      </span>
                    </td>

                    {/* Payment Method */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.method}
                    </td>

                    {/* Vendor */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.vendor}
                    </td>

                    {/* Created By */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {p.createdBy}
                    </td>

                    {/* Created At */}
                    <td className="px-4 py-2 text-right text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                      {p.createdAt}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls */}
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
