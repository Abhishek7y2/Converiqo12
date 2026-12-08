import type { ReactNode } from "react";

export type TableDensity = "compact" | "comfortable";

export type SortDirection = "asc" | "desc";

export type SortState = {
  columnId: string | null;
  direction: SortDirection;
};

export type ColumnAlign = "left" | "center" | "right";

export type ColumnDef<T> = {
  id: string;
  header: ReactNode;
  /** Optional accessor for default text rendering / sorting */
  accessor?: (row: T) => string | number | null | undefined;
  cell?: (row: T, index: number) => ReactNode;
  sortable?: boolean;
  width?: string;
  minWidth?: string;
  align?: ColumnAlign;
  className?: string;
  headerClassName?: string;
  /** Hide on smaller breakpoints via Tailwind classes e.g. "hidden lg:table-cell" */
  hiddenClassName?: string;
};

export type SelectionState = {
  selectedIds: Array<string | number>;
  allSelected: boolean;
  indeterminate?: boolean;
  onSelectAll: (checked: boolean) => void;
  onSelectOne: (id: string | number, checked: boolean) => void;
};

export type FilterFieldType = "text" | "select" | "dateRange";

export type FilterFieldOption = {
  label: string;
  value: string;
};

export type FilterFieldDef = {
  id: string;
  label: string;
  type: FilterFieldType;
  placeholder?: string;
  options?: FilterFieldOption[];
};

export type FilterValues = Record<string, string | [string | null, string | null] | undefined>;

export type ActiveFilterChip = {
  id: string;
  label: string;
  valueLabel: string;
};
