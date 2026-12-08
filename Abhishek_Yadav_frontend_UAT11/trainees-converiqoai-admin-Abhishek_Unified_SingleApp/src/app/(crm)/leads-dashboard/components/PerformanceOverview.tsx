"use client";

import React, { useEffect, useMemo, useState } from "react";
import { apiClient } from "@/services/api/api-client";
import { crmOperationsService } from "@/services/crmOperationsService";
import { voiceAgentService } from "@/services/voiceAgentService";
import {
  FileText,
  ChevronDown,
  Users,
  UserPlus,
  CheckCircle2,
  Share2,
  Flag,
  RotateCw,
  UserCheck,
  ThumbsDown,
  Target,
  Hourglass,
  Calendar,
  Clock,
  RefreshCw,
  CalendarX,
  CalendarCheck,
  AlertCircle,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  Timer,
} from "lucide-react";

export type DashboardInsightTab = "leads" | "followup" | "calls";

interface PerformanceOverviewProps {
  activeTab: DashboardInsightTab;
  onTabChange: (tab: DashboardInsightTab) => void;
  entity: string;
  onEntityChange: (e: string) => void;
  timeframe: string;
  onTimeframeChange: (t: string) => void;
  selectedKpi?: string;
  onSelectKpi?: (key: string) => void;
}

export default function PerformanceOverview({
  activeTab,
  onTabChange,
  entity,
  onEntityChange,
  timeframe,
  onTimeframeChange,
  selectedKpi = "total",
  onSelectKpi,
}: PerformanceOverviewProps) {
  const [showEntityDropdown, setShowEntityDropdown] = useState(false);
  const [showTimeframeDropdown, setShowTimeframeDropdown] = useState(false);
  const [leads, setLeads] = useState<any[]>([]);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      try {
        const entityEndpoint =
          entity === "Contact"
            ? "/api/v1/contacts"
            : entity === "Account"
            ? "/api/v1/organizations"
            : "/api/v1/leads";

        const [leadsRes, fuRes, sessRes] = await Promise.allSettled([
          apiClient.get(entityEndpoint, { params: { limit: 100 } }),
          crmOperationsService.getFollowUps({ limit: 100 }),
          voiceAgentService.getSessions(),
        ]);

        if (!mounted) return;

        if (leadsRes.status === "fulfilled") {
          const raw = leadsRes.value.data;
          const items = Array.isArray(raw)
            ? raw
            : Array.isArray(raw?.items)
            ? raw.items
            : Array.isArray(raw?.data)
            ? raw.data
            : [];
          setLeads(items);
        }
        if (fuRes.status === "fulfilled") {
          setFollowUps(Array.isArray(fuRes.value) ? fuRes.value : []);
        }
        if (sessRes.status === "fulfilled") {
          const sv: any = sessRes.value;
          setSessions(Array.isArray(sv) ? sv : Array.isArray(sv?.data) ? sv.data : []);
        }
      } catch {
        // Ignore transient network errors; keep current state
      }
    };
    void loadData();
    return () => {
      mounted = false;
    };
  }, [entity]);

  const inTimeframe = (dateVal: any): boolean => {
    if (timeframe === "All Time" || !dateVal) return true;
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return true;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (timeframe === "Today") return d >= startOfToday;
    if (timeframe === "Yesterday") {
      const startOfYesterday = new Date(startOfToday);
      startOfYesterday.setDate(startOfYesterday.getDate() - 1);
      return d >= startOfYesterday && d < startOfToday;
    }
    if (timeframe === "Last 7 Days") {
      const d7 = new Date(startOfToday);
      d7.setDate(d7.getDate() - 7);
      return d >= d7;
    }
    if (timeframe === "Last 30 Days") {
      const d30 = new Date(startOfToday);
      d30.setDate(d30.getDate() - 30);
      return d >= d30;
    }
    if (timeframe === "This Month") {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    return true;
  };

  const stats = useMemo(() => {
    const filteredLeads = leads.filter((l) => inTimeframe(l.createdAt || l.created_at));
    const filteredFu = followUps.filter((f) => inTimeframe(f.scheduledAt || f.createdAt));
    const filteredCalls = sessions.filter((s) => inTimeframe(s.time || s.createdAt));

    const norm = (s: any) => String(s || "").trim().toUpperCase();
    const leadCount = (statuses: string[]) =>
      filteredLeads.filter((l) => statuses.includes(norm(l.status || l.stage))).length;

    const fuCount = (statuses: string[]) =>
      filteredFu.filter((f) => statuses.includes(norm(f.status))).length;

    const totalSec = filteredCalls.reduce(
      (acc, c) => acc + (Number(c.durationSeconds) || 0),
      0
    );
    const fmtDur = (sec: number) => {
      if (sec <= 0) return "0s";
      const m = Math.floor(sec / 60);
      const s = Math.round(sec % 60);
      return m > 0 ? `${m}m ${s}s` : `${s}s`;
    };
    const uniqueCallers = new Set(
      filteredCalls.map((c) => c.caller || c.phone || c.callSid).filter(Boolean)
    ).size;
    const connectedCalls = filteredCalls.filter(
      (c) =>
        ["COMPLETED", "CONNECTED", "IN_PROGRESS"].includes(norm(c.status)) ||
        (Number(c.durationSeconds) || 0) > 0
    ).length;
    const missedCalls = filteredCalls.filter((c) =>
      ["MISSED", "NO_ANSWER", "FAILED", "BUSY"].includes(norm(c.status))
    ).length;

    return {
      lead: {
        total: filteredLeads.length,
        fresh: leadCount(["NEW", "FRESH", "OPEN", "INCOMING"]),
        closed: leadCount(["CLOSED", "LOST", "CLOSED_LOST"]),
        referred: leadCount(["REFERRED", "REFERRAL"]),
        revived: leadCount(["REVIVED"]),
        re_enquired: leadCount(["RE_ENQUIRED", "REENQUIRED"]),
        converted: leadCount(["CONVERTED", "WON", "CLOSED_WON"]),
        irrelevant: leadCount(["IRRELEVANT", "JUNK", "SPAM"]),
        interested: leadCount(["INTERESTED", "QUALIFIED", "CONTACTED"]),
      },
      fu: {
        total: filteredFu.length,
        planned: fuCount(["PLANNED", "SCHEDULED"]),
        pending: fuCount(["PENDING", "OPEN"]),
        rescheduled: fuCount(["RESCHEDULED"]),
        cancelled: fuCount(["CANCELLED", "CANCELED"]),
        done: fuCount(["DONE", "COMPLETED"]),
        missed: fuCount(["MISSED", "OVERDUE"]),
      },
      call: {
        total: filteredCalls.length,
        unique: uniqueCallers,
        connected: connectedCalls,
        missed: missedCalls,
        talkTime: fmtDur(totalSec),
        duration: fmtDur(totalSec),
      },
    };
  }, [leads, followUps, sessions, timeframe]);

  // 1. Lead Insights Cards
  const leadCards = [
    {
      key: "total",
      label: "Total Leads",
      value: String(stats.lead.total),
      icon: (
        <svg className="w-8 h-8 text-[#0284C7]" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
        </svg>
      ),
      isPrimary: true,
    },
    {
      key: "fresh",
      label: "Fresh Leads",
      value: String(stats.lead.fresh),
      icon: <UserPlus className="w-7 h-7 text-[#16A34A]" />,
    },
    {
      key: "closed",
      label: "Closed Leads",
      value: String(stats.lead.closed),
      icon: <CheckCircle2 className="w-7 h-7 text-[#B45309]" />,
    },
    {
      key: "referred",
      label: "Referred Leads",
      value: String(stats.lead.referred),
      icon: <Share2 className="w-7 h-7 text-[#0D9488]" />,
    },
    {
      key: "revived",
      label: "Revived Leads",
      value: String(stats.lead.revived),
      icon: <Flag className="w-7 h-7 text-[#7C3AED]" />,
    },
    {
      key: "re_enquired",
      label: "Re-Enquired Leads",
      value: String(stats.lead.re_enquired),
      icon: <RotateCw className="w-7 h-7 text-[#DC2626]" />,
    },
    {
      key: "converted",
      label: "Converted Leads",
      value: String(stats.lead.converted),
      icon: <UserCheck className="w-7 h-7 text-[#65A30D]" />,
    },
    {
      key: "irrelevant",
      label: "Irrelevant Leads",
      value: String(stats.lead.irrelevant),
      icon: <ThumbsDown className="w-7 h-7 text-[#64748B]" />,
    },
    {
      key: "interested",
      label: "Interested Leads",
      value: String(stats.lead.interested),
      icon: <Target className="w-7 h-7 text-[#1D4ED8]" />,
    },
  ];

  // 2. Follow-Up Insights Cards
  const followUpCards = [
    {
      key: "fu_total",
      label: "Total",
      value: String(stats.fu.total),
      icon: <Hourglass className="w-7 h-7 text-[#0284C7]" />,
      isPrimary: true,
    },
    {
      key: "fu_planned",
      label: "Planned",
      value: String(stats.fu.planned),
      icon: <Calendar className="w-7 h-7 text-[#1D4ED8]" />,
    },
    {
      key: "fu_pending",
      label: "Pending",
      value: String(stats.fu.pending),
      icon: <Clock className="w-7 h-7 text-[#B45309]" />,
    },
    {
      key: "fu_rescheduled",
      label: "Rescheduled",
      value: String(stats.fu.rescheduled),
      icon: <RefreshCw className="w-7 h-7 text-[#7C3AED]" />,
    },
    {
      key: "fu_cancelled",
      label: "Cancelled",
      value: String(stats.fu.cancelled),
      icon: <CalendarX className="w-7 h-7 text-[#DC2626]" />,
    },
    {
      key: "fu_done",
      label: "Done",
      value: String(stats.fu.done),
      icon: <CalendarCheck className="w-7 h-7 text-[#16A34A]" />,
    },
    {
      key: "fu_missed",
      label: "Missed",
      value: String(stats.fu.missed),
      icon: <AlertCircle className="w-7 h-7 text-[#B45309]" />,
    },
  ];

  // 3. Call Insights Cards
  const callCards = [
    {
      key: "call_total",
      label: "Total Calls",
      value: String(stats.call.total),
      icon: <Phone className="w-7 h-7 text-[#0284C7] fill-[#0284C7]" />,
      isPrimary: true,
    },
    {
      key: "call_unique",
      label: "Unique Calls",
      value: String(stats.call.unique),
      icon: <PhoneCall className="w-7 h-7 text-[#0284C7]" />,
    },
    {
      key: "call_connected",
      label: "Connected Calls",
      value: String(stats.call.connected),
      icon: <PhoneIncoming className="w-7 h-7 text-[#16A34A]" />,
    },
    {
      key: "call_missed",
      label: "Missed Calls",
      value: String(stats.call.missed),
      icon: <PhoneMissed className="w-7 h-7 text-[#DC2626]" />,
    },
    {
      key: "call_talk_time",
      label: "Total Talk Time",
      value: stats.call.talkTime,
      icon: <Clock className="w-7 h-7 text-[#1D4ED8]" />,
    },
    {
      key: "call_duration",
      label: "Total Call Duration",
      value: stats.call.duration,
      icon: <Timer className="w-7 h-7 text-[#1D4ED8]" />,
    },
  ];

  const currentCards =
    activeTab === "followup"
      ? followUpCards
      : activeTab === "calls"
      ? callCards
      : leadCards;

  return (
    <div className="w-full bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] overflow-hidden shadow-2xs">
      {/* Top Header Row matching Screenshots 1, 2, 3 */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-[#137BFF] text-white flex items-center justify-center shadow-2xs">
            <FileText className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
            Performance Overview
          </h2>
        </div>

        {/* Right Selectors: Entity & Timeframe */}
        <div id="tour-quick-filters" className="flex items-center gap-2">
          {/* Entity Selector: Lead ⌵ */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowEntityDropdown((p) => !p);
                setShowTimeframeDropdown(false);
              }}
              className="h-7 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs text-gray-800 dark:text-gray-200 inline-flex items-center gap-1.5 shadow-2xs hover:bg-gray-50 font-medium"
            >
              <span>{entity}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showEntityDropdown && (
              <div className="absolute right-0 mt-1 w-32 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                {["Lead", "Contact", "Account"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      onEntityChange(item);
                      setShowEntityDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs"
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Timeframe Selector: Today ⌵ */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowTimeframeDropdown((p) => !p);
                setShowEntityDropdown(false);
              }}
              className="h-7 px-3 rounded-[4px] border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#13243F] text-xs text-gray-800 dark:text-gray-200 inline-flex items-center gap-1.5 shadow-2xs hover:bg-gray-50 font-medium"
            >
              <span>{timeframe}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
            {showTimeframeDropdown && (
              <div className="absolute right-0 mt-1 w-36 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                {["All Time", "Today", "Yesterday", "Last 7 Days", "Last 30 Days", "This Month"].map(
                  (tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        onTimeframeChange(tf);
                        setShowTimeframeDropdown(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs"
                    >
                      {tf}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3 Full-Width Insight Tabs */}
      <div className="grid grid-cols-3 border-b border-gray-200 dark:border-gray-800 text-xs">
        <button
          type="button"
          onClick={() => onTabChange("leads")}
          className={`py-2.5 font-bold transition-all ${
            activeTab === "leads"
              ? "bg-[#137BFF] text-white"
              : "bg-[#F8FAFD] dark:bg-[#13243F] text-[#137BFF] hover:bg-blue-50"
          }`}
        >
          Lead Insights
        </button>
        <button
          type="button"
          onClick={() => onTabChange("followup")}
          className={`py-2.5 font-bold transition-all border-l border-r border-gray-200 dark:border-gray-700 ${
            activeTab === "followup"
              ? "bg-[#137BFF] text-white"
              : "bg-[#F8FAFD] dark:bg-[#13243F] text-[#137BFF] hover:bg-blue-50"
          }`}
        >
          Follow-Up Insights
        </button>
        <button
          type="button"
          onClick={() => onTabChange("calls")}
          className={`py-2.5 font-bold transition-all ${
            activeTab === "calls"
              ? "bg-[#137BFF] text-white"
              : "bg-[#F8FAFD] dark:bg-[#13243F] text-[#137BFF] hover:bg-blue-50"
          }`}
        >
          Call Insights
        </button>
      </div>

      {/* KPI Cards Grid matching Screenshots 1, 2, 3 */}
      <div className="p-4">
        <div
          className={`grid gap-3 ${
            activeTab === "leads"
              ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
              : activeTab === "followup"
              ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
              : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          }`}
        >
          {currentCards.map((card) => {
            const isSelected = selectedKpi === card.key || card.isPrimary;
            return (
              <div
                key={card.key}
                onClick={() => onSelectKpi?.(card.key)}
                className={`bg-white dark:bg-[#0E1C33] border rounded-[6px] p-3 flex flex-col items-center justify-between text-center transition-all cursor-pointer min-h-[110px] ${
                  isSelected
                    ? "border-[#6894A8] bg-[#F8FAFD] dark:bg-[#13243F] shadow-sm ring-1 ring-[#6894A8]"
                    : "border-gray-200 dark:border-gray-800 hover:border-blue-300 shadow-2xs"
                }`}
              >
                <span className="text-[11px] font-medium text-gray-600 dark:text-gray-400">
                  {card.label}
                </span>
                <div className="my-1.5 flex items-center justify-center">
                  {card.icon}
                </div>
                <span className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  {card.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
