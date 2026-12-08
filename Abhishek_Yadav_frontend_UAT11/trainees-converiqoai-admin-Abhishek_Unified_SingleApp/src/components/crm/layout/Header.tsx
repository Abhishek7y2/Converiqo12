"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Moon
} from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { useTheme } from "@/providers/ThemeProvider";

export default function Header() {
  const router = useRouter();
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string }>>([]);
  const { toggleMobileSidebar, isMobileOpen } = useSidebar();
  const { resolvedTheme, toggleTheme } = useTheme();

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/tasks", { params: { limit: 4 } })
      .then((res) => {
        const list = res.data?.data?.items || res.data?.data || res.data;
        if (mounted && Array.isArray(list)) {
          setNotifications(
            list.slice(0, 4).map((t: any, i: number) => ({
              id: t.id || String(i),
              title: t.title || t.subject || t.name || "CRM Task",
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <>
      <header className="h-[50px] min-h-[50px] max-h-[50px] border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[var(--ui-shell,#0B1730)] px-3 sm:px-4 flex items-center justify-between z-30 sticky top-0 shrink-0">
        {/* Left Branding & Mobile Hamburger */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile Hamburger Toggle Button */}
          <button
            type="button"
            onClick={toggleMobileSidebar}
            aria-label="Toggle Navigation Menu"
            className="p-1.5 rounded-[var(--radius-md,4px)] text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 lg:hidden focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
          >
            {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link
            href="/leads-dashboard"
            aria-label="ORBIT CRM Home"
            className="flex items-center gap-2 font-bold text-sm text-[var(--ui-text,#181818)] dark:text-white focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)] rounded hover:opacity-90 transition-opacity"
          >
            <img
              src="/orbit-logo.svg"
              alt="ORBIT CRM"
              className="h-6 sm:h-7 w-auto object-contain shrink-0 dark:hidden"
            />
            <img
              src="/orbit-logo-white.svg"
              alt="ORBIT CRM"
              className="h-6 sm:h-7 w-auto object-contain shrink-0 hidden dark:block"
            />
            <span className="text-[10px] font-semibold text-[#137BFF] bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-1.5 py-0.5 rounded">
              CRM
            </span>
          </Link>

          <div className="h-4 w-px bg-[var(--ui-border,#E5E5E5)] dark:bg-[#22365A] hidden sm:block" />

          {/* Return to Central Hub shortcut */}
          <Link
            href="/"
            title="Go to ORBIT Unified Hub"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 text-[11px] font-medium text-[#137BFF] dark:text-[#60A5FA] hover:bg-blue-100 transition-colors"
          >
            <span>Hub</span>
            <span className="text-[10px]">↗</span>
          </Link>

          {/* Product Switcher Pills: CRM | Voice AI | WhatsApp */}
          <nav className="hidden sm:flex items-center gap-1 bg-gray-100 dark:bg-[#13243F] p-0.5 rounded-lg border border-gray-200 dark:border-[#22365A]">
            <Link
              href="/crm-leads"
              className="px-2.5 py-1 rounded-[6px] text-xs font-bold bg-white dark:bg-[#1E3A66] text-[#137BFF] shadow-xs flex items-center gap-1"
            >
              <span>CRM</span>
            </Link>
            <Link
              href="/voice/dashboard"
              className="px-2.5 py-1 rounded-[6px] text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-200/50 flex items-center gap-1"
            >
              <span>Voice AI</span>
            </Link>
            <Link
              href="/whatsapp/dashboard"
              className="px-2.5 py-1 rounded-[6px] text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-200/50 flex items-center gap-1"
            >
              <span>WhatsApp</span>
            </Link>
          </nav>

          {/* Workspace Pill */}
          <div className="hidden xl:flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm,2px)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-[11px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-medium text-[var(--ui-text,#181818)] dark:text-white">ORBIT CRM</span>
            <span className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)] font-mono">v1.0</span>
          </div>
        </div>

        {/* Inline Global Search (Ctrl+K) */}
        <div
          className="relative flex-1 max-w-md mx-3 sm:mx-4 hidden md:block"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setShowSearchDropdown(false);
            }
          }}
        >
          <div className="w-full h-8 px-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] flex items-center justify-between gap-2 focus-within:border-[var(--ui-accent,#0B5FD3)] focus-within:ring-2 focus-within:ring-[var(--ui-accent,#0B5FD3)]/20 transition-colors">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[var(--ui-text-faint,#6B6B6B)] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchDropdown(true);
                }}
                onFocus={() => setShowSearchDropdown(true)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setShowSearchDropdown(false);
                    e.currentTarget.blur();
                  }
                }}
                aria-label="Global search across CRM platform"
                placeholder="Search leads, contacts, deals, invoices..."
                className="w-full text-xs bg-transparent outline-none text-[var(--ui-text,#181818)] dark:text-white placeholder:text-[var(--ui-text-faint,#6B6B6B)]"
              />
            </div>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--ui-shell,#FFFFFF)] dark:bg-[#0B1730] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] font-mono text-[var(--ui-text-sub,#444444)] hidden lg:inline shrink-0">
              Ctrl+K
            </kbd>
          </div>

          {showSearchDropdown && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] shadow-xl p-3 z-50">
              <div className="text-[11px] text-gray-400 text-center py-2">
                {searchQuery.trim().length >= 2
                  ? `Searching CRM records for "${searchQuery.trim()}"...`
                  : "Type at least 2 characters to search across all CRM records..."}
              </div>
            </div>
          )}
        </div>

        {/* Right Action Icons & User Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Ask AI Copilot Pill */}
          <button
            type="button"
            onClick={() => router.push("/voice/playground")}
            aria-label="Ask AI Copilot"
            className="h-8 px-2 sm:px-2.5 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[var(--ui-accent,#0B5FD3)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Ask AI Copilot</span>
          </button>

          {/* Help Action */}
          <Link
            href="/help"
            aria-label="Help and Documentation Hub"
            className="w-8 h-8 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[#0B1730] flex items-center justify-center text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)] focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
            title="Help & Guides"
          >
            <HelpCircle className="w-4 h-4" />
          </Link>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications(prev => !prev)}
              aria-label="View notifications"
              className="w-8 h-8 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[#0B1730] flex items-center justify-center text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)] relative focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-blue-600" />
            </button>
            {showNotifications && (
              <div className="absolute right-0 top-10 w-64 bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[4px] shadow-lg p-3 z-50 text-xs">
                <div className="font-semibold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-1.5 mb-2">
                  Notifications
                </div>
                <div className="text-gray-600 dark:text-gray-300 space-y-1.5">
                  {notifications.length > 0 ? (
                    notifications.map((n) => (
                      <p key={n.id} className="line-clamp-2">🔔 {n.title}</p>
                    ))
                  ) : (
                    <p className="text-gray-400">No new notifications.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Theme Switcher Toggle (Light/Dark) */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'light' ? 'dark' : 'light'} theme`}
            className="w-8 h-8 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[#0B1730] flex items-center justify-center text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)] focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
            title={`Switch to ${resolvedTheme === 'light' ? 'dark' : 'light'} theme`}
          >
            {resolvedTheme === "dark" ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <div className="h-4 w-px bg-[var(--ui-border,#E5E5E5)] dark:bg-[#22365A]" />

          {/* User Avatar Initials */}
          <div className="flex items-center gap-2 pl-1 cursor-pointer">
            <div className="w-7 h-7 rounded-full bg-[#071A3B] text-white flex items-center justify-center text-xs font-semibold">
              AD
            </div>
            <div className="hidden xl:block text-left text-xs leading-none">
              <div className="font-semibold text-[var(--ui-text,#181818)] dark:text-white">Admin Lead</div>
              <div className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)] mt-0.5">Sales Operations</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--ui-text-faint,#6B6B6B)] hidden xl:block" />
          </div>
        </div>
      </header>
    </>
  );
}

