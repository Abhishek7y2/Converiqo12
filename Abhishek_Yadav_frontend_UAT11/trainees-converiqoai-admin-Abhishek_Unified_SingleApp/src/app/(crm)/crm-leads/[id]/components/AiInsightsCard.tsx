"use client";

import React, { useState } from "react";
import { Sparkles, CheckCircle2, ArrowRight, RefreshCw, Zap } from "lucide-react";

export interface AiInsightsProps {
  intentBand?: string;
  intentScore?: number | null;
  summary?: string;
  sentiment?: string;
  nextActions?: string[];
  onActionClick?: (action: string) => void;
  onRefresh?: () => void;
}

export default function AiInsightsCard({
  intentBand = "High",
  intentScore = 88,
  summary = "Lead demonstrated high operational need for AI Voice outbound calls to automate logistics dispatch notifications. Decision timeline is immediate.",
  sentiment = "Positive",
  nextActions = [
    "Send customized AI Voice outbound dispatch pricing proposal.",
    "Schedule 15-minute live platform demo with technical decision maker.",
    "Share case study on 40% reduction in customer response latency.",
  ],
  onActionClick,
  onRefresh,
}: AiInsightsProps) {
  const [completedActions, setCompletedActions] = useState<Record<number, boolean>>({});

  const toggleAction = (idx: number) => {
    setCompletedActions((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  return (
    <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3.5 shadow-xs space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <h3 className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100 uppercase tracking-wider m-0">
            AI Intelligence & Scope
          </h3>
        </div>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh AI insights"
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Intent & Sentiment Badges */}
      <div className="flex items-center justify-between p-2 rounded bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40">
        <div>
          <span className="text-[10px] uppercase font-semibold text-indigo-700 dark:text-indigo-300 block">
            Buying Intent
          </span>
          <span className="text-xs font-bold text-indigo-900 dark:text-indigo-100">
            {intentBand} {intentScore !== null && `(${intentScore}%)`}
          </span>
        </div>
        <div className="text-right">
          <span className="text-[10px] uppercase font-semibold text-emerald-700 dark:text-emerald-300 block">
            Sentiment
          </span>
          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
            {sentiment}
          </span>
        </div>
      </div>

      {/* AI Summary */}
      <div className="space-y-1">
        <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
          Executive Summary
        </span>
        <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed m-0 bg-gray-50 dark:bg-gray-900 p-2 rounded border border-gray-100 dark:border-gray-800">
          {summary}
        </p>
      </div>

      {/* Next Best Actions */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-1.5">
          <Zap className="w-3 h-3 text-amber-500" />
          <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">
            Recommended Next Actions
          </span>
        </div>
        <div className="space-y-1.5">
          {nextActions.map((action, idx) => {
            const done = completedActions[idx];
            return (
              <div
                key={idx}
                className={[
                  "flex items-start gap-2 p-2 rounded border transition-colors text-xs cursor-pointer",
                  done
                    ? "bg-gray-50 dark:bg-gray-900/60 border-gray-200 dark:border-gray-800 opacity-60"
                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-700",
                ].join(" ")}
                onClick={() => toggleAction(idx)}
              >
                <CheckCircle2
                  className={[
                    "w-3.5 h-3.5 mt-0.5 shrink-0 transition-colors",
                    done ? "text-emerald-500" : "text-gray-400",
                  ].join(" ")}
                />
                <span className={done ? "line-through text-gray-400" : "text-gray-800 dark:text-gray-200 leading-tight"}>
                  {action}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

