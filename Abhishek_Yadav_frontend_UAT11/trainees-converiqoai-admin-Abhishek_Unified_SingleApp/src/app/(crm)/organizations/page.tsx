"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import {
  Building2,
  Plus,
  Search,
  Users,
  ExternalLink,
  ChevronDown,
  RotateCcw,
  SlidersHorizontal,
  Bell,
  X,
  Globe,
  Calendar,
  Tag,
  MapPin,
  Pencil,
  ArrowUpDown,
  Sparkles,
  User,
  Check,
} from "lucide-react";
import { Organization } from "@/types/organization";
import crmOperationsService from "@/services/crmOperationsService";
import AddOrganizationModal from "./components/AddOrganizationModal";

function OrganizationsPageContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("search") || "";

  const [organizations, setOrganizations] = useState<Organization[]>([]);

  const loadOrganizations = useCallback(async () => {
    try {
      const list = await crmOperationsService.getOrganizations({ limit: 100 });
      const mapped: Organization[] = list.map((o) => ({
        id: o.id,
        name: o.name,
        email: o.email || "",
        phone: o.phone || "",
        industry: o.industry || "General",
        category: o.category || "Enterprise",
        status: (o.status as Organization["status"]) || "Active",
        subStatus: o.subStatus || "",
        accountOwner: o.accountOwner || "System",
        employeeCount: o.employeeCount || "",
        hqAddress: o.hqAddress || "",
        country: o.country || "India",
        state: o.state || "",
        city: o.city || "",
        taxNumber: o.taxNumber || "",
        gstin: o.gstin || "",
        website: o.website || "",
        contactsCount: 0,
        onboardedOn: o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "",
        totalRevenue: Number(o.totalRevenue || 0),
      }));
      setOrganizations(mapped);
    } catch (err) {
      console.error("Failed to fetch organizations:", err);
    }
  }, []);

  useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  useCrmRealtimeEvent(["crm.contact.updated", "crm.deal.updated"], () => {
    void loadOrganizations();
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
  const [selectedIndustry, setSelectedIndustry] = useState("Industry");
  const [showIndustryDropdown, setShowIndustryDropdown] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("Status");
  const [showStatusFilterDropdown, setShowStatusFilterDropdown] = useState(false);
  const [selectedSubstatus, setSelectedSubstatus] = useState("Substatus");
  const [showSubstatusDropdown, setShowSubstatusDropdown] = useState(false);
  const [selectedOwner, setSelectedOwner] = useState("Account Owner");
  const [showOwnerDropdown, setShowOwnerDropdown] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("Category");
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState("Location");
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [selectedDateFilter, setSelectedDateFilter] = useState("Date Filters");
  const [showDateDropdown, setShowDateDropdown] = useState(false);

  // Sorting and pagination
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "name">("newest");
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Modals & toast
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedOrgForDrawer, setSelectedOrgForDrawer] = useState<Organization | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setSelectedIndustry("Industry");
    setSelectedStatus("Status");
    setSelectedSubstatus("Substatus");
    setSelectedOwner("Account Owner");
    setSelectedCategory("Category");
    setSelectedLocation("Location");
    setSelectedDateFilter("Date Filters");
    setCurrentPage(1);
  };

  // Filtered dataset
  const filteredOrgs = useMemo(() => {
    return organizations
      .filter((org) => {
        const q = searchQuery.toLowerCase().trim();
        if (q) {
          const match =
            org.name.toLowerCase().includes(q) ||
            (org.email && org.email.toLowerCase().includes(q)) ||
            (org.accountOwner && org.accountOwner.toLowerCase().includes(q));
          if (!match) return false;
        }

        if (selectedIndustry !== "Industry" && org.industry !== selectedIndustry) return false;
        if (selectedStatus !== "Status" && org.status !== selectedStatus) return false;
        if (selectedCategory !== "Category" && org.category !== selectedCategory) return false;
        if (selectedOwner !== "Account Owner" && org.accountOwner !== selectedOwner) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortOrder === "name") return a.name.localeCompare(b.name);
        if (sortOrder === "oldest") return a.id.localeCompare(b.id);
        return 0;
      });
  }, [organizations, searchQuery, selectedIndustry, selectedStatus, selectedCategory, selectedOwner, sortOrder]);

  const totalCount = filteredOrgs.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const paginatedOrgs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrgs.slice(start, start + pageSize);
  }, [filteredOrgs, currentPage, pageSize]);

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
        {/* Card 1: Total Organizations */}
        <div className="w-48 bg-[#F8FAFD] dark:bg-[#0E1C33] border border-[#EBF3FE] dark:border-[#22365A] rounded-[6px] p-4 flex flex-col items-center justify-between h-40 shadow-2xs">
          <span className="text-[13px] font-medium text-gray-600 dark:text-gray-400">Total Organizations</span>
          <div className="w-14 h-12 rounded-[6px] bg-[#6894A8] flex items-center justify-center text-white shadow-2xs my-auto">
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              <polygon points="18,4 19,6 21,6 19.5,7.5 20,9.5 18,8.5 16,9.5 16.5,7.5 15,6 17,6" fill="#FDE047" />
            </svg>
          </div>
          <div className="text-xl font-medium text-gray-800 dark:text-gray-100 tabular-nums">
            {organizations.length}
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
            {organizations.filter((o) => {
              if (!o.onboardedOn) return false;
              const ts = new Date(o.onboardedOn).getTime();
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

      {/* Row 2: Filter Pills Row + Column Visibility & New Accounts + */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Industry */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowIndustryDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Globe className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedIndustry}</span>
            </button>
            {showIndustryDropdown && (
              <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Industry", "Education", "Healthcare", "Logistics"].map((ind) => (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => {
                      setSelectedIndustry(ind);
                      setShowIndustryDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {ind}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Status */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowStatusFilterDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedStatus}</span>
            </button>
            {showStatusFilterDropdown && (
              <div className="absolute left-0 mt-1 w-40 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Status", "Active", "In Discussion", "Converted"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(st);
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

          {/* Substatus */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSubstatusDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-gray-400" />
              <span>{selectedSubstatus}</span>
            </button>
            {showSubstatusDropdown && (
              <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Substatus", "Renewal Cpmplet...", "Legal Review", "Onboarded", "Online Learnina"].map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => {
                      setSelectedSubstatus(sub);
                      setShowSubstatusDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Account Owner */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowOwnerDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <User className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedOwner}</span>
            </button>
            {showOwnerDropdown && (
              <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Account Owner", "Abh", "suresh raina", "Aastha Goyal", "Abhishek Gupta"].map((own) => (
                  <button
                    key={own}
                    type="button"
                    onClick={() => {
                      setSelectedOwner(own);
                      setShowOwnerDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {own}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Category */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCategoryDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <Tag className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedCategory}</span>
            </button>
            {showCategoryDropdown && (
              <div className="absolute left-0 mt-1 w-44 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Category", "K-12 Schools", "Online Learning", "Higher Education"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setShowCategoryDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Location */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLocationDropdown((p) => !p)}
              className="h-8 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0E1C33] text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5 hover:bg-gray-50"
            >
              <MapPin className="w-3.5 h-3.5 text-[#137BFF]" />
              <span>{selectedLocation}</span>
            </button>
            {showLocationDropdown && (
              <div className="absolute left-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30">
                {["Location", "Noida", "Delhi", "Mumbai", "Hyderabad"].map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => {
                      setSelectedLocation(loc);
                      setShowLocationDropdown(false);
                      setCurrentPage(1);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 text-xs"
                  >
                    {loc}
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

        {/* Right Action Icons & New Accounts + */}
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

          {/* New Accounts + Button */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="h-8 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-semibold text-xs inline-flex items-center gap-1 shadow-xs transition-colors shrink-0"
          >
            <span>New Accounts</span>
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Table matching Screenshot 100% */}
      <div className="w-full overflow-hidden bg-white dark:bg-[#0E1C33] border-t border-b border-gray-200 dark:border-[#22365A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <tbody>
              {paginatedOrgs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-gray-400">
                    No organizations found.
                  </td>
                </tr>
              ) : (
                paginatedOrgs.map((org, index) => {
                  const isEven = index % 2 === 1;
                  return (
                    <tr
                      key={org.id}
                      className={`h-16 transition-colors border-b border-gray-100 dark:border-gray-800/60 ${
                        isEven ? "bg-[#F8FAFD] dark:bg-[#102038]" : "bg-white dark:bg-[#0E1C33]"
                      }`}
                    >
                      {/* Col 1: Organization Name Link */}
                      <td className="px-4 py-2 font-medium">
                        <Link
                          href={`/organizations/${org.id}`}
                          className="text-[#137BFF] hover:underline font-semibold text-[13px]"
                        >
                          {org.name}
                        </Link>
                      </td>

                      {/* Col 2: Status & Substatus Pill Box */}
                      <td className="px-4 py-2">
                        <div className="bg-[#EBF3FE] dark:bg-[#13243F] rounded-[6px] px-3 py-1.5 inline-flex flex-col gap-1 min-w-[130px]">
                          <span className="text-[11px] font-bold text-[#137BFF]">
                            {org.status}
                          </span>
                          <span className="bg-white dark:bg-[#0E1C33] px-2 py-0.5 rounded-[4px] text-[10px] text-gray-700 dark:text-gray-300 border border-blue-100 dark:border-blue-900/40 font-medium truncate max-w-[140px]">
                            {org.subStatus || "Onboarded"}
                          </span>
                        </div>
                      </td>

                      {/* Col 3: Industry */}
                      <td className="px-4 py-2 text-gray-700 dark:text-gray-300 font-normal">
                        {org.industry}
                      </td>

                      {/* Col 4: Category */}
                      <td className="px-4 py-2 text-gray-700 dark:text-gray-300 font-normal">
                        {org.category}
                      </td>

                      {/* Col 5: Contacts Count */}
                      <td className="px-4 py-2 text-gray-700 dark:text-gray-300 font-normal tabular-nums">
                        {org.contactsCount}
                      </td>

                      {/* Col 6: Account Owner with Pencil */}
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-1.5 text-gray-800 dark:text-gray-200">
                          <span>{org.accountOwner}</span>
                          <Pencil className="w-3.5 h-3.5 text-[#8B5CF6] cursor-pointer hover:text-purple-700" />
                        </div>
                      </td>

                      {/* Col 7: Created Date & Time */}
                      <td className="px-4 py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap text-[11px]">
                        {org.onboardedOn}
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

        {/* Circular Pagination Buttons < (1) 2 3 > */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded-full border border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            ‹
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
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

      {/* Footer Watermark matching Maglo Enterprise */}
      <footer className="pt-8 pb-4 text-center text-xs text-gray-500 dark:text-gray-400 select-none">
        <p className="font-normal">
          © 2026 <span className="font-semibold text-[#137BFF]">Maglo</span>. Powered by{" "}
          <span className="font-semibold text-[#137BFF]">ORBIT Enterprise</span>.
        </p>
        <p className="text-[11px] text-gray-400 mt-0.5">All Rights Reserved</p>
      </footer>

      {/* Add Organization Modal */}
      {isAddModalOpen && (
        <AddOrganizationModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onSave={async (newOrg: Organization) => {
            try {
              const created = await crmOperationsService.createOrganization({
                name: newOrg.name,
                email: newOrg.email || undefined,
                phone: newOrg.phone || undefined,
                industry: newOrg.industry,
                category: newOrg.category,
                status: newOrg.status,
                subStatus: newOrg.subStatus,
                accountOwner: newOrg.accountOwner,
                employeeCount: newOrg.employeeCount !== undefined && newOrg.employeeCount !== null ? String(newOrg.employeeCount) : undefined,
                hqAddress: newOrg.hqAddress,
                country: newOrg.country,
                state: newOrg.state,
                city: newOrg.city,
                taxNumber: newOrg.taxNumber,
                gstin: newOrg.gstin,
                website: newOrg.website || undefined,
                totalRevenue: newOrg.totalRevenue,
              });
              setOrganizations((prev) => [{ ...newOrg, id: created.id || newOrg.id }, ...prev]);
              showToast(`Created new organization "${newOrg.name}".`);
              setIsAddModalOpen(false);
            } catch (err) {
              console.error("Failed to create organization:", err);
              showToast(`Failed to create organization "${newOrg.name}".`);
            }
          }}
        />
      )}
    </div>
  );
}

export default function OrganizationsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading organizations...</div>}>
      <OrganizationsPageContent />
    </Suspense>
  );
}
