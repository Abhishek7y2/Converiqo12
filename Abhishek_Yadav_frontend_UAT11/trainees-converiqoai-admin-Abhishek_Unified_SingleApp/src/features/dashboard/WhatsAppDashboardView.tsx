"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  MessageSquare,
  Users,
  Eye,
  Plus,
  ArrowUpRight,
  ExternalLink,
  X,
  ShieldCheck,
  Activity,
  AlertCircle,
  Clock,
  Check,
  Sparkles,
  Info,
} from "lucide-react";
import {
  whatsappService,
  type WhatsAppDashboardMetrics,
  type WhatsAppTemplateItem,
  type WhatsAppCampaignItem,
} from "@/services/whatsapp/whatsappService";
import { MetaOnboardingModal } from "@/features/management/MetaOnboardingModal";

export const WhatsAppDashboardView: React.FC = () => {
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [metrics, setMetrics] = useState<WhatsAppDashboardMetrics | null>(null);
  const [templates, setTemplates] = useState<WhatsAppTemplateItem[]>([]);
  const [campaigns, setCampaigns] = useState<WhatsAppCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [calendarDate, setCalendarDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [timeFilter, setTimeFilter] = useState("All Time");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [activeBottomTab, setActiveBottomTab] = useState<"chats" | "templates">("chats");
  const [activeKpiModal, setActiveKpiModal] = useState<
    "sent" | "delivered" | "read" | "replied" | "tier" | "quality" | null
  >(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, tplRes, campRes] = await Promise.all([
        whatsappService.getDashboard(),
        whatsappService.listTemplates({ limit: 20 }),
        whatsappService.listCampaigns({ limit: 20 }),
      ]);
      setMetrics(dashRes.metrics);
      setTemplates(Array.isArray(tplRes.items) ? tplRes.items : []);
      setCampaigns(Array.isArray(campRes.items) ? campRes.items : []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load WhatsApp dashboard.");
      setMetrics(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const primaryPhoneObj = metrics?.phoneNumbers?.[0];
  const primaryPhone = primaryPhoneObj?.displayPhoneNumber || "Not connected";
  const isAccountConnected = (metrics?.accountsCount || 0) > 0;
  const dailyLimit = metrics?.dailyLimit || 1000;
  const consumedToday = metrics?.consumedToday || 0;
  const availableToday = Math.max(0, dailyLimit - consumedToday);
  const consumedPct = Math.min(100, Math.round((consumedToday / Math.max(1, dailyLimit)) * 1000) / 10);

  const totalSent = metrics?.totalOutboundMessages || 0;
  const totalInbound = metrics?.totalInboundMessages || 0;
  const totalDelivered = metrics?.deliveredMessages || 0;
  const totalRead = metrics?.readMessages || 0;
  const totalReplied = totalInbound;
  const totalMessages = totalSent + totalInbound;

  const calYear = calendarDate.getFullYear();
  const calMonth = calendarDate.getMonth();
  const calMonthLabel = calendarDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const daysInCalMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOffset = (new Date(calYear, calMonth, 1).getDay() + 6) % 7; // Monday = 0

  const scheduledDates = campaigns
    .filter((c) => c.scheduledAt)
    .map((c) => new Date(c.scheduledAt!))
    .filter((d) => d.getFullYear() === calYear && d.getMonth() === calMonth)
    .map((d) => d.getDate());

  const timelineItems = campaigns
    .filter((c) => {
      const dt = new Date(c.scheduledAt || c.createdAt);
      return dt.getFullYear() === calYear && dt.getMonth() === calMonth;
    })
    .map((c) => ({
      day: new Date(c.scheduledAt || c.createdAt).getDate(),
      title: c.name,
      time: c.scheduledAt
        ? new Date(c.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : c.status,
    }));

  const filteredTemplates =
    categoryFilter === "ALL"
      ? templates
      : templates.filter((t) => String(t.category || "").toUpperCase() === categoryFilter);
  const assignedAgents = metrics?.assignedChatsByAgent || [];

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-gray-500">
        Loading WhatsApp dashboard metrics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 bg-white dark:bg-[#0E1C33] rounded-[4px] border border-red-200 text-center space-y-2">
        <p className="text-xs text-red-600">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-3.5 py-1.5 rounded-[4px] bg-[#008069] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top 3-Card Grid (4px Enterprise Radius) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        {/* Card 1: WhatsApp Connected & Daily Messaging Limit (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0E1C33] rounded-[4px] p-5 shadow-xs border border-[#E5E5E5] dark:border-[#22365A] flex flex-col justify-between">
          <div>
            <div 
              onClick={() => setActiveKpiModal("quality")}
              className="flex items-start justify-between cursor-pointer group p-1 -m-1 rounded-[4px] hover:bg-gray-50/60 dark:hover:bg-[#13243F]/50 transition-colors"
              title="Click to view WhatsApp Business Account Health & Quality details"
            >
              <div className="flex items-center gap-3">
                {/* Official WhatsApp Logo Icon */}
                <div className="w-9 h-9 rounded-[4px] bg-[#008069] flex items-center justify-center text-white shadow-2xs group-hover:scale-105 transition-transform">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                    <path d="M12.031 2C6.51 2 2.016 6.494 2.016 12.016c0 1.834.498 3.553 1.365 5.04L2.008 22l5.093-1.336a9.957 9.957 0 0 0 4.93 1.352h.004c5.522 0 10.016-4.494 10.016-10.016 0-5.522-4.494-10-10.02-10zm5.836 14.199c-.244.688-1.42 1.312-1.957 1.364-.537.051-1.042.235-3.48-.73-2.92-1.157-4.81-4.14-4.956-4.333-.146-.194-1.184-1.574-1.184-3 0-1.426.745-2.128 1.01-2.42.266-.293.582-.365.776-.365.195 0 .39.002.56.01.18.01.422-.069.66.505.244.583.827 2.017.9 2.164.073.146.122.316.024.51-.097.195-.146.317-.292.487-.146.17-.308.38-.44.51-.146.146-.298.304-.128.597.17.292.756 1.246 1.623 2.017 1.116.993 2.057 1.3 2.349 1.446.292.146.463.122.633-.073.17-.195.73-852.924-1.144.195-.292.39-.243.657-.146.267.098 1.69.797 1.982.943.292.146.486.219.56.34.073.122.073.707-.171 1.395z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#181818] dark:text-white leading-tight tracking-tight group-hover:text-[#008069] transition-colors">
                    WhatsApp Connected
                  </h3>
                  <p className="text-xs text-[#6B6B6B] dark:text-[#A0AEBD] mt-0.5">
                    WABA Phone:{" "}
                    <span className="font-semibold text-[#181818] dark:text-gray-200 font-mono">
                      {primaryPhone}
                    </span>
                  </p>
                </div>
              </div>

              {/* Business Verified badge with green checkmark */}
              <div className="flex items-center gap-1 text-[#008069] dark:text-[#00A884] text-xs font-semibold bg-[#E7F7EF] dark:bg-emerald-950/40 px-2 py-0.5 rounded-[4px]">
                <CheckCircle className="w-3.5 h-3.5 text-[#008069] dark:text-[#00A884]" />
                <span>{isAccountConnected ? (metrics?.accountStatus || "Verified") : "Not Configured"}</span>
              </div>
            </div>

            {/* Daily Messaging Limit Section in ui-metric Deep Teal */}
            <div 
              onClick={() => setActiveKpiModal("tier")}
              className="mt-6 cursor-pointer group p-1.5 -m-1.5 rounded-[4px] hover:bg-gray-50/60 dark:hover:bg-[#13243F]/50 transition-colors"
              title="Click to view Meta Daily Messaging Tier & Quota breakdown"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[#444444] dark:text-[#ACB9C8] group-hover:text-[#008069] transition-colors">
                  Daily Messaging Tier
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1F6E3B] dark:text-[#A4E7BD] bg-[#E6F4EA] dark:bg-emerald-950/40 px-1.5 py-0.5 rounded-[2px]">
                  ▲ {metrics?.messagingLimitTier || "TIER_1K"}
                </span>
              </div>
              <div className="text-3xl font-light text-[#0B5C55] dark:text-[#5FD4C9] font-mono tracking-tight">
                {dailyLimit.toLocaleString()} <span className="text-xs font-normal text-[#444444] dark:text-[#ACB9C8] font-sans">messages / day</span>
              </div>

              {/* Progress Bar with WhatsApp Emerald Bullet */}
              <div className="w-full h-1.5 bg-[#E5E5E5] dark:bg-gray-700 rounded-full mt-2.5 relative overflow-hidden">
                <div
                  className="h-full bg-[#008069] rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(2, consumedPct)}%` }}
                />
              </div>

              {/* Subcards: Consumed vs Limit Left (4px Radius) */}
              <div className="grid grid-cols-2 gap-2 mt-4">
                <div className="p-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/60 dark:bg-[#13243F]/40 group-hover:border-[#008069]/40 transition-colors">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#6B6B6B] dark:text-[#A0AEBD] font-medium">
                    <span className="w-2 h-2 rounded-full bg-[#008069]" />
                    <span>Consumed</span>
                  </div>
                  <div className="text-xs font-bold text-[#181818] dark:text-gray-100 font-mono mt-0.5">
                    {consumedToday.toLocaleString()} msgs
                  </div>
                </div>

                <div className="p-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/60 dark:bg-[#13243F]/40 group-hover:border-[#008069]/40 transition-colors">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#6B6B6B] dark:text-[#A0AEBD] font-medium">
                    <span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600" />
                    <span>Available</span>
                  </div>
                  <div className="text-xs font-bold text-[#181818] dark:text-gray-100 font-mono mt-0.5">
                    {availableToday.toLocaleString()} msgs
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-[#E5E5E5] dark:border-[#22365A] flex items-center justify-between">
            <button
              onClick={() => setOnboardingOpen(true)}
              className="text-xs font-semibold text-[#008069] dark:text-[#00A884] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Verify / Add New Number</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] text-[#6B6B6B] dark:text-[#A0AEBD]">Meta Cloud API</span>
          </div>
        </div>

        {/* Card 2: Messaging Performance Donut Chart (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0E1C33] rounded-[4px] p-5 shadow-xs border border-[#E5E5E5] dark:border-[#22365A] flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#181818] dark:text-white leading-tight">
                  Messaging Performance
                </h3>
                <p className="text-xs text-[#6B6B6B] dark:text-[#A0AEBD] mt-0.5">Total Outbound &amp; Inbound</p>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-white dark:bg-[#13243F] text-xs font-medium text-[#444444] dark:text-gray-200 shadow-2xs">
                <span>{timeFilter}</span>
                <CalendarIcon className="w-3 h-3 text-gray-400" />
              </div>
            </div>

            <div className="text-sm font-bold text-[#0B5C55] dark:text-[#5FD4C9] font-mono text-right -mt-1">
              {((metrics?.totalInboundMessages || 0) + (metrics?.totalOutboundMessages || 0)).toLocaleString()} Total
            </div>

            {/* Donut Chart and Legend */}
            <div className="grid grid-cols-12 gap-3 items-center mt-4">
              {/* Pie Visual aligned with WhatsApp Green & Viz Series */}
              <div className="col-span-6 flex justify-center">
                <div className="relative w-32 h-32">
                  {(() => {
                    const circ = 251.2;
                    const sum = totalSent + totalInbound + totalRead + totalReplied;
                    if (sum <= 0) {
                      return (
                        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            fill="none"
                            stroke="#E2E8F0"
                            strokeWidth="18"
                          />
                        </svg>
                      );
                    }
                    const sLen = (totalSent / sum) * circ;
                    const iLen = (totalInbound / sum) * circ;
                    const rLen = (totalRead / sum) * circ;
                    const repLen = (totalReplied / sum) * circ;
                    return (
                      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                        <circle cx="50" cy="50" r="40" fill="none" stroke="#008069" strokeWidth="18" strokeDasharray={`${sLen} ${circ}`} strokeDashoffset="0" />
                        <circle cx="50" cy="50" r="40" fill="none" stroke="#25D366" strokeWidth="18" strokeDasharray={`${iLen} ${circ}`} strokeDashoffset={-sLen} />
                        <circle cx="50" cy="50" r="40" fill="none" stroke="#CBD5E1" strokeWidth="18" strokeDasharray={`${rLen} ${circ}`} strokeDashoffset={-(sLen + iLen)} />
                        <circle cx="50" cy="50" r="40" fill="none" stroke="#818CF8" strokeWidth="18" strokeDasharray={`${repLen} ${circ}`} strokeDashoffset={-(sLen + iLen + rLen)} />
                      </svg>
                    );
                  })()}
                </div>
              </div>

              {/* Legend List */}
              <div className="col-span-6 space-y-1.5 text-xs">
                <div 
                  onClick={() => setActiveKpiModal("sent")}
                  className="flex items-center justify-between cursor-pointer p-1 -m-1 rounded-[4px] hover:bg-[#E7F7EF]/50 dark:hover:bg-[#13243F] transition-colors"
                  title="Click to view Sent Messages audit log"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#008069]" />
                    <span className="text-[#444444] dark:text-gray-300 font-medium hover:text-[#008069]">Sent</span>
                  </div>
                  <span className="font-semibold text-[#181818] dark:text-white font-mono">
                    {totalSent.toLocaleString()} ↗
                  </span>
                </div>

                <div 
                  onClick={() => setActiveKpiModal("delivered")}
                  className="flex items-center justify-between cursor-pointer p-1 -m-1 rounded-[4px] hover:bg-emerald-50/50 dark:hover:bg-[#13243F] transition-colors"
                  title="Click to view Delivery receipts & latency log"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#25D366]" />
                    <span className="text-[#444444] dark:text-gray-300 font-medium hover:text-[#008069]">Inbound</span>
                  </div>
                  <span className="font-semibold text-[#181818] dark:text-white font-mono">
                    {totalInbound.toLocaleString()} ↗
                  </span>
                </div>

                <div 
                  onClick={() => setActiveKpiModal("read")}
                  className="flex items-center justify-between cursor-pointer p-1 -m-1 rounded-[4px] hover:bg-slate-100/60 dark:hover:bg-[#13243F] transition-colors"
                  title="Click to view Read receipts & open analytics"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#CBD5E1]" />
                    <span className="text-[#444444] dark:text-gray-300 font-medium hover:text-[#008069]">Read</span>
                  </div>
                  <span className="font-semibold text-[#181818] dark:text-white font-mono">
                    {totalRead.toLocaleString()} ↗
                  </span>
                </div>

                <div 
                  onClick={() => setActiveKpiModal("replied")}
                  className="flex items-center justify-between pt-1 border-t border-[#E5E5E5] dark:border-[#22365A] cursor-pointer p-1 -m-1 rounded-[4px] hover:bg-indigo-50/50 dark:hover:bg-[#13243F] transition-colors"
                  title="Click to view Inbound Customer Replies"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#818CF8]" />
                    <span className="text-[#444444] dark:text-gray-300 font-medium hover:text-[#008069]">Replied</span>
                  </div>
                  <span className="font-semibold text-[#181818] dark:text-white font-mono">
                    {totalReplied.toLocaleString()} ↗
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E5E5E5] dark:border-[#22365A] flex justify-end">
            <Link
              href="/whatsapp/campaign"
              className="text-xs font-semibold text-[#008069] dark:text-[#00A884] hover:underline"
            >
              Analyze Conversion Funnel →
            </Link>
          </div>
        </div>

        {/* Card 3: Campaign Schedule & Timeline (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#0E1C33] rounded-[4px] p-5 shadow-xs border border-[#E5E5E5] dark:border-[#22365A] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-base font-bold text-[#181818] dark:text-white">
                Campaign Schedule
              </h3>
              <Link
                href="/whatsapp/campaign"
                className="text-xs font-medium text-[#444444] dark:text-gray-300 px-2 py-0.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] hover:bg-[#F3F3F3]"
              >
                View All
              </Link>
            </div>

            {/* Mini Calendar */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#444444] dark:text-gray-300 py-1">
                <button
                  type="button"
                  onClick={() => setCalendarDate(new Date(calYear, calMonth - 1, 1))}
                  className="p-0.5 hover:text-gray-700 dark:hover:text-white"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                </button>
                <span>{calMonthLabel}</span>
                <button
                  type="button"
                  onClick={() => setCalendarDate(new Date(calYear, calMonth + 1, 1))}
                  className="p-0.5 hover:text-gray-700 dark:hover:text-white"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                </button>
              </div>

              {/* Day headers */}
              <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-gray-400 mt-1">
                <span>MON</span>
                <span>TUE</span>
                <span>WED</span>
                <span>THU</span>
                <span>FRI</span>
                <span>SAT</span>
                <span>SUN</span>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-y-1 text-center text-xs mt-1">
                {[...Array(firstDayOffset)].map((_, i) => (
                  <span key={`empty-${i}`} className="py-0.5" />
                ))}

                {[...Array(daysInCalMonth)].map((_, i) => {
                  const day = i + 1;
                  const isScheduled = scheduledDates.includes(day);

                  return (
                    <div key={day} className="py-0.5 flex justify-center">
                      <span
                        className={`w-5 h-5 flex items-center justify-center rounded-[2px] text-[10px] font-bold transition-all ${
                          isScheduled
                            ? "bg-[#008069] text-white shadow-2xs cursor-pointer"
                            : "text-[#444444] dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                        }`}
                      >
                        {day}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Timeline Section */}
            <div className="mt-4 border-t border-[#E5E5E5] dark:border-[#22365A] pt-2.5">
              <h4 className="text-xs font-bold text-[#181818] dark:text-white mb-2">
                Upcoming Queue
              </h4>
              {timelineItems.length === 0 ? (
                <p className="text-[11px] text-gray-400 py-2">No campaigns scheduled for {calMonthLabel}.</p>
              ) : (
                <div className="relative pl-5 space-y-2 max-h-32 overflow-y-auto pr-1">
                  <div className="absolute left-2 top-1.5 bottom-1.5 w-0.5 bg-[#008069]/30" />

                  {timelineItems.slice(0, 4).map((item, idx) => (
                    <div key={idx} className="relative flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="absolute -left-5 w-4 h-4 rounded-[2px] bg-[#008069] text-white font-bold text-[9px] flex items-center justify-center z-10">
                          {item.day}
                        </span>
                        <span className="truncate font-semibold text-[#181818] dark:text-gray-200">
                          {item.title}
                        </span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-mono shrink-0 ml-2">
                        {item.time}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Tabs with 4px Radius & WhatsApp Emerald Active Rule */}
      <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] p-5 shadow-xs border border-[#E5E5E5] dark:border-[#22365A]">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] dark:border-[#22365A] pb-2.5 mb-4">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setActiveBottomTab("chats")}
              className={`text-sm font-bold pb-2 relative transition-colors ${
                activeBottomTab === "chats"
                  ? "text-[#181818] dark:text-white"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <span>Chats Assigned</span>
              {activeBottomTab === "chats" && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#008069]" />
              )}
            </button>

            <button
              onClick={() => setActiveBottomTab("templates")}
              className={`text-sm font-bold pb-2 relative transition-colors ${
                activeBottomTab === "templates"
                  ? "text-[#181818] dark:text-white"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <span>Top 10 Templates Shared</span>
              {activeBottomTab === "templates" && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#008069]" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-white dark:bg-[#13243F] text-xs text-[#444444] dark:text-gray-300">
              <span>{timeFilter}</span>
              <CalendarIcon className="w-3 h-3 text-gray-400" />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-white dark:bg-[#13243F] text-xs text-[#444444] dark:text-gray-300"
            >
              <option value="ALL">All Categories</option>
              <option value="MARKETING">Marketing</option>
              <option value="UTILITY">Utility</option>
              <option value="AUTHENTICATION">Authentication</option>
            </select>
          </div>
        </div>

        {activeBottomTab === "chats" ? (
          assignedAgents.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-400">
              No chats assigned to agents yet. Open Inbox to assign conversations.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {assignedAgents.map((agent) => (
                <div
                  key={agent.userId}
                  className="p-3.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/40 flex flex-col justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-[4px] bg-[#E7F7EF] text-[#008069] font-bold text-xs flex items-center justify-center">
                      {agent.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-xs text-[#181818] dark:text-white truncate">
                        {agent.name}
                      </h4>
                      <span className="text-[11px] text-gray-400">{agent.role}</span>
                    </div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-[#E5E5E5] dark:border-[#22365A] flex items-center justify-between text-xs">
                    <span className="text-[#6B6B6B] font-medium">Assigned Chats</span>
                    <span className="font-bold text-[#008069] font-mono">{agent.assignedCount}</span>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-2">
            {filteredTemplates.length === 0 ? (
              <p className="text-xs text-gray-500 p-3 text-center">No templates available.</p>
            ) : (
              filteredTemplates.slice(0, 10).map((tpl, i) => (
              <div
                key={tpl.id}
                className="p-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/40 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-[2px] bg-[#E7F7EF] text-[#008069] font-bold flex items-center justify-center text-[10px]">
                    {i + 1}
                  </span>
                  <div>
                    <span className="font-semibold text-[#181818] dark:text-white">{tpl.name}</span>
                    <span className="ml-2 text-[10px] px-1.5 py-0.2 rounded-[2px] bg-pink-50 text-pink-700 font-semibold border border-pink-200">
                      {tpl.category}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-5">
                  <span className="text-gray-500 font-mono">{tpl.language}</span>
                  <span className="text-[#008069] font-bold font-mono">{tpl.status}</span>
                </div>
              </div>
            )))}
          </div>
        )}
      </div>

      {/* Embedded Meta Onboarding Modal */}
      <MetaOnboardingModal
        isOpen={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
        onSuccess={() => setOnboardingOpen(false)}
      />

      {/* KPI Detail Drill-down Modals */}
      {activeKpiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(29,45,62,0.45)] dark:bg-black/70 backdrop-blur-2xs p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#0E1C33] rounded-[4px] shadow-2xl border border-[#E5E5E5] dark:border-[#22365A] max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-[#E5E5E5] dark:border-[#22365A] flex items-center justify-between shrink-0 bg-[#F3F3F3]/40 dark:bg-[#13243F]/50">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-[4px] bg-[#E7F7EF] dark:bg-[#008069]/20 text-[#008069] flex items-center justify-center">
                  {activeKpiModal === "tier" ? (
                    <Activity className="w-4 h-4" />
                  ) : activeKpiModal === "quality" ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <MessageSquare className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#181818] dark:text-white">
                    {activeKpiModal === "sent" && "Sent Messages Audit Log"}
                    {activeKpiModal === "delivered" && "Delivered Messages & Network Latency"}
                    {activeKpiModal === "read" && "Read Receipts & Open Analytics"}
                    {activeKpiModal === "replied" && "Inbound Customer Replies & Active Sessions"}
                    {activeKpiModal === "tier" && "Meta Daily Messaging Tier & Quota Status"}
                    {activeKpiModal === "quality" && "WhatsApp Business Phone Health & Quality"}
                  </h3>
                  <p className="text-[11px] text-[#6B6B6B] dark:text-[#A0AEBD]">
                    {activeKpiModal === "sent" && `Breakdown of ${totalSent.toLocaleString()} outbound messages dispatched via Meta Cloud API`}
                    {activeKpiModal === "delivered" && `${totalDelivered.toLocaleString()} delivered messages across ${totalSent.toLocaleString()} outbound`}
                    {activeKpiModal === "read" && `${totalRead.toLocaleString()} read receipts recorded`}
                    {activeKpiModal === "replied" && `${totalReplied.toLocaleString()} inbound customer replies received`}
                    {activeKpiModal === "tier" && "Rolling 24-hour limit status and automated tier upgrade progress"}
                    {activeKpiModal === "quality" && "Live health metrics, compliance rating and verified business credentials"}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setActiveKpiModal(null)}
                className="w-7 h-7 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] text-gray-500 hover:text-gray-800 dark:hover:text-white flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {/* Modals 1-4: Sent / Delivered / Read / Replied Tables */}
              {(activeKpiModal === "sent" ||
                activeKpiModal === "delivered" ||
                activeKpiModal === "read" ||
                activeKpiModal === "replied") && (
                <div>
                  {/* Summary Metric Strip */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="p-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/40">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">Total Count</span>
                      <span className="text-base font-bold text-[#008069] font-mono">
                        {activeKpiModal === "sent" && `${totalSent.toLocaleString()} messages`}
                        {activeKpiModal === "delivered" && `${totalDelivered.toLocaleString()} delivered`}
                        {activeKpiModal === "read" && `${totalRead.toLocaleString()} read`}
                        {activeKpiModal === "replied" && `${totalReplied.toLocaleString()} replies`}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/40">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">Open Windows</span>
                      <span className="text-base font-bold text-[#181818] dark:text-white font-mono">
                        {(metrics?.serviceWindowsOpen || 0).toLocaleString()} Active
                      </span>
                    </div>

                    <div className="p-2.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/40">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">Efficiency Rate</span>
                      <span className="text-base font-bold text-[#1F6E3B] dark:text-[#A4E7BD] font-mono">
                        {totalSent > 0
                          ? activeKpiModal === "sent"
                            ? "100% Tracked"
                            : activeKpiModal === "delivered"
                            ? `${Math.round((totalDelivered / totalSent) * 100)}% Rate`
                            : activeKpiModal === "read"
                            ? `${Math.round((totalRead / totalSent) * 100)}% Rate`
                            : `${Math.round((totalReplied / Math.max(1, totalMessages)) * 100)}% Share`
                          : "0%"}
                      </span>
                    </div>
                  </div>

                  {/* Table */}
                  <div className="rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F3F3F3] dark:bg-[#13243F] border-b border-[#E5E5E5] dark:border-[#22365A] text-[#444444] dark:text-[#ACB9C8] font-semibold h-8">
                          <th className="py-2 px-3">Recipient / Name</th>
                          <th className="py-2 px-3">
                            {activeKpiModal === "replied" ? "Inbound Message" : "Template / Type"}
                          </th>
                          <th className="py-2 px-3">
                            {activeKpiModal === "sent" && "Category"}
                            {activeKpiModal === "delivered" && "Latency"}
                            {activeKpiModal === "read" && "Read Gap"}
                            {activeKpiModal === "replied" && "Assigned Agent"}
                          </th>
                          <th className="py-2 px-3">Timestamp</th>
                          <th className="py-2 px-3 text-right">Status / Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5] dark:divide-[#22365A]">
                        {campaigns.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 px-3 text-center text-xs text-gray-400">
                              No {activeKpiModal} records recorded yet.
                            </td>
                          </tr>
                        ) : (
                          campaigns.slice(0, 10).map((camp) => (
                            <tr key={camp.id} className="hover:bg-[#F3F3F3]/50 dark:hover:bg-[#13243F]/30 h-8">
                              <td className="py-2 px-3 font-semibold text-[#181818] dark:text-white">
                                {camp.name}
                              </td>
                              <td className="py-2 px-3 font-mono text-gray-700 dark:text-gray-300">
                                {camp.template?.name || "—"}
                              </td>
                              <td className="py-2 px-3">
                                <span className="px-1.5 py-0.5 rounded-[2px] text-[10px] font-semibold bg-[#E7F7EF] text-[#008069] border border-[#A7F3D0]">
                                  {camp.template?.category || "CAMPAIGN"}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-gray-500 font-mono">
                                {camp.createdAt ? new Date(camp.createdAt).toLocaleString() : "—"}
                              </td>
                              <td className="py-2 px-3 text-right font-semibold text-[#008069] font-mono">
                                {camp.status}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Modal 5: Tier Quota Details */}
              {activeKpiModal === "tier" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/40 dark:bg-[#13243F]/30">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">Current Tier</span>
                      <span className="text-sm font-bold text-[#008069] mt-0.5 block">{metrics?.messagingLimitTier || "TIER_1K"}</span>
                    </div>

                    <div className="p-3 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/40 dark:bg-[#13243F]/30">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">Daily Limit</span>
                      <span className="text-sm font-bold text-gray-800 dark:text-gray-100 font-mono mt-0.5 block">{dailyLimit.toLocaleString()} / day</span>
                    </div>

                    <div className="p-3 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/40 dark:bg-[#13243F]/30">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">Consumed</span>
                      <span className="text-sm font-bold text-[#008069] font-mono mt-0.5 block">{consumedToday.toLocaleString()} msgs</span>
                    </div>

                    <div className="p-3 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/40 dark:bg-[#13243F]/30">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">Remaining</span>
                      <span className="text-sm font-bold text-gray-800 dark:text-gray-100 font-mono mt-0.5 block">{availableToday.toLocaleString()} msgs</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-white dark:bg-[#071A3B] space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-gray-700 dark:text-gray-200">Daily Quota Utilization</span>
                      <span className="text-[#008069] font-mono">{consumedPct}% Consumed</span>
                    </div>
                    <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full bg-[#008069] rounded-full" style={{ width: `${Math.max(2, consumedPct)}%` }} />
                    </div>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Limits are calculated on a rolling 24-hour window per unique user recipient. Outbound business-initiated template messages count against your tier limit.
                    </p>
                  </div>

                  <div className="p-4 rounded-[4px] border border-[#A7F3D0] dark:border-emerald-900/60 bg-[#E7F7EF]/50 dark:bg-emerald-950/20 text-xs text-[#0F5132] dark:text-emerald-200 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#008069]" />
                      <span>Automated Upgrade to Meta Tier 2 (Unlimited Messages / day)</span>
                    </div>
                    <p className="text-[11px]">
                      Your account automatically ascends to Tier 2 when you send 200,000+ messages across any consecutive 7-day period while maintaining a <strong>HIGH Quality Rating</strong>. No manual submission required.
                    </p>
                  </div>
                </div>
              )}

              {/* Modal 6: WABA Quality & Health Details */}
              {activeKpiModal === "quality" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/40 space-y-1">
                      <span className="text-[10px] uppercase font-semibold text-gray-400">Phone Number</span>
                      <div className="text-sm font-bold text-gray-800 dark:text-gray-100 font-mono">{primaryPhone}</div>
                      <span className="text-[11px] text-[#008069] font-medium flex items-center gap-1">
                        <Check className="w-3 h-3" /> {primaryPhoneObj ? `Status: ${primaryPhoneObj.status}` : "Connect a WABA phone number"}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-[4px] border border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/40 space-y-1">
                      <span className="text-[10px] uppercase font-semibold text-gray-400">Quality Rating</span>
                      <div className="text-sm font-bold text-[#1F6E3B] dark:text-[#A4E7BD] flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#008069]" />
                        <span>{primaryPhoneObj?.qualityRating || "GREEN"}</span>
                      </div>
                      <span className="text-[11px] text-gray-500">Live Meta Cloud API quality rating</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-[#E5E5E5] dark:border-[#22365A] bg-[#F3F3F3]/50 dark:bg-[#13243F]/50 flex justify-end shrink-0">
              <button
                onClick={() => setActiveKpiModal(null)}
                className="h-8 px-4 rounded-[4px] bg-[#008069] hover:bg-[#075E54] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
