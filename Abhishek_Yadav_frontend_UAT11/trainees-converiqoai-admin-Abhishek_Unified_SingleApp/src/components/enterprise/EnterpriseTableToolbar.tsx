"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Filter, Search, X } from "lucide-react";
import { cn } from "./density";
import type { ActiveFilterChip, FilterFieldDef, FilterValues } from "./types";
import EnterpriseFilterPanel from "./EnterpriseFilterPanel";
import ActiveFilterChips from "./ActiveFilterChips";

export type EnterpriseTableToolbarProps = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filterFields?: FilterFieldDef[];
  filterValues?: FilterValues;
  onFilterChange?: (values: FilterValues) => void;
  onClearFilters?: () => void;
  activeChips?: ActiveFilterChip[];
  onRemoveChip?: (id: string) => void;
  actions?: React.ReactNode;
  className?: string;
  /** When true, show Filters button even without filterFields (caller owns panel) */
  filtersOpen?: boolean;
  onFiltersOpenChange?: (open: boolean) => void;
  customFilterPanel?: React.ReactNode;
};

const EnterpriseTableToolbar: React.FC<EnterpriseTableToolbarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search…",
  filterFields,
  filterValues = {},
  onFilterChange,
  onClearFilters,
  activeChips = [],
  onRemoveChip,
  actions,
  className,
  filtersOpen: controlledOpen,
  onFiltersOpenChange,
  customFilterPanel,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      onFiltersOpenChange?.(next);
      if (controlledOpen === undefined) setInternalOpen(next);
    },
    [controlledOpen, onFiltersOpenChange]
  );
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current && !panelRef.current.contains(t)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, setOpen]);

  const hasFilterUi = Boolean(filterFields?.length || customFilterPanel);
  const activeCount = activeChips.length;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-[180px] max-w-md">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-[var(--control-height,32px)] max-w-[220px] sm:max-w-md pl-8 pr-8 rounded-[var(--radius-md,4px)] border border-[var(--ui-input-border,#747474)] bg-[var(--ui-surface,#fff)] dark:bg-[var(--ui-surface,#0E1C33)] text-[13px] text-[var(--ui-text,#181818)] placeholder:text-[var(--ui-text-faint,#6B6B6B)] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]"
            />
            {searchValue && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onSearchChange("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint,#6B6B6B)] hover:text-[var(--ui-text,#181818)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {hasFilterUi && (
            <div className="relative" ref={panelRef}>
              <button
                type="button"
                onClick={() => setOpen(!open)}
                className={cn(
                  "inline-flex h-[var(--control-height,32px)] items-center gap-1.5 rounded-[var(--radius-md,4px)] border px-2.5 text-xs font-medium transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]",
                  open || activeCount > 0
                    ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)]"
                    : "border-[var(--ui-border-strong,#C9C9C9)] text-[var(--ui-text,#181818)] hover:bg-[var(--ui-surface-sub,#F3F3F3)]"
                )}
              >
                <Filter className="w-3.5 h-3.5" />
                Filters
                {activeCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--ui-accent,#0B5FD3)] px-1 text-[10px] font-semibold text-[var(--ui-on-accent,#fff)]">
                    {activeCount}
                  </span>
                )}
              </button>

              {open && (
                <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-[min(100vw-2rem,360px)]">
                  {customFilterPanel ??
                    (filterFields && onFilterChange && (
                      <EnterpriseFilterPanel
                        fields={filterFields}
                        values={filterValues}
                        onChange={onFilterChange}
                        onClear={() => {
                          onClearFilters?.();
                        }}
                        onApply={() => setOpen(false)}
                      />
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {actions}
          </div>
        )}
      </div>

      {activeChips.length > 0 && onRemoveChip && (
        <ActiveFilterChips
          chips={activeChips}
          onRemove={onRemoveChip}
          onClearAll={onClearFilters}
        />
      )}
    </div>
  );
};

export default EnterpriseTableToolbar;
