import React, { ReactNode } from "react";
import Link from "next/link";
import WorkspaceState from "./WorkspaceState";

export type ChartCardSpan = 3 | 4 | 6 | 8 | 12;

export interface ChartCardProps {
  title: string;
  unit?: string;
  children: ReactNode;
  href?: string;
  reportLabel?: string;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  /** 12-col grid span hint (consumer places in grid) */
  span?: ChartCardSpan;
  className?: string;
  actions?: ReactNode;
}

const spanClass: Record<ChartCardSpan, string> = {
  3: "lg:col-span-3",
  4: "lg:col-span-4",
  6: "lg:col-span-6",
  8: "lg:col-span-8",
  12: "lg:col-span-12",
};

/**
 * DS ChartCard shell — title, unit, chart slot, View report.
 * Chart series colours should come from getVizSeriesColors / assignVizColors.
 */
const ChartCard: React.FC<ChartCardProps> = ({
  title,
  unit,
  children,
  href,
  reportLabel = "View report",
  loading = false,
  error = false,
  onRetry,
  span = 12,
  className = "",
  actions,
}) => {
  return (
    <section
      className={[
        "flex flex-col rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)]",
        "bg-[var(--ui-surface,#fff)] shadow-[var(--ui-shadow-card)]",
        "p-[var(--space-card-pad,12px)] gap-3",
        spanClass[span],
        className,
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="t-h3 text-[var(--ui-text,#181818)] m-0">{title}</h3>
          {unit ? <p className="t-caption text-[var(--ui-text-sub,#444)] m-0 mt-0.5">{unit}</p> : null}
        </div>
        {actions}
      </div>

      <div className="min-h-[180px] flex-1">
        {loading ? (
          <WorkspaceState variant="loading" title="Loading chart…" />
        ) : error ? (
          <WorkspaceState
            variant="error"
            title="Couldn't load this chart"
            description="Try again. The rest of the dashboard stays available."
            actionLabel={onRetry ? "Retry" : undefined}
            onAction={onRetry}
          />
        ) : (
          children
        )}
      </div>

      {href ? (
        <Link
          href={href}
          className="t-caption text-[var(--ui-link,#0B5CAB)] hover:underline self-start"
        >
          {reportLabel}
        </Link>
      ) : null}
    </section>
  );
};

export default ChartCard;
