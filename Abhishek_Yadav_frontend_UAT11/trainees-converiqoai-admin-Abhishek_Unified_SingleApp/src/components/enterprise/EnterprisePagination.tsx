"use client";

import React, { useMemo } from "react";
import { ChevronsLeft, ChevronsRight, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./density";

export type EnterprisePaginationProps = {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  label?: string;
  className?: string;
  loading?: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function buildPageWindow(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = new Set<number>();
  pages.add(1);
  pages.add(total);
  for (let p = current - 2; p <= current + 2; p++) {
    if (p >= 1 && p <= total) pages.add(p);
  }
  const sorted = Array.from(pages).sort((a, b) => a - b);
  const result: Array<number | "ellipsis"> = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push("ellipsis");
    }
    result.push(sorted[i]);
  }
  return result;
}

const EnterprisePagination: React.FC<EnterprisePaginationProps> = ({
  currentPage,
  pageSize,
  totalItems,
  pageSizeOptions = [10, 25, 50, 100, 500, 1000],
  onPageChange,
  onPageSizeChange,
  label = "results",
  className,
  loading = false,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const safePage = clamp(currentPage, 1, totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);
  const windowPages = useMemo(
    () => buildPageWindow(safePage, totalPages),
    [safePage, totalPages]
  );

  const btnBase =
    "inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3366CC]/40 disabled:opacity-40 disabled:cursor-not-allowed";
  const btnGhost =
    "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 border border-transparent hover:border-gray-200 dark:hover:border-gray-600";
  const btnActive =
    "bg-[#3366CC] text-white shadow-sm border border-[#3366CC]";

  return (
    <div
      className={cn(
        "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t border-gray-100 dark:border-gray-700/80 bg-white dark:bg-gray-800 px-3 py-2.5 w-full min-w-0 max-w-full",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 dark:text-gray-400 min-w-0">
        {loading ? (
          <span className="inline-flex items-center gap-2">
            <span className="h-3.5 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          </span>
        ) : (
          <span>
            Showing{" "}
            <span className="font-semibold text-gray-800 dark:text-gray-200">
              {start}
            </span>
            –
            <span className="font-semibold text-gray-800 dark:text-gray-200">
              {end}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-gray-800 dark:text-gray-200">
              {totalItems}
            </span>{" "}
            {label}
          </span>
        )}
        <label className="inline-flex items-center gap-1.5">
          <span>Rows</span>
          <select
            value={pageSize}
            disabled={loading}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="h-7 rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 px-1.5 text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#3366CC]/40"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1 flex-wrap min-w-0">
        <button
          type="button"
          aria-label="First page"
          disabled={loading || safePage === 1}
          onClick={() => onPageChange(1)}
          className={cn(btnBase, btnGhost)}
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Previous page"
          disabled={safePage === 1}
          onClick={() => onPageChange(clamp(safePage - 1, 1, totalPages))}
          className={cn(btnBase, btnGhost)}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {windowPages.map((item, idx) =>
          item === "ellipsis" ? (
            <span
              key={`e-${idx}`}
              className="px-1 text-xs text-gray-400 select-none"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-current={item === safePage ? "page" : undefined}
              onClick={() => onPageChange(item)}
              className={cn(btnBase, item === safePage ? btnActive : btnGhost)}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          aria-label="Next page"
          disabled={loading || safePage === totalPages}
          onClick={() => onPageChange(clamp(safePage + 1, 1, totalPages))}
          className={cn(btnBase, btnGhost)}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Last page"
          disabled={safePage === totalPages}
          onClick={() => onPageChange(totalPages)}
          className={cn(btnBase, btnGhost)}
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default EnterprisePagination;
