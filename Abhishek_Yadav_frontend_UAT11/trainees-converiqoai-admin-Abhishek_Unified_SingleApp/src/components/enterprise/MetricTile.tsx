import React, { ReactNode } from "react";
import Link from "next/link";
import { Expand } from "lucide-react";

export interface MetricTileProps {
  /** Card title (card-title style) */
  label: string;
  /** Pre-formatted value (caller applies locale grouping) */
  value: ReactNode;
  /** Unit / caption under title */
  unit?: string;
  /** Absolute or % change; positive → ▲ ui-positive */
  delta?: number | null;
  /** e.g. "vs previous 30 days" */
  deltaLabel?: string;
  /** When set, use absolute change text instead of % for small bases */
  deltaAbsolute?: string;
  href?: string;
  reportLabel?: string;
  loading?: boolean;
  className?: string;
  /** Optional expand control (visual only unless onExpand) */
  onExpand?: () => void;
}

function formatDelta(delta: number, deltaAbsolute?: string, deltaLabel?: string) {
  if (deltaAbsolute) {
    const pos = !deltaAbsolute.trim().startsWith("-");
    return {
      text: `${pos ? "▲" : "▼"} ${deltaAbsolute}${deltaLabel ? ` ${deltaLabel}` : ""}`,
      positive: pos,
    };
  }
  const pos = delta >= 0;
  const pct = `${Math.abs(delta).toFixed(delta % 1 === 0 ? 0 : 1)}%`;
  return {
    text: `${pos ? "▲" : "▼"} ${pct}${deltaLabel ? ` ${deltaLabel}` : ""}`,
    positive: pos,
  };
}

/**
 * DS MetricTile — one headline number per dashboard idea, ui-metric ink.
 */
const MetricTile: React.FC<MetricTileProps> = ({
  label,
  value,
  unit,
  delta,
  deltaLabel = "vs previous period",
  deltaAbsolute,
  href,
  reportLabel = "View report",
  loading = false,
  className = "",
  onExpand,
}) => {
  const valueStr = typeof value === "string" || typeof value === "number" ? String(value) : null;
  const metricSize =
    valueStr && valueStr.length > 8
      ? "text-[40px]"
      : valueStr && valueStr.length > 5
        ? "text-[44px]"
        : "text-[48px]";

  const deltaInfo =
    delta !== undefined && delta !== null
      ? formatDelta(delta, deltaAbsolute, deltaLabel)
      : null;

  const inner = (
    <div
      className={[
        "relative flex flex-col h-full min-h-[140px] rounded-[var(--radius-md,4px)]",
        "border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface,#fff)]",
        "shadow-[var(--ui-shadow-card)] p-[var(--space-card-pad,12px)]",
        href ? "hover:border-[var(--ui-accent,#0B5FD3)] transition-colors" : "",
        className,
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="t-h3 text-[var(--ui-text,#181818)] m-0 truncate">{label}</h3>
          {unit ? <p className="t-caption text-[var(--ui-text-sub,#444)] m-0 mt-0.5">{unit}</p> : null}
        </div>
        {onExpand ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onExpand();
            }}
            className="p-1 rounded-[var(--radius-md,4px)] text-[var(--ui-text-faint,#6B6B6B)] hover:text-[var(--ui-text,#181818)]"
            aria-label="Expand metric"
          >
            <Expand className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center py-2">
        {loading ? (
          <div className="h-12 w-24 rounded bg-[var(--ui-surface-sub,#F3F3F3)] animate-pulse" />
        ) : (
          <div
            className={`t-metric ${metricSize} leading-none text-[var(--ui-metric,#0B5C55)] tabular-nums`}
          >
            {value}
          </div>
        )}
      </div>

      {deltaInfo ? (
        <p
          className={`t-caption m-0 mb-1 ${
            deltaInfo.positive
              ? "text-[var(--ui-positive,#2E844A)]"
              : "text-[var(--ui-negative,#BA0517)]"
          }`}
        >
          {deltaInfo.text}
        </p>
      ) : (
        <div className="h-4" />
      )}

      {href ? (
        <span className="t-caption text-[var(--ui-link,#0B5CAB)] mt-auto">{reportLabel}</span>
      ) : null}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full no-underline">
        {inner}
      </Link>
    );
  }
  return inner;
};

export default MetricTile;
