"use client";
import React, { useRef, KeyboardEvent } from "react";

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
}

/**
 * In-page DS Tabs: 13px labels, 3px ui-accent underline, optional counts.
 * Overflow scrolls horizontally; tabs never wrap.
 */
const Tabs: React.FC<TabsProps> = ({ tabs, active, onChange, className = "" }) => {
  const listRef = useRef<HTMLDivElement>(null);

  const enabled = tabs.filter((t) => !t.disabled);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const idx = enabled.findIndex((t) => t.id === id);
    if (idx < 0) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const next = enabled[(idx + delta + enabled.length) % enabled.length];
      onChange(next.id);
      const btn = listRef.current?.querySelector<HTMLButtonElement>(`[data-tab-id="${next.id}"]`);
      btn?.focus();
    }
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      className={[
        "flex flex-nowrap items-end gap-5 overflow-x-auto border-b border-[var(--ui-border,#E5E5E5)]",
        className,
      ].join(" ")}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            data-tab-id={tab.id}
            aria-selected={isActive}
            disabled={tab.disabled}
            tabIndex={isActive ? 0 : -1}
            onClick={() => !tab.disabled && onChange(tab.id)}
            onKeyDown={(e) => onKeyDown(e, tab.id)}
            className={[
              "relative shrink-0 pb-2 text-[13px] leading-5 whitespace-nowrap",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-accent,#0B5FD3)]",
              tab.disabled
                ? "text-[var(--ui-text-faint,#6B6B6B)] cursor-not-allowed"
                : isActive
                  ? "font-semibold text-[var(--ui-text,#181818)]"
                  : "font-normal text-[var(--ui-text-sub,#444)] hover:text-[var(--ui-text,#181818)]",
            ].join(" ")}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span className="ml-1.5 text-xs text-[var(--ui-text-sub,#444)] font-normal">{tab.count}</span>
            )}
            {isActive && (
              <span
                className="absolute left-0 right-0 bottom-0 h-[3px] rounded-t-sm bg-[var(--ui-accent,#0B5FD3)]"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;
