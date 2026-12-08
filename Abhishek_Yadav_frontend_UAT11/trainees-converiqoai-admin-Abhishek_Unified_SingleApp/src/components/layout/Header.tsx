"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import apiClient from "@/services/api/api-client";
import {
  Search,
  Bell,
  HelpCircle,
  Sparkles,
  ChevronDown,
  Menu,
  X,
  Users,
  Sun,
  Moon,
  Building2,
  Mic,
  MessageSquare,
  LayoutGrid,
  Check,
} from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { useTheme } from "@/providers/ThemeProvider";

export const DEFAULT_TEAMS = [
  "Enterprise Inbound",
  "National Sales Team",
  "Verification Team",
  "Dispatch Team",
  "OFD Team",
];

export const DEFAULT_ORGANIZATIONS = [
  "Career Counseling Cell",
  "Aditya Enterprise",
  "AI Indian Startup",
  "AllIndianStartup",
  "Beverages Global",
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; label: string; type: string; href: string }>
  >([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);

  const [activeStatus, setActiveStatus] = useState<"Active" | "Away" | "In Call" | "Offline">("Active");
  const [teams, setTeams] = useState<string[]>(DEFAULT_TEAMS);
  const [organizations, setOrganizations] = useState<string[]>(DEFAULT_ORGANIZATIONS);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; subtitle?: string }>>([]);
  const [selectedTeam, setSelectedTeam] = useState(DEFAULT_TEAMS[0]);
  const [selectedOrg, setSelectedOrg] = useState(DEFAULT_ORGANIZATIONS[0]);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      apiClient.get("/api/v1/admin/config/teams"),
      apiClient.get("/api/v1/organizations", { params: { limit: 15 } }),
      apiClient.get("/api/v1/tasks", { params: { limit: 4 } }),
    ]).then(([teamsRes, orgsRes, tasksRes]) => {
      if (!mounted) return;
      if (teamsRes.status === "fulfilled") {
        const list = teamsRes.value.data?.data?.teams || teamsRes.value.data?.data;
        if (Array.isArray(list) && list.length > 0) {
          const names = list.map((t: any) => (typeof t === "string" ? t : t.name || t.title)).filter(Boolean);
          if (names.length > 0) {
            setTeams(names);
            setSelectedTeam(names[0]);
          }
        }
      }
      if (orgsRes.status === "fulfilled") {
        const list = orgsRes.value.data?.data?.items || orgsRes.value.data?.data || orgsRes.value.data;
        if (Array.isArray(list) && list.length > 0) {
          const names = list.map((o: any) => o.name).filter(Boolean);
          if (names.length > 0) {
            setOrganizations(names);
            setSelectedOrg(names[0]);
          }
        }
      }
      if (tasksRes.status === "fulfilled") {
        const list = tasksRes.value.data?.data?.items || tasksRes.value.data?.data || tasksRes.value.data;
        if (Array.isArray(list)) {
          setNotifications(
            list.slice(0, 4).map((t: any, i: number) => ({
              id: t.id || String(i),
              title: t.title || t.subject || "CRM Task",
              subtitle: t.status ? `Status: ${t.status}` : undefined,
            }))
          );
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const { toggleMobileSidebar, isMobileOpen } = useSidebar();
  const { resolvedTheme, toggleTheme } = useTheme();

  // Keyboard shortcut Ctrl+K & click-outside to keep search inline inside header
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setShowSearchDropdown(true);
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setShowSearchDropdown(false);
        searchInputRef.current?.blur();
        setShowStatusDropdown(false);
        setShowTeamDropdown(false);
        setShowNotifications(false);
        setShowOrgDropdown(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Debounced live CRM search across leads, contacts, and deals
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const [leadsRes, contactsRes, dealsRes] = await Promise.allSettled([
          apiClient.get("/api/v1/leads", { params: { q, limit: 4 } }),
          apiClient.get("/api/v1/contacts", { params: { search: q, limit: 4 } }),
          apiClient.get("/api/v1/deals", { params: { search: q, limit: 4 } }),
        ]);

        if (cancelled) return;
        const items: Array<{ id: string; label: string; type: string; href: string }> = [];
        const extractList = (resData: any): any[] =>
          Array.isArray(resData?.items)
            ? resData.items
            : Array.isArray(resData?.data?.items)
            ? resData.data.items
            : Array.isArray(resData?.data)
            ? resData.data
            : Array.isArray(resData)
            ? resData
            : [];

        if (leadsRes.status === "fulfilled") {
          const list = extractList(leadsRes.value.data);
          for (const l of list.slice(0, 4)) {
            items.push({
              id: l.id,
              label: l.name || l.phone || l.email || "Lead",
              type: "Lead",
              href: `/crm-leads/${l.id}`,
            });
          }
        }
        if (contactsRes.status === "fulfilled") {
          const list = extractList(contactsRes.value.data);
          for (const c of list.slice(0, 4)) {
            items.push({
              id: c.id,
              label: c.name || `${c.firstName || ""} ${c.lastName || ""}`.trim() || "Contact",
              type: "Contact",
              href: `/contacts/${c.id}`,
            });
          }
        }
        if (dealsRes.status === "fulfilled") {
          const list = extractList(dealsRes.value.data);
          for (const d of list.slice(0, 4)) {
            items.push({
              id: d.id,
              label: d.title || d.name || "Deal",
              type: "Deal",
              href: `/pipeline-management`,
            });
          }
        }

        setSearchResults(items);
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  return (
    <>
      <header className="h-[52px] min-h-[52px] max-h-[52px] border-b border-[#E2E8F0] dark:border-[#22365A] bg-white dark:bg-[#0B1730] px-3 sm:px-4 flex items-center justify-between z-30 sticky top-0 shrink-0 select-none font-sans">
        {/* ── 1. Left Section: Logo, Hub shortcut, and Product Switcher ── */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Mobile Hamburger Toggle Button */}
          <button
            type="button"
            onClick={toggleMobileSidebar}
            aria-label="Toggle Navigation Menu"
            className="p-1.5 rounded-[4px] text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 lg:hidden focus-visible:ring-2 focus-visible:ring-[#137BFF]"
          >
            {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* ORBIT CRM Logo */}
          <Link
            href="/crm-leads"
            aria-label="ORBIT CRM Home"
            className="flex items-center gap-1.5 font-bold text-sm text-gray-900 dark:text-white rounded hover:opacity-95 transition-opacity"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#137BFF] to-[#3F4EDB] flex items-center justify-center text-white font-black text-sm shadow-xs">
              C
            </div>
            <span className="text-base sm:text-lg font-black tracking-tight text-[#071A3B] dark:text-white hidden sm:inline">
              ORBIT
            </span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-[#137BFF] dark:bg-blue-950 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
              CRM
            </span>
          </Link>

          <div className="h-4 w-px bg-gray-200 dark:bg-[#22365A] hidden sm:block" />

          {/* Return to Central Hub Shortcut */}
          <Link
            href="/"
            title="Go to ORBIT Unified Hub"
            className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 text-[11px] font-semibold text-[#137BFF] dark:text-[#60A5FA] hover:bg-blue-100 transition-colors shadow-2xs"
          >
            <span>Hub</span>
            <span className="text-[10px]">↗</span>
          </Link>

          {/* Product Switcher Pills: CRM | Voice AI | WhatsApp — Always visible from sm screens */}
          <nav className="hidden sm:flex items-center gap-1 bg-gray-100 dark:bg-[#13243F] p-0.5 rounded-lg border border-gray-200 dark:border-[#22365A]">
            <Link
              href="/crm-leads"
              className={`px-2.5 py-1 rounded-[6px] text-xs font-bold transition-all flex items-center gap-1 ${
                !pathname.startsWith("/voice") && !pathname.startsWith("/whatsapp")
                  ? "bg-white dark:bg-[#1E3A66] text-[#137BFF] shadow-xs"
                  : "text-gray-600 dark:text-gray-300 hover:text-gray-900"
              }`}
            >
              <span>CRM</span>
            </Link>
            <Link
              href="/voice/dashboard"
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-all flex items-center gap-1 ${
                pathname.startsWith("/voice")
                  ? "bg-white dark:bg-[#1E3A66] text-indigo-600 font-bold shadow-xs"
                  : "text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-200/50"
              }`}
            >
              <Mic className="w-3 h-3 text-indigo-500" />
              <span>Voice AI</span>
            </Link>
            <Link
              href="/whatsapp/dashboard"
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-all flex items-center gap-1 ${
                pathname.startsWith("/whatsapp")
                  ? "bg-white dark:bg-[#1E3A66] text-emerald-600 font-bold shadow-xs"
                  : "text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-200/50"
              }`}
            >
              <MessageSquare className="w-3 h-3 text-emerald-500" />
              <span>WhatsApp</span>
            </Link>
          </nav>

          {/* Core CRM Navigation Bar Tabs */}
          <div className="hidden lg:flex items-center gap-1 pl-1">
            <Link
              href="/crm-leads"
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-colors ${
                pathname === "/crm-leads"
                  ? "bg-blue-50 text-[#137BFF] dark:bg-blue-950/60 font-semibold"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              Leads
            </Link>
            <Link
              href="/leads-dashboard"
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-colors ${
                pathname === "/leads-dashboard"
                  ? "bg-blue-50 text-[#137BFF] dark:bg-blue-950/60 font-semibold"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              Dashboard
            </Link>
            <Link
              href="/pipeline-management"
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-colors ${
                pathname.startsWith("/pipeline")
                  ? "bg-blue-50 text-[#137BFF] dark:bg-blue-950/60 font-semibold"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              Pipeline
            </Link>
            <Link
              href="/inbox"
              className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition-colors ${
                pathname.startsWith("/inbox")
                  ? "bg-blue-50 text-[#137BFF] dark:bg-blue-950/60 font-semibold"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              Inbox
            </Link>
          </div>
        </div>

        {/* ── 2. Center Section: Inline Global Search Input (Ctrl+K) ── */}
        <div
          ref={searchContainerRef}
          className="relative flex-1 max-w-md mx-3 sm:mx-4 hidden md:block"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setShowSearchDropdown(false);
            }
          }}
        >
          <div className="w-full h-8 px-3 rounded-[6px] bg-gray-50 dark:bg-[#13243F] border border-gray-200 dark:border-[#22365A] flex items-center justify-between gap-2 focus-within:border-[#137BFF] focus-within:ring-2 focus-within:ring-[#137BFF]/20 transition-colors">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                }}
                onFocus={() => setShowSearchDropdown(true)}
                aria-label="Global search across CRM platform"
                placeholder="Search leads, contacts, deals, invoices..."
                className="w-full text-xs bg-transparent outline-none text-gray-900 dark:text-white placeholder:text-gray-400"
              />
            </div>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-[#0B1730] border border-gray-200 dark:border-[#22365A] font-mono text-gray-500 hidden lg:inline shrink-0">
                Ctrl+K
              </kbd>
            )}
          </div>

          {showSearchDropdown && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-[6px] shadow-xl p-2 z-50 max-h-72 overflow-y-auto">
              {searchQuery.trim().length < 2 ? (
                <div className="text-[11px] text-gray-500 dark:text-gray-400 text-center py-2">
                  Type at least 2 characters to search leads, contacts, and deals...
                </div>
              ) : isSearching ? (
                <div className="text-[11px] text-gray-500 dark:text-gray-400 text-center py-2">
                  Searching CRM records...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="text-[11px] text-gray-500 dark:text-gray-400 text-center py-2">
                  No matching CRM records found for &ldquo;{searchQuery.trim()}&rdquo;.
                </div>
              ) : (
                <div className="space-y-1">
                  {searchResults.map((item) => (
                    <Link
                      key={`${item.type}-${item.id}`}
                      href={item.href}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setShowSearchDropdown(false)}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded hover:bg-gray-100 dark:hover:bg-[#13243F] text-xs"
                    >
                      <span className="font-medium text-gray-900 dark:text-white truncate">
                        {item.label}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-[#137BFF] font-semibold shrink-0">
                        {item.type}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── 3. Right Action Controls: Copilot, Status, Team, Bell, Theme, Profile ── */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Ask AI Copilot Button */}
          <button
            type="button"
            onClick={() => router.push("/voice/playground")}
            aria-label="Ask AI Copilot"
            className="h-8 px-2.5 rounded-[6px] bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[#137BFF] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#137BFF]" />
            <span className="hidden lg:inline">Ask AI Copilot</span>
          </button>

          {/* Status Pill: ● Active ⌵ */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowStatusDropdown((p) => !p);
                setShowTeamDropdown(false);
                setShowNotifications(false);
                setShowOrgDropdown(false);
              }}
              className="h-8 px-2.5 sm:px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium text-xs shadow-2xs cursor-pointer"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  activeStatus === "Active"
                    ? "bg-emerald-500 animate-pulse"
                    : activeStatus === "Away"
                    ? "bg-amber-500"
                    : "bg-red-500"
                }`}
              />
              <span className="hidden sm:inline">{activeStatus}</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showStatusDropdown && (
              <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-50 text-xs">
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
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        st === "Active"
                          ? "bg-emerald-500"
                          : st === "Away"
                          ? "bg-amber-500"
                          : "bg-red-500"
                      }`}
                    />
                    <span>{st}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Team / Department Pill: 🏢 Enterprise Inbound ⌵ */}
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => {
                setShowTeamDropdown((p) => !p);
                setShowStatusDropdown(false);
                setShowNotifications(false);
                setShowOrgDropdown(false);
              }}
              className="h-8 px-2.5 sm:px-3 rounded-full bg-[#f8fafc] dark:bg-[#13243F] border border-[#e2e8f0] dark:border-[#22365A] text-[#1e293b] dark:text-gray-200 inline-flex items-center gap-1.5 hover:bg-gray-50 transition-colors font-medium text-xs shadow-2xs cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#137BFF]" />
              <span className="max-w-[130px] truncate">{selectedTeam}</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showTeamDropdown && (
              <div className="absolute right-0 mt-1 w-52 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-50 text-xs">
                <div className="px-3 py-1.5 font-bold text-gray-500 border-b border-gray-100 dark:border-gray-800 text-[11px] uppercase tracking-wider">
                  Select Team / Channel
                </div>
                {teams.map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => {
                      setSelectedTeam(tm);
                      setShowTeamDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center justify-between ${
                      selectedTeam === tm ? "text-[#137BFF] font-bold bg-blue-50/50 dark:bg-blue-950/30" : "text-gray-700 dark:text-gray-300"
                    }`}
                  >
                    <span>{tm}</span>
                    {selectedTeam === tm && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notifications Bell with Badge */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifications((prev) => !prev);
                setShowStatusDropdown(false);
                setShowTeamDropdown(false);
                setShowOrgDropdown(false);
              }}
              aria-label="View notifications"
              className="w-8 h-8 rounded-[6px] border border-[#E2E8F0] dark:border-[#22365A] bg-[#f8fafc] dark:bg-[#13243F] flex items-center justify-center text-gray-600 dark:text-gray-300 hover:text-gray-900 relative focus-visible:ring-2 focus-visible:ring-[#137BFF]"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                1
              </span>
            </button>
            {showNotifications && (
              <div className="absolute right-0 top-10 w-72 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[6px] shadow-xl p-3 z-50 text-xs">
                <div className="font-semibold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-2 mb-2 flex items-center justify-between">
                  <span>Notifications</span>
                  <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-bold">1 Unread</span>
                </div>
                <div className="text-gray-600 dark:text-gray-300 space-y-2">
                  <div className="p-2 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900">
                    <p className="font-semibold text-gray-800 dark:text-gray-200">📞 New Inbound Voice Lead</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">High-intent enquiry from Enterprise Inbound campaign.</p>
                  </div>
                  <div className="p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800">
                    <p className="font-semibold text-gray-800 dark:text-gray-200">✅ Follow-up scheduled</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Site visit confirmed for Mr. Sameer Kumar.</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Theme Switcher Toggle (Light/Dark Mode) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'light' ? 'dark' : 'light'} theme`}
            className="w-8 h-8 rounded-[6px] border border-[#E2E8F0] dark:border-[#22365A] bg-[#f8fafc] dark:bg-[#13243F] flex items-center justify-center text-gray-600 dark:text-gray-300 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-[#137BFF]"
            title={`Switch to ${resolvedTheme === 'light' ? 'dark' : 'light'} theme`}
          >
            {resolvedTheme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Organization & Profile Dropdown: Career Counseling Cell ⌵ */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowOrgDropdown((prev) => !prev);
                setShowStatusDropdown(false);
                setShowTeamDropdown(false);
                setShowNotifications(false);
              }}
              className="flex items-center gap-2 pl-1 cursor-pointer hover:opacity-90"
            >
              <div className="w-7 h-7 rounded-full bg-[#071A3B] text-white flex items-center justify-center text-xs font-semibold shadow-xs">
                CC
              </div>
              <div className="hidden lg:block text-left text-xs leading-none">
                <div className="font-semibold text-gray-900 dark:text-white max-w-[120px] truncate">{selectedOrg}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">Sales Ops</div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 hidden lg:block" />
            </button>
            {showOrgDropdown && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg py-1 z-50 text-xs">
                <div className="px-3 py-1.5 font-bold text-gray-500 border-b border-gray-100 dark:border-gray-800 text-[11px] uppercase tracking-wider">
                  Switch Organization
                </div>
                {organizations.map((org) => (
                  <button
                    key={org}
                    type="button"
                    onClick={() => {
                      setSelectedOrg(org);
                      setShowOrgDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs flex items-center justify-between ${
                      selectedOrg === org ? "text-[#137BFF] font-bold bg-blue-50/50 dark:bg-blue-950/30" : "text-gray-700 dark:text-gray-300"
                    }`}
                  >
                    <span>{org}</span>
                    {selectedOrg === org && <Check className="w-3.5 h-3.5 text-[#137BFF]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
