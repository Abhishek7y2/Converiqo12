"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { apiClient } from "@/services/api/api-client";
import { crmOperationsService } from "@/services/crmOperationsService";
import { voiceAgentService } from "@/services/voiceAgentService";
import { DashboardInsightTab } from "./PerformanceOverview";

interface TrendsAnalyticsChartProps {
  activeTab: DashboardInsightTab;
  currentMonth?: string;
  onMonthChange?: (delta: number) => void;
}

export default function TrendsAnalyticsChart({
  activeTab,
  currentMonth = "October",
  onMonthChange,
}: TrendsAnalyticsChartProps) {
  const [metricOption, setMetricOption] = useState<string>("default");
  const [frequency, setFrequency] = useState<string>("Daily");
  const [showFreqDropdown, setShowFreqDropdown] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<{
    day: string;
    value: number;
    x: number;
    y: number;
  } | null>(null);

  const [monthIndex, setMonthIndex] = useState(() => new Date().getMonth());
  const [leads, setLeads] = useState<any[]>([]);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadTrends = async () => {
      try {
        const [leadsRes, fuRes, sessRes] = await Promise.allSettled([
          apiClient.get("/api/v1/leads", { params: { limit: 100 } }),
          crmOperationsService.getFollowUps({ limit: 100 }),
          voiceAgentService.getSessions(),
        ]);
        if (!mounted) return;
        if (leadsRes.status === "fulfilled") {
          const raw = leadsRes.value.data;
          setLeads(
            Array.isArray(raw)
              ? raw
              : Array.isArray(raw?.items)
              ? raw.items
              : Array.isArray(raw?.data)
              ? raw.data
              : []
          );
        }
        if (fuRes.status === "fulfilled") {
          setFollowUps(Array.isArray(fuRes.value) ? fuRes.value : []);
        }
        if (sessRes.status === "fulfilled") {
          const sv: any = sessRes.value;
          setSessions(Array.isArray(sv) ? sv : Array.isArray(sv?.data) ? sv.data : []);
        }
      } catch {
        // Keep empty arrays on error
      }
    };
    void loadTrends();
    return () => {
      mounted = false;
    };
  }, []);
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  // Dynamic Heading & Metrics
  const title =
    activeTab === "followup"
      ? "Trends - Follow-Up Insights"
      : activeTab === "calls"
      ? "Trends - Call Insights"
      : "Trends - Lead Insights";

  const metricLabel =
    activeTab === "followup"
      ? "Total"
      : activeTab === "calls"
      ? "Total Calls"
      : "Total Leads";

  const yAxisTitle =
    activeTab === "followup"
      ? "No. Of Total Follow-ups"
      : activeTab === "calls"
      ? "No. Of Total Calls"
      : "No. Of Total Leads";

  const currentYear = new Date().getFullYear();
  const numDays = new Date(currentYear, monthIndex + 1, 0).getDate();
  const days = Array.from({ length: numDays }, (_, i) =>
    String(i + 1).padStart(2, "0")
  );

  const { leadData, followUpData, callData } = useMemo(() => {
    const lArr = Array(numDays).fill(0);
    const fArr = Array(numDays).fill(0);
    const cArr = Array(numDays).fill(0);

    const bucketByDay = (items: any[], target: number[], getDate: (item: any) => any) => {
      items.forEach((item) => {
        const raw = getDate(item);
        if (!raw) return;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return;
        if (d.getMonth() === monthIndex) {
          const dayIdx = d.getDate() - 1;
          if (dayIdx >= 0 && dayIdx < numDays) {
            target[dayIdx] += 1;
          }
        }
      });
    };

    bucketByDay(leads, lArr, (l) => l.createdAt || l.created_at);
    bucketByDay(followUps, fArr, (f) => f.scheduledAt || f.createdAt);
    bucketByDay(sessions, cArr, (s) => s.time || s.createdAt);

    return { leadData: lArr, followUpData: fArr, callData: cArr };
  }, [leads, followUps, sessions, monthIndex, numDays]);

  const activeValues =
    activeTab === "followup"
      ? followUpData
      : activeTab === "calls"
      ? callData
      : leadData;

  const maxVal = Math.max(0, ...activeValues);
  const maxY = Math.max(5, Math.ceil(maxVal * 1.2));
  const yTicks = [
    maxY,
    Math.round(maxY * 0.66),
    Math.round(maxY * 0.33),
    0,
  ];

  const colors = [
    "#B388FF",
    "#9FA8DA",
    "#81C784",
    "#4FC3F7",
    "#C8E6C9",
    "#D1C4E9",
    "#9FA8DA",
    "#81C784",
    "#90CAF9",
    "#4FC3F7",
    "#C8E6C9",
    "#D1C4E9",
    "#AED581",
    "#5C6BC0",
    "#388E3C",
    "#CE93D8",
    "#7986CB",
    "#90CAF9",
    "#81C784",
    "#B388FF",
    "#4DD0E1",
    "#B39DDB",
    "#81C784",
    "#4FC3F7",
    "#C8E6C9",
    "#D1C4E9",
    "#AED581",
    "#5C6BC0",
    "#388E3C",
    "#CE93D8",
    "#7986CB",
  ];

  const handlePrevMonth = () => {
    setMonthIndex((prev) => (prev > 0 ? prev - 1 : 11));
    onMonthChange?.(-1);
  };

  const handleNextMonth = () => {
    setMonthIndex((prev) => (prev < 11 ? prev + 1 : 0));
    onMonthChange?.(1);
  };

  return (
    <div className="w-full bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#22365A] rounded-[6px] p-4 shadow-2xs space-y-4">
      {/* Header Row with Title and Quick Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-gray-800 pb-3">
        <h3 className="text-sm font-bold text-[#137BFF]">
          {title}
        </h3>

        {/* Quick Filters Group (Spotlight Target for Step 2 of Guided Tour) */}
        <div id="tour-quick-filters" className="flex items-center gap-2">
          {/* Metric Pill */}
          <button
            type="button"
            className="h-7 px-3 rounded-[4px] bg-[#EBF3FE] dark:bg-[#13243F] border border-blue-100 dark:border-blue-900/40 text-xs font-semibold text-[#137BFF] shadow-2xs hover:bg-blue-100 transition-colors"
          >
            {metricLabel}
          </button>

          {/* Frequency Dropdown: Daily ⌵ */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowFreqDropdown((p) => !p)}
              className="h-7 px-3 rounded-[4px] bg-[#EBF3FE] dark:bg-[#13243F] border border-blue-100 dark:border-blue-900/40 text-xs font-semibold text-gray-700 dark:text-gray-200 inline-flex items-center gap-1.5 shadow-2xs hover:bg-blue-100 transition-colors"
            >
              <span>{frequency}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
            </button>
            {showFreqDropdown && (
              <div className="absolute right-0 mt-1 w-28 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-700 rounded shadow-lg py-1 z-30 text-xs">
                {["Daily", "Weekly", "Monthly"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setFrequency(opt);
                      setShowFreqDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Chart Area */}
      <div className="relative select-none pt-4 pb-2">
        {/* Floating Tooltip matching Screenshot 3 */}
        {hoveredPoint && (
          <div
            style={{
              left: `${Math.min(Math.max(hoveredPoint.x - 40, 50), 800)}px`,
              top: `${Math.max(hoveredPoint.y - 35, 10)}px`,
            }}
            className="absolute z-30 pointer-events-none bg-white dark:bg-[#13243F] border border-gray-200 dark:border-gray-700 rounded shadow-md px-2.5 py-1 text-xs text-gray-800 dark:text-gray-100 font-semibold"
          >
            {hoveredPoint.day}/{String(monthIndex + 1).padStart(2, "0")}/{currentYear}: {hoveredPoint.value}
          </div>
        )}

        <div className="flex items-stretch h-64">
          {/* Y-Axis Label & Ticks */}
          <div className="flex flex-col justify-between items-end pr-3 text-[10px] text-gray-500 w-12 shrink-0">
            {yTicks.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>

          {/* Chart Canvas with Dashed Grid Lines & Bars */}
          <div className="relative flex-1 border-b border-l border-gray-300 dark:border-gray-700">
            {/* Dashed Horizontal & Vertical Grid Lines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
              {yTicks.map((_, i) => (
                <div
                  key={i}
                  className="border-b border-dashed border-gray-200 dark:border-gray-800 w-full"
                />
              ))}
            </div>

            {/* Empty State when no data */}
            {activeValues.every((v) => v === 0) && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="px-3 py-1 bg-white dark:bg-[#13243F] border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 rounded text-xs font-medium shadow-2xs">
                  No Data Found
                </span>
              </div>
            )}

            {/* Vertical Bars */}
            <div className="absolute inset-0 flex items-end justify-between px-1 sm:px-2">
              {days.map((day, idx) => {
                const val = activeValues[idx] || 0;
                const heightPercent = Math.min((val / maxY) * 100, 100);
                const barColor = colors[idx % colors.length];

                return (
                  <div
                    key={day}
                    onMouseEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const parentRect = e.currentTarget.parentElement?.getBoundingClientRect();
                      const x = rect.left - (parentRect?.left || 0);
                      const y = rect.top - (parentRect?.top || 0);
                      setHoveredPoint({ day, value: val, x, y });
                    }}
                    onMouseLeave={() => setHoveredPoint(null)}
                    className="flex flex-col items-center flex-1 h-full justify-end group cursor-pointer px-0.5"
                  >
                    {val > 0 && (
                      <div
                        style={{
                          height: `${heightPercent}%`,
                          backgroundColor: barColor,
                        }}
                        className="w-full max-w-[20px] rounded-t-[2px] transition-all duration-300 group-hover:brightness-110 shadow-2xs"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* X-Axis Dates */}
        <div className="pl-12 pt-1.5 flex items-center justify-between px-1 sm:px-2 text-[10px] text-gray-500 font-medium">
          {days.map((day) => (
            <span key={day} className="flex-1 text-center">
              {day}
            </span>
          ))}
        </div>
      </div>

      {/* Month Navigation Footer matching Screenshot 1, 2, 3 */}
      <div className="flex items-center justify-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-1 rounded text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">
          {monthNames[monthIndex]}
        </span>
        <button
          type="button"
          onClick={handleNextMonth}
          className="p-1 rounded text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
