"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Copy, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { getBackendUrl } from "@/config/urls";
import { getAuthHeaders } from "@/utils/api";

export type AiScopePayload = {
  summary?: string;
  core_needs?: string;
  product_fit?: string;
  pitch_email?: string;
  pitch_whatsapp?: string;
  generated_at?: string;
  has_transcript?: boolean;
  empty_reason?: string;
};

export type ConversationTurn = {
  role?: string;
  text?: string;
};

export type ConversationPayload = {
  source?: string | null;
  channel_hint?: string | null;
  text?: string;
  turns?: ConversationTurn[];
  has_transcript?: boolean;
};

export type AiScopePanelProps = {
  leadId: string | number | null;
  leadName?: string;
  open: boolean;
  onClose: () => void;
  /** When true, render as inline card instead of right slide-over */
  embedded?: boolean;
  /** Tighter padding / collapsed transcript for lead detail CXO layout */
  dense?: boolean;
  onUpdated?: (payload: {
    ai_scope?: AiScopePayload | null;
    ai_scope_summary?: string | null;
    buying_intent_score?: number | null;
    buying_intent_band?: string | null;
    buying_intent_breakdown?: string[] | null;
    lead_score?: number | null;
    enrichment_match_rate?: number | null;
  }) => void;
};

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function turnLabel(role?: string) {
  const r = (role || "").toLowerCase();
  if (r.includes("agent") || r.includes("assistant") || r === "bot") return "Agent";
  if (r.includes("user") || r.includes("customer") || r.includes("human")) return "Customer";
  return role || "Speaker";
}

export default function AiScopePanel({
  leadId,
  leadName,
  open,
  onClose,
  embedded = false,
  dense = false,
  onUpdated,
}: AiScopePanelProps) {
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<AiScopePayload | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [conversation, setConversation] = useState<ConversationPayload | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(!dense);
  const [copied, setCopied] = useState<string | null>(null);
  const [empty, setEmpty] = useState(false);

  const applyResponse = useCallback(
    (data: Record<string, unknown>, notify: boolean) => {
      const next = (data.ai_scope || null) as AiScopePayload | null;
      const nextSummary =
        (data.ai_scope_summary as string | null | undefined) || next?.summary || null;
      const nextConv = (data.conversation || null) as ConversationPayload | null;
      setScope(next);
      setSummary(nextSummary);
      setConversation(nextConv);
      setEmpty(Boolean(data.empty) && !next);
      // Dense detail: still expand when a real transcript is available
      if (
        dense &&
        nextConv &&
        (Boolean(nextConv.turns?.length) || Boolean(nextConv.text?.trim()) || nextConv.has_transcript)
      ) {
        setTranscriptOpen(true);
      }
      if (notify) {
        onUpdated?.({
          ai_scope: next,
          ai_scope_summary: nextSummary,
          buying_intent_score:
            typeof data.buying_intent_score === "number" ? data.buying_intent_score : null,
          buying_intent_band:
            typeof data.buying_intent_band === "string" ? data.buying_intent_band : null,
          buying_intent_breakdown: Array.isArray(data.buying_intent_breakdown)
            ? (data.buying_intent_breakdown as string[])
            : null,
          lead_score: typeof data.lead_score === "number" ? data.lead_score : null,
          enrichment_match_rate:
            typeof data.enrichment_match_rate === "number" ? data.enrichment_match_rate : null,
        });
      }
    },
    [onUpdated, dense]
  );

  const load = useCallback(async () => {
    if (!leadId) return;
    setLoading(false);
    setError("AI Scope endpoint (/api/v1/leads-integration/:id/ai-scope) is not implemented in the backend.");
  }, [leadId]);

  const generate = useCallback(async () => {
    if (!leadId) return;
    setGenerating(false);
    setError("AI Scope generation endpoint (/api/v1/leads-integration/:id/ai-scope/generate) is not implemented in the backend.");
  }, [leadId]);

  useEffect(() => {
    if (open && leadId) {
      void load();
    }
  }, [open, leadId, load]);

  useEffect(() => {
    if (!open || embedded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, embedded, onClose]);

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    }
  };

  if (!open || !leadId) return null;

  const hasTranscript = Boolean(
    conversation?.has_transcript ||
      (conversation?.turns && conversation.turns.length > 0) ||
      (conversation?.text && conversation.text.trim())
  );

  const padX = dense ? "px-3" : "px-4";
  const padY = dense ? "py-2.5" : "py-3";
  const bodyGap = dense ? "space-y-3" : "space-y-4";
  const bodyPadY = dense ? "py-3" : "py-4";

  const body = (
    <div className={`flex h-full flex-col ${embedded ? "" : "bg-white dark:bg-gray-950"}`}>
      <div className={`flex items-start justify-between gap-3 border-b border-gray-200 ${padX} ${padY} dark:border-gray-800`}>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-[#3366CC]" aria-hidden />
            Opportunity Brief
          </div>
          <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
            {leadName || `Lead ${leadId}`}
            {summary ? ` · ${summary}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void generate()}
            disabled={generating}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#3366CC] px-2.5 text-xs font-semibold text-white hover:bg-[#2952a3] disabled:opacity-50"
          >
            {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {scope ? "Regenerate Brief" : "Generate Brief"}
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-900"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className={`flex-1 ${bodyGap} overflow-y-auto ${padX} ${bodyPadY}`}>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading scope…
          </div>
        ) : error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        ) : empty && !scope ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            No brief yet. Generate from the conversation transcript or available lead signals.
          </div>
        ) : (
          <>
            <TranscriptSection
              open={transcriptOpen}
              onToggle={() => setTranscriptOpen((v) => !v)}
              hasTranscript={hasTranscript}
              conversation={conversation}
              dense={dense}
              copied={copied === "transcript"}
              onCopy={() => {
                const blob =
                  conversation?.turns && conversation.turns.length
                    ? conversation.turns
                        .map((t) => `${turnLabel(t.role)}: ${t.text || ""}`)
                        .join("\n")
                    : conversation?.text || "";
                if (blob) void handleCopy("transcript", blob);
              }}
            />
            <Section title="Core Needs" body={scope?.core_needs} />
            <Section title="Recommended Product Fit" body={scope?.product_fit} />
            <PitchBlock
              title="Email Outreach"
              text={scope?.pitch_email}
              copied={copied === "email"}
              onCopy={() => scope?.pitch_email && void handleCopy("email", scope.pitch_email)}
            />
            <PitchBlock
              title="WhatsApp Outreach"
              text={scope?.pitch_whatsapp}
              copied={copied === "wa"}
              onCopy={() => scope?.pitch_whatsapp && void handleCopy("wa", scope.pitch_whatsapp)}
            />
            {scope?.empty_reason && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400">{scope.empty_reason}</p>
            )}
            {scope?.generated_at && (
              <p className="text-[11px] text-gray-400">
                Generated{" "}
                {new Date(scope.generated_at).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                })}{" "}
                IST
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950">
        {body}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100000] flex justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-black/30 backdrop-blur-[1px]"
        aria-label="Close overlay"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-gray-200 shadow-xl dark:border-gray-800 animate-in slide-in-from-right duration-200">
        {body}
      </aside>
    </div>
  );
}

function TranscriptSection({
  open,
  onToggle,
  hasTranscript,
  conversation,
  dense,
  copied,
  onCopy,
}: {
  open: boolean;
  onToggle: () => void;
  hasTranscript: boolean;
  conversation: ConversationPayload | null;
  dense?: boolean;
  copied: boolean;
  onCopy: () => void;
}) {
  const sourceHint = conversation?.channel_hint || conversation?.source || "";
  const maxH = dense ? "max-h-36" : "max-h-56";
  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-800">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-500" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-500" />
          )}
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            AI Call Transcript
          </span>
          {sourceHint ? (
            <span className="truncate text-[10px] text-gray-400">· {sourceHint}</span>
          ) : null}
        </button>
        {hasTranscript ? (
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#3366CC] hover:bg-[#3366CC]/10"
          >
            <Copy className="h-3 w-3" />
            {copied ? "Copied" : "Copy"}
          </button>
        ) : null}
      </div>
      {open ? (
        <div className="border-t border-gray-200 px-3 py-2 dark:border-gray-800">
          {!hasTranscript ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              No ConvAI transcript linked yet.
            </p>
          ) : conversation?.turns && conversation.turns.length > 0 ? (
            <ul className={`${maxH} space-y-2 overflow-y-auto`}>
              {conversation.turns.map((t, i) => (
                <li key={`${i}-${t.role}`} className="text-xs leading-relaxed">
                  <span className="font-semibold text-gray-600 dark:text-gray-300">
                    {turnLabel(t.role)}:
                  </span>{" "}
                  <span className="whitespace-pre-wrap text-gray-800 dark:text-gray-200">
                    {t.text}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${maxH} overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-gray-800 dark:text-gray-200`}>
              {conversation?.text}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Section({ title, body }: { title: string; body?: string }) {
  return (
    <div>
      <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {title}
      </h4>
      <p className="text-sm leading-relaxed text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
        {body?.trim() || "—"}
      </p>
    </div>
  );
}

function PitchBlock({
  title,
  text,
  copied,
  onCopy,
}: {
  title: string;
  text?: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50/80 p-3 dark:border-gray-800 dark:bg-gray-900/50">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          {title}
        </h4>
        <button
          type="button"
          onClick={onCopy}
          disabled={!text}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#3366CC] hover:bg-[#3366CC]/10 disabled:opacity-40"
        >
          <Copy className="h-3 w-3" />
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-gray-800 dark:text-gray-200">
        {text?.trim() || "—"}
      </p>
    </div>
  );
}
