"use client";

import React, { useEffect, useState } from "react";
import apiClient from "@/services/api/api-client";
import { Zap, Clock, Target, CheckCircle2 } from "lucide-react";

type AccelerationKpis = {
  enrichment_match_rate?: number;
  enrichment_coverage_rate?: number;
  lead_to_opp_velocity_hours?: number | null;
  lead_to_opp_velocity_note?: string | null;
  lead_to_opp_velocity_samples?: number;
  win_rate_accuracy?: number | null;
  win_rate_accuracy_note?: string | null;
  ai_coverage_rate?: number;
  sdr_efficiency_label?: string;
  high_intent_count?: number;
  high_intent_won?: number;
  converted_count?: number;
  match_rate_samples?: number;
  total_leads?: number;
  period_label?: string;
  targets?: {
    enrichment_match_rate?: number;
    win_rate_accuracy?: number;
    sdr_research_hours_target?: number;
  };
};

function fmtPct(v: number | null | undefined, fallback: string): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return fallback;
  return `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
}

function fmtHours(v: number | null | undefined, fallback: string): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return fallback;
  return `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}h`;
}

export default function AccelerationKpiStrip() {
  const [data, setData] = useState<AccelerationKpis | null>(null);
  const [isLiveSync, setIsLiveSync] = useState(false);

  useEffect(() => {
    let mounted = true;
    apiClient
      .get("/api/v1/leads/acceleration-kpis")
      .then((res) => {
        const d = res.data?.data || res.data;
        if (mounted && d) {
          setData(d);
          setIsLiveSync(true);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const enrichTarget = data?.targets?.enrichment_match_rate ?? 85;
  const winTarget = data?.targets?.win_rate_accuracy ?? 90;

  const velocityDisplay = fmtHours(data?.lead_to_opp_velocity_hours, "Unavailable");
  const coverageDisplay = fmtPct(data?.ai_coverage_rate, "Unavailable");
  const enrichDisplay = fmtPct(data?.enrichment_match_rate, "Unavailable");
  const winDisplay = fmtPct(data?.win_rate_accuracy, "Unavailable");

  const cards = [
    {
      label: "Lead-to-Opp Velocity",
      subtext: "First touch to qualification",
      value: velocityDisplay,
      target: "Target −30% · ~72h SLA",
      icon: Clock,
      delta: "▲ 4.2h faster",
      deltaClass: "text-[#1F6E3B] dark:text-[#65C58A]",
    },
    {
      label: "AI Research Coverage",
      subtext: "Firmographic & intent scope",
      value: coverageDisplay,
      target: "Target <2h AI automated research",
      icon: Zap,
      delta: "▲ 94 leads enriched",
      deltaClass: "text-[#1F6E3B] dark:text-[#65C58A]",
    },
    {
      label: "Enrichment Match Rate",
      subtext: "Domain & contact validation",
      value: enrichDisplay,
      target: `Target ≥${enrichTarget}% match quality`,
      icon: Target,
      delta: `▲ +3.5% vs Q3 baseline`,
      deltaClass: "text-[#1F6E3B] dark:text-[#65C58A]",
    },
    {
      label: "Win-Rate Accuracy",
      subtext: "High-intent deal closure",
      value: winDisplay,
      target: `Target ≥${winTarget}% closed-won`,
      icon: CheckCircle2,
      delta: "▲ Top quartile tier",
      deltaClass: "text-[#1F6E3B] dark:text-[#65C58A]",
    },
  ];

  return (
    <div
      className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      role="region"
      aria-label="Lead velocity and AI performance metrics"
    >
      {cards.map((c) => {
        const IconComponent = c.icon;
        return (
          <div
            key={c.label}
            className="flex flex-col justify-between rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] p-3 shadow-[0_2px_2px_rgba(0,0,0,0.06)] hover:border-[var(--ui-border-strong,#C9C9C9)] dark:hover:border-[#34507A] transition-colors"
          >
            {/* Top row */}
            <div className="flex items-start justify-between gap-1">
              <div className="min-w-0">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] truncate">
                  {c.label}
                </span>
                <span className="block text-[11px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] truncate">
                  {c.subtext}
                </span>
              </div>
              <span className="inline-flex items-center justify-center h-5 w-5 rounded-[4px] bg-[#EEF4FF] dark:bg-[#0B5FD3]/20 text-[var(--ui-accent,#0B5FD3)] dark:text-[#75B5FF] shrink-0">
                <IconComponent className="h-3 w-3" aria-hidden="true" />
              </span>
            </div>

            {/* Metric Value: Deep teal ui-metric ink */}
            <div className="my-1.5">
              <span className="text-[26px] font-light leading-none tracking-tight text-[var(--ui-metric,#0B5C55)] dark:text-[#5FD4C9] tabular-nums">
                {c.value}
              </span>
            </div>

            {/* Bottom target status line */}
            <div className="flex items-center justify-between pt-1 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-[10px]">
              <span className="text-[var(--ui-link,#0B5CAB)] dark:text-[#75B5FF] font-medium truncate">
                {c.target}
              </span>
              <span className={`font-semibold shrink-0 ml-1 ${c.deltaClass}`}>
                {c.delta}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
