"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface ModuleBarTab {
  id?: string;
  name: string;
  href: string;
  count?: number;
}

export interface ModuleBarProps {
  /** Module title at 16px (DS) */
  moduleName?: string;
  tabs: ModuleBarTab[];
  /** Override active detection; defaults to pathname match */
  activeHref?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * DS module tab strip: 40px, brand-blue bottom rule, active = 3px ui-accent top bar + tint.
 * Does not invent routes — consumers pass existing hrefs only.
 */
export default function ModuleBar({
  moduleName,
  tabs,
  activeHref,
  className = "",
  ariaLabel = "Module tabs",
}: ModuleBarProps) {
  const pathname = usePathname() || "";

  const isActive = (href: string) => {
    if (activeHref) return activeHref === href;
    return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  };

  return (
    <div
      className={[
        "w-full shrink-0 bg-[var(--ui-shell,#fff)] dark:bg-[var(--ui-shell,#0B1730)]",
        "border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]",
        className,
      ].join(" ")}
      style={{ minHeight: "var(--module-bar-height, 40px)" }}
      data-module-bar="true"
      suppressHydrationWarning
    >
      <div className="flex h-[var(--module-bar-height,40px)] items-stretch gap-3 px-3 sm:px-4 overflow-hidden">
        {moduleName ? (
          <div className="hidden sm:flex items-center shrink-0 pr-2 border-r border-[var(--ui-border,#E5E5E5)]">
            <span className="text-base font-normal text-[var(--ui-text,#181818)] whitespace-nowrap">
              {moduleName}
            </span>
          </div>
        ) : null}

        <nav
          className="flex flex-1 items-stretch gap-0 overflow-x-auto hide-scrollbar min-w-0"
          aria-label={ariaLabel}
        >
          {tabs.map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch
                aria-current={active ? "page" : undefined}
                className={[
                  "relative inline-flex items-center gap-1.5 px-3 text-[13px] leading-5 whitespace-nowrap shrink-0",
                  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ui-accent,#0B5FD3)]",
                  active
                    ? "font-semibold text-[var(--ui-text,#181818)] bg-[var(--ui-accent-tint,rgba(11,95,211,0.08))]"
                    : "font-normal text-[var(--ui-text-sub,#444)] hover:text-[var(--ui-text,#181818)]",
                ].join(" ")}
              >
                {active && (
                  <span
                    className="absolute left-0 right-0 top-0 h-[3px] bg-[var(--ui-accent,#0B5FD3)]"
                    aria-hidden="true"
                  />
                )}
                <span>{tab.name}</span>
                {typeof tab.count === "number" && (
                  <span className="text-xs text-[var(--ui-text-sub,#444)] font-normal">{tab.count}</span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
