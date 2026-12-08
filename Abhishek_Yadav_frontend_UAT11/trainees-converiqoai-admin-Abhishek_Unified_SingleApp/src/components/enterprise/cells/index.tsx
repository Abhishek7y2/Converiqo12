"use client";

import React from "react";
import { ExternalLink, Phone, Copy, Check } from "lucide-react";
import { cn } from "../density";

function isBlankCellValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  const s = String(value).trim();
  return s === "" || s === "—" || s === "-" || s.toLowerCase() === "n/a";
}

/**
 * Enterprise empty-cell placeholder (CEO/CXO tables).
 * Soft “Not set” in faint ink — never a hard em-dash as primary text.
 */
export function EmptyDash({
  className,
  label = "Not set",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block text-[12px] font-normal italic tracking-normal",
        "text-[var(--ui-text-faint,#6B6B6B)] dark:text-[var(--ui-text-faint,#A0AEBD)]",
        className
      )}
      title="No value provided"
    >
      {label}
    </span>
  );
}

export function TextCell({
  value,
  className,
  truncate,
}: {
  value?: string | number | null;
  className?: string;
  truncate?: boolean;
}) {
  if (isBlankCellValue(value)) {
    return <EmptyDash />;
  }
  return (
    <span
      className={cn(
        "text-sm text-gray-800 dark:text-gray-200",
        truncate && "block max-w-[180px] truncate",
        className
      )}
      title={typeof value === "string" ? value : undefined}
    >
      {value}
    </span>
  );
}

/**
 * Single-line truncated text with native hover tooltip for the full value.
 * Use inside table cells so long values never spill into neighboring columns.
 */
export function TruncatedText({
  value,
  className,
  title,
  as: Tag = "div",
}: {
  value?: string | null;
  className?: string;
  /** Override tooltip; defaults to value when present */
  title?: string;
  as?: "div" | "span" | "p";
}) {
  if (isBlankCellValue(value)) {
    return <EmptyDash />;
  }
  const tip = title ?? value ?? undefined;
  return (
    <Tag className={cn("block min-w-0 truncate", className)} title={tip}>
      {value}
    </Tag>
  );
}

/**
 * Primary + secondary stacked text (e.g. campaign name + description).
 * Both lines truncate with full text available on hover.
 */
export function StackedTextCell({
  primary,
  secondary,
  className,
  maxWidthClass = "max-w-[240px]",
}: {
  primary?: string | null;
  secondary?: string | null;
  className?: string;
  maxWidthClass?: string;
}) {
  return (
    <div className={cn("min-w-0 w-full overflow-hidden", maxWidthClass, className)}>
      <TruncatedText
        value={primary}
        className="font-medium text-gray-900 dark:text-white leading-tight"
      />
      {secondary ? (
        <TruncatedText
          value={secondary}
          className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400 leading-tight"
        />
      ) : null}
    </div>
  );
}

export function LinkIdCell({
  id,
  onClick,
}: {
  id: string | number;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-sm font-semibold text-[#3366CC] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3366CC]/40 rounded"
    >
      {id}
      <ExternalLink className="w-3 h-3 opacity-60" />
    </button>
  );
}

const AVATAR_COLORS = [
  "bg-blue-500",
  "bg-emerald-500",
  "bg-violet-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-indigo-500",
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AvatarNameCell({
  name,
  onClick,
}: {
  name?: string | null;
  onClick?: () => void;
}) {
  if (!name) return <EmptyDash />;
  const color = AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
  const content = (
    <>
      <span
        className={cn(
          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white",
          color
        )}
      >
        {initials(name)}
      </span>
      <span className="truncate max-w-[120px] text-sm font-medium text-gray-900 dark:text-gray-100">
        {name}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-2 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3366CC]/40 rounded"
      >
        {content}
      </button>
    );
  }

  return <div className="inline-flex items-center gap-2">{content}</div>;
}

/**
 * Enterprise contact stack: avatar + name, truncated email (full on hover), interactive phone pill.
 */
export function ContactCell({
  name,
  email,
  phone,
  onNameClick,
  emailMaxWidthClass = "max-w-[200px]",
}: {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  onNameClick?: () => void;
  emailMaxWidthClass?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const displayName = name?.trim() || "";
  const hasName = Boolean(displayName);
  const emailVal = email?.trim() || "";
  const phoneVal = phone?.trim() || "";

  const handleCopyPhone = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (phoneVal && typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(phoneVal).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const nameEl = hasName ? (
    <span className="block truncate text-sm font-semibold text-gray-900 dark:text-gray-100 hover:text-[#137BFF] dark:hover:text-[#60A5FA] transition-colors leading-tight">
      {displayName}
    </span>
  ) : (
    <EmptyDash />
  );

  return (
    <div className="min-w-0 w-full max-w-[260px] flex flex-col gap-1 overflow-hidden py-1">
      {onNameClick && hasName ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNameClick();
          }}
          className="min-w-0 text-left hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#137BFF]/40 rounded-[2px]"
        >
          {nameEl}
        </button>
      ) : (
        nameEl
      )}
      {emailVal ? (
        <span
          className={cn(
            "block w-full truncate text-[11px] text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors leading-tight cursor-default",
            emailMaxWidthClass
          )}
          title={emailVal}
        >
          {emailVal}
        </span>
      ) : (
        <EmptyDash label="No email" />
      )}
      {phoneVal ? (
        <div className="flex items-center gap-1.5 pt-0.5">
          <a
            href={`tel:${phoneVal.replace(/\s+/g, "")}`}
            onClick={(e) => e.stopPropagation()}
            title={`Call: ${phoneVal}`}
            className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold tracking-tight border border-emerald-300/80 dark:border-emerald-800/80 bg-gradient-to-r from-emerald-50/90 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 text-emerald-700 dark:text-emerald-300 hover:!bg-gradient-to-r hover:!from-emerald-500 hover:!to-teal-600 hover:!text-white hover:!border-emerald-600 hover:shadow-[0_4px_12px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 active:!scale-95 active:!from-emerald-600 active:!to-teal-700 transition-all duration-200 cursor-pointer shadow-2xs truncate max-w-[190px]"
          >
            <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400 group-hover:!text-white transition-colors shrink-0" strokeWidth={2.2} />
            <span className="truncate">{phoneVal}</span>
          </a>
          <button
            type="button"
            onClick={handleCopyPhone}
            title={copied ? "Copied to clipboard!" : "Copy phone number"}
            aria-label="Copy phone number"
            className={cn(
              "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-blue-200/90 dark:border-blue-800/80 bg-blue-50/80 dark:bg-blue-950/40 text-[#137BFF] dark:text-[#60A5FA] hover:!text-white hover:!border-[#137BFF] hover:!bg-[#137BFF] hover:shadow-[0_4px_10px_rgba(19,123,255,0.35)] hover:-translate-y-0.5 active:!scale-90 transition-all duration-200 cursor-pointer shadow-2xs",
              copied && "!border-emerald-500 !text-white !bg-emerald-500 hover:!bg-emerald-600"
            )}
          >
            {copied ? (
              <Check className="w-3 h-3 text-white" strokeWidth={2.5} />
            ) : (
              <Copy className="w-2.5 h-2.5" />
            )}
          </button>
        </div>
      ) : (
        <EmptyDash label="No phone" />
      )}
    </div>
  );
}

export function StatusBadgeCell({
  label,
  tone = "neutral",
  title,
  className,
}: {
  label?: string | null;
  tone?: "neutral" | "success" | "warning" | "danger" | "info" | "brand";
  title?: string;
  className?: string;
}) {
  if (!label) return <EmptyDash />;

  const tones: Record<string, string> = {
    neutral:
      "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200",
    success:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    warning:
      "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    danger: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
    info: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
    brand:
      "bg-[#3366CC]/10 text-[#3366CC] dark:bg-[#3366CC]/20 dark:text-[#8eb0ff]",
  };

  return (
    <span
      title={title || (typeof label === "string" ? label : undefined)}
      className={cn(
        "inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium leading-tight max-w-full",
        tones[tone],
        className
      )}
    >
      <span className="truncate max-w-[155px] inline-block">{label}</span>
    </span>
  );
}

export type IconAction = {
  key: string;
  icon: React.ReactNode;
  title: string;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
};

export function IconActionsCell({
  actions,
  align = "start",
  className,
}: {
  actions: IconAction[];
  align?: "start" | "end" | "center";
  className?: string;
}) {
  const justifyClass =
    align === "end"
      ? "justify-end"
      : align === "center"
      ? "justify-center"
      : "justify-start";

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 shrink-0",
        justifyClass,
        className
      )}
    >
      {actions.map((action) => (
        <button
          key={action.key}
          type="button"
          title={action.title}
          aria-label={action.title}
          disabled={action.disabled}
          onClick={(e) => {
            e.stopPropagation();
            action.onClick();
          }}
          className={cn(
            "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-md,4px)] border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 shadow-2xs transition-all duration-150 disabled:opacity-40 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#137BFF] cursor-pointer active:scale-90",
            action.className ||
              "hover:text-[#137BFF] hover:bg-[#EEF4FF] hover:border-[#137BFF] dark:hover:text-[#60A5FA] dark:hover:bg-[#137BFF]/20"
          )}
        >
          {action.icon}
        </button>
      ))}
    </div>
  );
}
