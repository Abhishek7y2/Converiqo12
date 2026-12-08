import type { SortState } from "./types";

/**
 * Client-side sort helper for enterprise tables.
 * Keeps page logic thin and avoids mutating source arrays.
 */
export function sortRows<T>(
  rows: T[],
  sort: SortState | undefined,
  accessors: Record<string, (row: T) => string | number | null | undefined>
): T[] {
  if (!sort?.columnId) return rows;
  const accessor = accessors[sort.columnId];
  if (!accessor) return rows;

  const dir = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = accessor(a);
    const bv = accessor(b);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;

    if (typeof av === "number" && typeof bv === "number") {
      return (av - bv) * dir;
    }

    const as = String(av).toLowerCase();
    const bs = String(bv).toLowerCase();
    if (as < bs) return -1 * dir;
    if (as > bs) return 1 * dir;
    return 0;
  });
}

export function paginateRows<T>(
  rows: T[],
  page: number,
  pageSize: number
): T[] {
  const start = (Math.max(1, page) - 1) * pageSize;
  return rows.slice(start, start + pageSize);
}
