"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MessageSquare,
  BarChart3,
  Users,
  CalendarClock,
  PhoneCall,
  Zap,
  Building2,
  ContactRound,
  Columns3,
  Truck,
  Box,
  Layers,
  Receipt,
  FileText,
  DollarSign,
  CreditCard,
  RotateCw,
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
  HeartHandshake,
} from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { useTour } from "@/context/TourContext";

export default function Sidebar() {
  const pathname = usePathname();
  const { isMobileOpen, closeMobileSidebar } = useSidebar();
  const { startTour } = useTour();

  // Collapsible accordion states for grouping matching screenshot
  const [openOrganisation, setOpenOrganisation] = useState(
    pathname.startsWith("/organisation") || pathname.startsWith("/organizations") || pathname.startsWith("/contacts")
  );
  const [openLogistics, setOpenLogistics] = useState(false);
  const [openFinance, setOpenFinance] = useState(pathname.startsWith("/credit-billing"));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileSidebar();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeMobileSidebar]);

  const isLinkActive = (href: string) => {
    if (href === "/leads-dashboard" || href === "/dashboard") {
      return pathname === "/leads-dashboard" || pathname === "/dashboard";
    }
    if (href === "/crm-leads") {
      return pathname === "/crm-leads" || (pathname.startsWith("/crm-leads/") && !pathname.startsWith("/crm-leads/crm-threads"));
    }
    if (href === "/reports") {
      return pathname === "/reports" || pathname === "/insights";
    }
    if (href === "/") {
      return pathname === "/";
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  const navContent = (
    <div className="flex flex-col justify-between min-h-full select-none text-xs">
      <div className="p-3 space-y-1">
        <div className="flex items-center justify-between px-2 py-1.5 mb-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD]">
            Platform Navigation
          </span>
          <button
            type="button"
            onClick={closeMobileSidebar}
            aria-label="Close Navigation Drawer"
            className="p-1 rounded text-gray-500 hover:text-gray-900 lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-0.5" aria-label="Main CRM Navigation">
          {/* Dashboard */}
          <Link
            href="/leads-dashboard"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/leads-dashboard")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span className="flex-1">Dashboard</span>
          </Link>

          {/* Inbox with NEW pill */}
          <Link
            href="/inbox"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/inbox")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="flex-1">Inbox</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#137BFF] text-white font-bold">
              NEW
            </span>
          </Link>

          {/* Insights */}
          <Link
            href="/insights"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/insights")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="flex-1">Insights</span>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
          </Link>

          {/* Leads */}
          <Link
            href="/crm-leads"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/crm-leads")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="flex-1">Leads</span>
          </Link>

          {/* Follow-up */}
          <Link
            href="/followup"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/followup")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <CalendarClock className="w-4 h-4 shrink-0" />
            <span className="flex-1">Follow-up</span>
          </Link>

          {/* Call - Logs (Screenshot active match) */}
          <Link
            id="tour-sidebar-call-logs"
            href="/call-logs"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/call-logs")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <PhoneCall className="w-4 h-4 shrink-0" />
            <span className="flex-1">Call - Logs</span>
          </Link>

          {/* Activity (Screenshot active match) */}
          <Link
            href="/activity"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/activity")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span className="flex-1">Activity</span>
          </Link>

          {/* Organisation (Collapsible: Accounts, Contacts) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenOrganisation((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-[var(--radius-md,4px)] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            >
              <div className="flex items-center gap-2.5">
                <Building2 className="w-4 h-4 shrink-0" />
                <span>Organisation</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-gray-400 transition-transform ${openOrganisation ? "rotate-180" : ""}`}
              />
            </button>
            {openOrganisation && (
              <div className="pl-7 pr-2 space-y-0.5 animate-in fade-in duration-100">
                <Link
                  href="/organizations"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/organizations")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  Accounts
                </Link>
                <Link
                  href="/contacts"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/contacts")
                      ? "text-[#137BFF] font-bold bg-blue-50 dark:bg-blue-950/40"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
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
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/pipeline-management")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <Columns3 className="w-4 h-4 shrink-0" />
            <span className="flex-1">Pipeline</span>
          </Link>

          {/* Logistics (Collapsible: Products, Inventory, Order) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenLogistics((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-[var(--radius-md,4px)] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            >
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 shrink-0" />
                <span>Logistics</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-gray-400 transition-transform ${openLogistics ? "rotate-180" : ""}`}
              />
            </button>
            {openLogistics && (
              <div className="pl-7 pr-2 space-y-0.5 animate-in fade-in duration-100">
                <Link
                  href="/products"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/products") ? "bg-[#137BFF] text-white font-bold" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  Products
                </Link>
                <Link
                  href="/inventory"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/inventory") ? "bg-[#137BFF] text-white font-bold" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  Inventory
                </Link>
                <Link
                  href="/orders"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/orders") ? "bg-[#137BFF] text-white font-bold" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  Order
                </Link>
              </div>
            )}
          </div>

          {/* Finance (Collapsible: Invoice, Quotation, Payments) */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setOpenFinance((p) => !p)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-[var(--radius-md,4px)] text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            >
              <div className="flex items-center gap-2.5">
                <Receipt className="w-4 h-4 shrink-0" />
                <span>Finance</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-gray-400 transition-transform ${openFinance ? "rotate-180" : ""}`}
              />
            </button>
            {openFinance && (
              <div className="pl-7 pr-2 space-y-0.5 animate-in fade-in duration-100">
                <Link
                  href="/invoice"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/invoice") ? "bg-[#137BFF] text-white font-bold" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  Invoice
                </Link>
                <Link
                  href="/quotation"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/quotation") ? "bg-[#137BFF] text-white font-bold" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  Quotation
                </Link>
                <Link
                  href="/payments"
                  onClick={closeMobileSidebar}
                  className={`block px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors ${
                    isLinkActive("/payments") ? "bg-[#137BFF] text-white font-bold" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                  }`}
                >
                  Payments
                </Link>
              </div>
            )}
          </div>

          {/* Automation (Active Highlight match from Screenshot 1, 2, 4) */}
          <Link
            href="/automation"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/automation")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <RotateCw className="w-4 h-4 shrink-0" />
            <span className="flex-1">Automation</span>
          </Link>

          {/* M-Views */}
          <Link
            href="/m-views"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/m-views")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="flex-1">M-Views</span>
          </Link>

          {/* Quick Filters */}
          <Link
            href="/quick-filters"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/quick-filters")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <Filter className="w-4 h-4 shrink-0" />
            <span className="flex-1">Quick Filters</span>
          </Link>

          {/* Helpdesk (with BETA badge) */}
          <Link
            href="/helpdesk"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/helpdesk")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <Headphones className="w-4 h-4 shrink-0" />
            <span className="flex-1">Helpdesk</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
              BETA
            </span>
          </Link>

          {/* Task */}
          <Link
            href="/task-management"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/task-management")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <CheckSquare className="w-4 h-4 shrink-0" />
            <span className="flex-1">Task</span>
          </Link>

          {/* Field Visits */}
          <Link
            href="/field-visits"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/field-visits")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <MapPin className="w-4 h-4 shrink-0" />
            <span className="flex-1">Field Visits</span>
          </Link>

          {/* Reports (with BETA badge) */}
          <Link
            href="/reports"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/reports")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <FileBarChart className="w-4 h-4 shrink-0" />
            <span className="flex-1">Reports</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
              BETA
            </span>
          </Link>

          {/* Settings */}
          <Link
            href="/settings"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/settings")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="flex-1">Settings</span>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
          </Link>

          {/* Help & Support (Screenshot 4 match) */}
          <Link
            id="tour-sidebar-help"
            href="/help"
            onClick={closeMobileSidebar}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] font-medium transition-colors ${
              isLinkActive("/help")
                ? "bg-[#137BFF] text-white font-semibold shadow-xs"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
            }`}
          >
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span className="flex-1">Help & Support</span>
          </Link>
        </nav>
      </div>

      {/* Maglo Sidebar Actions: User Pill & Start Tour matching Screenshots */}
      <div className="p-3 space-y-2 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
        {/* User Pill Button */}
        <button
          type="button"
          onClick={() => {}}
          className="w-full py-2 px-3 rounded-[4px] bg-[#137BFF] hover:bg-[#0B5FD3] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
        >
          <User className="w-3.5 h-3.5 fill-current" />
          <span>Workspace Admin</span>
        </button>

        {/* Start Tour Pill Button with gold gradient */}
        <button
          type="button"
          onClick={() => startTour(12)}
          className="w-full py-2 px-3 rounded-[4px] bg-gradient-to-r from-[#FFF9C4] to-[#FFE082] text-[#5D4037] hover:brightness-95 font-bold text-xs flex items-center justify-between shadow-2xs border border-[#FFE082] transition-transform active:scale-98"
        >
          <span className="font-semibold text-gray-800">Start Tour</span>
          <Play className="w-3 h-3 fill-[#F57F17] text-[#F57F17]" />
        </button>

        {/* CRM System Telemetry in Sidebar Footer */}
        <div className="p-2.5 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)]/60 dark:bg-[#13243F]/60">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--ui-text,#181818)] dark:text-white mb-1">
            <span>CRM Pipeline Status</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Live</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 h-1 rounded-full overflow-hidden mb-1.5">
            <div className="bg-emerald-500 h-full w-full" />
          </div>
          <div className="flex items-center justify-between text-[10px] text-[var(--ui-text-faint,#6B6B6B)]">
            <span>API Synced</span>
            <span>PostgreSQL</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar: 256px Fixed Rail */}
      <aside
        className="hidden lg:flex flex-col w-[256px] min-w-[256px] max-w-[256px] border-r border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[var(--ui-shell,#0B1730)] h-full max-h-full shrink-0 overflow-y-auto select-none"
        aria-label="Sidebar Navigation"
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
        className={`fixed top-0 bottom-0 left-0 z-50 w-[256px] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[var(--ui-shell,#0B1730)] shadow-2xl lg:hidden transform transition-transform duration-200 ease-in-out ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Mobile Navigation Drawer"
      >
        <div className="h-[50px] border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] px-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-sm">
            <div className="w-6 h-6 rounded bg-[#071A3B] flex items-center justify-center text-white text-xs">
              <Users className="w-3.5 h-3.5 text-[#137BFF]" />
            </div>
            <span>ORBIT CRM</span>
          </div>
          <button
            type="button"
            onClick={closeMobileSidebar}
            aria-label="Close Mobile Navigation"
            className="p-1 rounded text-gray-500 hover:text-gray-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="h-[calc(100vh-50px)] overflow-y-auto">
          {navContent}
        </div>
      </aside>
    </>
  );
}
