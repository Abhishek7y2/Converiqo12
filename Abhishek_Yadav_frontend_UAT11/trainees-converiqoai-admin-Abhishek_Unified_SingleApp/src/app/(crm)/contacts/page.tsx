"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  Phone,
  PhoneCall,
  Plus,
  Search,
  Building2,
  Users,
  ChevronDown,
  RotateCcw,
  SlidersHorizontal,
  Bell,
  X,
  Calendar,
  Briefcase,
  PieChart,
  User,
  ArrowUpDown,
  Pencil,
  Check,
} from "lucide-react";
import { CrmContactRecord } from "@/types/contact";
import apiClient from "@/services/api/api-client";
import crmOperationsService from "@/services/crmOperationsService";
import NewContactModal from "./components/NewContactModal";

function ContactsPageContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("search") || "";

  const [contacts, setContacts] = useState<CrmContactRecord[]>([]);
  const [organizationNames, setOrganizationNames] = useState<string[]>([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(true);

  const loadContactsAndOrgs = useCallback(async () => {
    setIsLoadingContacts(true);
    try {
      const [contactsRes, orgsList] = await Promise.all([
        apiClient.get("/api/v1/contacts"),
        crmOperationsService.getOrganizations({ limit: 100 }).catch(() => []),
      ]);
      const raw = contactsRes.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
        ? raw.data
        : Array.isArray(raw?.data?.items)
        ? raw.data.items
        : Array.isArray(raw?.items)
        ? raw.items
        : [];
      const mapped: CrmContactRecord[] = list.map((c: Record<string, unknown>) => ({
        id: String(c.id || ""),
        name: String(c.name || `${c.firstName || ""} ${c.lastName || ""}`.trim() || "Unnamed Contact"),
        email: String(c.email || ""),
        phone: String(c.phone || ""),
        organization: String(
          (c.organization as { name?: string } | undefined)?.name || c.organizationName || c.company || ""
        ),
        department: String(c.department || "General"),
        designation: String(c.designation || c.jobTitle || ""),
        status: (c.status as CrmContactRecord["status"]) || "Active",
        owner: String(c.owner || c.accountOwner || "System"),
        createdAt: String(c.createdAt || new Date().toISOString()),
        ...(c as Partial<CrmContactRecord>),
      }));
      setContacts(mapped);
      setOrganizationNames(orgsList.map((o) => o.name));
    } catch (err) {
      console.error("Failed to fetch contacts:", err);
    } finally {
      setIsLoadingContacts(false);
    }
  }, []);

  useEffect(() => {
    void loadContactsAndOrgs();
  }, [loadContactsAndOrgs]);

  useCrmRealtimeEvent(["crm.contact.updated"], () => {
    void loadContactsAndOrgs();
  });
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searchField, setSearchField] = useState("Name");
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);

  // Top header states
  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState("Enterprise Inbound");
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState("Career Counse...");
  const [showCampaignDropdown, setShowCampaignDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Filter dropdown states
  const [selectedAccount, setSelectedAccount] = useState("Account");
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState("Department");
  const [showDepartmentDropdown, setShowDepartmentDropdown] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState("Assignee");
  const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false);
  const [selectedRole, setSelectedRole] = useState("Role");
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [selectedDateFilter, setSelectedDateFilter] = useState("Date Filters");
  const [showDateDropdown, setShowDateDropdown] = useState(false);

  // Sorting & pagination
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "name">("newest");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Modals & toast
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedAccount("Account");
    setSelectedDepartment("Department");
    setSelectedAssignee("Assignee");
    setSelectedRole("Role");
    setSelectedDateFilter("Date Filters");
    setCurrentPage(1);
  };

  // Filtered dataset
  const filteredContacts = useMemo(() => {
    return contacts
      .filter((c) => {
        const q = searchQuery.toLowerCase().trim();
        if (q) {
          const match =
            c.name.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            (c.email && c.email.toLowerCase().includes(q)) ||
            (c.accountName && c.accountName.toLowerCase().includes(q));
          if (!match) return false;
        }

        if (selectedAccount !== "Account" && c.accountName !== selectedAccount) return false;
        if (selectedDepartment !== "Department" && c.department !== selectedDepartment) return false;
        if (selectedAssignee !== "Assignee" && c.assignee !== selectedAssignee) return false;
        if (selectedRole !== "Role" && c.role !== selectedRole) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortOrder === "name") return a.name.localeCompare(b.name);
        if (sortOrder === "oldest") return a.id.localeCompare(b.id);
        return 0;
      });
  }, [contacts, searchQuery, selectedAccount, selectedDepartment, selectedAssignee, selectedRole, sortOrder]);

  const totalCount = filteredContacts.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const paginatedContacts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredContacts.slice(start, start + pageSize);
  }, [filteredContacts, currentPage, pageSize]);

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

        {/* Team Pill: 👤 Enterprise Inbound ⌵ */}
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
              {["Enterprise Inbound", "Enterprise Sales", "Inbound Support"].map((team) => (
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

        {/* Notification Bell with Badge */}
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

        {/* Campaign Pill: 📁 Career Counse... ⌵ */}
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
              {["Career Counse...", "Q4 Enterprise Push"].map((camp) => (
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
      </div>

      {/* 2 Top Metric Cards matching Screenshot */}
      <div className="flex items-center gap-3">
        {/* Card 1: Total Contacts */}
        <div className="w-48 bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between h-40 shadow-2xs">
          <span className="text-[13px] font-medium text-gray-600 dark:text-gray-400">Total Contacts</span>
          <div className="w-14 h-12 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white shadow-2xs my-auto">
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              <polygon points="18,4 19,6 21,6 19.5,7.5 20,9.5 18,8.5 16,9.5 16.5,7.5 15,6 17,6" fill="#FDE047" />
            </svg>
          </div>
          <div className="text-xl font-medium text-gray-800 dark:text-gray-100 tabular-nums">
            {contacts.length}
          </div>
        </div>

        {/* Card 2: Recently Added */}
        <div className="w-48 bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between h-40 shadow-2xs">
          <span className="text-[13px] font-medium text-gray-600 dark:text-gray-400">Recently Added</span>
          <div className="w-14 h-12 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white shadow-2xs my-auto">
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <rect x="3" y="4" width="14" height="12" rx="2" />
              <circle cx="16" cy="16" r="5" fill="#6894A8" stroke="white" strokeWidth={2} />
              <polyline points="16 13 16 16 18 16" stroke="white" strokeWidth={1.5} />
            </svg>
          </div>
          <div className="text-xl font-medium text-gray-800 dark:text-gray-100 tabular-nums">
            {contacts.filter((c: any) => {
              const dt = c.createdAt || c.createdOn;
              if (!dt) return false;
              const ts = new Date(dt).getTime();
              return !Number.isNaN(ts) && Date.now() - ts <= 7 * 24 * 60 * 60 * 1000;
            }).length}
          </div>
        </div>
      </div>

      {/* Row 1: Search Input & Sort By / Refresh */}
      <div className="flex items-center justify-between gap-4">
        {/* Search Input with ⌵ Name and Blue Border */}
        <div className="flex items-center border border-[#137BFF] rounded-[4px] bg-white dark:bg-[#0E1C33] h-9 px-3 w-80 shadow-2xs">
          <button
            type="button"
            onClick={() => setShowSearchFieldDropdown((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-medium text-[#137BFF] pr-2.5 mr-2.5 border-r border-gray-200 dark:border-gray-700"
          >
            <ChevronDown className="w-3.5 h-3.5 text-[#137BFF]" />
            <span>{searchField}</span>
          </button>
          <input
            type="text"
            placeholder="Search by Name"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full text-xs outline-none bg-transparent text-gray-800 dark:text-gray-100 placeholder-gray-400"
          />
        </div>

        {/* Right utility buttons: ↑↓ Sort By, 🔄 Refresh */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSortDropdown((p) => !p)}
              className="h-9 px-3.5 rounded-[4px] bg-white dark:bg-[#0E1C33] border border-gray-300 dark:border-[#22365A] text-xs font-medium text-gray-700 dark:text-gray-200 flex items-center gap-2 hover:bg-gray-50"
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
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                >
                  Newest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortOrder("oldest");
                    setShowSortDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                >
                  Oldest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSortOrder("name");
                    setShowSortDropdown(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                >
                  Name
                </button>
              </div>
            )}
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

      {/* Row 2: Filter Pills Row + Column Visibility & New Contact + */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Account */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAccountDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Building2 className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedAccount}</span>
            </button>
            {showAccountDropdown && (
              <div className="absolute left-0 mt-1 w-48 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Account", "Jaijai_organisation", "Manu maharaj industries", "Jai mata di"].map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => {
                      setSelectedAccount(acc);
                      setShowAccountDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs truncate"
                  >
                    {acc}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Department */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDepartmentDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <PieChart className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedDepartment}</span>
            </button>
            {showDepartmentDropdown && (
              <div className="absolute left-0 mt-1 w-48 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Department", "Accounts & Bookkeeping", "Administration"].map((dep) => (
                  <button
                    key={dep}
                    type="button"
                    onClick={() => {
                      setSelectedDepartment(dep);
                      setShowDepartmentDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs truncate"
                  >
                    {dep}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Assignee */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAssigneeDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <User className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedAssignee}</span>
            </button>
            {showAssigneeDropdown && (
              <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Assignee", "Abh", "Charles Hamilton"].map((asn) => (
                  <button
                    key={asn}
                    type="button"
                    onClick={() => {
                      setSelectedAssignee(asn);
                      setShowAssigneeDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {asn}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Role */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowRoleDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedRole}</span>
            </button>
            {showRoleDropdown && (
              <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Role", "Founder", "Chairman", "Partner"].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setSelectedRole(r);
                      setShowRoleDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date Filters */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDateDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedDateFilter}</span>
            </button>
            {showDateDropdown && (
              <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Date Filters", "Today", "Yesterday", "Last 7 Days", "Last 30 Days"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDateFilter(d);
                      setShowDateDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Clear Salmon Button matching Screenshot */}
          <button
            type="button"
            onClick={handleClearFilters}
            className="h-8 px-3 rounded-[4px] bg-[#E57373] hover:bg-[#EF5350] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
          >
            <span>Clear</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Action Icons & New Contact + */}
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

          {/* New Contact + Button */}
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-semibold text-xs inline-flex items-center gap-1 shadow-xs transition-colors shrink-0"
          >
            <span>New Contact</span>
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Table matching Contacts Screenshot 100% */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border-t border-b border-gray-200 dark:border-[#22365A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <tbody>
              {paginatedContacts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-gray-400">
                    No contacts found.
                  </td>
                </tr>
              ) : (
                paginatedContacts.map((contact, index) => {
                  const isEven = index % 2 === 1;
                  return (
                    <tr
                      key={contact.id}
                      className={`h-16 transition-colors border-b border-gray-100 dark:border-gray-800/60 ${
                        isEven ? "bg-[#F8FAFD] dark:bg-[#102038]" : "bg-white dark:bg-[#0E1C33]"
                      }`}
                    >
                      {/* Col 1: Phone Icon Button */}
                      <td className="px-4 py-2 w-12 text-center">
                        <button
                          type="button"
                          onClick={() => showToast(`Initiating call to ${contact.name} (${contact.phone})...`)}
                          title={`Call ${contact.name}`}
                          className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#137BFF] flex items-center justify-center hover:bg-blue-100 transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 fill-[#137BFF]" />
                        </button>
                      </td>

                      {/* Col 2: Name & Phone Stacked */}
                      <td className="px-4 py-2 min-w-[160px]">
                        <Link
                          href={`/contacts/${contact.id}`}
                          className="font-semibold text-gray-900 dark:text-gray-100 text-[13px] leading-tight hover:text-[#137BFF] hover:underline cursor-pointer block"
                        >
                          {contact.name}
                        </Link>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                          {contact.phone}
                        </div>
                      </td>

                      {/* Col 3: Status & Substatus Pill Box */}
                      <td className="px-4 py-2">
                        <div className="bg-[#EBF3FE] dark:bg-[#13243F] rounded-[6px] px-3 py-1.5 inline-flex flex-col gap-1 min-w-[140px]">
                          <span className="text-[11px] font-bold text-[#137BFF]">
                            {contact.status}
                          </span>
                          <span className="bg-white dark:bg-[#0E1C33] px-2 py-0.5 rounded-[4px] text-[10px] text-gray-700 dark:text-gray-300 border border-blue-100 dark:border-blue-900/40 font-medium truncate max-w-[150px]">
                            {contact.subStatus || "Untouched"}
                          </span>
                        </div>
                      </td>

                      {/* Col 4: Account Link */}
                      <td className="px-4 py-2 min-w-[160px]">
                        <Link
                          href={`/organizations`}
                          className="text-[#137BFF] hover:underline font-normal text-xs"
                        >
                          {contact.accountName}
                        </Link>
                      </td>

                      {/* Col 5: Role */}
                      <td className="px-4 py-2 text-gray-700 dark:text-gray-300 font-normal">
                        {contact.role}
                      </td>

                      {/* Col 6: Department */}
                      <td className="px-4 py-2 text-gray-700 dark:text-gray-300 font-normal">
                        {contact.department}
                      </td>

                      {/* Col 7: Assignee with Pencil */}
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-1.5 text-gray-800 dark:text-gray-200">
                          <span>{contact.assignee}</span>
                          <Pencil className="w-3.5 h-3.5 text-[#8B5CF6] cursor-pointer hover:text-purple-700" />
                        </div>
                      </td>

                      {/* Col 8: Created Date & Time */}
                      <td className="px-4 py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                        {contact.createdOn}
                      </td>
                    </tr>
                  );
                })
              )}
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
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <ChevronDown className="w-3 h-3 text-gray-400 absolute right-2 top-2 pointer-events-none" />
            </div>
          </div>
          <span>Count: {totalCount}</span>
        </div>

        {/* Circular Pagination Buttons < (1) 2 3 ... 6 > */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            ‹
          </button>
          {Array.from({ length: Math.min(totalPages, 6) }, (_, i) => i + 1).map((pg) => (
            <button
              key={pg}
              type="button"
              onClick={() => setCurrentPage(pg)}
              className={`w-7 h-7 rounded-full text-xs font-semibold flex items-center justify-center transition-colors ${
                currentPage === pg
                  ? "bg-[#137BFF] text-white"
                  : "border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100"
              }`}
            >
              {pg}
            </button>
          ))}
          <button
            type="button"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="w-7 h-7 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent"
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

      {/* New Contact Modal */}
      {isNewModalOpen && (
        <NewContactModal
          isOpen={isNewModalOpen}
          onClose={() => setIsNewModalOpen(false)}
          onSave={async (newContact: CrmContactRecord) => {
            try {
              const res = await apiClient.post("/api/v1/contacts", newContact);
              const created = res.data?.data || res.data || newContact;
              setContacts((prev) => [{ ...newContact, ...created }, ...prev]);
              showToast(`Created contact "${newContact.name}".`);
              setIsNewModalOpen(false);
            } catch (err) {
              console.error("Failed to create contact:", err);
              showToast(`Failed to save contact "${newContact.name}".`);
            }
          }}
          organizationsList={organizationNames}
        />
      )}
    </div>
  );
}

export default function ContactsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading contacts...</div>}>
      <ContactsPageContent />
    </Suspense>
  );
}
