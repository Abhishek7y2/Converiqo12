"use client";

import React, { ReactNode } from "react";
import Link from "next/link";

export type SettingsNavItem = {
  id: string;
  label: string;
  href?: string;
};

export interface SettingsLayoutProps {
  title: string;
  description?: string;
  nav: SettingsNavItem[];
  activeId: string;
  onNavChange?: (id: string) => void;
  children: ReactNode;
  /** Device-local disclaimer etc. */
  footerNote?: ReactNode;
  className?: string;
}

/**
 * DS Settings shell — left nav + content. Nav width via --settings-nav-width.
 */
const SettingsLayout: React.FC<SettingsLayoutProps> = ({
  title,
  description,
  nav,
  activeId,
  onNavChange,
  children,
  footerNote,
  className = "",
}) => {
  return (
    <div
      className={[
        "rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)]",
        "bg-[var(--ui-surface,#fff)] shadow-[var(--ui-shadow-card)] overflow-hidden",
        className,
      ].join(" ")}
    >
      <div className="border-b border-[var(--ui-border,#E5E5E5)] px-[var(--space-card-pad,12px)] py-3">
        <h1 className="t-page text-[var(--ui-text,#181818)] m-0">{title}</h1>
        {description ? (
          <p className="t-caption text-[var(--ui-text-sub,#444)] mt-1 mb-0">{description}</p>
        ) : null}
      </div>

      <div className="flex flex-col md:flex-row min-h-[420px]">
        <nav
          className="md:w-[var(--settings-nav-width,240px)] shrink-0 border-b md:border-b-0 md:border-r border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] p-2"
          aria-label="Settings sections"
        >
          <ul className="flex md:flex-col gap-0.5 overflow-x-auto md:overflow-visible">
            {nav.map((item) => {
              const active = item.id === activeId;
              const className = [
                "block w-full text-left px-3 py-2 rounded-[var(--radius-md,4px)] text-[13px]",
                active
                  ? "bg-[var(--ui-surface,#fff)] text-[var(--ui-text,#181818)] font-semibold shadow-[var(--ui-shadow-card)]"
                  : "text-[var(--ui-text-sub,#444)] hover:bg-[var(--ui-accent-soft,#EEF4FF)]",
              ].join(" ");
              if (item.href) {
                return (
                  <li key={item.id}>
                    <Link href={item.href} className={className}>
                      {item.label}
                    </Link>
                  </li>
                );
              }
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={className}
                    aria-current={active ? "page" : undefined}
                    onClick={() => onNavChange?.(item.id)}
                  >
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex-1 min-w-0 p-[var(--space-card-pad,12px)] sm:p-5">
          {children}
          {footerNote ? (
            <p className="t-caption text-[var(--ui-text-faint,#6B6B6B)] mt-6 mb-0 border-t border-[var(--ui-border,#E5E5E5)] pt-3">
              {footerNote}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default SettingsLayout;
