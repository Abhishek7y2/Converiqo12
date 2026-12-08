import React, { ReactNode } from "react";
import { RecordTile, type RecordType } from "@/components/ui/chip/Chip";
import { ButtonGroup } from "@/components/ui/button/Button";

export interface EnterprisePageHeaderProps {
  recordType?: RecordType;
  recordIcon?: ReactNode;
  /** Uppercase object label — DS eyebrow */
  eyebrow?: string;
  title: ReactNode;
  /** Caption meta e.g. "48 items · Sorted by Score" */
  meta?: ReactNode;
  /** Secondary actions + at most one primary (caller orders) */
  actions?: ReactNode;
  /** Optional filter row under hairline */
  filters?: ReactNode;
  /** Last three breadcrumb levels only (DS) */
  breadcrumbs?: Array<{ label: string; href?: string }>;
  className?: string;
}

/**
 * DS PageHeader anatomy in a card. Additive — does not replace legacy PageHeader.
 */
const EnterprisePageHeader: React.FC<EnterprisePageHeaderProps> = ({
  recordType = "dashboard",
  recordIcon,
  eyebrow,
  title,
  meta,
  actions,
  filters,
  breadcrumbs,
  className = "",
}) => {
  return (
    <header
      className={[
        "rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)]",
        "bg-[var(--ui-surface,#fff)] shadow-[var(--ui-shadow-card)]",
        "px-[var(--space-card-pad,12px)] py-[var(--space-card-pad,12px)]",
        className,
      ].join(" ")}
    >
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="mb-2 text-xs text-[var(--ui-text-sub,#444)]" aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1">
            {breadcrumbs.slice(-3).map((crumb, i, arr) => (
              <li key={`${crumb.label}-${i}`} className="inline-flex items-center gap-1">
                {crumb.href && i < arr.length - 1 ? (
                  <a href={crumb.href} className="text-[var(--ui-link,#0B5CAB)] hover:underline">
                    {crumb.label}
                  </a>
                ) : (
                  <span className={i === arr.length - 1 ? "text-[var(--ui-text,#181818)]" : undefined}>
                    {crumb.label}
                  </span>
                )}
                {i < arr.length - 1 && <span aria-hidden>/</span>}
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <RecordTile type={recordType} icon={recordIcon} />
          <div className="min-w-0">
            {eyebrow ? <div className="t-eyebrow mb-0.5">{eyebrow}</div> : null}
            <h1 className="t-page text-[var(--ui-text,#181818)] m-0 truncate">{title}</h1>
            {meta ? (
              <p className="t-caption text-[var(--ui-text-sub,#444)] mt-1 mb-0">{meta}</p>
            ) : null}
          </div>
        </div>
        {actions ? <ButtonGroup className="shrink-0">{actions}</ButtonGroup> : null}
      </div>

      {filters ? (
        <div className="mt-3 pt-3 border-t border-[var(--ui-border,#E5E5E5)]">{filters}</div>
      ) : null}
    </header>
  );
};

export default EnterprisePageHeader;
