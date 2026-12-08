"use client";

import React, { useState } from "react";
import { useCrmRealtimeEvent } from "@/context/CrmRealtimeContext";
import MagloHeaderControls from "@/components/layout/MagloHeaderControls";
import PerformanceOverview, {
  DashboardInsightTab,
} from "./components/PerformanceOverview";
import ServiceBoardChart from "./components/ServiceBoardChart";
import TrendsAnalyticsChart from "./components/TrendsAnalyticsChart";

export default function LeadsDashboardPage() {
  const [activeTab, setActiveTab] = useState<DashboardInsightTab>("leads");
  const [entity, setEntity] = useState("Lead");
  const [timeframe, setTimeframe] = useState("All Time");
  const [selectedKpi, setSelectedKpi] = useState("total");
  const [liveSyncVersion, setLiveSyncVersion] = useState(0);

  useCrmRealtimeEvent(
    [
      "crm.dashboard.metrics_updated",
      "crm.lead.created",
      "crm.lead.updated",
      "crm.deal.updated",
      "crm.followup.scheduled",
      "crm.followup.updated",
      "crm.task.created",
      "crm.task.updated",
      "crm.order.created",
      "crm.invoice.created",
    ],
    () => {
      setLiveSyncVersion((v) => v + 1);
    }
  );

  const handleTabChange = (newTab: DashboardInsightTab) => {
    setActiveTab(newTab);
    setSelectedKpi(
      newTab === "leads"
        ? "total"
        : newTab === "followup"
        ? "fu_total"
        : "call_total"
    );
  };

  return (
    <div className="w-full min-w-0 space-y-4 pb-12 animate-in fade-in select-none">
      {/* Dashboard Top Title Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 pb-1">
        <div>
          <h1 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <span>Executive Performance Dashboard</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800">
              Live Metrics
            </span>
          </h1>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            Real-time analytics across lead conversions, team follow-ups, and service boards
          </p>
        </div>
      </div>

      {/* 2. Top Row: Performance Overview (Left ~70%) and Service Board Analytics (Right ~30%) */}
      <div key={liveSyncVersion} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column: Performance Overview & KPI Cards */}
        <div id="tour-lead-insights" className="lg:col-span-8">
          <PerformanceOverview
            activeTab={activeTab}
            onTabChange={handleTabChange}
            entity={entity}
            onEntityChange={setEntity}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            selectedKpi={selectedKpi}
            onSelectKpi={setSelectedKpi}
          />
        </div>

        {/* Right Column: Number of Users per Service Board */}
        <div id="tour-service-boards" className="lg:col-span-4">
          <ServiceBoardChart />
        </div>
      </div>

      {/* 3. Bottom Row: Trends Analytics Section (Full Width) */}
      <div className="w-full">
        <TrendsAnalyticsChart activeTab={activeTab} />
      </div>

      {/* Footer matching Screenshot */}
      <div className="pt-6 text-center text-xs text-gray-400">
        © 2026{" "}
        <span className="text-[#137BFF] font-medium">
          Converiqo. Powered by ORBIT Enterprise Technologies.
        </span>{" "}
        All Rights Reserved
      </div>
    </div>
  );
}
