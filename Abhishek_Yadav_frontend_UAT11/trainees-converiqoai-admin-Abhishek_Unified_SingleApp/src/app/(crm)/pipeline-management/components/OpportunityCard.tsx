"use client";

import React, { useState } from "react";
import {
  Calendar,
  MoreVertical,
} from "lucide-react";

export type PipelineStageId =
  | "new_leads"
  | "contacted"
  | "meeting_scheduled"
  | "proposal_sent"
  | "negotiation"
  | "closed_won"
  | "closed_lost";

export interface OpportunityItem {
  id: string;
  title: string;
  leadName: string;
  leadId?: string | number;
  companyName: string;
  amount: number;
  currency: string;
  stage: PipelineStageId;
  closeDate: string;
  ownerName: string;
  ownerAvatar?: string;
  priority: "Urgent" | "High" | "Normal" | "Low";
  probability: number;
  lastActivity?: string;
  isOverdue?: boolean;
  notes?: string;
  version?: number;
}

export interface OpportunityCardProps {
  opportunity: OpportunityItem;
  onClick: () => void;
  onDragStart: (e: React.DragEvent, id: string) => void;
  onMoveStage?: (id: string, stage: PipelineStageId) => void;
}

export function formatCurrency(amount: number, currency = "$"): string {
  return `${currency}${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export default function OpportunityCard({
  opportunity,
  onClick,
  onDragStart,
  onMoveStage,
}: OpportunityCardProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragStart = (e: React.DragEvent) => {
    setIsDragging(true);
    e.dataTransfer.setData("text/plain", opportunity.id);
    e.dataTransfer.effectAllowed = "move";
    onDragStart(e, opportunity.id);
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  const priorityStyles = {
    Urgent: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
    High: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
    Normal: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
    Low: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700",
  };

  const ownerInitials = opportunity.ownerName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onClick={onClick}
      className={[
        "group relative rounded-[var(--radius-md,4px)] border bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33]",
        "border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-2.5 shadow-xs cursor-grab active:cursor-grabbing",
        "hover:border-[#0B5FD3] dark:hover:border-[#0B5FD3] hover:shadow-md transition-all duration-150",
        isDragging ? "opacity-40 scale-[0.98] border-dashed border-[#0B5FD3]" : "opacity-100",
      ].join(" ")}
    >
      {/* Top row: Drag indicator & Deal Title */}
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-bold text-[var(--ui-text,#181818)] dark:text-gray-100 truncate group-hover:text-[#0B5FD3] transition-colors m-0">
            {opportunity.title}
          </h4>
          <p className="text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 truncate mt-0.5 m-0">
            <span className="font-semibold text-gray-800 dark:text-gray-200">
              {opportunity.companyName}
            </span>
            {" · "}
            <span>{opportunity.leadName}</span>
          </p>
        </div>

        {/* Action menu trigger */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen((prev) => !prev);
            }}
            className="p-1 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 opacity-60 group-hover:opacity-100 transition-opacity"
            title="Card options"
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>

          {isMenuOpen && (
            <div
              className="absolute right-0 top-6 z-50 w-44 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] bg-white dark:bg-[#0E1C33] p-1 shadow-lg text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  onClick();
                }}
                className="w-full text-left px-2 py-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-800 dark:text-gray-200"
              >
                View Deal Details
              </button>
              {onMoveStage && (
                <div className="pt-1 mt-1 border-t border-gray-100 dark:border-gray-800">
                  <span className="text-[10px] uppercase font-bold text-gray-400 px-2 block mb-0.5">
                    Move to Stage:
                  </span>
                  {(
                    [
                      "new_leads",
                      "contacted",
                      "meeting_scheduled",
                      "proposal_sent",
                      "negotiation",
                      "closed_won",
                    ] as PipelineStageId[]
                  )
                    .filter((s) => s !== opportunity.stage)
                    .map((target) => (
                      <button
                        key={target}
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onMoveStage(opportunity.id, target);
                        }}
                        className="w-full text-left px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-[11px] capitalize text-gray-700 dark:text-gray-300"
                      >
                        → {target.replace(/_/g, " ")}
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Middle row: Deal Value & Probability */}
      <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-gray-100 dark:border-gray-800/80">
        <span className="text-sm font-extrabold text-[var(--ui-metric,#005B60)] dark:text-teal-400 tabular-nums">
          {formatCurrency(opportunity.amount, opportunity.currency)}
        </span>

        <div className="flex items-center gap-1.5">
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded font-semibold border ${priorityStyles[opportunity.priority]}`}
          >
            {opportunity.priority}
          </span>
          <span className="text-[10px] font-mono tabular-nums text-gray-500 font-medium">
            {opportunity.probability}%
          </span>
        </div>
      </div>

      {/* Bottom row: Close date & Owner */}
      <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-gray-500 dark:text-gray-400">
        <div className="flex items-center gap-1 min-w-0">
          <Calendar className="w-3 h-3 shrink-0 text-gray-400" />
          <span className="truncate">
            {opportunity.isOverdue ? (
              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                Overdue: {opportunity.closeDate}
              </span>
            ) : (
              opportunity.closeDate
            )}
          </span>
        </div>

        {/* Assigned Rep Avatar */}
        <div
          className="h-5 w-5 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-[9px] font-bold shrink-0 shadow-2xs"
          title={`Owner: ${opportunity.ownerName}`}
        >
          {ownerInitials}
        </div>
      </div>
    </div>
  );
}
