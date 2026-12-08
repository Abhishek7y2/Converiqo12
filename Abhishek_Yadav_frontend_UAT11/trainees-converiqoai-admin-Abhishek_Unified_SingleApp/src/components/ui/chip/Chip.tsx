import React, { ReactNode } from "react";

export type ChipVariant = "success" | "warning" | "danger" | "info" | "neutral";

export interface ChipProps {
  children: ReactNode;
  variant?: ChipVariant;
  /** Optional status dot — never the only signal (DS) */
  dot?: boolean;
  className?: string;
}

const variantStyles: Record<ChipVariant, { wrap: string; dot: string }> = {
  success: {
    wrap: "bg-[var(--ui-positive-soft,#E6F4EA)] text-[var(--ui-positive-strong,#1F6E3B)] border-[var(--ui-positive,#2E844A)]",
    dot: "bg-[var(--ui-positive,#2E844A)]",
  },
  warning: {
    wrap: "bg-[var(--ui-warning-soft,#FEF1E1)] text-[var(--ui-warning,#8C4B02)] border-[var(--ui-warning,#8C4B02)]",
    dot: "bg-[var(--ui-warning,#8C4B02)]",
  },
  danger: {
    wrap: "bg-[var(--ui-negative-soft,#FDEDEE)] text-[var(--ui-negative,#BA0517)] border-[var(--ui-negative,#BA0517)]",
    dot: "bg-[var(--ui-negative,#BA0517)]",
  },
  info: {
    wrap: "bg-[var(--ui-info-soft,#EEF4FF)] text-[var(--ui-info,#0B5FD3)] border-[var(--ui-info,#0B5FD3)]",
    dot: "bg-[var(--ui-info,#0B5FD3)]",
  },
  neutral: {
    wrap: "bg-[var(--ui-neutral-soft,#ECEBEA)] text-[var(--ui-neutral-tag,#444)] border-[var(--ui-border-strong,#C9C9C9)]",
    dot: "bg-[var(--ui-neutral-tag,#444)]",
  },
};

/** Status / channel / tag pill — always include a word label, not colour alone. */
const Chip: React.FC<ChipProps> = ({ children, variant = "neutral", dot = false, className = "" }) => {
  const styles = variantStyles[variant];
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 h-6 px-2.5 rounded-[var(--radius-full,9999px)] border text-xs leading-[18px] font-normal whitespace-nowrap",
        styles.wrap,
        className,
      ].join(" ")}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />}
      {children}
    </span>
  );
};

export type RecordType =
  | "lead"
  | "account"
  | "conversation"
  | "ticket"
  | "booking"
  | "task"
  | "order"
  | "campaign"
  | "dashboard";

const recordToken: Record<RecordType, { bg: string; fg: string }> = {
  lead: { bg: "var(--chip-coral-bg,#FDEBE7)", fg: "var(--chip-coral-fg,#B83A22)" },
  account: { bg: "var(--chip-indigo-bg,#ECEEFC)", fg: "var(--chip-indigo-fg,#3340C4)" },
  conversation: { bg: "var(--chip-blue-bg,#E8F1FF)", fg: "var(--chip-blue-fg,#0B5FD3)" },
  ticket: { bg: "var(--chip-amber-bg,#FDF2DD)", fg: "var(--chip-amber-fg,#9A5B00)" },
  booking: { bg: "var(--chip-violet-bg,#F1EBFE)", fg: "var(--chip-violet-fg,#6D3FD8)" },
  task: { bg: "var(--chip-green-bg,#E4F5EA)", fg: "var(--chip-green-fg,#17793F)" },
  order: { bg: "var(--chip-teal-bg,#E2F5F2)", fg: "var(--chip-teal-fg,#0A7366)" },
  campaign: { bg: "var(--chip-slate-bg,#EEF1F5)", fg: "var(--chip-slate-fg,#475569)" },
  dashboard: { bg: "var(--brand-navy,#071A3B)", fg: "var(--on-brand,#FFFFFF)" },
};

export interface RecordTileProps {
  type: RecordType;
  /** 18px line icon */
  icon?: ReactNode;
  className?: string;
  title?: string;
}

/** 32px square record-type tile for PageHeader / related lists / timelines. */
export const RecordTile: React.FC<RecordTileProps> = ({ type, icon, className = "", title }) => {
  const { bg, fg } = recordToken[type];
  return (
    <span
      title={title}
      className={[
        "inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md,4px)] shrink-0",
        className,
      ].join(" ")}
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden={title ? undefined : true}
    >
      {icon ?? (
        <span className="text-[10px] font-semibold uppercase tracking-wide">
          {type.slice(0, 2)}
        </span>
      )}
    </span>
  );
};

export default Chip;
