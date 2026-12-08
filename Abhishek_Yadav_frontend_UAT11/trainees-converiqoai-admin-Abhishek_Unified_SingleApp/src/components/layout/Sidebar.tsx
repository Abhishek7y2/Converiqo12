"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Users,
  CalendarClock,
  Phone,
  Lightbulb,
  Building2,
  Columns3,
  Truck,
  DollarSign,
  RotateCw,
  SlidersHorizontal,
  Filter,
  Headphones,
  CheckSquare,
  MapPin,
  FileBarChart,
  Settings,
  ChevronDown,
  ChevronRight,
  Play,
  User,
  X,
  CreditCard,
  HeartHandshake,
  LayoutDashboard,
  Inbox,
  FileText,
  GitBranch,
  Grid3X3,
  UserPlus,
  KeyRound,
  Mail,
  Blocks,
  Handshake,
  MessageSquare,
  Route,
  HelpCircle,
  Sun,
  Moon,
  TrendingUp,
  BarChart2,
} from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { useTour } from "@/context/TourContext";
import { useTheme } from "@/providers/ThemeProvider";

// ORBIT Enterprise CRM Logo
export function MagloLogo({ className = "" }: { className?: string }) {
  return (
    <Link href="/leads-dashboard" className={`flex items-center gap-1.5 select-none ${className}`}>
      <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#137BFF] to-[#3F4EDB] flex items-center justify-center text-white font-black text-sm shadow-xs">
        C
      </div>
      <span className="text-xl font-black tracking-tight text-[#071A3B] dark:text-white font-sans">
        ORBIT
      </span>
      <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-50 text-[#137BFF] dark:bg-blue-950 dark:text-blue-300">
        CRM
      </span>
    </Link>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { isMobileOpen, closeMobileSidebar } = useSidebar();
  const { startTour } = useTour();
  const { resolvedTheme, toggleTheme } = useTheme();

  // Collapsible accordion states matching screenshot
  const [openOrganisation, setOpenOrganisation] = useState(
    pathname.startsWith("/organisation") || pathname.startsWith("/organizations") || pathname.startsWith("/contacts")
  );
  const [openLogistics, setOpenLogistics] = useState(
    pathname.startsWith("/inventory") || pathname.startsWith("/products") || pathname.startsWith("/orders") || pathname.startsWith("/product-management") || pathname.startsWith("/orders-management") || pathname.startsWith("/did-management")
  );
  const [openFinance, setOpenFinance] = useState(
    pathname.startsWith("/invoice") || pathname.startsWith("/quotation") || pathname.startsWith("/payments") || pathname.startsWith("/payments-history") || pathname.startsWith("/credit-billing")
  );
  const [openInsights, setOpenInsights] = useState(
    pathname.startsWith("/insights")
  );
  const [openSettings, setOpenSettings] = useState(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileSidebar();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeMobileSidebar]);

  const isLinkActive = (href: string) => {
    if (href === "/channel-management" || href === "/channel") {
      return pathname === "/channel" || pathname.startsWith("/channel-management");
    }
    if (href === "/service-board-management" || href === "/service-boards" || href === "/service-board") {
      return pathname.startsWith("/service-board");
    }
    if (href === "/leads-dashboard" || href === "/dashboard") {
      return pathname === "/leads-dashboard" || pathname === "/dashboard";
    }
    if (href === "/crm-leads") {
      return pathname === "/crm-leads" || (pathname.startsWith("/crm-leads/") && !pathname.startsWith("/crm-leads/crm-threads"));
    }
    if (href === "/insights/basic-insights" || href === "/insights/lead") {
      return pathname === "/insights/basic-insights" || pathname === "/insights/lead";
    }
    if (href === "/insights/call-insights" || href === "/insights/call") {
      return pathname === "/insights/call-insights" || pathname === "/insights/call";
    }
    if (href === "/insights") {
      return pathname.startsWith("/insights");
    }
    if (href === "/publishers") {
      return pathname === "/publishers" || pathname === "/publisherOnboarding";
    }
    if (href === "/roles") {
      return pathname === "/roles" || pathname.startsWith("/role-management");
    }
    if (href === "/teams") {
      return pathname === "/teams" || pathname.startsWith("/team-management");
    }
    if (href === "/users") {
      return pathname === "/users" || pathname.startsWith("/user-management");
    }
    if (href === "/reports") {
      return pathname === "/reports";
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  const navContent = (
    <div className="flex flex-col justify-between min-h-full select-none text-xs bg-white dark:bg-[#0E1C33]">
      <div>
        {/* Top Branding / Drawer Header */}
        <div className="px-4 pt-3 pb-2 flex items-center justify-between border-b border-gray-100 dark:border-[#1E2D4A] mb-2">
          <div className="lg:hidden">
            <MagloLogo />
          </div>
          <span className="hidden lg:inline-block text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            CRM Telephony & Ops
          </span>
          <button
            type="button"
            onClick={closeMobileSidebar}
            aria-label="Close Navigation"
            className="p-1 rounded text-gray-500 hover:text-gray-900 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Menu matching Screenshot 1, 2, 3 */}
        <nav className="px-3 space-y-1" aria-label="Maglo CRM Navigation">
          {/* Dashboard */}
          <Link
            id="tour-sidebar-dashboard"
            href="/leads-dashboard"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/dashboard")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <LayoutDashboard className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Dashboard</span>
          </Link>

          {/* Inbox NEW */}
          <Link
            href="/inbox"
            onClick={closeMobileSidebar}
            className={`flex items-center justify-between px-3 py-2 rounded-[6px] font-medium transition-colors ${
              pathname === "/inbox"
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <div className="flex items-center gap-3">
              <Inbox className="w-4 h-4 text-[#137BFF] shrink-0" />
              <span className="text-[13px]">Inbox</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#137BFF] text-white font-bold">
              NEW
            </span>
          </Link>

          {/* Insights ⌵ (Collapsible: Lead, Call matching Screenshot 18_31_52) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenInsights((p) => !p)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[6px] font-medium transition-colors ${
                pathname.startsWith("/insights")
                  ? "text-[#137BFF] font-semibold"
                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
              }`}
            >
              <div className="flex items-center gap-3">
                <BarChart3 className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="text-[13px]">Insights</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  pathname.startsWith("/insights") ? "text-[#137BFF]" : "text-gray-400"
                } ${openInsights ? "" : "-rotate-90"}`}
              />
            </button>
            {openInsights && (
              <div className="pl-4 pr-1 space-y-0.5 animate-in fade-in duration-100">
                <Link
                  href="/insights/basic-insights"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[13px] font-medium transition-colors ${
                    pathname === "/insights/basic-insights" || pathname === "/insights"
                      ? "bg-[#EEF4FE] dark:bg-[#13243F] text-[#137BFF] font-bold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <TrendingUp className="w-4 h-4 text-[#137BFF] shrink-0" />
                  <span>Lead</span>
                </Link>
                <Link
                  href="/insights/call-insights"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-[6px] text-[13px] font-medium transition-colors ${
                    pathname === "/insights/call-insights"
                      ? "bg-[#EEF4FE] dark:bg-[#13243F] text-[#137BFF] font-bold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <BarChart2 className="w-4 h-4 text-[#137BFF] shrink-0" />
                  <span>Call</span>
                </Link>
              </div>
            )}
          </div>

          {/* Leads */}
          <Link
            href="/crm-leads"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/crm-leads")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <Users className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Leads</span>
          </Link>

          {/* Follow-up */}
          <Link
            href="/followup"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/followup")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <CalendarClock className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Follow-up</span>
          </Link>

          {/* Call - Logs */}
          <Link
            href="/call-logs"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/call-logs")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <Phone className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Call - Logs</span>
          </Link>

          {/* Activity (Active Highlight in Screenshot 1, 2, 3) */}
          <Link
            href="/activity"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/activity")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-bold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <Lightbulb className="w-4 h-4 text-[#137BFF] fill-[#137BFF]/20 shrink-0" />
            <span className="text-[13px]">Activity</span>
          </Link>

          {/* Organisation > (Collapsible: Accounts, Contacts) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenOrganisation((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-[6px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            >
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="text-[13px]">Organisation</span>
              </div>
              <ChevronRight
                className={`w-3.5 h-3.5 text-gray-400 transition-transform ${openOrganisation ? "rotate-90" : ""}`}
              />
            </button>
            {openOrganisation && (
              <div className="pl-8 pr-2 space-y-0.5 animate-in fade-in duration-100">
                <Link
                  href="/organizations"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/organizations")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Accounts
                </Link>
                <Link
                  href="/contacts"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/contacts")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Contacts
                </Link>
              </div>
            )}
          </div>

          {/* Pipeline */}
          <Link
            href="/pipeline-management"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/pipeline-management")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <Columns3 className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Pipeline</span>
          </Link>

          {/* Logistics > (Collapsible: Products, Inventory, Orders) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenLogistics((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-[6px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            >
              <div className="flex items-center gap-3">
                <Truck className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="text-[13px]">Logistics</span>
              </div>
              <ChevronRight
                className={`w-3.5 h-3.5 text-gray-400 transition-transform ${openLogistics ? "rotate-90" : ""}`}
              />
            </button>
            {openLogistics && (
              <div className="pl-8 pr-2 space-y-0.5 animate-in fade-in duration-100">
                <Link
                  href="/products"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/products") || isLinkActive("/product-management")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Products
                </Link>
                <Link
                  href="/inventory"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/inventory")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Inventory
                </Link>
                <Link
                  href="/orders"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/orders") || isLinkActive("/orders-management")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Order
                </Link>
                <Link
                  href="/did-management"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/did-management")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  DID Management
                </Link>
              </div>
            )}
          </div>

          {/* Finance > (Collapsible: Invoice, Quotation, Payments) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenFinance((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-[6px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            >
              <div className="flex items-center gap-3">
                <DollarSign className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="text-[13px]">Finance</span>
              </div>
              <ChevronRight
                className={`w-3.5 h-3.5 text-gray-400 transition-transform ${openFinance ? "rotate-90" : ""}`}
              />
            </button>
            {openFinance && (
              <div className="pl-8 pr-2 space-y-0.5 animate-in fade-in duration-100">
                <Link
                  href="/invoice"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/invoice")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Invoice
                </Link>
                <Link
                  href="/quotation"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/quotation")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Quotation
                </Link>
                <Link
                  href="/payments"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/payments") || isLinkActive("/payments-history")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Payments
                </Link>
              </div>
            )}
          </div>

          {/* Automation */}
          <Link
            href="/automation"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/automation")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <RotateCw className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Automation</span>
          </Link>

          {/* M-Views */}
          <Link
            href="/m-views"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium transition-colors ${
              isLinkActive("/m-views") || isLinkActive("/views")
                ? "bg-[#EBF3FE] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
            }`}
          >
            <Columns3 className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">M-Views</span>
          </Link>

          {/* Quick Filters */}
          <Link
            href="/quick-filters"
            onClick={closeMobileSidebar}
            className="flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
          >
            <Filter className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Quick Filters</span>
          </Link>

          {/* Helpdesk BETA */}
          <Link
            href="/helpdesk"
            onClick={closeMobileSidebar}
            className="flex items-center justify-between px-3 py-2 rounded-[6px] font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
          >
            <div className="flex items-center gap-3">
              <Headphones className="w-4 h-4 text-[#137BFF] shrink-0" />
              <span className="text-[13px]">Helpdesk</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
              BETA
            </span>
          </Link>

          {/* Task */}
          <Link
            href="/task-management"
            onClick={closeMobileSidebar}
            className="flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
          >
            <CheckSquare className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Task</span>
          </Link>

          {/* Field Visits */}
          <Link
            href="/field-visits"
            onClick={closeMobileSidebar}
            className="flex items-center gap-3 px-3 py-2 rounded-[6px] font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
          >
            <MapPin className="w-4 h-4 text-[#137BFF] shrink-0" />
            <span className="text-[13px]">Field Visits</span>
          </Link>

          {/* Reports BETA */}
          <Link
            href="/reports"
            onClick={closeMobileSidebar}
            className="flex items-center justify-between px-3 py-2 rounded-[6px] font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
          >
            <div className="flex items-center gap-3">
              <FileBarChart className="w-4 h-4 text-[#137BFF] shrink-0" />
              <span className="text-[13px]">Reports</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
              BETA
            </span>
          </Link>

          {/* Settings ⌵ (Collapsible: 13 items matching Screenshot 1 & 2) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenSettings((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-[6px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Settings className="w-4 h-4 text-[#137BFF] shrink-0" />
                <span className="text-[13px]">Settings</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${
                  openSettings ? "" : "-rotate-90"
                }`}
              />
            </button>

            {openSettings && (
              <div className="pl-6 pr-1 space-y-0.5 animate-in fade-in duration-100">
                {/* 1. Templates */}
                <Link
                  href="/templates"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/templates")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Templates</span>
                </Link>

                {/* 2. Sources */}
                <Link
                  href="/source-management"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/source-management") || isLinkActive("/sources")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Sources</span>
                </Link>

                {/* 3. Channel (Active state in Screenshot 1 & 2) */}
                <Link
                  href="/channel-management"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/channel-management") || isLinkActive("/channel")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold shadow-2xs"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Filter className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Channel</span>
                </Link>

                {/* 4. Service boards */}
                <Link
                  href="/service-board-management"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/service-board-management") || isLinkActive("/service-board")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Service boards</span>
                </Link>

                {/* 5. Users */}
                <Link
                  href="/users"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/users")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Users</span>
                </Link>

                {/* 6. Roles */}
                <Link
                  href="/roles"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/roles")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Roles</span>
                </Link>

                {/* 7. Teams */}
                <Link
                  href="/teams"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/teams")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Teams</span>
                </Link>

                {/* 8. Email Config */}
                <Link
                  href="/email-configuration"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/email-configuration") ||
                    isLinkActive("/email-config") ||
                    isLinkActive("/create-email-template")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Email Config</span>
                </Link>

                {/* 9. Integrations */}
                <Link
                  href="/integrations"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/integrations")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Blocks className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Integrations</span>
                </Link>

                {/* 10. Partner Config */}
                <Link
                  href="/partner-config"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/partner-config")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Handshake className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Partner Config</span>
                </Link>

                {/* 11. Publisher */}
                <Link
                  href="/publishers"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/publishers") || isLinkActive("/publisherOnboarding")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Publisher</span>
                </Link>

                {/* 12. Entity Journey */}
                <Link
                  href="/entity-journey"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/entity-journey")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <Route className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Entity Journey</span>
                </Link>

                {/* 13. Help & Support */}
                <Link
                  href="/help-support"
                  onClick={closeMobileSidebar}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors ${
                    isLinkActive("/help-support")
                      ? "bg-[#E8F1FF] dark:bg-[#13243F] text-[#137BFF] font-semibold"
                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#13243F]/60"
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#137BFF] shrink-0" />
                  <span>Help & Support</span>
                </Link>
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Maglo Sidebar Bottom Actions matching Screenshot 1, 2, 3 */}
      <div className="p-4 space-y-2.5 border-t border-gray-100 dark:border-gray-800">
        {/* User Pill Button: Charles */}
        <button
          type="button"
          onClick={() => {}}
          className="w-full py-2.5 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
        >
          <span>Charles</span>
        </button>

        {/* Start Tour Pill Button matching Screenshot 1 */}
        <button
          type="button"
          onClick={() => startTour(0)}
          className="w-full py-2.5 px-3 rounded-[4px] bg-[#FFF8CC] text-[#78350F] hover:brightness-98 font-bold text-xs flex items-center justify-between shadow-2xs border-l-4 border-[#F59E0B] border-t border-r border-b border-[#FEF08A] transition-transform active:scale-98 cursor-pointer"
        >
          <span className="font-semibold text-gray-900">Start Tour</span>
          <Play className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
        </button>

        {/* Theme Toggle Button (Dark / Light Mode) */}
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full py-2 px-3 rounded-[4px] bg-gray-50 dark:bg-[#13243F] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-xs font-semibold flex items-center justify-between hover:bg-gray-100 dark:hover:bg-[#1A335C] transition-colors cursor-pointer"
          title={resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          <span className="flex items-center gap-2">
            {resolvedTheme === "dark" ? (
              <Moon className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span>{resolvedTheme === "dark" ? "Dark Mode" : "Light Mode"}</span>
          </span>
          <span className="text-[10px] text-[#137BFF] uppercase font-bold">Toggle</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar: 240px Fixed Rail */}
      <aside
        className="hidden lg:flex flex-col w-[240px] min-w-[240px] max-w-[240px] border-r border-[#e2e8f0] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] h-full max-h-full shrink-0 overflow-y-auto select-none"
        aria-label="Maglo CRM Sidebar Navigation"
      >
        {navContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden animate-in fade-in duration-200"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer (Slide-over on screens < lg) */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-[240px] bg-white dark:bg-[#0E1C33] shadow-2xl lg:hidden transform transition-transform duration-200 ease-in-out ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Maglo Mobile Navigation Drawer"
      >
        <div className="h-full overflow-y-auto">
          {navContent}
        </div>
      </aside>
    </>
  );
}
