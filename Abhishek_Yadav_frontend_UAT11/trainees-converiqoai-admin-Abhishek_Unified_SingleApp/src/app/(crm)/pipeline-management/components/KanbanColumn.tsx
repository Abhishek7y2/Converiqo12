"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import OpportunityCard, {
  OpportunityItem,
  PipelineStageId,
  formatCurrency,
} from "./OpportunityCard";

export interface PipelineStageDef {
  id: PipelineStageId;
  label: string;
  color: string;
  accentBarClass: string;
  badgeClass: string;
}

export const PIPELINE_STAGES: PipelineStageDef[] = [
  {
    id: "new_leads",
    label: "New Leads",
    color: "bg-blue-500",
    accentBarClass: "bg-blue-500",
    badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  },
  {
    id: "contacted",
    label: "Contacted",
    color: "bg-cyan-500",
    accentBarClass: "bg-cyan-500",
    badgeClass: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300",
  },
  {
    id: "meeting_scheduled",
    label: "Meeting Scheduled",
    color: "bg-indigo-500",
    accentBarClass: "bg-indigo-500",
    badgeClass: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
  },
  {
    id: "proposal_sent",
    label: "Proposal Sent",
    color: "bg-amber-500",
    accentBarClass: "bg-amber-500",
    badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  },
  {
    id: "negotiation",
    label: "Negotiation",
    color: "bg-purple-500",
    accentBarClass: "bg-purple-500",
    badgeClass: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  },
  {
    id: "closed_won",
    label: "Closed Won",
    color: "bg-emerald-500",
    accentBarClass: "bg-emerald-500",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  },
  {
    id: "closed_lost",
    label: "Closed Lost",
    color: "bg-rose-500",
    accentBarClass: "bg-rose-500",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
  },
];

export interface KanbanColumnProps {
  stage: PipelineStageDef;
  opportunities: OpportunityItem[];
  onCardClick: (item: OpportunityItem) => void;
  onDragStart: (e: React.DragEvent, id: string) => void;
  onDropCard: (cardId: string, targetStage: PipelineStageId) => void;
  onQuickAdd?: (stage: PipelineStageId) => void;
  onMoveStage?: (id: string, stage: PipelineStageId) => void;
}

export default function KanbanColumn({
  stage,
  opportunities,
  onCardClick,
  onDragStart,
  onDropCard,
  onQuickAdd,
  onMoveStage,
}: KanbanColumnProps) {
  const [isOver, setIsOver] = useState(false);

  const totalValue = opportunities.reduce((acc, curr) => acc + curr.amount, 0);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!isOver) setIsOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsOver(false);
    const cardId = e.dataTransfer.getData("text/plain");
    if (cardId) {
      onDropCard(cardId, stage.id);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={[
        "flex flex-col h-full min-w-[280px] max-w-[320px] flex-1 rounded-[var(--radius-md,4px)]",
        "bg-[var(--ui-surface-sub,#F3F3F3)]/70 dark:bg-[#0B1730]/60 border transition-all duration-150",
        isOver
          ? "border-2 border-dashed border-[#0B5FD3] bg-blue-50/50 dark:bg-blue-950/20"
          : "border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]",
      ].join(" ")}
    >
      {/* Column Header */}
      <div className="p-2.5 pb-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-white/60 dark:bg-[#0E1C33]/60 rounded-t-[var(--radius-md,4px)] space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`w-2 h-2 rounded-full shrink-0 ${stage.color}`} />
            <h3 className="text-xs font-bold text-[var(--ui-text,#181818)] dark:text-gray-100 truncate m-0">
              {stage.label}
            </h3>
          </div>

          <div className="flex items-center gap-1">
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${stage.badgeClass}`}
            >
              {opportunities.length}
            </span>
            {onQuickAdd && (
              <button
                type="button"
                onClick={() => onQuickAdd(stage.id)}
                title={`Add opportunity to ${stage.label}`}
                className="h-5 w-5 rounded text-gray-400 hover:text-[#0B5FD3] hover:bg-gray-200 dark:hover:bg-gray-800 flex items-center justify-center transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Stage Total Value */}
        <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
          <span className="font-medium">Total Value:</span>
          <span className="font-extrabold text-[var(--ui-text,#181818)] dark:text-gray-200 tabular-nums">
            {formatCurrency(totalValue)}
          </span>
        </div>
      </div>

      {/* Cards List Dropzone */}
      <div className="flex-1 p-2 space-y-2 overflow-y-auto max-h-[calc(100vh-250px)] min-h-[150px]">
        {opportunities.length === 0 ? (
          <div className="h-28 flex flex-col items-center justify-center border-2 border-dashed border-gray-200 dark:border-gray-800 rounded text-center p-3 text-gray-400 dark:text-gray-500">
            <span className="text-xs">No opportunities</span>
            {onQuickAdd && (
              <button
                type="button"
                onClick={() => onQuickAdd(stage.id)}
                className="mt-1 text-[11px] text-[#0B5FD3] hover:underline"
              >
                + Add deal
              </button>
            )}
          </div>
        ) : (
          opportunities.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              onClick={() => onCardClick(opp)}
              onDragStart={onDragStart}
              onMoveStage={onMoveStage}
            />
          ))
        )}
      </div>
    </div>
  );
}
