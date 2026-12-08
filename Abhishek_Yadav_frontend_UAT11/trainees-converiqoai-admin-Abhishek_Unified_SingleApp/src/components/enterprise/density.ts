import type { TableDensity } from "./types";

/**
 * DS density tokens for EnterpriseDataTable.
 * Compact: 32px rows; Comfortable: 40px. Type/colour/radius unchanged (DS).
 * Props and selection APIs are unaffected — class strings only.
 */
export const DENSITY_CLASSES: Record<
  TableDensity,
  {
    headerCell: string;
    bodyCell: string;
    row: string;
    checkbox: string;
  }
> = {
  compact: {
    headerCell:
      "h-[var(--table-row-height,32px)] px-2.5 py-0 text-left text-xs font-semibold tracking-wide text-[var(--ui-text-sub,#444)] whitespace-nowrap bg-[var(--ui-surface-sub,#F3F3F3)]",
    bodyCell:
      "h-[var(--table-row-height,32px)] max-w-0 px-2.5 py-0 text-[13px] leading-5 text-[var(--ui-text,#181818)] align-middle overflow-hidden tabular-nums",
    row: "border-b border-[var(--ui-border,#E5E5E5)] hover:bg-[var(--ui-surface-sub,#F3F3F3)] transition-colors duration-[var(--motion-duration-fast,120ms)]",
    checkbox:
      "w-3.5 h-3.5 text-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-surface,#fff)] border-[var(--ui-input-border,#747474)] rounded-[var(--radius-sm,2px)] focus:ring-[var(--ui-accent,#0B5FD3)]",
  },
  comfortable: {
    headerCell:
      "h-10 px-3 py-0 text-left text-xs font-semibold tracking-wide text-[var(--ui-text-sub,#444)] whitespace-nowrap bg-[var(--ui-surface-sub,#F3F3F3)]",
    bodyCell:
      "h-10 max-w-0 px-3 py-0 text-[13px] leading-5 text-[var(--ui-text,#181818)] align-middle overflow-hidden tabular-nums",
    row: "border-b border-[var(--ui-border,#E5E5E5)] hover:bg-[var(--ui-surface-sub,#F3F3F3)] transition-colors duration-[var(--motion-duration-fast,120ms)]",
    checkbox:
      "w-4 h-4 text-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-surface,#fff)] border-[var(--ui-input-border,#747474)] rounded-[var(--radius-sm,2px)] focus:ring-[var(--ui-accent,#0B5FD3)]",
  },
};

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}
