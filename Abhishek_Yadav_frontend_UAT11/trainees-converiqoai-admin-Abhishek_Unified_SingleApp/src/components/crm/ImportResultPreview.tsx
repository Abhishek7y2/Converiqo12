"use client";

import React from "react";
import { X } from "lucide-react";

export type ImportResultSummary = {
  inserted: number;
  duplicatesSkipped: number;
  emptySkipped: number;
  rowsRead: number;
  errors: string[];
};

type Props = {
  result: ImportResultSummary;
  onDismiss: () => void;
  /** Panel title — default "Import result" */
  title?: string;
  /** Override first stat label — default "Imported" (use "Ready" for campaign audience) */
  insertedLabel?: string;
  duplicatesLabel?: string;
};

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-[88px] flex-col gap-0.5">
      <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--ui-text-sub,#444)]">
        {label}
      </span>
      <span className="text-[18px] font-normal tabular-nums leading-none text-[var(--ui-metric,#0B5C55)]">
        {value.toLocaleString("en-US")}
      </span>
    </div>
  );
}

/**
 * Enterprise import outcome panel — summary counts + scrollable row issues.
 */
export default function ImportResultPreview({
  result,
  onDismiss,
  title = "Import result",
  insertedLabel = "Imported",
  duplicatesLabel = "Duplicates skipped",
}: Props) {
  const issueCount = result.errors.length;
  const hasIssues = issueCount > 0;

  return (
    <div
      className="overflow-hidden rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface,#fff)] shadow-[var(--ui-shadow-card)] dark:bg-[var(--ui-surface,#0E1C33)]"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] px-3 py-2.5 dark:bg-[var(--ui-surface-sub,#13243F)]">
        <div className="min-w-0">
          <h3 className="m-0 text-[13px] font-semibold text-[var(--ui-text,#181818)] dark:text-[var(--ui-text,#E7ECF1)]">
            {title}
          </h3>
          <p className="t-caption m-0 mt-0.5 text-[var(--ui-text-sub,#444)]">
            {result.rowsRead > 0
              ? `${result.rowsRead.toLocaleString("en-US")} row${result.rowsRead === 1 ? "" : "s"} read`
              : "Upload finished"}
            {hasIssues ? " · review row issues below" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss import result"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-md,4px)] text-[var(--ui-text-faint,#6B6B6B)] hover:bg-[var(--ui-neutral-soft,#ECEBEA)] hover:text-[var(--ui-text,#181818)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>

      <div className="flex flex-wrap gap-4 px-3 py-3">
        <Stat label={insertedLabel} value={result.inserted} />
        <Stat label={duplicatesLabel} value={result.duplicatesSkipped} />
        <Stat label="Row issues" value={issueCount} />
        <Stat label="Empty skipped" value={result.emptySkipped} />
      </div>

      {hasIssues ? (
        <div className="border-t border-[var(--ui-border,#E5E5E5)] px-3 py-2.5">
          <p className="m-0 mb-1.5 text-[12px] font-semibold text-[var(--ui-text,#181818)]">
            Row issues
          </p>
          <ul className="m-0 max-h-[168px] list-none space-y-1.5 overflow-y-auto p-0">
            {result.errors.map((msg, i) => (
              <li
                key={`${i}-${msg.slice(0, 24)}`}
                className="rounded-[var(--radius-md,4px)] border border-[var(--ui-negative,#BA0517)]/20 bg-[var(--ui-negative-soft,#FDEDEE)] px-2.5 py-1.5 text-[12px] leading-snug text-[var(--ui-negative,#BA0517)]"
              >
                {msg}
              </li>
            ))}
          </ul>
          {issueCount >= 50 ? (
            <p className="t-caption m-0 mt-2 text-[var(--ui-text-faint,#6B6B6B)]">
              Showing first 50 issues — fix these rows and re-upload
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
