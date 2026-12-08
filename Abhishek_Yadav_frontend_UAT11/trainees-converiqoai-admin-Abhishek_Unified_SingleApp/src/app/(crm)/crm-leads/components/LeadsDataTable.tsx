"use client";

import React, { useMemo } from "react";
import {
  Phone,
  Pencil,
  Trash2,
  Archive,
  Clock3,
  Loader2,
} from "lucide-react";
import {
  EnterpriseDataTable,
  EnterprisePagination,
  WorkspaceState,
  type ColumnDef,
  type SortState,
  ContactCell,
  TextCell,
  EmptyDash,
  StatusBadgeCell,
  IconActionsCell,
} from "@/components/enterprise";
import type { LeadLike } from "./leadTypes";
import {
  getLeadInterest,
  getLeadOwner,
  isLeadAssigned,
  getLeadSource,
  getLeadCampaignName,
  getLeadStatusLabel,
  getWhatsAppStatus,
  formatLeadDateTimeIST,
  statusTone,
  sourceTone,
  waTone,
} from "./leadTableHelpers";

export type LeadsDataTableProps = {
  leads: LeadLike[];
  loading: boolean;
  selectedIds: Array<string | number>;
  allSelected: boolean;
  onSelectAll: (checked: boolean) => void;
  onSelectOne: (id: string | number, checked: boolean) => void;
  sort: SortState;
  onSortChange: (next: SortState) => void;
  currentPage: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  getLeadScore: (lead: LeadLike) => number | string;
  isTrueDuplicate?: (lead: LeadLike) => boolean;
  onOpenLead: (lead: LeadLike) => void;
  onFollowUp: (lead: LeadLike) => void;
  onBook?: (lead: LeadLike) => void;
  onAssign?: (lead: LeadLike) => void;
  onEdit: (lead: LeadLike) => void;
  onDelete?: (lead: LeadLike) => void;
  onAppointments?: (lead: LeadLike) => void;
  onCreate: () => void;
  onOpenAiScope?: (lead: LeadLike) => void;
  mobileRender?: React.ReactNode;
};

export default function LeadsDataTable({
  leads,
  loading,
  selectedIds,
  allSelected,
  onSelectAll,
  onSelectOne,
  sort,
  onSortChange,
  currentPage,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  getLeadScore,
  onOpenLead,
  onFollowUp,
  onEdit,
  onDelete,
  onAssign,
  onCreate,
  onOpenAiScope,
  mobileRender,
}: LeadsDataTableProps) {
  const columns: ColumnDef<LeadLike>[] = useMemo(
    () => [
      {
        id: "index",
        header: "#",
        width: "48px",
        minWidth: "40px",
        align: "center",
        className: "text-center tabular-nums text-gray-500 dark:text-gray-400 font-medium text-xs",
        cell: (_lead, index) => (
          <span>{(currentPage - 1) * pageSize + (index ?? 0) + 1}</span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        width: onDelete ? "136px" : "104px",
        minWidth: onDelete ? "128px" : "96px",
        className: "!overflow-visible !max-w-none",
        headerClassName: "whitespace-nowrap",
        cell: (lead) => (
          <div className="flex items-center justify-start py-0.5">
            <IconActionsCell
              align="start"
              actions={[
                {
                  key: "call",
                  title: "Resend follow-up call",
                  icon: <Phone className="w-3.5 h-3.5" strokeWidth={2.2} />,
                  onClick: () => onFollowUp(lead),
                  className:
                    "border-emerald-200/90 dark:border-emerald-800/80 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:!bg-emerald-500 hover:!text-white hover:!border-emerald-500 hover:shadow-[0_4px_12px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 active:!scale-90 active:!bg-emerald-600 transition-all duration-200",
                },
                {
                  key: "edit",
                  title: "Edit lead",
                  icon: <Pencil className="w-3.5 h-3.5" strokeWidth={2.2} />,
                  onClick: () => onEdit(lead),
                  className:
                    "border-blue-200/90 dark:border-blue-800/80 bg-blue-50/90 dark:bg-blue-950/40 text-[#137BFF] dark:text-[#60A5FA] hover:!bg-[#137BFF] hover:!text-white hover:!border-[#137BFF] hover:shadow-[0_4px_12px_rgba(19,123,255,0.35)] hover:-translate-y-0.5 active:!scale-90 active:!bg-[#0E63D1] transition-all duration-200",
                },
                ...(onDelete
                  ? [
                      {
                        key: "delete",
                        title: "Delete lead",
                        icon: <Trash2 className="w-3.5 h-3.5" strokeWidth={2.2} />,
                        onClick: () => onDelete(lead),
                        className:
                          "border-rose-200/90 dark:border-rose-800/80 bg-rose-50/90 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:!bg-rose-500 hover:!text-white hover:!border-rose-500 hover:shadow-[0_4px_12px_rgba(244,63,94,0.35)] hover:-translate-y-0.5 active:!scale-90 active:!bg-rose-600 transition-all duration-200",
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        ),
      },
      {
        id: "contact",
        header: "Contact Details",
        sortable: true,
        width: "250px",
        minWidth: "220px",
        className: "!h-auto whitespace-normal align-top max-w-[260px]",
        headerClassName: "whitespace-nowrap",
        cell: (lead) => (
          <ContactCell
            name={lead.name}
            email={lead.email}
            phone={lead.phone}
            emailMaxWidthClass="max-w-[170px]"
            onNameClick={() => onOpenLead(lead)}
          />
        ),
      },
      {
        id: "company",
        header: "Company",
        sortable: true,
        width: "140px",
        minWidth: "120px",
        hiddenClassName: "hidden md:table-cell",
        cell: (lead) => {
          const comp = lead.company_name || (lead as { company?: string }).company || "";
          return comp ? <TextCell value={comp} truncate /> : <EmptyDash />;
        },
      },
      {
        id: "interest",
        header: "Area of Interest",
        sortable: true,
        width: "140px",
        minWidth: "120px",
        hiddenClassName: "hidden lg:table-cell",
        cell: (lead) => <TextCell value={getLeadInterest(lead)} truncate />,
      },
      {
        id: "source",
        header: "Lead Source",
        sortable: true,
        width: "185px",
        minWidth: "160px",
        className: "!max-w-[195px]",
        hiddenClassName: "hidden sm:table-cell",
        cell: (lead) => {
          const sourceLabel = getLeadSource(lead);
          if (!sourceLabel) return <EmptyDash />;
          const campaignName = getLeadCampaignName(lead);
          const tone = sourceTone(sourceLabel);
          const rawSource = typeof lead.source === "string" ? lead.source : sourceLabel;
          return (
            <div
              className="flex flex-col gap-0.5 items-start min-w-0 max-w-[180px] cursor-default"
              title={
                campaignName
                  ? `Source: ${rawSource}\nCampaign: ${campaignName}`
                  : `Source: ${rawSource}`
              }
            >
              <div className="min-w-0 max-w-full">
                <StatusBadgeCell
                  label={sourceLabel}
                  tone={tone}
                  title={`Source: ${rawSource}`}
                />
              </div>
              {campaignName && (
                <div
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400 min-w-0 max-w-[170px] cursor-help"
                  title={`Campaign: ${campaignName}`}
                >
                  <span className="text-[10px] text-blue-500 shrink-0">🎯</span>
                  <span className="truncate block max-w-[150px]">
                    {campaignName}
                  </span>
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "owner",
        header: "Assigned Owner",
        sortable: true,
        width: "200px",
        minWidth: "180px",
        hiddenClassName: "hidden xl:table-cell",
        className: "!overflow-visible",
        cell: (lead) => {
          const ownerName = getLeadOwner(lead);
          const assigned = isLeadAssigned(lead) || Boolean(ownerName);
          const assignTitle = assigned
            ? "Change owner / reassign"
            : "Assign owner";
          return (
            <div className="flex items-center gap-1 min-w-0 w-full">
              <div className="min-w-0 flex-1">
                {assigned ? (
                  <span
                    className="block min-w-0 truncate text-xs font-medium text-gray-800 dark:text-gray-200"
                    title={ownerName}
                  >
                    {ownerName || "Assigned"}
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-0.5 min-w-0 max-w-full text-xs font-medium text-amber-600 dark:text-amber-400"
                    title="Assignment pending"
                  >
                    <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="truncate">Assignment Pending</span>
                  </span>
                )}
              </div>
              {onAssign && (
                <button
                  type="button"
                  title={assignTitle}
                  aria-label={assignTitle}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAssign(lead);
                  }}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-amber-300/80 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 hover:!bg-[#137BFF] hover:!border-[#137BFF] hover:!text-white dark:hover:!bg-[#137BFF] dark:hover:!border-[#137BFF] dark:hover:!text-white hover:shadow-[0_4px_10px_rgba(19,123,255,0.35)] hover:-translate-y-0.5 active:!scale-90 active:!bg-[#0E63D1] transition-all duration-200 shadow-2xs focus:outline-none cursor-pointer"
                >
                  <Pencil className="h-3 w-3" strokeWidth={2.2} aria-hidden />
                </button>
              )}
            </div>
          );
        },
      },
      {
        id: "score",
        header: "Lead Score",
        sortable: true,
        width: "80px",
        minWidth: "75px",
        align: "right",
        hiddenClassName: "hidden lg:table-cell",
        cell: (lead) => {
          const score = getLeadScore(lead);
          const numeric =
            typeof score === "number" ? score : parseInt(String(score), 10) || 0;
          return (
            <span className="text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">
              {Math.min(Math.max(numeric, 0), 100)}%
            </span>
          );
        },
      },
      {
        id: "ai_intent",
        header: "AI Intent",
        sortable: true,
        width: "130px",
        minWidth: "120px",
        hiddenClassName: "hidden md:table-cell",
        cell: (lead) => {
          if (lead.intent_processing) {
            return (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                <Loader2 className="h-3 w-3 animate-spin" /> Pending…
              </span>
            );
          }
          const band = (lead.buying_intent_band || "").toString();
          const score =
            typeof lead.buying_intent_score === "number"
              ? lead.buying_intent_score
              : null;
          // Do not invent Cold(0%) — wait for auto acceleration
          if (!band && score === null) return <EmptyDash />;
          const label =
            band === "High"
              ? `🔥 High${score !== null ? ` (${Math.round(score)}%)` : ""}`
              : band === "Medium"
                ? `⚡ Medium${score !== null ? ` (${Math.round(score)}%)` : ""}`
                : band === "Cold"
                  ? `❄️ Cold${score !== null ? ` (${Math.round(score)}%)` : ""}`
                  : score !== null
                    ? `${Math.round(score)}%`
                    : band || "—";
          const tone =
            band === "High" ? "success" : band === "Medium" ? "warning" : "neutral";
          const tip = Array.isArray(lead.buying_intent_breakdown)
            ? lead.buying_intent_breakdown.filter(Boolean).join("\n")
            : undefined;
          return <StatusBadgeCell label={label} tone={tone} title={tip} />;
        },
      },
      {
        id: "ai_scope",
        header: "AI Scope",
        width: "160px",
        minWidth: "140px",
        hiddenClassName: "hidden lg:table-cell",
        cell: (lead) => {
          if (lead.scope_processing) {
            return (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                <Loader2 className="h-3 w-3 animate-spin" /> Pending…
              </span>
            );
          }
          const summary =
            lead.ai_scope_summary ||
            (typeof lead.ai_scope?.summary === "string" ? lead.ai_scope.summary : "") ||
            "";
          if (!summary) {
            if (lead.enrichment_processing || lead.intent_processing) {
              return (
                <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  Pending…
                </span>
              );
            }
            return onOpenAiScope ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAiScope(lead);
                }}
                className="text-[11px] font-medium text-[#3366CC] hover:underline"
              >
                Generate…
              </button>
            ) : (
              <EmptyDash />
            );
          }
          return (
            <button
              type="button"
              title={summary}
              onClick={(e) => {
                e.stopPropagation();
                onOpenAiScope?.(lead);
              }}
              className="max-w-[150px] truncate text-left text-xs font-medium text-[#3366CC] hover:underline dark:text-[#8eb0ff]"
            >
              {summary}
            </button>
          );
        },
      },
      {
        id: "enrichment",
        header: "Enrichment",
        sortable: true,
        width: "120px",
        minWidth: "110px",
        align: "center",
        hiddenClassName: "hidden md:table-cell",
        cell: (lead) => {
          if (lead.enrichment_processing || lead.enrichment_status === "in_progress") {
            return (
              <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-300">
                <Loader2 className="h-3 w-3 animate-spin" /> Scraping…
              </span>
            );
          }
          const label =
            lead.enrichment_display ||
            (lead.enrichment_status === "completed"
              ? "Fully Enriched"
              : lead.enrichment_status === "failed" || lead.enrichment_status === "partial"
                ? "Partial Enrichment"
                : lead.enriched
                  ? "Fully Enriched"
                  : "Not Enriched");
          const rateRaw =
            typeof lead.enrichment_match_rate === "number"
              ? lead.enrichment_match_rate
              : typeof lead.data_quality_score === "number"
                ? lead.data_quality_score
                : null;
          const rate =
            rateRaw !== null
              ? Math.min(100, Math.max(0, Math.round(Number(rateRaw))))
              : label === "Fully Enriched"
                ? 85
                : label === "Partial Enrichment"
                  ? 45
                  : 0;
          const tone =
            rate >= 70
              ? {
                  wrap: "bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
                  dot: "bg-emerald-500",
                }
              : rate >= 25
                ? {
                    wrap: "bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
                    dot: "bg-amber-500",
                  }
                : {
                    wrap: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200",
                    dot: "bg-gray-400",
                  };
          const tip = `Enrichment match rate ${rate}% · ${label}`;
          return (
            <span
              title={tip}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold leading-tight ${tone.wrap}`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden />
              <span className="tabular-nums tracking-tight">{rate}%</span>
            </span>
          );
        },
      },
      {
        id: "status",
        header: "Lead Status",
        sortable: true,
        width: "100px",
        minWidth: "90px",
        align: "center",
        cell: (lead) => {
          const label = getLeadStatusLabel(lead);
          return <StatusBadgeCell label={label} tone={statusTone(label)} />;
        },
      },
      {
        id: "whatsapp",
        header: "WhatsApp Status",
        width: "120px",
        minWidth: "110px",
        align: "center",
        hiddenClassName: "hidden xl:table-cell",
        cell: (lead) => {
          const wa = getWhatsAppStatus(lead);
          if (!wa || wa.toLowerCase() === "none") return <EmptyDash />;
          return <StatusBadgeCell label={wa} tone={waTone(wa)} />;
        },
      },
      {
        id: "date",
        header: "Created On (IST)",
        sortable: true,
        width: "148px",
        minWidth: "140px",
        className: "whitespace-nowrap",
        cell: (lead) => {
          const formatted = formatLeadDateTimeIST(lead.created_at);
          if (!formatted) return <EmptyDash />;
          return (
            <div
              className="flex flex-col gap-0.5 leading-tight min-w-[8rem]"
              title={formatted.fullLabel}
            >
              <span className="text-xs font-medium text-gray-800 dark:text-gray-200 whitespace-nowrap">
                {formatted.dateLabel}
              </span>
              <span className="text-[11px] tabular-nums text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {formatted.timeLabel}
              </span>
            </div>
          );
        },
      },
    ],
    [
      currentPage,
      pageSize,
      getLeadScore,
      onAssign,
      onDelete,
      onEdit,
      onFollowUp,
      onOpenLead,
      onOpenAiScope,
    ]
  );

  const indeterminate =
    selectedIds.length > 0 && !allSelected && leads.some((l) => selectedIds.includes(l.id));

  return (
    <EnterpriseDataTable
      columns={columns}
      data={leads}
      getRowId={(row, index) => row.id ?? `lead-${index}`}
      loading={loading}
      density="compact"
      layout="auto"
      minWidth="940px"
      sort={sort}
      onSortChange={onSortChange}
      onRowClick={onOpenLead}
      selection={{
        selectedIds,
        allSelected,
        indeterminate,
        onSelectAll,
        onSelectOne,
      }}
      emptyState={
        <WorkspaceState
          variant="empty"
          title="No leads found"
          description="Create a lead or adjust your filters."
          actionLabel="Create Lead"
          onAction={onCreate}
        />
      }
      mobileRender={
        mobileRender ? (
          <div className="lg:hidden">{mobileRender}</div>
        ) : undefined
      }
      footer={
        <EnterprisePagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={totalItems}
          pageSizeOptions={[10, 25, 50, 100, 500, 1000]}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          label="leads"
        />
      }
    />
  );
}
