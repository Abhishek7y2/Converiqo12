"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bot,
  Megaphone,
  History,
  Radio,
  Share2,
  Code,
  Database,
  Settings,
  HelpCircle,
  X,
  MessageSquare,
  Layers,
  Key,
  AppWindow,
  Users,
  Headphones
} from "lucide-react";
import { useSidebar } from "@/context/VoiceSidebarContext";

const isVoice = true;
const getHref = (p: string) => p.startsWith('/voice') ? p : ('/voice' + p);

export const AI_VOICE_NAV = [
  { id: "dashboard", name: "Dashboard", href: "/dashboard", icon: Activity },
  { id: "agents", name: "AI Agents", href: "/agents", icon: Bot },
  { id: "chats", name: "Chat Sessions", href: "/chats", icon: MessageSquare },
  { id: "campaigns", name: "Campaigns", href: "/crm-campaigns", icon: Megaphone },
  { id: "sessions", name: "Sessions & Logs", href: "/session-history", icon: History },
  { id: "playground", name: "Playground", href: "/playground", icon: Radio },
  { id: "integrations", name: "Integrations", href: "/integration-center-connectors", icon: Share2 },
  { id: "templates", name: "Templates", href: "/integration-templates", icon: Layers },
  { id: "tools", name: "Tools & Secrets", href: "/tools", icon: Code },
  { id: "credentials", name: "Credentials", href: "/tool-credentials", icon: Key },
  { id: "iframe", name: "iFrame / Embed", href: "/iframe", icon: AppWindow },
  { id: "knowledge-hub", name: "Knowledge Hub", href: "/knowledge-hub/file-management", icon: Database },
  { id: "faq-hub", name: "FAQ Hub", href: "/knowledge-hub/faqs", icon: HelpCircle },
  { id: "settings", name: "System Settings", href: "/settings", icon: Settings },
  { id: "help", name: "Help & Guides", href: "/Help", icon: HelpCircle }
];

export default function Sidebar() {
  const pathname = usePathname();
  const { isMobileOpen, closeMobileSidebar } = useSidebar();

  // Close drawer on escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileSidebar();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeMobileSidebar]);

  const navContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="p-3 space-y-1">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD]">
            AI Voice Telephony
          </span>
          {/* Close button inside mobile drawer */}
          <button
            type="button"
            onClick={closeMobileSidebar}
            aria-label="Close Navigation Drawer"
            className="p-1 rounded text-gray-500 hover:text-gray-900 lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-0.5" aria-label="Main Navigation">
          {AI_VOICE_NAV.map((item) => {
            const Icon = item.icon;
            const targetHref = getHref(item.href);
            const isActive = pathname === targetHref || (item.href !== "/dashboard" && pathname.startsWith(targetHref)) ||
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href)) ||
              (item.id === "agents" && (pathname.startsWith("/agent-profile") || pathname.startsWith("/agents"))) ||
              (item.id === "chats" && (pathname.startsWith("/voice/chats") || pathname.startsWith("/chats"))) ||
              (item.id === "campaigns" && (pathname.startsWith("/campaigns") || pathname.startsWith("/crm-campaigns"))) ||
              (item.id === "sessions" && (pathname.startsWith("/session-history") || pathname.startsWith("/unified-session-analysis") || pathname.startsWith("/sessions"))) ||
              (item.id === "integrations" && (pathname.startsWith("/integrations") || pathname.startsWith("/integration-center-connectors"))) ||
              (item.id === "templates" && (pathname.startsWith("/voice/integration-templates") || pathname.startsWith("/integration-templates"))) ||
              (item.id === "credentials" && (pathname.startsWith("/voice/tool-credentials") || pathname.startsWith("/tool-credentials"))) ||
              (item.id === "iframe" && (pathname.startsWith("/voice/iframe") || pathname.startsWith("/iframe"))) ||
              (item.id === "knowledge-hub" && pathname.startsWith("/knowledge-hub")) ||
              (item.id === "help" && (pathname.toLowerCase() === "/help"));

            return (
              <Link
                key={item.id}
                href={getHref(item.href)}
                onClick={closeMobileSidebar}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md,4px)] text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)] ${
                  isActive
                    ? "bg-[var(--ui-accent,#0B5FD3)] text-white shadow-xs font-semibold"
                    : "text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:bg-[var(--ui-surface-sub,#F3F3F3)] dark:hover:bg-[#13243F] hover:text-[var(--ui-text,#181818)]"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-[var(--ui-text-faint,#6B6B6B)]"}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Telephony SIP Status in Sidebar Footer */}
      <div className="p-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface-sub,#F3F3F3)]/50 dark:bg-[#13243F]/50 m-2 rounded-[var(--radius-md,4px)]">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--ui-text,#181818)] dark:text-white mb-1">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Voice SIP Trunk</span>
          </span>
          <span className="font-mono text-emerald-600 dark:text-emerald-400">28ms</span>
        </div>
        <div className="flex justify-between text-[10px] text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD]">
          <span>Active Lines</span>
          <span className="font-mono font-medium">18 / 50 Busy</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar (Official ORBIT Geometry: 256px) */}
      <aside className="w-[256px] min-w-[256px] max-w-[256px] border-r border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] hidden lg:flex flex-col justify-between shrink-0 h-full overflow-y-auto overflow-x-hidden">
        {navContent}
      </aside>

      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          onClick={closeMobileSidebar}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden animate-in fade-in"
        />
      )}

      {/* Mobile Slideout Drawer */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border-r border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-2xl lg:hidden transform transition-transform duration-300 ease-in-out ${
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
