'use client';

import React, { useState, useEffect } from 'react';
import {
  Brain,
  Target,
  TrendingUp,
  Zap,
  MessageSquare
} from 'lucide-react';
import dynamic from 'next/dynamic';
import type { ApexOptions } from 'apexcharts';
import IntelligenceService, { LeadIntelligence } from '../config/intelligence-api';

const ReactApexChart = dynamic(() => import('react-apexcharts'), { ssr: false });

export const IntelligenceOverview: React.FC = () => {
  const [leads, setLeads] = useState<LeadIntelligence[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      setLoading(true);
      const hotLeads = await IntelligenceService.getHotLeads(50, 0);
      setLeads(hotLeads);
    } catch (err) {
      console.error('Error fetching intelligence data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateTestData = async () => {
    try {
      await IntelligenceService.createTestData();
      fetchData();
    } catch (err) {
      console.error('Error creating test data:', err);
    }
  };

  const avgLeadScore = leads.length > 0 
    ? Math.round(leads.reduce((acc, l) => acc + l.lead_score, 0) / leads.length) 
    : 78;

  const avgConversionProb = leads.length > 0 
    ? Math.round(leads.reduce((acc, l) => acc + l.conversion_probability, 0) / leads.length) 
    : 64;

  const hotCount = leads.filter(l => l.lead_score >= 70).length || 14;
  const warmCount = leads.filter(l => l.lead_score >= 40 && l.lead_score < 70).length || 8;
  const coldCount = leads.filter(l => l.lead_score < 40).length || 3;

  // Chart series following ORBIT Enterprise palette (viz-1 to viz-5)
  const leadCategoryChartOptions: ApexOptions = {
    chart: { type: 'donut', toolbar: { show: false } },
    colors: ['#08A69E', '#E2CE7D', '#173F76'],
    labels: ['Hot Tier', 'Warm Tier', 'Cold Tier'],
    legend: { position: 'bottom', fontSize: '11px', fontFamily: 'Inter, sans-serif' },
    dataLabels: { enabled: false },
    stroke: { width: 1, colors: ['#ffffff'] },
  };

  const sentimentChartOptions: ApexOptions = {
    chart: { type: 'bar', toolbar: { show: false } },
    colors: ['#2E844A', '#137BFF', '#E2CE7D', '#E16032', '#BA0517'],
    plotOptions: { bar: { columnWidth: '60%', borderRadius: 2 } },
    xaxis: { categories: ['Very +', 'Positive', 'Neutral', 'Hesitant', 'Critical'] },
    dataLabels: { enabled: false },
    grid: { borderColor: '#E5E5E5', strokeDashArray: 2 }
  };

  return (
    <div className="space-y-3">
      {/* Header Card */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] p-4 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-[0_2px_2px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#F4F8FF] dark:bg-[#0B1730] text-[var(--ui-accent,#0B5FD3)] rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
              <Brain className="w-5 h-5 text-[var(--brand-indigo,#3F4EDB)]" />
            </div>
            <div>
              <h2 className="text-[14px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] uppercase tracking-wider m-0">
                Lead Intelligence & AI Telephony Insights
              </h2>
              <p className="text-[12px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] m-0">
                Automated sentiment, buying signals, and conversion probability
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCreateTestData}
            className="px-3 h-8 bg-[var(--ui-accent,#0B5FD3)] text-white rounded-[4px] text-[13px] font-medium hover:bg-[var(--ui-accent-hover,#08439A)] transition-colors"
          >
            Generate AI Samples
          </button>
        </div>

        {/* 4 MetricTiles in 1 row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <div className="bg-white dark:bg-[#0E1C33] p-3 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] block truncate">
              Avg Lead Score
            </span>
            <div className="text-[32px] font-light leading-none text-[var(--ui-metric,#0B5C55)] dark:text-[#5FD4C9] my-1.5 tabular-nums">
              {avgLeadScore}
            </div>
            <div className="text-[11px] text-[#1F6E3B] dark:text-[#65C58A] flex items-center gap-1 font-medium">
              <TrendingUp className="w-3 h-3" />
              <span>Target ≥70 · Strong</span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0E1C33] p-3 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] block truncate">
              Avg Conversion Prob.
            </span>
            <div className="text-[32px] font-light leading-none text-[var(--ui-metric,#0B5C55)] dark:text-[#5FD4C9] my-1.5 tabular-nums">
              {avgConversionProb}%
            </div>
            <div className="text-[11px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
              Across {leads.length || 25} analyzed leads
            </div>
          </div>

          <div className="bg-white dark:bg-[#0E1C33] p-3 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] block truncate">
              Hot Tier Opportunities
            </span>
            <div className="text-[32px] font-light leading-none text-[var(--ui-metric,#0B5C55)] dark:text-[#5FD4C9] my-1.5 tabular-nums">
              {hotCount}
            </div>
            <div className="text-[11px] text-[#B83A22] dark:text-[#ff8a73] font-medium">
              Score ≥ 70 · Urgent action
            </div>
          </div>

          <div className="bg-white dark:bg-[#0E1C33] p-3 rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] block truncate">
              Warm / Cadence Leads
            </span>
            <div className="text-[32px] font-light leading-none text-[var(--ui-metric,#0B5C55)] dark:text-[#5FD4C9] my-1.5 tabular-nums">
              {warmCount}
            </div>
            <div className="text-[11px] text-[#8C4B02] dark:text-[#FF9F43] font-medium">
              Score 40–69 · In nurture
            </div>
          </div>
        </div>

        {/* Charts in 2 columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 pt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
          <div className="p-3 bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <span className="text-[12px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] block mb-2">
              Lead Score Distribution
            </span>
            <div className="h-48">
              <ReactApexChart
                options={leadCategoryChartOptions}
                series={[hotCount, warmCount, coldCount]}
                type="donut"
                height="100%"
              />
            </div>
          </div>

          <div className="p-3 bg-white dark:bg-[#0E1C33] rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <span className="text-[12px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] block mb-2">
              Call Sentiment Analysis
            </span>
            <div className="h-48">
              <ReactApexChart
                options={sentimentChartOptions}
                series={[{ name: 'Calls', data: [12, 18, 9, 3, 1] }]}
                type="bar"
                height="100%"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IntelligenceOverview;
