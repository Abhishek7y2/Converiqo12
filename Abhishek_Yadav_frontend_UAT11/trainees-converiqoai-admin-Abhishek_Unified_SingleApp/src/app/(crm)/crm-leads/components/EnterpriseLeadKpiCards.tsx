"use client";

import React, { useMemo, type ReactNode } from "react";
import {
  HiUserGroup,
  HiUserPlus,
  HiArrowPath,
  HiCheckBadge,
  HiUserMinus,
  HiChartPie,
  HiOutlineUserGroup,
  HiOutlineBriefcase,
  HiArrowTrendingUp,
} from "react-icons/hi2";

export type LeadKpiMetrics = {
  totalLeads: number;
  conversionRate: number;
};

export type EnterpriseLeadKpiCardsProps = {
  leadMetrics: LeadKpiMetrics;
  statusCounts: Record<string, number>;
  assignmentCounts: { assigned: number; unassigned: number };
  ownerCounts: Record<string, number>;
  agentCounts: Record<string, number>;
  statusFilter: string;
  agentFilter: string;
  ownerFilter: string;
  onStatusFilter: (status: string) => void;
  onAgentFilter: (agent: string) => void;
  onOwnerFilter: (owner: string) => void;
  /** True while leads are fetching; shows skeletons on first load, soft opacity on refresh */
  isLoading?: boolean;
  /** True when we already have rows (stale-while-revalidate; avoid zero flash) */
  hasData?: boolean;
};

const FIXED_STATUS_ALIASES: Record<string, string[]> = {
  new: ["new"],
  in_progress: ["in_progress", "in-progress", "in process", "inprogress"],
  completed: ["completed", "complete", "closed won", "won", "successful", "sale"],
};

function normalizeStatusKey(value: string): string {
  return value.toLowerCase().trim().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function safeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatCount(value: unknown): string {
  return safeNumber(value).toLocaleString();
}

function formatPercent(value: unknown): string {
  const n = safeNumber(value);
  return `${n.toLocaleString(undefined, {
    minimumFractionDigits: n % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  })}%`;
}

function resolveStatusAggregate(
  statusCounts: Record<string, number>,
  aliases: string[],
  preferredKey?: string
): { count: number; filterKey: string } {
  const aliasNorms = new Set(aliases.map(normalizeStatusKey));
  let count = 0;
  let bestKey = preferredKey ?? aliases[0] ?? "all";
  let bestCount = -1;
  let preferredFound: string | null = null;

  for (const [rawKey, rawCount] of Object.entries(statusCounts || {})) {
    const norm = normalizeStatusKey(rawKey);
    if (!aliasNorms.has(norm)) continue;
    const n = safeNumber(rawCount);
    count += n;
    if (n > bestCount) {
      bestCount = n;
      bestKey = rawKey.toLowerCase();
    }
    if (preferredKey && norm === normalizeStatusKey(preferredKey)) {
      preferredFound = rawKey.toLowerCase();
    }
  }

  return { count, filterKey: preferredFound ?? bestKey };
}

function isFixedPipelineStatus(statusKey: string): boolean {
  const norm = normalizeStatusKey(statusKey);
  return Object.values(FIXED_STATUS_ALIASES).some((aliases) =>
    aliases.some((alias) => normalizeStatusKey(alias) === norm)
  );
}

function isInProgressFilter(filter: string): boolean {
  return FIXED_STATUS_ALIASES.in_progress.some(
    (alias) => normalizeStatusKey(alias) === normalizeStatusKey(filter)
  );
}

function isCompletedFilter(filter: string): boolean {
  return FIXED_STATUS_ALIASES.completed.some(
    (alias) => normalizeStatusKey(alias) === normalizeStatusKey(filter)
  );
}

type KpiCardDef = {
  key: string;
  label: string;
  subtext: string;
  value: string;
  icon: ReactNode;
  iconContainerClass: string;
  delta: string;
  deltaClass: string;
  active: boolean;
  onClick: () => void;
};

const OWNER_PILL_LIMIT = 6;
const AGENT_PILL_LIMIT = 4;

function KpiSkeletonCard() {
  return (
    <div
      className="flex flex-col justify-between overflow-hidden rounded-[4px] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] shadow-[0_2px_2px_rgba(0,0,0,0.06)] p-3 animate-pulse min-h-[112px]"
      aria-hidden="true"
    >
      <div className="flex justify-between items-start">
        <div className="space-y-1.5">
          <div className="h-3 w-20 bg-gray-200 dark:bg-gray-700 rounded-[2px]" />
          <div className="h-2.5 w-28 bg-gray-100 dark:bg-gray-800 rounded-[2px]" />
        </div>
        <div className="h-6 w-6 rounded-[4px] bg-gray-200 dark:bg-gray-700" />
      </div>
      <div className="my-2 h-8 w-16 bg-gray-200 dark:bg-gray-700 rounded-[2px]" />
      <div className="h-3 w-24 bg-gray-100 dark:bg-gray-800 rounded-[2px]" />
    </div>
  );
}

function PillSkeleton({ widthClass }: { widthClass: string }) {
  return (
    <span
      className={`inline-flex h-6 ${widthClass} rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse`}
      aria-hidden="true"
    />
  );
}

export default function EnterpriseLeadKpiCards({
  leadMetrics,
  statusCounts,
  assignmentCounts,
  ownerCounts,
  agentCounts,
  statusFilter,
  agentFilter,
  ownerFilter,
  onStatusFilter,
  onAgentFilter,
  onOwnerFilter,
  isLoading = false,
  hasData = false,
}: EnterpriseLeadKpiCardsProps) {
  const showSkeleton = isLoading && !hasData;
  const showRefreshing = isLoading && hasData;

  const newAgg = useMemo(
    () => resolveStatusAggregate(statusCounts || {}, FIXED_STATUS_ALIASES.new),
    [statusCounts]
  );
  const inProgressAgg = useMemo(
    () => resolveStatusAggregate(statusCounts || {}, FIXED_STATUS_ALIASES.in_progress),
    [statusCounts]
  );
  const completedAgg = useMemo(
    () =>
      resolveStatusAggregate(statusCounts || {}, FIXED_STATUS_ALIASES.completed, "completed"),
    [statusCounts]
  );

  const statusFilterLower = (statusFilter || "all").toLowerCase();
  const agentFilterSafe = agentFilter || "all";
  const ownerFilterSafe = ownerFilter || "all";

  const totalCount = safeNumber(leadMetrics?.totalLeads);

  const cards: KpiCardDef[] = [
    {
      key: "total",
      label: "Total Leads",
      subtext: "All pipeline leads",
      value: formatCount(leadMetrics?.totalLeads),
      icon: <HiUserGroup className="h-3.5 w-3.5" aria-hidden />,
      iconContainerClass: "bg-[#FDEBE7] text-[#B83A22] dark:bg-[#B83A22]/20 dark:text-[#ff8a73]",
      delta: "▲ 100% active pipeline",
      deltaClass: "text-[#1F6E3B] dark:text-[#65C58A]",
      active:
        statusFilterLower === "all" &&
        agentFilterSafe === "all" &&
        ownerFilterSafe === "all",
      onClick: () => {
        onStatusFilter("all");
        onAgentFilter("all");
        onOwnerFilter("all");
      },
    },
    {
      key: "new",
      label: "New Leads",
      subtext: "Awaiting outreach",
      value: formatCount(newAgg.count),
      icon: <HiUserPlus className="h-3.5 w-3.5" aria-hidden />,
      iconContainerClass: "bg-[#E8F1FF] text-[#0B5FD3] dark:bg-[#0B5FD3]/20 dark:text-[#75B5FF]",
      delta: newAgg.count > 0 ? "● Needs contact" : "✓ In touch",
      deltaClass: newAgg.count > 0 ? "text-[#8C4B02] dark:text-[#FF9F43]" : "text-[#1F6E3B] dark:text-[#65C58A]",
      active: statusFilterLower === "new",
      onClick: () => onStatusFilter(newAgg.filterKey || "new"),
    },
    {
      key: "in_progress",
      label: "In Progress",
      subtext: "Active discussions",
      value: formatCount(inProgressAgg.count),
      icon: <HiArrowPath className="h-3.5 w-3.5" aria-hidden />,
      iconContainerClass: "bg-[#FEF1E1] text-[#8C4B02] dark:bg-[#8C4B02]/20 dark:text-[#FF9F43]",
      delta: "● Active cadence",
      deltaClass: "text-[#8C4B02] dark:text-[#FF9F43]",
      active: isInProgressFilter(statusFilter || ""),
      onClick: () => onStatusFilter(inProgressAgg.filterKey || "in_progress"),
    },
    {
      key: "completed",
      label: "Converted Leads",
      subtext: "Closed opportunities",
      value: formatCount(completedAgg.count),
      icon: <HiCheckBadge className="h-3.5 w-3.5" aria-hidden />,
      iconContainerClass: "bg-[#E6F4EA] text-[#1F6E3B] dark:bg-[#1F6E3B]/20 dark:text-[#65C58A]",
      delta: "▲ Closed won",
      deltaClass: "text-[#1F6E3B] dark:text-[#65C58A]",
      active: isCompletedFilter(statusFilter || "") && statusFilterLower !== "converted",
      onClick: () => onStatusFilter(completedAgg.filterKey || "completed"),
    },
    {
      key: "unassigned",
      label: "Unassigned",
      subtext: "Awaiting rep owner",
      value: formatCount(assignmentCounts?.unassigned),
      icon: <HiUserMinus className="h-3.5 w-3.5" aria-hidden />,
      iconContainerClass: "bg-[#ECEBEA] text-[#444444] dark:bg-[#182A47] dark:text-[#A0AEBD]",
      delta: assignmentCounts?.unassigned > 0 ? "▼ Pending routing" : "✓ Fully assigned",
      deltaClass: assignmentCounts?.unassigned > 0 ? "text-[#BA0517] dark:text-[#FF6B6B]" : "text-[#1F6E3B] dark:text-[#65C58A]",
      active: statusFilterLower === "unassigned",
      onClick: () => onStatusFilter("unassigned"),
    },
    {
      key: "conversion",
      label: "Conversion Rate",
      subtext: "Lead-to-win ratio",
      value: formatPercent(leadMetrics?.conversionRate),
      icon: <HiChartPie className="h-3.5 w-3.5" aria-hidden />,
      iconContainerClass: "bg-[#F1EBFE] text-[#6D3FD8] dark:bg-[#6D3FD8]/20 dark:text-[#B5A5D0]",
      delta: "Target ≥15.0%",
      deltaClass: "text-[#1F6E3B] dark:text-[#65C58A]",
      active: statusFilterLower === "converted",
      onClick: () => onStatusFilter("converted"),
    },
  ];

  const extraStatusPills = useMemo(() => {
    const pills: { key: string; label: string; count: number; filterValue: string }[] = [];
    const counts = statusCounts || {};

    for (const [status, count] of Object.entries(counts)) {
      if (isFixedPipelineStatus(status)) continue;
      pills.push({
        key: `status-${status}`,
        label: status,
        count: safeNumber(count),
        filterValue: status.toLowerCase(),
      });
    }

    pills.push({
      key: "status-assigned",
      label: "Assigned",
      count: safeNumber(assignmentCounts?.assigned),
      filterValue: "assigned",
    });

    return pills.sort((a, b) => b.count - a.count);
  }, [statusCounts, assignmentCounts?.assigned]);

  const ownerPills = useMemo(() => {
    return Object.entries(ownerCounts || {})
      .sort(([, a], [, b]) => safeNumber(b) - safeNumber(a))
      .slice(0, OWNER_PILL_LIMIT)
      .map(([name, count]) => ({ name, count: safeNumber(count) }));
  }, [ownerCounts]);

  const agentPills = useMemo(() => {
    return Object.entries(agentCounts || {})
      .sort(([, a], [, b]) => safeNumber(b) - safeNumber(a))
      .slice(0, AGENT_PILL_LIMIT)
      .map(([name, count]) => ({ name, count: safeNumber(count) }));
  }, [agentCounts]);

  const ownersTotal = useMemo(
    () => Object.values(ownerCounts || {}).reduce((sum, n) => sum + safeNumber(n), 0),
    [ownerCounts]
  );

  return (
    <div
      className={`space-y-3 transition-opacity duration-200 ${showRefreshing ? "opacity-75" : "opacity-100"}`}
      aria-busy={isLoading || undefined}
    >
      {showRefreshing && (
        <div className="flex justify-end px-0.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ui-accent,#0B5FD3)] dark:text-[#7aa2e8]">
            <HiArrowPath className="h-3 w-3 animate-spin" aria-hidden />
            Updating metrics…
          </span>
        </div>
      )}

      {/* 6 ORBIT Enterprise MetricTiles (PDF Page 21) */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5"
        role="group"
        aria-label="Lead pipeline KPIs"
      >
        {showSkeleton
          ? Array.from({ length: 6 }).map((_, i) => <KpiSkeletonCard key={`sk-${i}`} />)
          : cards.map((card) => {
              return (
                <button
                  key={card.key}
                  type="button"
                  title={`${card.label} — click to filter`}
                  onClick={card.onClick}
                  disabled={showSkeleton}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-[4px] border p-3 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]/40 min-h-[112px] disabled:pointer-events-none ${
                    card.active
                      ? "border-[var(--ui-accent,#0B5FD3)] ring-1 ring-[var(--ui-accent,#0B5FD3)]/35 bg-[var(--ui-accent-soft,#EEF4FF)] dark:bg-[var(--ui-accent,#0B5FD3)]/15 shadow-sm"
                      : "border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] shadow-[0_2px_2px_rgba(0,0,0,0.06)] hover:border-[var(--ui-border-strong,#C9C9C9)] dark:hover:border-[#34507A]"
                  }`}
                >
                  {/* Top line: Title & Icon Disc */}
                  <div className="flex items-start justify-between gap-1 w-full">
                    <div className="min-w-0 pr-1">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] truncate">
                        {card.label}
                      </span>
                      <span className="block text-[11px] font-normal text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] truncate">
                        {card.subtext}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center justify-center h-6 w-6 shrink-0 rounded-[4px] ${card.iconContainerClass}`}
                      aria-hidden="true"
                    >
                      {card.icon}
                    </span>
                  </div>

                  {/* Value: Large light-weight ui-metric figure (PDF Page 21) */}
                  <div className="my-1.5">
                    <span className="text-[32px] sm:text-[36px] font-light leading-none tracking-tight text-[var(--ui-metric,#0B5C55)] dark:text-[#5FD4C9] tabular-nums">
                      {card.value}
                    </span>
                  </div>

                  {/* Delta & Filter Indicator */}
                  <div className="flex items-center justify-between pt-1 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] w-full text-[11px]">
                    <span className={`inline-flex items-center gap-1 font-medium truncate ${card.deltaClass}`}>
                      {card.delta}
                    </span>
                    <span className="text-[var(--ui-link,#0B5CAB)] dark:text-[#75B5FF] text-[10px] font-medium shrink-0 ml-1 group-hover:underline">
                      {card.active ? "Active" : "Filter"}
                    </span>
                  </div>
                </button>
              );
            })}
      </div>

      {/* Scoped-View Filter Chips (PDF Page 20 & 22) */}
      {showSkeleton ? (
        <div className="flex flex-wrap items-center gap-1.5" aria-hidden="true">
          <PillSkeleton widthClass="w-24" />
          <PillSkeleton widthClass="w-16" />
          <PillSkeleton widthClass="w-28" />
          <PillSkeleton widthClass="w-36" />
        </div>
      ) : (
        (extraStatusPills.length > 0 || ownerPills.length > 0 || agentPills.length > 0) && (
          <div className="space-y-1.5 pt-0.5">
            {extraStatusPills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] mr-1">
                  <HiOutlineBriefcase className="h-3.5 w-3.5 text-[var(--ui-text-sub,#444444)]" aria-hidden />
                  Lead Status:
                </span>
                {extraStatusPills.map((pill) => {
                  const active = statusFilterLower === pill.filterValue;
                  return (
                    <button
                      key={pill.key}
                      type="button"
                      title={`${pill.label}: ${pill.count} leads`}
                      onClick={() => onStatusFilter(pill.filterValue)}
                      className={`inline-flex items-center gap-1.5 h-6 rounded-full border px-2.5 text-[12px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]/40 ${
                        active
                          ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)] font-semibold shadow-xs ring-1 ring-[var(--ui-accent,#0B5FD3)]/25 dark:bg-[var(--ui-accent,#0B5FD3)]/20 dark:text-[#7aa2e8]"
                          : "border-[var(--ui-border,#E5E5E5)] bg-white text-[var(--ui-text,#181818)] hover:bg-[#F3F3F3] dark:border-[#22365A] dark:bg-[#0E1C33] dark:text-[#E7ECF1] dark:hover:bg-[#13243F]"
                      }`}
                    >
                      <span className="capitalize">{pill.label}</span>
                      <span className="rounded-full bg-[var(--ui-neutral-soft,#ECEBEA)] dark:bg-[#182A47] px-1.5 py-0.2 text-[10px] font-normal tabular-nums text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
                        {formatCount(pill.count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {(ownerPills.length > 0 || agentPills.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] mr-1">
                  <HiOutlineUserGroup className="h-3.5 w-3.5 text-[var(--ui-text-sub,#444444)]" aria-hidden />
                  Ownership:
                </span>
                {ownersTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => onOwnerFilter("all")}
                    className={`inline-flex items-center gap-1.5 h-6 rounded-full border px-2.5 text-[12px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]/40 ${
                      ownerFilterSafe === "all"
                        ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)] font-semibold dark:bg-[var(--ui-accent,#0B5FD3)]/20 dark:text-[#7aa2e8]"
                        : "border-[var(--ui-border,#E5E5E5)] bg-white text-[var(--ui-text,#181818)] hover:bg-[#F3F3F3] dark:border-[#22365A] dark:bg-[#0E1C33] dark:text-[#E7ECF1] dark:hover:bg-[#13243F]"
                    }`}
                  >
                    <span>All Reps</span>
                    <span className="rounded-full bg-[var(--ui-neutral-soft,#ECEBEA)] dark:bg-[#182A47] px-1.5 py-0.2 text-[10px] font-normal tabular-nums text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
                      {formatCount(ownersTotal)}
                    </span>
                  </button>
                )}
                {ownerPills.map((owner) => {
                  const active = ownerFilterSafe === owner.name;
                  return (
                    <button
                      key={`owner-${owner.name}`}
                      type="button"
                      title={`Filter by owner: ${owner.name}`}
                      onClick={() => onOwnerFilter(active ? "all" : owner.name)}
                      className={`inline-flex items-center gap-1.5 h-6 rounded-full border px-2.5 text-[12px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)]/40 ${
                        active
                          ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent-soft,#EEF4FF)] text-[var(--ui-accent,#0B5FD3)] font-semibold dark:bg-[var(--ui-accent,#0B5FD3)]/20 dark:text-[#7aa2e8]"
                          : "border-[var(--ui-border,#E5E5E5)] bg-white text-[var(--ui-text,#181818)] hover:bg-[#F3F3F3] dark:border-[#22365A] dark:bg-[#0E1C33] dark:text-[#E7ECF1] dark:hover:bg-[#13243F]"
                      }`}
                    >
                      <span className="truncate max-w-[120px]">{owner.name}</span>
                      <span className="rounded-full bg-[var(--ui-neutral-soft,#ECEBEA)] dark:bg-[#182A47] px-1.5 py-0.2 text-[10px] font-normal tabular-nums text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
                        {formatCount(owner.count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
