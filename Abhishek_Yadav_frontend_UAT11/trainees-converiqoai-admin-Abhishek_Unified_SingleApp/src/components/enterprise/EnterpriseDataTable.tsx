"use client";

import React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DENSITY_CLASSES, cn } from "./density";
import WorkspaceState from "./WorkspaceState";
import type {
  ColumnDef,
  SelectionState,
  SortDirection,
  SortState,
  TableDensity,
} from "./types";

export type EnterpriseDataTableProps<T> = {
  columns: ColumnDef<T>[];
  data: T[];
  getRowId: (row: T, index: number) => string | number;
  loading?: boolean;
  skeletonRows?: number;
  emptyState?: React.ReactNode;
  selection?: SelectionState;
  sort?: SortState;
  onSortChange?: (next: SortState) => void;
  density?: TableDensity;
  stickyHeader?: boolean;
  onRowClick?: (row: T) => void;
  minWidth?: string;
  /** Prefer fixed layout so columns fill container width (enterprise default). */
  layout?: "fixed" | "auto";
  className?: string;
  /** Optional content rendered below the table (e.g. pagination) */
  footer?: React.ReactNode;
  /** Optional mobile/card layout; when provided, table is hidden below lg */
  mobileRender?: React.ReactNode;
  /** Hide desktop table below this breakpoint (default lg when mobileRender set) */
  desktopClassName?: string;
};

/** Tailwind width utilities (e.g. w-28) vs CSS sizes (e.g. 7rem, 120px). */
function isWidthUtility(value?: string) {
  return Boolean(value && /^(min-|max-)?w-/.test(value));
}

function columnWidthStyle(width?: string, minWidth?: string) {
  return {
    width: width && !isWidthUtility(width) ? width : undefined,
    minWidth: minWidth && !isWidthUtility(minWidth) ? minWidth : undefined,
  } as React.CSSProperties;
}

function columnWidthClass(width?: string, minWidth?: string) {
  return cn(
    width && isWidthUtility(width) ? width : undefined,
    minWidth && isWidthUtility(minWidth) ? minWidth : undefined
  );
}

function nextSort(
  current: SortState | undefined,
  columnId: string
): SortState {
  if (!current || current.columnId !== columnId) {
    return { columnId, direction: "asc" };
  }
  if (current.direction === "asc") {
    return { columnId, direction: "desc" };
  }
  return { columnId: null, direction: "asc" };
}

function ariaSortValue(
  sort: SortState | undefined,
  columnId: string
): "none" | "ascending" | "descending" {
  if (!sort || sort.columnId !== columnId) return "none";
  return sort.direction === "asc" ? "ascending" : "descending";
}

function SortIcon({
  active,
  direction,
}: {
  active: boolean;
  direction: SortDirection;
}) {
  if (!active) {
    return <ArrowUpDown className="w-3 h-3 opacity-40" />;
  }
  return direction === "asc" ? (
    <ArrowUp className="w-3 h-3 text-[var(--ui-accent,#0B5FD3)]" />
  ) : (
    <ArrowDown className="w-3 h-3 text-[var(--ui-accent,#0B5FD3)]" />
  );
}

function EnterpriseDataTable<T>({
  columns,
  data,
  getRowId,
  loading = false,
  skeletonRows = 6,
  emptyState,
  selection,
  sort,
  onSortChange,
  density = "compact",
  stickyHeader = true,
  onRowClick,
  minWidth = "100%",
  layout = "fixed",
  className,
  footer,
  mobileRender,
  desktopClassName,
}: EnterpriseDataTableProps<T>) {
  const d = DENSITY_CLASSES[density];
  const visibleColumns = columns;
  const colCount = visibleColumns.length + (selection ? 1 : 0);

  const tableBlock = (
    <div
      className={cn(
        "w-full min-w-0 max-w-full",
        mobileRender ? desktopClassName ?? "hidden lg:block" : undefined
      )}
    >
      <div className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch] scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600">
        <div className="block w-full align-middle" style={{ minWidth }}>
          <Table
            className={cn(
              "w-full border-collapse",
              layout === "fixed" && "table-fixed"
            )}
          >
            <TableHeader
              className={cn(
                "bg-gray-50/95 dark:bg-gray-800/95 border-b border-gray-200 dark:border-gray-700",
                stickyHeader && "sticky top-0 z-10 backdrop-blur-sm"
              )}
            >
            <TableRow className="hover:bg-transparent">
              {selection && (
                <th
                  scope="col"
                  className={cn(d.headerCell, "w-10")}
                  style={{ width: "2.5rem" }}
                >
                  <input
                    type="checkbox"
                    checked={selection.allSelected}
                    ref={(el) => {
                      if (el) {
                        el.indeterminate = Boolean(
                          selection.indeterminate && !selection.allSelected
                        );
                      }
                    }}
                    onChange={(e) => selection.onSelectAll(e.target.checked)}
                    className={d.checkbox}
                    aria-label="Select all rows"
                  />
                </th>
              )}
              {visibleColumns.map((col) => {
                const isSorted = sort?.columnId === col.id;
                const align =
                  col.align === "center"
                    ? "text-center"
                    : col.align === "right"
                      ? "text-right"
                      : "text-left";
                const widthStyle = columnWidthStyle(col.width, col.minWidth);
                const widthClass = columnWidthClass(col.width, col.minWidth);

                if (col.sortable && onSortChange) {
                  return (
                    <th
                      key={col.id}
                      scope="col"
                      aria-sort={ariaSortValue(sort, col.id)}
                      style={widthStyle}
                      className={cn(
                        d.headerCell,
                        align,
                        col.headerClassName,
                        col.hiddenClassName,
                        widthClass,
                        "cursor-pointer select-none hover:bg-gray-100/80 dark:hover:bg-gray-700/60"
                      )}
                    >
                      <button
                        type="button"
                        className={cn(
                          "inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3366CC]/40 rounded",
                          align === "text-right" && "ml-auto",
                          align === "text-center" && "mx-auto"
                        )}
                        onClick={() => onSortChange(nextSort(sort, col.id))}
                      >
                        <span>{col.header}</span>
                        <SortIcon
                          active={Boolean(isSorted)}
                          direction={sort?.direction ?? "asc"}
                        />
                      </button>
                    </th>
                  );
                }

                return (
                  <th
                    key={col.id}
                    scope="col"
                    style={widthStyle}
                    className={cn(
                      d.headerCell,
                      align,
                      col.headerClassName,
                      col.hiddenClassName,
                      widthClass
                    )}
                  >
                    {col.header}
                  </th>
                );
              })}
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              Array.from({ length: skeletonRows }).map((_, index) => (
                <TableRow key={`sk-${index}`} className={d.row}>
                  {selection && (
                    <td className={d.bodyCell} style={{ width: "2.5rem" }}>
                      <div className="h-3.5 w-3.5 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
                    </td>
                  )}
                  {visibleColumns.map((col) => (
                    <td
                      key={col.id}
                      style={columnWidthStyle(col.width, col.minWidth)}
                      className={cn(
                        d.bodyCell,
                        col.hiddenClassName,
                        columnWidthClass(col.width, col.minWidth)
                      )}
                    >
                      <div className="h-3.5 w-20 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
                    </td>
                  ))}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow>
                <td colSpan={colCount} className="px-4 py-6 text-center">
                  {emptyState ?? (
                    <WorkspaceState
                      variant="empty"
                      title="No records yet"
                      description="Items that match your filters will appear here."
                    />
                  )}
                </td>
              </TableRow>
            ) : (
              data.map((row, index) => {
                const rowId = getRowId(row, index);
                const isSelected = selection?.selectedIds.includes(rowId);
                return (
                  <TableRow
                    key={rowId}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    role={onRowClick ? "link" : undefined}
                    aria-label={
                      onRowClick ? `Open details for row ${rowId}` : undefined
                    }
                    className={cn(
                      d.row,
                      onRowClick &&
                        "cursor-pointer focus:outline-none focus-visible:bg-[var(--ui-accent-soft,#EEF4FF)]",
                      isSelected && "bg-[var(--ui-accent-soft,#EEF4FF)]"
                    )}
                  >
                    {selection && (
                      <td
                        className={cn(d.bodyCell, "w-10")}
                        style={{ width: "2.5rem" }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(isSelected)}
                          onChange={(e) =>
                            selection.onSelectOne(rowId, e.target.checked)
                          }
                          className={d.checkbox}
                          aria-label={`Select row ${rowId}`}
                        />
                      </td>
                    )}
                    {visibleColumns.map((col) => {
                      const align =
                        col.align === "center"
                          ? "text-center"
                          : col.align === "right"
                            ? "text-right"
                            : "text-left";
                      const content = col.cell
                        ? col.cell(row, index)
                        : col.accessor
                          ? String(col.accessor(row) ?? "")
                          : null;
                      const allowOverflowVisible =
                        typeof col.className === "string" &&
                        col.className.includes("overflow-visible");
                      return (
                        <td
                          key={col.id}
                          style={columnWidthStyle(col.width, col.minWidth)}
                          className={cn(
                            d.bodyCell,
                            align,
                            col.className,
                            col.hiddenClassName,
                            columnWidthClass(col.width, col.minWidth)
                          )}
                        >
                          {content === "" || content === null ? (
                            <span className="text-gray-400">—</span>
                          ) : (
                            <div
                              className={cn(
                                "min-w-0 max-w-full",
                                allowOverflowVisible
                                  ? "overflow-visible"
                                  : "overflow-hidden"
                              )}
                            >
                              {content}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        "bg-[var(--ui-surface,#fff)] dark:bg-[var(--ui-surface,#0E1C33)] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] shadow-[var(--ui-shadow-card)] overflow-hidden w-full min-w-0 max-w-full",
        className
      )}
    >
      {tableBlock}
      {mobileRender}
      {footer}
    </div>
  );
}

export default EnterpriseDataTable;
