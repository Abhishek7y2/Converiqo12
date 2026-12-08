"use client";

import React from "react";
import { useTheme } from "@/providers/ThemeProvider";
import {
  Sun,
  Moon,
  Laptop,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  Layers,
  Palette,
  Type,
  Square
} from "lucide-react";

export default function DesignTokensDevPage() {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
            <h1 className="text-lg font-bold text-[var(--ui-text,#181818)] dark:text-white">
              ORBIT Design Tokens & Theme Engine
            </h1>
          </div>
          <p className="text-xs text-[var(--ui-text-sub,#444444)] dark:text-gray-400 mt-1">
            Official Design System v1.0 • Active Theme: <strong className="uppercase font-mono text-[var(--ui-accent,#0B5FD3)]">{resolvedTheme}</strong> ({theme} preference)
          </p>
        </div>

        {/* Theme Segmented Switcher */}
        <div className="flex items-center p-1 rounded-[var(--radius-md,4px)] bg-gray-100 dark:bg-gray-800 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] gap-1">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`px-3 py-1 rounded-[var(--radius-sm,2px)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
              theme === "light"
                ? "bg-white text-[var(--ui-accent,#0B5FD3)] shadow-xs"
                : "text-gray-600 dark:text-gray-300 hover:text-black dark:hover:text-white"
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`px-3 py-1 rounded-[var(--radius-sm,2px)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
              theme === "dark"
                ? "bg-gray-900 text-white shadow-xs"
                : "text-gray-600 dark:text-gray-300 hover:text-black dark:hover:text-white"
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme("system")}
            className={`px-3 py-1 rounded-[var(--radius-sm,2px)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
              theme === "system"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-gray-600 dark:text-gray-300 hover:text-black dark:hover:text-white"
            }`}
          >
            <Laptop className="w-3.5 h-3.5" />
            <span>System</span>
          </button>
        </div>
      </div>

      {/* 1. Surfaces & Grounds */}
      <div className="p-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-y-3">
        <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-[var(--ui-accent,#0B5FD3)]" />
          <span>Surfaces, Borders & Lines</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-bg,#F3F3F3)] dark:bg-[#08111F] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <div className="font-bold text-[var(--ui-text,#181818)] dark:text-white">--ui-bg</div>
            <div className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] font-mono mt-1">#F3F3F3 / #08111F</div>
            <div className="text-[10px] text-gray-500 mt-2">Deep page canvas ground</div>
          </div>
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
            <div className="font-bold text-[var(--ui-text,#181818)] dark:text-white">--ui-surface</div>
            <div className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] font-mono mt-1">#FFFFFF / #0E1C33</div>
            <div className="text-[10px] text-gray-500 mt-2">Cards, tables & dialogs</div>
          </div>
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <div className="font-bold text-[var(--ui-text,#181818)] dark:text-white">--ui-surface-sub</div>
            <div className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] font-mono mt-1">#F3F3F3 / #13243F</div>
            <div className="text-[10px] text-gray-500 mt-2">Table headers & section bars</div>
          </div>
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-neutral-soft,#ECEBEA)] dark:bg-[#182A47] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <div className="font-bold text-[var(--ui-text,#181818)] dark:text-white">--ui-neutral-soft</div>
            <div className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] font-mono mt-1">#ECEBEA / #182A47</div>
            <div className="text-[10px] text-gray-500 mt-2">Disabled control / pill fill</div>
          </div>
        </div>
      </div>

      {/* 2. Actions & Status Semantics */}
      <div className="p-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-y-3">
        <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Action & Status Semantics</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-accent,#0B5FD3)] text-white">
            <div className="font-bold">--ui-accent</div>
            <div className="text-[11px] font-mono mt-1 opacity-90">#0B5FD3 / #4C9BFF</div>
            <div className="text-[10px] mt-2 opacity-80">Primary action & active tab</div>
          </div>
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-positive-soft,#E6F4EA)] dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300">
            <div className="font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>--ui-positive</span>
            </div>
            <div className="text-[11px] font-mono mt-1">#2E844A / #65C58A</div>
            <div className="text-[10px] mt-2">Connected, deal won, active</div>
          </div>
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-warning-soft,#FEF1E1)] dark:bg-amber-950/40 border border-amber-500/30 text-amber-900 dark:text-amber-300">
            <div className="font-bold flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>--ui-warning</span>
            </div>
            <div className="text-[11px] font-mono mt-1">#8C4B02 / #FF9F43</div>
            <div className="text-[10px] mt-2">Pending review, warning pill</div>
          </div>
          <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-negative-soft,#FDEDEE)] dark:bg-rose-950/40 border border-rose-500/30 text-rose-900 dark:text-rose-300">
            <div className="font-bold flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5" />
              <span>--ui-negative</span>
            </div>
            <div className="text-[11px] font-mono mt-1">#BA0517 / #FF6B6B</div>
            <div className="text-[10px] mt-2">Deal lost, call failed, error</div>
          </div>
        </div>
      </div>

      {/* 3. Record Type Semantic Chips */}
      <div className="p-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-y-3">
        <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2">
          <Square className="w-4 h-4 text-purple-600" />
          <span>Record Type Semantic Chips (PDF Page 6)</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#FDEBE7] text-[#B83A22] border border-[#B83A22]/20 dark:bg-red-950/40 dark:text-red-300">
            Lead (Coral)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#ECEEFC] text-[#3340C4] border border-[#3340C4]/20 dark:bg-indigo-950/40 dark:text-indigo-300">
            Account (Indigo)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#E8F1FF] text-[#0B5FD3] border border-[#0B5FD3]/20 dark:bg-blue-950/40 dark:text-blue-300">
            Conversation (Blue)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#FDF2DD] text-[#9A5B00] border border-[#9A5B00]/20 dark:bg-amber-950/40 dark:text-amber-300">
            Ticket (Amber)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#F1EBFE] text-[#6D3FD8] border border-[#6D3FD8]/20 dark:bg-purple-950/40 dark:text-purple-300">
            Booking / Demo (Violet)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#E4F5EA] text-[#17793F] border border-[#17793F]/20 dark:bg-emerald-950/40 dark:text-emerald-300">
            Task (Green)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#E2F5F2] text-[#0A7366] border border-[#0A7366]/20 dark:bg-teal-950/40 dark:text-teal-300">
            Order / Invoice (Teal)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#EEF1F5] text-[#475569] border border-[#475569]/20 dark:bg-slate-900 dark:text-slate-300">
            Campaign (Slate)
          </span>
          <span className="h-6 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1 bg-[#071A3B] text-white">
            Dashboard (Navy)
          </span>
        </div>
      </div>

      {/* 4. Typography Scale & Density Hierarchy */}
      <div className="p-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-y-4">
        <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2">
          <Type className="w-4 h-4 text-blue-600" />
          <span>Inter Typography Hierarchy & Density Standards</span>
        </h2>
        <div className="space-y-3 divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
          <div className="pt-2 flex items-baseline justify-between">
            <span className="text-[20px] font-semibold leading-[26px]">Display (20px / 26px / 600) — Happy Friday, Mobiloitte</span>
            <span className="text-[11px] text-gray-500 font-mono">Home Greeting</span>
          </div>
          <div className="pt-2 flex items-baseline justify-between">
            <span className="text-[18px] font-bold leading-[24px]">Page Title (18px / 24px / 700) — All Open Enterprise Leads</span>
            <span className="text-[11px] text-gray-500 font-mono">PageHeader Title</span>
          </div>
          <div className="pt-2 flex items-baseline justify-between">
            <span className="text-[16px] font-semibold leading-[22px]">Section Title (16px / 22px / 600) — Pipeline Conversion Funnel</span>
            <span className="text-[11px] text-gray-500 font-mono">Card Heading</span>
          </div>
          <div className="pt-2 flex items-baseline justify-between">
            <span className="text-[14px] font-semibold leading-[20px]">Subhead (14px / 20px / 600) — Leads By Acquisition Source</span>
            <span className="text-[11px] text-gray-500 font-mono">Sub-card Heading</span>
          </div>
          <div className="pt-2 flex items-baseline justify-between">
            <span className="text-[13px] font-normal leading-[20px] text-[var(--ui-text,#181818)] dark:text-[#E7ECF1]">
              Universal Base Body (13px / 20px / 400) — Enterprise data cells, table content, inputs, and form copy.
            </span>
            <span className="text-[11px] text-gray-500 font-mono">Default Body</span>
          </div>
          <div className="pt-2 flex items-baseline justify-between">
            <span className="text-[12px] font-normal leading-[18px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
              Caption & Helper (12px / 18px / 400) — Field labels, table column headers, metadata lines.
            </span>
            <span className="text-[11px] text-gray-500 font-mono">Field Labels</span>
          </div>
          <div className="pt-2 flex items-baseline justify-between">
            <span className="text-[11px] font-normal leading-[14px] text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD]">
              Micro Text (11px / 14px / 400) — Axis tick labels, counters, status timestamps.
            </span>
            <span className="text-[11px] text-gray-500 font-mono">Smallest Allowed</span>
          </div>
        </div>
      </div>

      {/* 5. Compact 32px Form & Button Controls */}
      <div className="p-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-y-3">
        <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
          Compact Controls (32px Height, 4px Corner Radius)
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="h-8 px-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white text-xs font-semibold shadow-xs"
          >
            Primary Action (32px)
          </button>
          <button
            type="button"
            className="h-8 px-3 rounded-[var(--radius-md,4px)] border border-[var(--ui-border-strong,#C9C9C9)] dark:border-[#34507A] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] text-[var(--ui-accent,#0B5FD3)] dark:text-[#4C9BFF] text-xs font-medium"
          >
            Secondary Button (32px)
          </button>
          <input
            type="text"
            placeholder="Compact text input (32px)..."
            defaultValue="Harbourline Logistics"
            className="h-8 px-3 rounded-[var(--radius-md,4px)] border border-[var(--ui-input-border,#747474)] dark:border-[#6F86A6] bg-transparent text-xs text-[var(--ui-text,#181818)] dark:text-white outline-none w-56"
          />
          <select className="h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-[var(--ui-input-border,#747474)] dark:border-[#6F86A6] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] text-xs text-[var(--ui-text,#181818)] dark:text-white outline-none">
            <option>Qualified Lead</option>
            <option>Proposal Sent</option>
            <option>Negotiation</option>
          </select>
        </div>
      </div>
    </div>
  );
}

