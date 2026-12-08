"use client";
import React, { KeyboardEvent, ReactNode, useId } from "react";

export interface SegmentedOption<T extends string = string> {
  value: T;
  label?: string;
  icon?: ReactNode;
  /** Accessible name when icon-only */
  ariaLabel?: string;
  /** Tooltip / title */
  title?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** Accessible name for the group */
  "aria-label"?: string;
}

/**
 * 2–4 mutually exclusive options. Arrow keys move and apply immediately (DS).
 * Theme switcher order when used for theme: Match system, Light, Dark.
 */
function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  className = "",
  "aria-label": ariaLabel = "Options",
}: SegmentedControlProps<T>) {
  const groupId = useId();
  const enabled = options.filter((o) => !o.disabled);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, current: T) => {
    const idx = enabled.findIndex((o) => o.value === current);
    if (idx < 0) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const next = enabled[(idx + delta + enabled.length) % enabled.length];
      onChange(next.value);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      id={groupId}
      className={[
        "inline-flex h-[var(--control-height,32px)] items-center gap-0.5 p-0.5 rounded-[var(--radius-md,4px)]",
        "border border-[var(--ui-border-strong,#C9C9C9)] bg-[var(--ui-surface,#fff)]",
        className,
      ].join(" ")}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        const label = opt.label ?? opt.ariaLabel ?? String(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={opt.ariaLabel ?? label}
            title={opt.title ?? label}
            disabled={opt.disabled}
            onClick={() => !opt.disabled && onChange(opt.value)}
            onKeyDown={(e) => onKeyDown(e, opt.value)}
            className={[
              "inline-flex h-full min-w-[2rem] items-center justify-center gap-1 px-2.5 rounded-[var(--radius-sm,2px)] text-[13px] leading-5",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ui-accent,#0B5FD3)]",
              opt.disabled
                ? "text-[var(--ui-text-faint,#6B6B6B)] cursor-not-allowed"
                : selected
                  ? "bg-[var(--ui-neutral-soft,#ECEBEA)] text-[var(--ui-text,#181818)] font-semibold"
                  : "text-[var(--ui-text-sub,#444)] font-normal hover:text-[var(--ui-text,#181818)]",
            ].join(" ")}
          >
            {opt.icon}
            {opt.label ? <span>{opt.label}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
