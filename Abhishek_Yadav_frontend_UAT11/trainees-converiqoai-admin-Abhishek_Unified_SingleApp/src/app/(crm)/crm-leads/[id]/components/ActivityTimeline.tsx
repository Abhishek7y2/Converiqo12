"use client";

import React, { useState } from "react";
import {
  Phone,
  MessageSquare,
  Mail,
  FileText,
  Calendar,
  Play,
  Pause,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Download,
  Loader2,
  Clock,
  Sparkles,
  User,
  ArrowUpRight,
  ArrowDownLeft,
} from "lucide-react";
import { useAuthenticatedAudio } from "@/hooks/useAuthenticatedAudio";

export type TimelineItemType = "call" | "whatsapp" | "email" | "note" | "task";

export interface TimelineItem {
  id: string;
  type: TimelineItemType;
  title: string;
  timestamp: string;
  author?: string;
  avatarColor?: string;
  summary?: string;
  details?: Record<string, unknown>;
  duration?: string;
  recordingUrl?: string | null;
  transcript?: string | null;
  transcriptSegments?: Array<{ speaker: string; text: string; time?: string }>;
  sentiment?: "Positive" | "Neutral" | "Negative";
  status?: string;
  direction?: "Inbound" | "Outbound";
}

export interface ActivityTimelineProps {
  items: TimelineItem[];
  leadPhone?: string;
  leadEmail?: string;
  onCallClick?: () => void;
  onWhatsAppClick?: () => void;
  onEmailClick?: () => void;
}

function formatSecondsClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

function TimelineCallAudioBar({ item }: { item: TimelineItem }) {
  const {
    hasAudio,
    status,
    errorMessage,
    isPlaying,
    currentTime,
    duration,
    togglePlay,
    seek,
    download,
  } = useAuthenticatedAudio({
    recordingUrl: item.recordingUrl,
    preloadBlob: false,
  });

  if (!item.recordingUrl || status === "unavailable") {
    return (
      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
        <span className="inline-flex items-center gap-1.5 italic">
          <VolumeX className="w-3.5 h-3.5 text-gray-400" />
          <span>Audio recording unavailable</span>
        </span>
        {item.duration && <span className="font-mono text-gray-400">{item.duration}</span>}
      </div>
    );
  }

  const totalSec = duration > 0 ? duration : 0;
  const pct = totalSec > 0 ? Math.min(100, (currentTime / totalSec) * 100) : 0;
  const disabled = !hasAudio || status === "loading" || status === "error";

  return (
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={() => void togglePlay()}
        disabled={disabled}
        className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
          status === "error"
            ? "bg-red-100 text-red-600 cursor-not-allowed"
            : "bg-[#0B5FD3] text-white hover:bg-[#094cb0] disabled:opacity-40"
        }`}
        title={
          status === "error"
            ? errorMessage || "Recording unavailable"
            : isPlaying
            ? "Pause audio recording"
            : "Play audio recording"
        }
      >
        {status === "loading" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : isPlaying ? (
          <Pause className="w-3.5 h-3.5" />
        ) : (
          <Play className="w-3.5 h-3.5 ml-0.5" />
        )}
      </button>

      <div className="flex-1 flex items-center gap-2">
        <input
          type="range"
          min="0"
          max={totalSec > 0 ? totalSec : 1}
          step="0.1"
          disabled={!hasAudio || totalSec <= 0}
          value={Math.min(currentTime, totalSec > 0 ? totalSec : 1)}
          onChange={(e) => void seek(Number(e.target.value))}
          aria-label="Timeline recording scrubber"
          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[#0B5FD3] disabled:opacity-40"
          style={{
            background: `linear-gradient(to right, #0B5FD3 ${pct}%, #cbd5e1 ${pct}%)`,
          }}
        />
      </div>

      <span className="text-[11px] font-mono tabular-nums text-gray-500 whitespace-nowrap">
        {formatSecondsClock(currentTime)} / {totalSec > 0 ? formatSecondsClock(totalSec) : item.duration || "--:--"}
      </span>

      <button
        type="button"
        onClick={() => void download(`lead-call-${item.id}`)}
        disabled={disabled}
        title="Download call recording"
        className="p-1 rounded text-[#0B5FD3] hover:bg-blue-50 dark:hover:bg-blue-950/50 disabled:opacity-40"
      >
        <Download className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function ActivityTimeline({
  items,
  leadPhone,
  leadEmail,
  onCallClick,
  onWhatsAppClick,
  onEmailClick,
}: ActivityTimelineProps) {
  const [filter, setFilter] = useState<string>("all");
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<string | null>(null);

  const toggleTranscript = (id: string) => {
    setExpandedTranscriptId((prev) => (prev === id ? null : id));
  };

  const filteredItems = items.filter((item) => {
    if (filter === "all") return true;
    return item.type === filter;
  });

  const filterTabs = [
    { id: "all", label: "All Activity", count: items.length },
    { id: "call", label: "Calls", count: items.filter((i) => i.type === "call").length },
    { id: "whatsapp", label: "WhatsApp", count: items.filter((i) => i.type === "whatsapp").length },
    { id: "email", label: "Emails", count: items.filter((i) => i.type === "email").length },
    { id: "note", label: "Notes", count: items.filter((i) => i.type === "note").length },
    { id: "task", label: "Tasks", count: items.filter((i) => i.type === "task").length },
  ];

  return (
    <div className="space-y-3">
      {/* Filters Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1">
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={[
                "h-[28px] px-2.5 text-xs rounded-[var(--radius-md,4px)] font-medium transition-colors shrink-0",
                "inline-flex items-center gap-1.5 border",
                active
                  ? "bg-[var(--ui-accent-soft,#EEF4FF)] text-[#0B5FD3] border-[#0B5FD3] font-semibold"
                  : "bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] text-[var(--ui-text-sub,#444)] dark:text-gray-300 border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] hover:bg-[var(--ui-surface-sub,#F3F3F3)]",
              ].join(" ")}
            >
              <span>{tab.label}</span>
              <span
                className={[
                  "text-[10px] px-1.5 py-0.2 rounded-full tabular-nums font-semibold",
                  active
                    ? "bg-[#0B5FD3] text-white"
                    : "bg-[var(--ui-neutral-soft,#ECEBEA)] dark:bg-[#182A47] text-[var(--ui-text-sub,#444)] dark:text-gray-400",
                ].join(" ")}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Timeline items list */}
      <div className="relative border-l-2 border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] ml-3.5 space-y-4 pt-1">
        {filteredItems.length === 0 ? (
          <div className="pl-6 py-8 text-center text-xs text-[var(--ui-text-sub,#444)] dark:text-gray-400">
            No activity records match this filter.
          </div>
        ) : (
          filteredItems.map((item) => {
            const isTranscriptExpanded = expandedTranscriptId === item.id;

            let icon = <FileText className="w-3.5 h-3.5 text-blue-600" />;
            let dotBg = "bg-blue-100 text-blue-600 border-blue-300 dark:bg-blue-900/40 dark:border-blue-700";

            if (item.type === "call") {
              icon = <Phone className="w-3.5 h-3.5 text-indigo-600" />;
              dotBg = "bg-indigo-100 text-indigo-600 border-indigo-300 dark:bg-indigo-900/40 dark:border-indigo-700";
            } else if (item.type === "whatsapp") {
              icon = <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />;
              dotBg = "bg-emerald-100 text-emerald-600 border-emerald-300 dark:bg-emerald-900/40 dark:border-emerald-700";
            } else if (item.type === "email") {
              icon = <Mail className="w-3.5 h-3.5 text-sky-600" />;
              dotBg = "bg-sky-100 text-sky-600 border-sky-300 dark:bg-sky-900/40 dark:border-sky-700";
            } else if (item.type === "task") {
              icon = <Calendar className="w-3.5 h-3.5 text-amber-600" />;
              dotBg = "bg-amber-100 text-amber-600 border-amber-300 dark:bg-amber-900/40 dark:border-amber-700";
            }

            return (
              <div key={item.id} className="relative pl-6">
                {/* Timeline node icon */}
                <div
                  className={[
                    "absolute -left-[15px] top-1 h-7 w-7 rounded-full border-2 flex items-center justify-center bg-white dark:bg-[#0B1730]",
                    dotBg,
                  ].join(" ")}
                >
                  {icon}
                </div>

                {/* Timeline Card */}
                <div className="bg-[var(--ui-surface,#fff)] dark:bg-[#0E1C33] rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] p-3 shadow-xs space-y-2">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-gray-100">
                          {item.title}
                        </span>
                        {item.direction && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-medium">
                            {item.direction === "Inbound" ? (
                              <ArrowDownLeft className="w-2.5 h-2.5 text-emerald-500" />
                            ) : (
                              <ArrowUpRight className="w-2.5 h-2.5 text-blue-500" />
                            )}
                            <span>{item.direction}</span>
                          </span>
                        )}
                        {item.status && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            {item.status}
                          </span>
                        )}
                        {item.sentiment && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>{item.sentiment} Sentiment</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[var(--ui-text-sub,#444)] dark:text-gray-400 mt-0.5">
                        {item.author && (
                          <span className="font-medium text-gray-700 dark:text-gray-300">
                            {item.author}
                          </span>
                        )}
                        {item.duration && <span>· Duration: {item.duration}</span>}
                        <span>· {item.timestamp}</span>
                      </div>
                    </div>
                  </div>

                  {/* Summary / Body text */}
                  {item.summary && (
                    <p className="text-xs text-[var(--ui-text,#181818)] dark:text-gray-200 whitespace-pre-line leading-relaxed m-0">
                      {item.summary}
                    </p>
                  )}

                  {/* Voice Call Audio Player */}
                  {item.type === "call" && (
                    <div className="mt-2 p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-gray-200 dark:border-gray-700 space-y-2">
                      <TimelineCallAudioBar item={item} />

                      {/* Call Transcript Accordion */}
                      {item.transcript && (
                        <div className="pt-1.5 border-t border-gray-200 dark:border-gray-700">
                          <button
                            type="button"
                            onClick={() => toggleTranscript(item.id)}
                            className="w-full flex items-center justify-between text-[11px] font-medium text-[#0B5FD3] hover:underline"
                          >
                            <span className="inline-flex items-center gap-1">
                              <Volume2 className="w-3 h-3" />
                              <span>{isTranscriptExpanded ? "Hide Full Transcript" : "View Diarized Transcript"}</span>
                            </span>
                            {isTranscriptExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>

                          {isTranscriptExpanded && (
                            <div className="mt-2 p-2 rounded bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 space-y-1.5 text-xs font-normal">
                              {item.transcriptSegments && item.transcriptSegments.length > 0 ? (
                                item.transcriptSegments.map((seg, idx) => (
                                  <div key={idx} className="flex items-start gap-2 leading-relaxed">
                                    <span
                                      className={[
                                        "text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded shrink-0",
                                        seg.speaker?.toLowerCase().includes("agent") || seg.speaker?.toLowerCase().includes("ai")
                                          ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                                          : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
                                      ].join(" ")}
                                    >
                                      {seg.speaker}
                                    </span>
                                    <span className="text-gray-800 dark:text-gray-200">{seg.text}</span>
                                  </div>
                                ))
                              ) : (
                                <p className="text-gray-700 dark:text-gray-300 whitespace-pre-line m-0">
                                  {item.transcript}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

