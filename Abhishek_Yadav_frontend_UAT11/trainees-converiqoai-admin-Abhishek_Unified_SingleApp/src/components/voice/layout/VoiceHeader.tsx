"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Search,
  Bell,
  HelpCircle,
  Sparkles,
  ChevronDown,
  Volume2,
  Menu,
  X
} from "lucide-react";
import { useSidebar } from "@/context/VoiceSidebarContext";
import ThemeToggle from "@/components/common/ThemeToggle";

export default function Header() {
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const { toggleMobileSidebar, isMobileOpen } = useSidebar();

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
            href="/voice/dashboard"
            aria-label="ORBIT Intelligence Home"
            className="flex items-center gap-2 font-bold text-sm text-[var(--ui-text,#181818)] dark:text-white focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)] rounded hover:opacity-90 transition-opacity"
          >
            <img
              src="/orbit-logo.svg"
              alt="ORBIT Intelligence"
              className="h-6 sm:h-7 w-auto object-contain shrink-0 dark:hidden"
            />
            <img
              src="/orbit-logo-white.svg"
              alt="ORBIT Intelligence"
              className="h-6 sm:h-7 w-auto object-contain shrink-0 hidden dark:block"
            />
            <span className="text-[10px] font-semibold text-[#6366F1] bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-1.5 py-0.5 rounded">
              Voice
            </span>
          </Link>

          <div className="h-4 w-px bg-[var(--ui-border,#E5E5E5)] dark:bg-[#22365A] hidden sm:block" />

          {/* Return to Central Hub shortcut */}
          <a
            href="/"
            title="Go to ORBIT Unified Hub"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/60 text-[11px] font-medium text-[#3F4EDB] dark:text-[#818CF8] hover:bg-indigo-100 transition-colors"
          >
            <span>Hub</span>
            <span className="text-[10px]">↗</span>
          </a>

          {/* Product Switcher Pills: CRM | Voice AI | WhatsApp */}
          <nav className="hidden sm:flex items-center gap-1 bg-gray-100 dark:bg-[#13243F] p-0.5 rounded-lg border border-gray-200 dark:border-[#22365A]">
            <Link
              href="/crm-leads"
              className="px-2.5 py-1 rounded-[6px] text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 hover:bg-gray-200/50 flex items-center gap-1"
            >
              <span>CRM</span>
            </Link>
            <Link
              href="/voice/dashboard"
              className="px-2.5 py-1 rounded-[6px] text-xs font-bold bg-white dark:bg-[#1E3A66] text-[#6366F1] shadow-xs flex items-center gap-1"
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
          <div className="hidden md:flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm,2px)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-[11px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-medium text-[var(--ui-text,#181818)] dark:text-white">ORBIT Intelligence</span>
            <span className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)] font-mono">v1.0</span>
          </div>
        </div>

        {/* Global Search Trigger (Ctrl+K) */}
        <div className="flex-1 max-w-md mx-3 sm:mx-4 hidden md:block">
          <button
            type="button"
            onClick={() => setShowSearchModal(true)}
            aria-label="Global search across voice platform"
            className="w-full h-8 px-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-left text-xs text-[var(--ui-text-faint,#6B6B6B)] flex items-center justify-between hover:border-[var(--ui-accent,#0B5FD3)] transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              <span className="truncate">Search agents, phone DIDs, transcripts...</span>
            </div>
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--ui-shell,#FFFFFF)] dark:bg-[#0B1730] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] font-mono text-[var(--ui-text-sub,#444444)] hidden lg:inline">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Right Action Icons & User Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Ask AI Copilot Pill */}
          <button
            type="button"
            aria-label="Ask AI Copilot"
            className="h-8 px-2 sm:px-2.5 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[var(--ui-accent,#0B5FD3)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span className="hidden sm:inline">Ask AI Copilot</span>
          </button>

          {/* Help Action linking to /voice/Help */}
          <Link
            href="/voice/Help"
            aria-label="Help and Documentation Hub"
            className="w-8 h-8 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[#0B1730] flex items-center justify-center text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)] focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
            title="Help & Documentation Hub"
          >
            <HelpCircle className="w-4 h-4" />
          </Link>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications(!showNotifications)}
              aria-label="Telephony Notifications"
              aria-expanded={showNotifications}
              className="w-8 h-8 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-shell,#FFFFFF)] dark:bg-[#0B1730] flex items-center justify-center text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)] relative focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500" />
            </button>

            {showNotifications && (
              <div
                role="region"
                aria-label="Notification details"
                className="absolute right-0 top-10 w-72 p-3 rounded bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-lg text-xs z-50 animate-in fade-in"
              >
                <div className="font-semibold mb-2 text-gray-900 dark:text-white">Telephony Notifications</div>
                <div className="space-y-2 text-[11px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
                  <div className="p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                    <span className="font-bold text-emerald-600">Voice SIP Trunk:</span> 100% healthy, 28ms roundtrip.
                  </div>
                  <div className="p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                    <span className="font-bold text-blue-600">Agent Sarah:</span> Completed 142 calls with 96.4% success.
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dark / Light Mode Switcher */}
          <ThemeToggle />

          <div className="h-4 w-px bg-[var(--ui-border,#E5E5E5)] dark:bg-[#22365A]" />

          {/* User Profile Avatar */}
          <div className="flex items-center gap-1.5 pl-1 cursor-pointer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
              alt="Voice Administrator Avatar"
              className="w-7 h-7 rounded-full object-cover border border-[var(--ui-border,#E5E5E5)]"
            />
            <span className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white hidden lg:inline">
              Voice Admin
            </span>
            <ChevronDown className="w-3 h-3 text-[var(--ui-text-faint,#6B6B6B)] hidden lg:inline" />
          </div>
        </div>
      </header>

      {/* Global Search Modal */}
      {showSearchModal && (
        <div
          onClick={() => setShowSearchModal(false)}
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/50 backdrop-blur-xs p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] max-w-xl w-full p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center gap-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-2">
              <Search className="w-4 h-4 text-gray-400 shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Type to search agents, campaigns, phone numbers..."
                className="w-full text-xs bg-transparent border-0 outline-none focus:outline-none focus:ring-0 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="text-gray-400 text-xs px-1.5 py-0.5 rounded border"
              >
                ESC
              </button>
            </div>
            <div className="text-[11px] text-gray-400 py-4 text-center">
              Quick navigate: <span className="font-mono text-blue-500">/agents</span>, <span className="font-mono text-blue-500">/playground</span>, <span className="font-mono text-blue-500">/settings</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

