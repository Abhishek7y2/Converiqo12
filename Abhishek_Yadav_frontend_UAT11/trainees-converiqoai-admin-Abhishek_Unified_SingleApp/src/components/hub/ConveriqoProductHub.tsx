"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Users,
  Sparkles,
  MessageCircle,
  BarChart2,
  HelpCircle,
  Bell,
  ChevronDown,
  Home,
  LayoutGrid,
  ArrowRight,
  CheckCheck,
  PhoneCall,
  Activity,
  Layers,
  ShieldCheck,
  Radio,
  TrendingUp,
  Cpu,
  LogOut,
} from "lucide-react";
import { getAppUrl } from "@/config/applications.config";
import useDemoAuth from "@/hooks/useDemoAuth";
import ThemeToggle from "@/components/common/ThemeToggle";

export default function ConveriqoProductHub() {
  const router = useRouter();
  const { user, role, logout, isAuthenticated } = useDemoAuth();
  const [productsOpen, setProductsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const getLaunchUrl = (targetUrl: string) => {
    if (isAuthenticated) {
      return targetUrl;
    }
    return `/login?returnUrl=${encodeURIComponent(targetUrl)}`;
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#F8FAFC] font-sans antialiased text-slate-800">
      {/* ─────────────────────────────────────────────────────────────
          1. CLEAN ENTERPRISE BACKGROUND (GRID & SUBTLE AMBIENT GLOWS)
         ───────────────────────────────────────────────────────────── */}
      {/* Subtle modern engineering dot-grid */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(ellipse 80% 60% at 50% 0%, #000 60%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 0%, #000 60%, transparent 100%)",
        }}
      />

      {/* Subtle executive ambient glow behind hero (soft blue / slate) */}
      <div
        className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 h-[420px] w-full max-w-5xl opacity-40 blur-3xl"
        style={{
          background:
            "radial-gradient(ellipse at top, rgba(37, 99, 235, 0.12) 0%, rgba(241, 245, 249, 0.05) 60%, transparent 80%)",
        }}
      />

      {/* ─────────────────────────────────────────────────────────────
          2. ENTERPRISE NAVIGATION HEADER
         ───────────────────────────────────────────────────────────── */}
      <header className="relative z-30 w-full px-4 sm:px-6 md:px-10 lg:px-14 pt-4 sm:pt-6">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 px-4 sm:px-6 shadow-[0_2px_15px_rgba(15,23,42,0.04)] backdrop-blur-md">
          {/* Left Brand + Navigation */}
          <div className="flex items-center gap-4 md:gap-6">
            {/* ORBIT Brand Logo */}
            <Link
              href="/hub"
              className="flex items-center gap-2 transition-transform hover:opacity-95"
            >
              <img
                src="/orbit-logo.svg"
                alt="ORBIT Logo"
                className="h-8 w-auto object-contain shrink-0"
              />
            </Link>

            {/* Subtle Divider */}
            <div className="hidden h-5 w-[1px] bg-slate-200 md:block" />

            {/* Navigation Links */}
            <nav className="hidden items-center gap-1.5 md:flex">
              {/* Home Link (Active) */}
              <Link
                href="/hub"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors"
              >
                <Home className="h-3.5 w-3.5 text-slate-700" />
                <span>Hub</span>
              </Link>

              {/* Products Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProductsOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-slate-900 cursor-pointer"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-slate-500" />
                  <span>Products</span>
                  <ChevronDown className="h-3 w-3 text-slate-400" />
                </button>

                {productsOpen && (
                  <div
                    onMouseLeave={() => setProductsOpen(false)}
                    className="absolute left-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <Link
                      href={getLaunchUrl("/crm-leads")}
                      className="flex items-center gap-3 rounded-lg p-2.5 transition-colors hover:bg-slate-50 cursor-pointer"
                      onClick={() => setProductsOpen(false)}
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
                        <Users className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900">ORBIT CRM</p>
                        <p className="text-[11px] text-slate-500">Leads, accounts & pipelines</p>
                      </div>
                    </Link>

                    <Link
                      href={getLaunchUrl(getAppUrl("ai"))}
                      className="flex items-center gap-3 rounded-lg p-2.5 transition-colors hover:bg-slate-50 cursor-pointer"
                      onClick={() => setProductsOpen(false)}
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
                        <PhoneCall className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900">ORBIT Voice AI</p>
                        <p className="text-[11px] text-slate-500">Telephony & autonomous agents</p>
                      </div>
                    </Link>

                    <Link
                      href={getLaunchUrl(getAppUrl("whatsapp"))}
                      className="flex items-center gap-3 rounded-lg p-2.5 transition-colors hover:bg-slate-50 cursor-pointer"
                      onClick={() => setProductsOpen(false)}
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
                        <MessageCircle className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900">ORBIT WhatsApp</p>
                        <p className="text-[11px] text-slate-500">Cloud API, inbox & campaigns</p>
                      </div>
                    </Link>
                  </div>
                )}
              </div>

              {/* Analytics */}
              <Link
                href="/reports"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-slate-900"
              >
                <BarChart2 className="h-3.5 w-3.5 text-slate-500" />
                <span>Reports</span>
              </Link>

              {/* Help & Support */}
              <Link
                href="/help"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-slate-900"
              >
                <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
                <span>Documentation</span>
              </Link>
            </nav>
          </div>

          {/* Right Action Section */}
          <div className="flex items-center gap-3">
            {/* System Status Pill */}
            <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>All Systems Operational</span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              className="relative flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 cursor-pointer"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-blue-600 ring-2 ring-white dark:ring-slate-900" />
            </button>

            {/* Dark / Light Mode Toggle */}
            <ThemeToggle />

            {/* Subtle Divider */}
            <div className="h-5 w-[1px] bg-slate-200 dark:bg-slate-700" />

            {/* User Profile Pill / Sign In Button */}
            {isAuthenticated ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 text-xs font-semibold text-slate-800 shadow-2xs transition-all hover:bg-slate-50 active:scale-95 cursor-pointer"
                >
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-[11px] font-bold text-white uppercase">
                    {user?.avatarLetter || (user?.fullName ? user.fullName[0] : "A")}
                  </div>
                  <span className="hidden sm:inline text-slate-700">
                    {user?.fullName || "Abhishek (Admin)"}
                  </span>
                  <span
                    className={`hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      role === "admin"
                        ? "bg-blue-100 text-blue-700"
                        : role === "user"
                        ? "bg-slate-100 text-slate-700"
                        : "bg-purple-100 text-purple-700"
                    }`}
                  >
                    {role || "ADMIN"}
                  </span>
                  <ChevronDown className="h-3 w-3 text-slate-400" />
                </button>

                {profileOpen && (
                  <div
                    onMouseLeave={() => setProfileOpen(false)}
                    className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <div className="px-3 py-2 border-b border-slate-100">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-900">
                          {user?.fullName || "Abhishek (Admin)"}
                        </p>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            role === "admin"
                              ? "bg-blue-100 text-blue-700"
                              : role === "user"
                              ? "bg-slate-100 text-slate-700"
                              : "bg-purple-100 text-purple-700"
                          }`}
                        >
                          {role || "ADMIN"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">
                        {user?.email || "abhishek.yadav@mobiloittegroup.com"}
                      </p>
                    </div>

                    {role === "admin" && (
                      <Link
                        href="/settings"
                        className="block rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors mt-1"
                        onClick={() => setProfileOpen(false)}
                      >
                        Workspace &amp; System Settings
                      </Link>
                    )}

                    {role === "user" && (
                      <Link
                        href="/activity"
                        className="block rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors mt-1"
                        onClick={() => setProfileOpen(false)}
                      >
                        Team Activity &amp; Operations
                      </Link>
                    )}

                    {role === "member" && (
                      <Link
                        href="/crm-leads"
                        className="block rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors mt-1"
                        onClick={() => setProfileOpen(false)}
                      >
                        My Assigned Leads
                      </Link>
                    )}

                    <Link
                      href="/help"
                      className="block rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                      onClick={() => setProfileOpen(false)}
                    >
                      Documentation &amp; Support
                    </Link>

                    <div className="my-1 border-t border-slate-100" />

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          3. ENTERPRISE HERO SECTION (CLEAN & AUTHORITATIVE)
         ───────────────────────────────────────────────────────────── */}
      <section className="relative z-20 mx-auto max-w-5xl px-4 pt-10 pb-8 text-center sm:pt-14 sm:pb-12">
        {/* Primary Enterprise Typography */}
        <div className="relative inline-block">
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-slate-900">
            ORBIT
          </h1>

          {/* Clean Executive Accent Underline */}
          <div className="mx-auto mt-2 h-1 w-24 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500" />
        </div>

        {/* Subtitle */}
        <p className="mt-4 text-base sm:text-lg font-normal text-slate-600 max-w-2xl mx-auto leading-relaxed">
          One unified platform. Three powerful enterprise solutions. One connected experience.
        </p>

        {/* Capability Chips */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            ORBIT Intelligence
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            Autonomous Voice AI
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            WhatsApp Business API
          </span>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. THREE ENTERPRISE PRODUCT SUITE CARDS
         ───────────────────────────────────────────────────────────── */}
      <section className="relative z-20 mx-auto max-w-7xl px-4 sm:px-6 md:px-10 lg:px-12 pb-20">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* ══════════════════════════════════════════════════════════
              CARD 1: CONVERIQO CRM
             ══════════════════════════════════════════════════════════ */}
          <div className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg">
            {/* Header & Visual Preview */}
            <div>
              <div className="flex items-start justify-between gap-4">
                {/* Icon Badge */}
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100 shadow-2xs">
                  <Users className="h-6 w-6" strokeWidth={2} />
                </div>

                {/* Enterprise Metric Preview Card */}
                <div className="w-44 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium mb-1">
                    <span>Active Pipeline</span>
                    <span className="text-blue-600 font-semibold flex items-center gap-0.5">
                      <TrendingUp className="h-3 w-3" /> +14.2%
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">$2,480,500</div>
                  {/* Clean Mini Bar Representation */}
                  <div className="mt-2 flex items-end gap-1 h-6">
                    <div className="w-1/5 h-2 bg-blue-200 rounded-xs" />
                    <div className="w-1/5 h-3.5 bg-blue-300 rounded-xs" />
                    <div className="w-1/5 h-5 bg-blue-400 rounded-xs" />
                    <div className="w-1/5 h-6 bg-blue-600 rounded-xs" />
                    <div className="w-1/5 h-4 bg-blue-300 rounded-xs" />
                  </div>
                </div>
              </div>

              {/* Content Body */}
              <div className="mt-6 space-y-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">
                    ORBIT CRM
                  </h2>
                </div>

                <span className="inline-block rounded-md border border-blue-200/60 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                  Customer Relationship Management
                </span>

                <p className="text-xs leading-relaxed text-slate-600 pt-1">
                  Manage leads, enterprise accounts, contacts, and end-to-end sales pipelines with unified intelligence.
                </p>

                {/* Feature Bullet Points */}
                <div className="pt-3 space-y-1.5 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    <span>Dynamic Kanban Deals & Pipelines</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    <span>Customer 360 & Activity Journey</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Button */}
            <div className="mt-6 pt-3">
              <Link
                href={getLaunchUrl("/crm-leads")}
                className="flex w-full items-center justify-between rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-600 cursor-pointer"
              >
                <span>Launch CRM</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════
              CARD 2: CONVERIQO VOICE AI
             ══════════════════════════════════════════════════════════ */}
          <div className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg">
            {/* Header & Visual Preview */}
            <div>
              <div className="flex items-start justify-between gap-4">
                {/* Icon Badge */}
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-2xs">
                  <PhoneCall className="h-6 w-6" strokeWidth={2} />
                </div>

                {/* Enterprise Voice Telephony Status Preview Card */}
                <div className="w-44 rounded-xl border border-indigo-100 bg-indigo-50/50 p-2.5">
                  <div className="flex items-center justify-between text-[10px] text-indigo-700 font-semibold mb-1">
                    <span className="flex items-center gap-1">
                      <Radio className="h-3 w-3 text-indigo-600 animate-pulse" />
                      Live SIP Trunk
                    </span>
                    <span className="text-[9px] bg-white px-1.5 py-0.5 rounded border border-indigo-100 text-indigo-800">
                      &lt;240ms
                    </span>
                  </div>
                  {/* Real-time Voice Waveform Representation */}
                  <div className="mt-2.5 flex items-center justify-center gap-1 h-6 px-1 bg-white rounded-lg border border-indigo-100/80">
                    <span className="w-1 h-2 bg-indigo-300 rounded-full" />
                    <span className="w-1 h-4 bg-indigo-400 rounded-full" />
                    <span className="w-1 h-5 bg-indigo-600 rounded-full" />
                    <span className="w-1 h-3 bg-indigo-500 rounded-full" />
                    <span className="w-1 h-5 bg-indigo-600 rounded-full" />
                    <span className="w-1 h-2 bg-indigo-300 rounded-full" />
                    <span className="w-1 h-4 bg-indigo-500 rounded-full" />
                  </div>
                </div>
              </div>

              {/* Content Body */}
              <div className="mt-6 space-y-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">
                    ORBIT Voice AI
                  </h2>
                </div>

                <span className="inline-block rounded-md border border-indigo-200/60 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                  Autonomous Telephony & Agents
                </span>

                <p className="text-xs leading-relaxed text-slate-600 pt-1">
                  Deploy autonomous AI voice agents, predictive dialers, and real-time audio workflows via WebRTC & SIP.
                </p>

                {/* Feature Bullet Points */}
                <div className="pt-3 space-y-1.5 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    <span>Real-Time WebRTC Audio Playground</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    <span>Predictive Outbound Campaign Dialer</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Button */}
            <div className="mt-6 pt-3">
              <Link
                href={getLaunchUrl(getAppUrl("ai"))}
                className="flex w-full items-center justify-between rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-600 cursor-pointer"
              >
                <span>Launch Voice AI</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════
              CARD 3: CONVERIQO WHATSAPP
             ══════════════════════════════════════════════════════════ */}
          <div className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg">
            {/* Header & Visual Preview */}
            <div>
              <div className="flex items-start justify-between gap-4">
                {/* Icon Badge */}
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-2xs">
                  <MessageCircle className="h-6 w-6" strokeWidth={2} />
                </div>

                {/* Enterprise WhatsApp Message Status Card */}
                <div className="w-44 rounded-xl border border-emerald-100 bg-emerald-50/50 p-2.5">
                  <div className="flex items-center justify-between text-[10px] text-emerald-700 font-semibold mb-1">
                    <span>Meta Cloud API</span>
                    <span className="flex items-center text-emerald-600">
                      <CheckCheck className="h-3 w-3" />
                    </span>
                  </div>
                  {/* Clean Message Bubble Preview */}
                  <div className="bg-white rounded-lg p-1.5 border border-emerald-150 space-y-1">
                    <div className="flex items-center justify-between text-[9px] text-slate-500">
                      <span>Broadcast Template</span>
                      <span className="text-emerald-600 font-medium">Delivered</span>
                    </div>
                    <div className="h-1.5 w-24 bg-emerald-100 rounded" />
                  </div>
                </div>
              </div>

              {/* Content Body */}
              <div className="mt-6 space-y-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">
                    ORBIT WhatsApp
                  </h2>
                </div>

                <span className="inline-block rounded-md border border-emerald-200/60 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Business Communication Platform
                </span>

                <p className="text-xs leading-relaxed text-slate-600 pt-1">
                  Scale broadcast campaigns, automate interactive chatbot flows, and manage live 2-way customer conversations.
                </p>

                {/* Feature Bullet Points */}
                <div className="pt-3 space-y-1.5 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>Meta-Approved Template Builder</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>Live 2-Way Inbox & Automated Flows</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Button */}
            <div className="mt-6 pt-3">
              <Link
                href={getLaunchUrl(getAppUrl("whatsapp"))}
                className="flex w-full items-center justify-between rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600 cursor-pointer"
              >
                <span>Launch WhatsApp</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. ENTERPRISE FOOTER
         ───────────────────────────────────────────────────────────── */}
      <footer className="relative z-20 border-t border-slate-200/80 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 md:px-10">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">ORBIT</span>
            <span>•</span>
            <span>Enterprise Suite v1.0.0</span>
          </div>

          <p className="text-xs text-slate-500">
            &copy; 2026 ORBIT Enterprise. All rights reserved.
          </p>

          <div className="flex items-center gap-4 text-xs text-slate-500">
            <Link href="/privacy" className="hover:text-slate-800 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-slate-800 transition-colors">
              Terms of Service
            </Link>
            <Link href="/help" className="hover:text-slate-800 transition-colors">
              Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
