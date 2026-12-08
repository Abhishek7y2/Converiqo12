"use client";

import React, { useEffect, useMemo, useState } from "react";
import { PhoneCall, RefreshCw, Clock, CheckCircle2 } from "lucide-react";
import CrmSectionTabs from "@/components/crm/CrmSectionTabs";
import voiceAgentService from "@/services/voiceAgentService";

export default function CallInsightsPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCallInsights = async () => {
    setLoading(true);
    try {
      const res = await voiceAgentService.getSessions();
      setSessions(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCallInsights();
  }, []);

  const byAgent = useMemo(() => {
    const counts = new Map<string, { calls: number; durationSec: number }>();
    sessions.forEach((s) => {
      const key = String(s.agentName || "Voice Agent").trim();
      const cur = counts.get(key) || { calls: 0, durationSec: 0 };
      cur.calls += 1;
      cur.durationSec += Number(s.durationSeconds || 0);
      counts.set(key, cur);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1].calls - a[1].calls);
  }, [sessions]);

  const totalDurationSec = sessions.reduce((sum, s) => sum + (Number(s.durationSeconds) || 0), 0);
  const completedCount = sessions.filter((s) =>
    ["COMPLETED", "CONNECTED"].includes(String(s.status || "").toUpperCase())
  ).length;
  const maxCalls = Math.max(1, ...byAgent.map(([, v]) => v.calls));

  return (
    <div className="w-full text-[#1e293b] dark:text-gray-100 select-none space-y-4 pb-12">
      <CrmSectionTabs activeTab="reports" />

      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[6px] px-4 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold tracking-tight text-[#071A3B] dark:text-white">
            Call Insights
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 text-[#137BFF] font-medium border border-blue-200 dark:border-blue-900">
            Live Agent Analytics
          </span>
        </div>

        <button
          type="button"
          onClick={loadCallInsights}
          className="h-8 px-3 rounded-[4px] border border-[#e2e8f0] dark:border-[#22365A] bg-white dark:bg-[#13243F] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-gray-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <PhoneCall className="w-4 h-4 text-[#137BFF]" />
            <span>Total Calls</span>
          </div>
          <div className="text-2xl font-bold mt-2">{sessions.length}</div>
        </div>
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Completed Calls</span>
          </div>
          <div className="text-2xl font-bold mt-2">{completedCount}</div>
        </div>
        <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Clock className="w-4 h-4 text-purple-600" />
            <span>Total Duration</span>
          </div>
          <div className="text-2xl font-bold mt-2">
            {Math.floor(totalDurationSec / 60)}m {totalDurationSec % 60}s
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0E1C33] border border-[#e2e8f0] dark:border-[#22365A] rounded-[8px] p-5 shadow-2xs space-y-4">
        <h2 className="text-[15px] font-bold">Agent Call Performance Summary</h2>
        {loading ? (
          <div className="py-10 text-center text-xs text-gray-400">Loading live call insights...</div>
        ) : byAgent.length === 0 ? (
          <div className="py-10 text-center text-xs text-gray-400">No call sessions recorded yet.</div>
        ) : (
          <div className="space-y-3">
            {byAgent.map(([agent, stat]) => (
              <div key={agent} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{agent}</span>
                  <span className="font-mono font-bold">
                    {stat.calls} calls ({Math.floor(stat.durationSec / 60)}m {stat.durationSec % 60}s)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 dark:bg-[#13243F] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#137BFF] rounded-full transition-all"
                    style={{ width: `${Math.max(4, Math.round((stat.calls / maxCalls) * 100))}%` }}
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
