"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import financeService from "@/services/financeService";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  FileText,
  Send,
  FileEdit,
  Clock,
  XCircle,
  Search,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  Bell,
  Users,
  X,
  Eye,
  Download,
  MoreVertical,
  Calendar,
  Plus,
} from "lucide-react";

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  status: "Draft" | "Sent" | "Overdue" | "Cancelled";
  orderNumber: string;
  dueDate: string;
  amount: string;
  balanceDue: string;
  createdAt: string;
}

export default function InvoicePage() {
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPermissionDenied, setIsPermissionDenied] = useState<boolean>(false);
  const [searchField, setSearchField] = useState("Contact ID");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);

  // Top header states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Filters
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("Invoice Status");
  const [showStatusFilterDropdown, setShowStatusFilterDropdown] = useState(false);
  const [selectedDateFilter, setSelectedDateFilter] = useState("Date Filters");
  const [showDateDropdown, setShowDateDropdown] = useState(false);

  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const fetchInvoices = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsPermissionDenied(false);
    try {
      const res = await financeService.getInvoices({ page: currentPage, limit: pageSize });
      if (res && res.items) {
        const mapped: InvoiceItem[] = res.items.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          status: inv.status as any,
          orderNumber: inv.orderNumber || "—",
          dueDate: new Date(inv.dueDate).toLocaleDateString('en-GB'),
          amount: typeof inv.totalAmount === 'number' ? `₹${inv.totalAmount.toLocaleString('en-IN')}` : `₹${inv.totalAmount}`,
          balanceDue: typeof inv.balanceDue === 'number' ? `₹${inv.balanceDue.toLocaleString('en-IN')}` : `₹${inv.balanceDue}`,
          createdAt: new Date(inv.createdAt).toLocaleDateString('en-GB'),
        }));
        setInvoices(mapped);
        setTotalCount(res.total ?? mapped.length);
      }
    } catch (err: any) {
      setInvoices([]);
      setTotalCount(0);
      if (err?.response?.status === 403) {
        setIsPermissionDenied(true);
        setErrorMessage("Permission denied: You do not have permissions to view invoices.");
      } else {
        setErrorMessage(err?.response?.data?.message || err?.message || "Failed to load invoices from server. Please retry.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  useCrmRealtimeEvent(["crm.invoice.created", "crm.order.updated"], () => {
    void fetchInvoices();
  });

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedStatusFilter("Invoice Status");
    setSelectedDateFilter("Date Filters");
    setCurrentPage(1);
  };

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      return inv.invoiceNumber.toLowerCase().includes(q);
    });
  }, [invoices, searchQuery]);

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

      {/* Top Banner Notice matching screenshot */}
      <div className="text-[11px] text-gray-500 dark:text-gray-400 pl-1 flex items-center gap-1.5">
        <span>*Data shown in these cards covers the previous 90 days.</span>
      </div>

      {/* 5 Top Metric Cards matching Invoice Screenshot 100% */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Total */}
        <div className="bg-[#FAFBFD] dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Total</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#E8F0FE] flex items-center justify-center text-[#1A73E8] mx-auto">
            <RotateCcw className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">77</div>
        </div>

        {/* Card 2: Sent */}
        <div className="bg-[#FAFBFD] dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Sent</span>
          <div className="w-12 h-10 rounded-[4px] bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 mx-auto">
            <Send className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">0</div>
        </div>

        {/* Card 3: Draft */}
        <div className="bg-[#FAFBFD] dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Draft</span>
          <div className="w-12 h-10 rounded-[4px] bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 mx-auto">
            <FileEdit className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">29</div>
        </div>

        {/* Card 4: Overdue */}
        <div className="bg-[#FAFBFD] dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Overdue</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FEF3C7] flex items-center justify-center text-[#B06000] mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">47</div>
        </div>

        {/* Card 5: Cancelled */}
        <div className="bg-[#FAFBFD] dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[4px] p-3 flex flex-col justify-between h-36 shadow-2xs">
          <span className="text-[12px] font-medium text-gray-700 dark:text-gray-300 text-center">Cancelled</span>
          <div className="w-12 h-10 rounded-[4px] bg-[#FCE8E6] flex items-center justify-center text-[#D93025] mx-auto">
            <XCircle className="w-6 h-6" />
          </div>
          <div className="text-center font-medium text-base text-gray-800 dark:text-gray-100 tabular-nums">1</div>
        </div>
      </div>

      {/* Row 1: Search by Contact ID & Refresh */}
      <div className="flex items-center justify-between gap-4">
        {/* Search Input with ⌵ Contact ID and Blue Border */}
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
            placeholder="Search by Contact ID"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
          />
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

      {/* Row 2: Filter Bar with Invoice Status & Date Filters & Clear & Create New + */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Invoice Status */}
          <div className="relative flex-1 max-w-[280px]">
            <button
              type="button"
              onClick={() => setShowStatusFilterDropdown((p) => !p)}
              className="w-full h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-[#E7ECF1] flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F]"
            >
              <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedStatusFilter}</span>
            </button>
          </div>

          {/* Date Filters */}
          <div className="relative flex-1 max-w-[280px]">
            <button
              type="button"
              onClick={() => setShowDateDropdown((p) => !p)}
              className="w-full h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-[#E7ECF1] flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-[#13243F]"
            >
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedDateFilter}</span>
            </button>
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

        {/* Right Actions: [ 🎛 | ⓧ ] and Create New + */}
        <div className="flex items-center gap-2">
          {/* Column Visibility Widget */}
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

          {/* Create New + */}
          <button
            type="button"
            onClick={() => showToast("Opening Create Invoice form...")}
            className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-semibold text-xs inline-flex items-center gap-1 shadow-xs transition-colors shrink-0"
          >
            <span>Create New</span>
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Error or Permission Denied Alert */}
      {errorMessage && (
        <div className={`p-3 rounded text-xs flex items-center justify-between ${isPermissionDenied ? 'bg-amber-50 border border-amber-200 text-amber-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
          <span>{errorMessage}</span>
          <button type="button" onClick={fetchInvoices} className="underline font-semibold ml-2">Retry</button>
        </div>
      )}

      {/* Table matching Invoice Screenshot 100% */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border-t border-b border-gray-200 dark:border-[#22365A]">
        {isLoading && (
          <div className="py-8 flex flex-col items-center justify-center text-gray-500 text-xs">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-2" />
            <span>Loading live invoices...</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#FAFBFD] dark:bg-[#13243F] border-b border-gray-200 dark:border-[#22365A]">
              <tr className="h-10 text-[#137BFF] font-semibold text-xs">
                <th className="px-4 py-2">INVOICE</th>
                <th className="px-4 py-2">STATUS</th>
                <th className="px-4 py-2">ORDER NUMBER</th>
                <th className="px-4 py-2">DUE DATE</th>
                <th className="px-4 py-2">AMOUNT</th>
                <th className="px-4 py-2">BALANCE DUE</th>
                <th className="px-4 py-2">CREATED AT</th>
                <th className="px-4 py-2 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.map((inv, index) => {
                const isEven = index % 2 === 1;
                return (
                  <tr
                    key={inv.id}
                    className={`h-16 transition-colors border-b border-gray-100 dark:border-gray-800/60 ${
                      isEven ? "bg-[#F8FAFD] dark:bg-[#102038]" : "bg-white dark:bg-[#0E1C33]"
                    }`}
                  >
                    {/* Invoice with Eye icon */}
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => showToast(`Viewing ${inv.invoiceNumber}`)}
                          className="w-5 h-5 rounded-full border border-blue-300 dark:border-blue-700 flex items-center justify-center text-[#137BFF] hover:bg-blue-50"
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title={`Download ${inv.invoiceNumber} PDF`}
                          onClick={async () => {
                            try {
                              showToast(`Generating PDF for ${inv.invoiceNumber}...`);
                              const { blob, filename } = await financeService.downloadInvoicePdf(inv.id);
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement("a");
                              a.href = url;
                              a.download = filename;
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                              URL.revokeObjectURL(url);
                            } catch (err) {
                              console.error("Failed to download invoice PDF:", err);
                              showToast(`Failed to download PDF for ${inv.invoiceNumber}`);
                            }
                          }}
                          className="w-5 h-5 rounded-full border border-emerald-300 dark:border-emerald-700 flex items-center justify-center text-emerald-600 hover:bg-emerald-50"
                        >
                          <Download className="w-3 h-3" />
                        </button>
                        <span className="font-normal text-gray-800 dark:text-gray-200 text-xs">
                          {inv.invoiceNumber}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-2">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${
                          inv.status === "Overdue"
                            ? "bg-rose-50 text-rose-600 border-rose-200"
                            : "bg-blue-50 text-[#137BFF] border-blue-200"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>

                    {/* Order Number */}
                    <td className="px-4 py-2 text-gray-500 dark:text-gray-400">
                      {inv.orderNumber}
                    </td>

                    {/* Due Date */}
                    <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                      {inv.dueDate}
                    </td>

                    {/* Amount */}
                    <td className="px-4 py-2 text-gray-800 dark:text-gray-100 font-medium">
                      {inv.amount}
                    </td>

                    {/* Balance Due */}
                    <td className="px-4 py-2 text-gray-800 dark:text-gray-100 font-medium">
                      {inv.balanceDue}
                    </td>

                    {/* Created At */}
                    <td className="px-4 py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                      {inv.createdAt}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => showToast(`Actions for ${inv.invoiceNumber}`)}
                        className="p-1 rounded text-gray-400 hover:text-gray-700"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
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
          <span className="font-semibold text-[#137BFF]">ORBIT Enterprise</span>.
        </p>
        <p className="text-[11px] text-gray-400 mt-0.5">All Rights Reserved</p>
      </footer>
    </div>
  );
}
