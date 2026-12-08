"use client";

import React from "react";
import { X } from "lucide-react";
import type { ActiveFilterChip } from "./types";
import { cn } from "./density";

export type ActiveFilterChipsProps = {
  chips: ActiveFilterChip[];
  onRemove: (id: string) => void;
  onClearAll?: () => void;
  className?: string;
};

const ActiveFilterChips: React.FC<ActiveFilterChipsProps> = ({
  chips,
  onRemove,
  onClearAll,
  className,
}) => {
  if (chips.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1 rounded-md border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/60 px-2 py-0.5 text-[11px] text-gray-700 dark:text-gray-200"
        >
          <span className="font-medium text-gray-500 dark:text-gray-400">
            {chip.label}:
          </span>
          <span>{chip.valueLabel}</span>
          <button
            type="button"
            aria-label={`Remove ${chip.label} filter`}
            onClick={() => onRemove(chip.id)}
            className="ml-0.5 rounded p-0.5 hover:bg-gray-200 dark:hover:bg-gray-600"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
      {onClearAll && chips.length > 1 && (
        <button
          type="button"
          onClick={onClearAll}
          className="text-[11px] font-medium text-[#3366CC] hover:underline px-1"
        >
          Clear all
        </button>
      )}
    </div>
  );
};

export default ActiveFilterChips;
