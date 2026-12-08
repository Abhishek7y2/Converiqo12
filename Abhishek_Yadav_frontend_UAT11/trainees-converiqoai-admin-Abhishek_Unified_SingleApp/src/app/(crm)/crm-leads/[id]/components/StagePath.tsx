"use client";

import React from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";

export interface StagePathProps {
  currentStage: string;
  onStageSelect: (stage: string) => void;
  onMarkComplete?: () => void;
  isUpdating?: boolean;
  className?: string;
}

export const STAGES = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Won",
  "Lost",
] as const;

export default function StagePath({
  currentStage,
  onStageSelect,
  onMarkComplete,
  isUpdating = false,
  className = "",
}: StagePathProps) {
  const normCurrent = (currentStage || "New").trim().toLowerCase();

  const getStageIndex = (s: string) => {
    const lower = s.toLowerCase();
    if (lower === "new" || lower === "open") return 0;
    if (lower === "contacted" || lower === "in progress" || lower === "in process") return 1;
    if (lower === "qualified") return 2;
    if (lower === "proposal" || lower === "demo scheduled" || lower === "negotiation") return 3;
    if (lower === "won" || lower === "closed won" || lower === "promoted") return 4;
    if (lower === "lost" || lower === "closed lost" || lower === "disqualified") return 5;
    return 0;
  };

  const currentIndex = getStageIndex(normCurrent);

  return (
    <div
      className={[
        "flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3",
        "bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)]",
        "border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-2 sm:p-2.5",
        "shadow-[var(--ui-shadow-card)]",
        className,
      ].join(" ")}
    >
      {/* Chevrons strip */}
      <div className="flex-1 flex items-stretch overflow-x-auto hide-scrollbar gap-1 sm:gap-1.5 py-0.5 min-w-0">
        {STAGES.map((stage, idx) => {
          const isDone = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const isUpcoming = idx > currentIndex;

          let bgClass = "bg-[var(--ui-neutral-soft,#ECEBEA)] dark:bg-[#182A47] text-[var(--ui-text-sub,#444)] dark:text-gray-300";
          if (isDone) {
            bgClass = "bg-[#16A34A] text-white";
          } else if (isCurrent) {
            bgClass = "bg-[#0B5FD3] text-white font-semibold shadow-xs";
          }

          return (
            <button
              key={stage}
              type="button"
              disabled={isUpdating}
              onClick={() => onStageSelect(stage)}
              title={`Stage: ${stage} (${isDone ? "Completed" : isCurrent ? "Current" : "Upcoming"})`}
              className={[
                "h-[32px] px-3 sm:px-4 text-xs shrink-0 flex items-center justify-center gap-1.5",
                "rounded-[var(--radius-md,4px)] transition-all cursor-pointer font-medium select-none",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0B5FD3]",
                "hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60",
                bgClass,
              ].join(" ")}
            >
              {isDone ? (
                <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" aria-hidden="true" />
              ) : (
                <span className="w-3.5 h-3.5 rounded-full border border-current text-[9px] flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
              )}
              <span className="truncate">{stage}</span>
            </button>
          );
        })}
      </div>

      {/* Completion Action */}
      <div className="shrink-0 flex items-center justify-end gap-2 border-t lg:border-t-0 pt-2 lg:pt-0 border-gray-100 dark:border-gray-800">
        {onMarkComplete && currentIndex < STAGES.length - 2 && (
          <button
            type="button"
            disabled={isUpdating}
            onClick={onMarkComplete}
            className={[
              "h-[32px] px-3.5 text-xs font-semibold rounded-[var(--radius-md,4px)]",
              "bg-[#0B5FD3] hover:bg-[#094cb0] text-white transition-colors",
              "inline-flex items-center gap-1.5 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5FD3]",
              "disabled:opacity-50 disabled:cursor-not-allowed",
            ].join(" ")}
          >
            {isUpdating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Updating...</span>
              </>
            ) : (
              <>
                <span>Mark stage complete</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

