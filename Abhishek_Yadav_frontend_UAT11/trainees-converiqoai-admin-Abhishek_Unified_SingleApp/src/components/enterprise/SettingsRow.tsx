"use client";

import React, { ReactNode } from "react";

export interface SettingsRowProps {
  label: string;
  description?: string;
  /** Control on the right (SegmentedControl, Switch, etc.) */
  control: ReactNode;
  className?: string;
}

/**
 * DS Settings row — label/help left, control right. Min height --settings-row-min-height.
 */
const SettingsRow: React.FC<SettingsRowProps> = ({
  label,
  description,
  control,
  className = "",
}) => {
  return (
    <div
      className={[
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3",
        "min-h-[var(--settings-row-min-height,56px)] py-3",
        "border-b border-[var(--ui-border,#E5E5E5)] last:border-b-0",
        className,
      ].join(" ")}
    >
      <div className="min-w-0 pr-2">
        <div className="text-[13px] font-medium text-[var(--ui-text,#181818)]">{label}</div>
        {description ? (
          <p className="t-caption text-[var(--ui-text-sub,#444)] mt-0.5 mb-0">{description}</p>
        ) : null}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
};

export default SettingsRow;
