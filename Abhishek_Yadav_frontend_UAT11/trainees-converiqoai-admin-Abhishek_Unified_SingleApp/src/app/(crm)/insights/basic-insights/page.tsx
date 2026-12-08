"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BarChart2, RefreshCw, TrendingUp, Users } from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import { apiClient } from "@/services/api/api-client";

export default function BasicInsightsPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [trendsMode, setTrendsMode] = useState<"Source" | "Status">("Source");

  const loadInsights = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/api/v1/leads", { params: { limit: 100 } });
      const raw = res.data;
      const items = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.items)
        ? raw.items
        : Array.isArray(raw?.data)
        ? raw.data
        : [];
      setLeads(items);
    } catch {
      setLeads([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInsights();
  }, []);

  const bySource = useMemo(() => {
    const counts = new Map<string, number>();
    leads.forEach((l) => {
      const key = String(l.source || "Direct").trim() || "Direct";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [leads]);

  const byStatus = useMemo(() => {
    const counts = new Map<string, number>();
    leads.forEach((l) => {
      const key = String(l.status || "NEW").trim() || "NEW";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [leads]);

  const activeSeries = trendsMode === "Source" ? bySource : byStatus;
  const maxCount = Math.max(1, ...activeSeries.map(([, v]) => v));

  return (
    <div className="w-full text-[#1e293b] dark:text-gray-100 select-none space-y-4 pb-12">
      <CrmSectionTabs activeTab="reports" />

      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[6px] px-4 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold tracking-tight text-[#071A3B] dark:text-white">
            Lead Insights
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#137BFF] font-medium border border-blue-200 dark:border-blue-900">
            Live Backend Telemetry
          </span>
        </div>

        <button
          type="button"
          onClick={loadInsights}
          className="h-8 px-3 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-white dark:bg-[#13243F] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Users className="w-4 h-4 text-[#137BFF]" />
            <span>Total Leads</span>
          </div>
          <div className="text-2xl font-bold mt-2">{leads.length}</div>
        </div>
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <span>Lead Sources</span>
          </div>
          <div className="text-2xl font-bold mt-2">{bySource.length}</div>
        </div>
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <BarChart2 className="w-4 h-4 text-purple-600" />
            <span>Active Statuses</span>
          </div>
          <div className="text-2xl font-bold mt-2">{byStatus.length}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-bold">Leads Breakdown ({trendsMode})</h2>
          <div className="flex items-center gap-1.5 text-xs">
            {(["Source", "Status"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTrendsMode(m)}
                className={`px-3 py-1 rounded-[4px] font-semibold border cursor-pointer ${
                  trendsMode === m
                    ? "bg-[#137BFF] text-white border-[#137BFF]"
                    : "bg-white dark:bg-[#13243F] text-gray-600 dark:text-gray-300 border-[#e2e8f0] dark:border-[#22365A]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-gray-400">Loading live lead insights...</div>
        ) : activeSeries.length === 0 ? (
          <div className="py-10 text-center text-xs text-gray-400">No leads found in database yet.</div>
        ) : (
          <div className="space-y-3">
            {activeSeries.map(([label, count]) => (
              <div key={label} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{label}</span>
                  <span className="font-mono font-bold">{count}</span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 dark:bg-[#13243F] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#137BFF] rounded-full transition-all"
                    style={{ width: `${Math.max(4, Math.round((count / maxCount) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
