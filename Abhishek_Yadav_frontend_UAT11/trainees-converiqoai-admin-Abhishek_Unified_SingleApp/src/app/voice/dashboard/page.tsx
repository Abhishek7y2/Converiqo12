"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  PhoneCall,
  CheckCircle2,
  Clock,
  Activity,
  Plus,
  Volume2,
  Play,
  Square,
  ChevronRight,
  Sparkles,
  Bot,
  TrendingUp,
  Download,
  RefreshCw,
  Shield,
  FileText,
  Calendar,
  AlertCircle,
  X
} from "lucide-react";
import VoiceDiarizedTranscriptModal, {
  VoiceSessionRecord
} from "@/components/voice/VoiceDiarizedTranscriptModal";
import { VoiceAgent } from "@/types/voice";
import { voiceAgentService } from "@/services/voiceAgentService";

// =========================================================================
// SVG CHARTS
// =========================================================================

function NativeAreaChart({
  categories,
  completed,
  dropped
}: {
  categories: string[];
  completed: number[];
  dropped: number[];
}) {
  const maxVal = Math.max(...completed, ...dropped, 100);
  const width = 600;
  const height = 220;
  const padX = 35;
  const padY = 20;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const getPoints = (data: number[]) =>
    data.map((val, idx) => {
      const x = padX + (idx / Math.max(data.length - 1, 1)) * chartW;
      const y = height - padY - (val / maxVal) * chartH;
      return { x, y, val };
    });

  const completedPoints = getPoints(completed);
  const droppedPoints = getPoints(dropped);

  const makeAreaPath = (points: { x: number; y: number }[]) => {
    if (!points.length) return "";
    let d = `M ${points[0].x} ${height - padY} L ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    d += ` L ${points[points.length - 1].x} ${height - padY} Z`;
    return d;
  };

  const makeLinePath = (points: { x: number; y: number }[]) => {
    if (!points.length) return "";
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    return d;
  };

  return (
    <div className="w-full h-full flex flex-col justify-between">
      <div className="flex items-center justify-end gap-4 text-xs mb-1">
        <span className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 font-medium">
          <span className="w-3 h-0.5 bg-[#137BFF]" /> Completed Calls
        </span>
        <span className="flex items-center gap-1.5 text-gray-700 dark:text-gray-300 font-medium">
          <span className="w-3 h-0.5 bg-[#EF4444]" /> Failed / Dropped
        </span>
      </div>
      <div className="relative w-full h-[180px]">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
          <defs>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#137BFF" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#137BFF" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => (
            <line
              key={i}
              x1={padX}
              y1={padY + pct * chartH}
              x2={width - padX}
              y2={padY + pct * chartH}
              stroke="#E5E5E5"
              strokeDasharray="3 3"
              className="dark:stroke-gray-800"
            />
          ))}
          {completedPoints.length > 0 && <path d={makeAreaPath(completedPoints)} fill="url(#areaGradient)" />}
          {completedPoints.length > 0 && <path d={makeLinePath(completedPoints)} fill="none" stroke="#137BFF" strokeWidth="2.5" />}
          {droppedPoints.length > 0 && <path d={makeLinePath(droppedPoints)} fill="none" stroke="#EF4444" strokeWidth="2" strokeDasharray="4 4" />}
          {completedPoints.map((pt, i) => (
            <circle key={`c-${i}`} cx={pt.x} cy={pt.y} r="3.5" fill="#137BFF" />
          ))}
          {droppedPoints.map((pt, i) => (
            <circle key={`d-${i}`} cx={pt.x} cy={pt.y} r="3" fill="#EF4444" />
          ))}
        </svg>
      </div>
      <div className="flex justify-between text-[11px] text-gray-500 dark:text-gray-400 px-4 pt-1">
        {categories.map((c, i) => (
          <span key={i}>{c}</span>
        ))}
      </div>
    </div>
  );
}

function NativeDonutChart({
  slices,
  aiSuccessRate
}: {
  slices: { label: string; value: number; color: string }[];
  aiSuccessRate: string;
}) {
  const radius = 64;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  let accumulatedPercent = 0;

  return (
    <div className="relative w-44 h-44 flex items-center justify-center">
      <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 180 180">
        {slices.map((slice, i) => {
          const strokeDasharray = `${(slice.value / 100) * circumference} ${circumference}`;
          const strokeDashoffset = -((accumulatedPercent / 100) * circumference);
          accumulatedPercent += slice.value;
          return (
            <circle
              key={i}
              cx="90"
              cy="90"
              r={radius}
              fill="transparent"
              stroke={slice.color}
              strokeWidth={strokeWidth}
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-xl font-extrabold text-gray-900 dark:text-white">{aiSuccessRate}</span>
        <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">AI Success</span>
      </div>
    </div>
  );
}

interface RecentCallItem {
  id: string;
  callSid?: string | null;
  caller: string;
  callerName: string;
  agentName: string;
  duration?: string | null;
  durationSeconds?: number | null;
  recordingUrl?: string | null;
  summary?: string | null;
  transcript?: any[] | null;
  status: "Resolved by AI" | "Transferred to Human" | "Busy / No Answer" | "Dropped Call" | string;
  sentiment?: "positive" | "neutral" | "negative" | string | null;
  sentimentScore?: number | null;
  time?: string | null;
  isLiveProduction?: boolean;
}

// =========================================================================
// MAIN DASHBOARD COMPONENT
// =========================================================================

export default function VoiceDashboardPage() {
  const [dateRange, setDateRange] = useState<"today" | "7d" | "30d" | "custom">("7d");
  const [customStartDate, setCustomStartDate] = useState("2026-11-18");
  const [customEndDate, setCustomEndDate] = useState("2026-11-25");
  const [showCustomDateModal, setShowCustomDateModal] = useState(false);

  const [chartGranularity, setChartGranularity] = useState<"daily" | "hourly">("daily");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Audio Playback
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Modal inspection
  const [selectedSessionForModal, setSelectedSessionForModal] = useState<VoiceSessionRecord | null>(null);
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);

  // Live Backend Data
  const [dashboardData, setDashboardData] = useState<any>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. Fetch live metrics from backend API
  const fetchMetrics = async (isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await voiceAgentService.getDashboardMetrics({
        dateRange,
        granularity: chartGranularity,
        startDate: dateRange === "custom" ? customStartDate : undefined,
        endDate: dateRange === "custom" ? customEndDate : undefined,
      });

      if (res.success && res.data) {
        setDashboardData(res.data);
        if (isManualRefresh) {
          showToast("Telephony operational metrics refreshed successfully.");
        }
      } else {
        setErrorMessage(res.message || "Failed to load dashboard metrics from telephony engine.");
      }
    } catch (err: any) {
      console.warn("[VoiceDashboard] Fetch error:", err);
      setErrorMessage(err?.response?.data?.message || err.message || "Failed to connect to backend telephony engine.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, chartGranularity, customStartDate, customEndDate]);

  // 2. Play actual agent audio sample
  const togglePlayAudio = async (agent: VoiceAgent) => {
    if (playingVoiceId === agent.id) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setPlayingVoiceId(null);
      return;
    }

    setPlayingVoiceId(agent.id);
    showToast(`Loading voice sample for ${agent.name}...`);

    try {
      // Call backend audio sample endpoint
      const res = await voiceAgentService.playAgentSample(
        agent.id,
        agent.greetingMessage || `Hello, thank you for calling ORBIT Enterprise! My name is ${agent.name.split(" - ")[0]}. How may I assist you today?`,
        "en-IN"
      );

      if (res.success && res.data?.audioBase64) {
        const audioSrc = `data:${res.data.audioMimeType || "audio/wav"};base64,${res.data.audioBase64}`;
        const audio = new Audio(audioSrc);
        audioRef.current = audio;

        audio.onended = () => {
          setPlayingVoiceId(null);
        };
        audio.onerror = () => {
          fallbackSpeechSynthesis(agent);
        };

        await audio.play();
        showToast(`Playing neural audio sample for ${agent.name}`);
      } else {
        fallbackSpeechSynthesis(agent);
      }
    } catch {
      fallbackSpeechSynthesis(agent);
    }
  };

  const fallbackSpeechSynthesis = (agent: VoiceAgent) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const text = agent.greetingMessage || `Hello and welcome to ORBIT Enterprise! I am ${agent.name.split(" - ")[0]}. I handle customer conversations with sub-second latency.`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-IN";
      utterance.rate = 1.0;
      utterance.onend = () => setPlayingVoiceId(null);
      utterance.onerror = () => setPlayingVoiceId(null);
      window.speechSynthesis.speak(utterance);
      showToast(`Playing speech sample for ${agent.name}`);
    } else {
      setPlayingVoiceId(null);
      showToast(`Could not play audio for ${agent.name}`);
    }
  };

  // 3. Export real CSV from backend API
  const handleExportCSV = async () => {
    try {
      showToast(`Generating ${dateRange.toUpperCase()} CSV report...`);
      const csvText = await voiceAgentService.exportDashboardCSV(
        dateRange,
        dateRange === "custom" ? customStartDate : undefined,
        dateRange === "custom" ? customEndDate : undefined
      );

      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `converiqo-voice-analytics-${dateRange}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast(`Downloaded analytics CSV for period ${dateRange}`);
    } catch (err: any) {
      showToast("CSV export failed. Please verify backend connection.");
    }
  };

  // 4. Open transcript modal
  const handleOpenTranscript = (call: RecentCallItem) => {
    const modalRecord: VoiceSessionRecord = {
      id: call.id,
      callSid: call.callSid || `CA${call.id.replace("call-", "9a4b82910fae19028a")}`,
      agentId: "agent-101",
      agentName: call.agentName,
      agentAvatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
      callerNumber: call.caller,
      callerName: call.callerName,
      direction: "inbound",
      startTime: `${call.time}`,
      duration: call.duration || "0m 0s",
      durationSeconds: typeof call.durationSeconds === "number" ? call.durationSeconds : 0,
      recordingUrl: call.recordingUrl || undefined,
      disposition: call.status || "Completed",
      sentiment: (call.sentiment as any) || "positive",
      sentimentScore: call.sentimentScore || 90,
      summary: call.summary
        ? [call.summary]
        : [
            `Inbound inquiry from ${call.callerName}.`,
            `Disposition categorized as ${call.status}.`
          ],
      actionItems: [
        `CRM record updated for ${call.callerName}`,
        `Session ${call.callSid || call.id} logged in Voice AI history.`
      ],
      extractedEntities: {
        caller_name: call.callerName,
        caller_phone: call.caller,
        disposition: call.status
      },
      transcript: Array.isArray(call.transcript) && call.transcript.length > 0
        ? call.transcript
        : call.summary
        ? [
            {
              id: "t1",
              speaker: "caller",
              speakerName: call.callerName,
              timestamp: "0:02",
              seconds: 2,
              text: call.summary
            }
          ]
        : []
    };
    setSelectedSessionForModal(modalRecord);
    setShowTranscriptModal(true);
  };

  // Live backend metrics only (no hardcoded demo fallbacks)
  const kpi = dashboardData?.kpi || null;

  const chartCategories: string[] = dashboardData?.chart?.categories || [];
  const completedCalls: number[] = dashboardData?.chart?.completed || [];
  const droppedCalls: number[] = dashboardData?.chart?.dropped || [];
  const hasChartData =
    chartCategories.length > 0 &&
    (completedCalls.some((v) => v > 0) || droppedCalls.some((v) => v > 0));

  const outcomeSlices: Array<{ label: string; value: number; color: string }> =
    dashboardData?.outcomes?.slices || [];
  const aiSuccessRateStr: string | null = dashboardData?.outcomes?.aiSuccessRate ?? null;

  const topAgents: VoiceAgent[] = dashboardData?.topAgents || [];
  const operationalHealth = dashboardData?.operationalHealth || null;

  const recentCalls: RecentCallItem[] = dashboardData?.recentCalls || [];

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 bg-[var(--ui-accent,#0B5FD3)] text-white text-xs font-medium rounded shadow-lg animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-3.5 rounded-[var(--radius-md,4px)] bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => fetchMetrics(true)}
            className="px-2.5 py-1 rounded bg-rose-600 text-white font-medium hover:bg-rose-700 transition"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* ── Page Header Controls ── */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[16px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[var(--ui-accent,#0B5FD3)]" />
              Telephony Operations Command Center
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-mono font-medium">
              LIVE TELEPHONY
            </span>
          </div>
          <p className="text-[12px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] mt-0.5">
            Workspace: <strong>ORBIT Voice Production</strong> • Region: <span className="font-mono">us-east-1</span> • Carrier: <strong>Twilio SIP</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Date Range Filters */}
          <div className="flex items-center bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] p-0.5 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            {(["today", "7d", "30d", "custom"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setDateRange(r);
                  if (r === "custom") setShowCustomDateModal(true);
                }}
                className={`h-7 px-2.5 rounded-[var(--radius-sm,2px)] text-[11px] font-medium transition-colors cursor-pointer ${
                  dateRange === r
                    ? "bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] text-[var(--ui-accent,#0B5FD3)] dark:text-[#4C9BFF] shadow-xs font-semibold"
                    : "text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)]"
                }`}
              >
                {r === "today" ? "Today" : r === "7d" ? "Last 7 Days" : r === "30d" ? "Last 30 Days" : "Custom"}
              </button>
            ))}
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => fetchMetrics(true)}
            disabled={isRefreshing}
            className="h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] hover:bg-[var(--ui-surface-sub,#F3F3F3)] text-xs font-medium text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-[var(--ui-accent,#0B5FD3)]" : ""}`} />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>

          {/* Export CSV Button */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-8 px-3 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] hover:bg-[var(--ui-surface-sub,#F3F3F3)] text-xs font-medium text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5 text-[var(--ui-accent,#0B5FD3)]" />
            <span>Export CSV</span>
          </button>

          {/* Create Agent Button */}
          <Link
            href="/voice/agents/new"
            className="h-8 px-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Agent</span>
          </Link>
        </div>
      </div>

      {/* ── KPI Cards Strip (Live Backend Data) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Calls */}
        <div className="p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Total Calls Processed</span>
            <PhoneCall className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              {isLoading
                ? "..."
                : errorMessage && !kpi
                ? "Unavailable"
                : typeof kpi?.totalCallsProcessed === "number"
                ? kpi.totalCallsProcessed.toLocaleString()
                : "N/A"}
            </span>
            {kpi?.periodComparison && (
              <span className="text-xs font-semibold text-emerald-600 inline-flex items-center">
                <TrendingUp className="w-3 h-3 mr-0.5" />
                {kpi.periodComparison}
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] mt-1">Versus previous period</p>
        </div>

        {/* Success Rate */}
        <div className="p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Call Success & Resolution</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              {isLoading
                ? "..."
                : errorMessage && !kpi
                ? "Unavailable"
                : typeof kpi?.callSuccessRate === "number"
                ? `${kpi.callSuccessRate}%`
                : "N/A"}
            </span>
            {typeof kpi?.callSuccessTarget === "number" && (
              <span className="text-xs font-semibold text-emerald-600">Target {kpi.callSuccessTarget}%</span>
            )}
          </div>
          <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] mt-1">First contact resolution</p>
        </div>

        {/* Avg Duration */}
        <div className="p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Average Call Duration</span>
            <Clock className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              {isLoading
                ? "..."
                : errorMessage && !kpi
                ? "Unavailable"
                : kpi?.avgDurationFormatted || "N/A"}
            </span>
          </div>
          <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] mt-1">
            Turn latency: <strong>{typeof kpi?.turnLatencyMs === "number" ? `${kpi.turnLatencyMs}ms` : "N/A"}</strong>
          </p>
        </div>

        {/* Peak Concurrency */}
        <div className="p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Peak Active Concurrency</span>
            <Activity className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              {isLoading
                ? "..."
                : errorMessage && !kpi
                ? "Unavailable"
                : typeof kpi?.activeConcurrency === "number" && typeof kpi?.concurrencyCapacity === "number"
                ? `${kpi.activeConcurrency} / ${kpi.concurrencyCapacity}`
                : "N/A"}
            </span>
            {typeof kpi?.busyLinesPercentage === "number" && (
              <span className="text-xs font-semibold text-amber-600">{kpi.busyLinesPercentage}% Lines Busy</span>
            )}
          </div>
          <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] mt-1">SIP Trunk Capacity</p>
        </div>
      </div>

      {/* ── Analytics Charts Row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Trend Area Chart */}
        <div className="lg:col-span-8 p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1]">
                Telephony Call Volume & Quality Trend
              </h2>
              <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)]">Completed calls vs dropped calls</p>
            </div>
            {/* Daily vs Hourly Toggle */}
            <div className="flex items-center bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] p-0.5 rounded border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-[10px]">
              <button
                type="button"
                onClick={() => setChartGranularity("daily")}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  chartGranularity === "daily"
                    ? "bg-white dark:bg-[#0E1C33] text-[var(--ui-accent,#0B5FD3)] font-semibold shadow-2xs"
                    : "text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]"
                }`}
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setChartGranularity("hourly")}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  chartGranularity === "hourly"
                    ? "bg-white dark:bg-[#0E1C33] text-[var(--ui-accent,#0B5FD3)] font-semibold shadow-2xs"
                    : "text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]"
                }`}
              >
                Hourly
              </button>
            </div>
          </div>
          <div className="h-[280px]">
            {isLoading ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-500">
                Loading call volume trend...
              </div>
            ) : errorMessage && !dashboardData?.chart ? (
              <div className="h-full flex items-center justify-center text-xs text-rose-600">
                Call volume trend unavailable.
              </div>
            ) : !hasChartData ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-500">
                No call volume recorded for this period.
              </div>
            ) : (
              <NativeAreaChart
                categories={chartCategories}
                completed={completedCalls}
                dropped={droppedCalls}
              />
            )}
          </div>
        </div>

        {/* Outcome Breakdown Donut Chart */}
        <div className="lg:col-span-4 p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1]">Call Outcome Breakdown</h2>
            <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] mb-2">Disposition distribution</p>
            <div className="h-[240px] flex items-center justify-center">
              {isLoading ? (
                <span className="text-xs text-gray-500">Loading outcomes...</span>
              ) : errorMessage && outcomeSlices.length === 0 ? (
                <span className="text-xs text-rose-600">Outcomes unavailable.</span>
              ) : outcomeSlices.length === 0 ? (
                <span className="text-xs text-gray-500">No call disposition data available.</span>
              ) : (
                <NativeDonutChart slices={outcomeSlices} aiSuccessRate={aiSuccessRateStr || "N/A"} />
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-[11px]">
            {outcomeSlices.map((sl: any, idx: number) => (
              <div key={idx} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: sl.color }} />
                <span className="truncate">{sl.label.replace("Calls", "").replace("by AI", "")}: {sl.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Agents Roster & Operational Metrics ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Top Voice Agents Table */}
        <div className="lg:col-span-8 p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] flex items-center gap-2">
                <Bot className="w-4 h-4 text-[var(--ui-accent,#0B5FD3)]" />
                <span>Top Voice Agents Performance</span>
              </h2>
              <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)]">Operational conversational bots</p>
            </div>
            <Link href="/voice/agents" className="text-xs text-[var(--ui-accent,#0B5FD3)] font-medium inline-flex items-center gap-1 hover:underline">
              <span>View All Agents</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-[10px] uppercase font-semibold text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
                <tr>
                  <th className="p-2.5">Agent & Persona</th>
                  <th className="p-2.5">Provider & DID</th>
                  <th className="p-2.5">Calls</th>
                  <th className="p-2.5">Success Rate</th>
                  <th className="p-2.5">Latency</th>
                  <th className="p-2.5 text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
                {topAgents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-xs text-gray-500">
                      {isLoading ? "Loading voice agents..." : "No voice agents found."}
                    </td>
                  </tr>
                ) : (
                topAgents.map((agent) => (
                  <tr key={agent.id} className="hover:bg-[var(--ui-surface-sub,#F3F3F3)]/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-2.5">
                      <div className="flex items-center gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={agent.avatarUrl || "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80"}
                          alt={agent.name}
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <Link href={`/voice/agents/${agent.id}`} className="font-semibold text-gray-900 dark:text-white hover:text-[var(--ui-accent,#0B5FD3)] truncate block">
                            {agent.name}
                          </Link>
                          <div className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)] truncate">{agent.personaTitle}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-2.5">
                      <div className="font-medium text-gray-800 dark:text-gray-200">{agent.provider}</div>
                      <div className="text-[10px] font-mono text-[var(--ui-text-faint,#6B6B6B)]">{agent.phone}</div>
                    </td>
                    <td className="p-2.5 font-mono font-medium">{agent.callsHandled?.toLocaleString()}</td>
                    <td className="p-2.5">
                      <span className="font-bold text-emerald-600">{agent.successRate}%</span>
                    </td>
                    <td className="p-2.5 font-mono text-purple-600">{agent.avgLatencyMs}ms</td>
                    <td className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => togglePlayAudio(agent)}
                        className={`h-7 px-2.5 text-[11px] font-medium rounded inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          playingVoiceId === agent.id
                            ? "bg-amber-600 text-white animate-pulse"
                            : "border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] hover:bg-[var(--ui-surface-sub,#F3F3F3)] dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300"
                        }`}
                      >
                        {playingVoiceId === agent.id ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                        <span>{playingVoiceId === agent.id ? "Stop" : "Sample"}</span>
                      </button>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Operational Health Strip */}
        <div className="lg:col-span-4 p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-600" />
                <span>Operational Health</span>
              </h2>
              <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium ${
                operationalHealth?.status === "HEALTHY"
                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-600 border border-amber-500/30"
              }`}>
                {isLoading ? "CHECKING..." : operationalHealth?.status || "UNAVAILABLE"}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] mb-3">SIP gateway & speech synthesis status</p>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                <span className="text-gray-600 dark:text-gray-400">SIP Carrier</span>
                <strong>{operationalHealth?.sipCarrier || "Unavailable"}</strong>
              </div>
              <div className="flex justify-between p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                <span className="text-gray-600 dark:text-gray-400">Carrier RT Latency</span>
                <strong className={`font-mono ${operationalHealth?.carrierLatencyMs ? 'text-emerald-600' : 'text-amber-500 text-[11px]'}`}>
                  {operationalHealth?.carrierLatencyMs ? `${operationalHealth.carrierLatencyMs}ms` : 'N/A'}
                </strong>
              </div>
              <div className="flex justify-between p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                <span className="text-gray-600 dark:text-gray-400">Primary TTS Engine</span>
                <strong className="truncate max-w-[160px]">{operationalHealth?.primaryTtsEngine || "Unavailable"}</strong>
              </div>
              <div className="flex justify-between p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                <span className="text-gray-600 dark:text-gray-400">Audio Telephony Codec</span>
                <strong className="text-purple-600 font-mono">{operationalHealth?.audioCodec || "N/A"}</strong>
              </div>
              <div className="flex justify-between p-2 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                <span className="text-gray-600 dark:text-gray-400">Webhook Deliverability</span>
                <strong className="text-emerald-600 font-mono">{operationalHealth?.webhookDeliverability || "N/A"}</strong>
              </div>
            </div>
          </div>
          <div className="pt-3 mt-3 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-gray-600 dark:text-gray-400">Trunk Concurrency Load</span>
              <strong>
                {typeof kpi?.activeConcurrency === "number" && typeof kpi?.concurrencyCapacity === "number"
                  ? `${kpi.activeConcurrency} / ${kpi.concurrencyCapacity} (${kpi.busyLinesPercentage ?? 0}%)`
                  : "N/A"}
              </strong>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] overflow-hidden">
              <div
                className="h-full bg-[var(--ui-accent,#0B5FD3)] rounded-full transition-all"
                style={{ width: `${Math.min(100, Math.max(0, kpi?.busyLinesPercentage ?? 0))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Recent Live Call Activity Feed ── */}
      <div className="p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Recent Voice Telephony Activity</span>
            </h2>
            <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)]">Live session logging with diarized transcripts</p>
          </div>
          <Link href="/voice/sessions" className="text-xs text-[var(--ui-accent,#0B5FD3)] font-medium inline-flex items-center gap-1 hover:underline">
            <span>View Full Call History</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] text-[10px] uppercase font-semibold text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
              <tr>
                <th className="p-2.5">Time</th>
                <th className="p-2.5">Caller DID & Name</th>
                <th className="p-2.5">Assigned Agent</th>
                <th className="p-2.5">Duration</th>
                <th className="p-2.5">Sentiment</th>
                <th className="p-2.5">Disposition</th>
                <th className="p-2.5 text-right">Diarized Transcript</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ui-border,#E5E5E5)] dark:divide-[#22365A]">
              {recentCalls.map((call) => (
                <tr
                  key={call.id}
                  onClick={() => handleOpenTranscript(call)}
                  className="hover:bg-[var(--ui-surface-sub,#F3F3F3)]/60 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <td className="p-2.5 font-mono text-gray-700 dark:text-gray-300">{call.time}</td>
                  <td className="p-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-gray-900 dark:text-white">{call.callerName}</span>
                      {call.isLiveProduction ? (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">
                          LIVE DB
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-gray-500/10 text-gray-500 border border-gray-500/20">
                          BENCHMARK
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--ui-text-faint,#6B6B6B)]">{call.caller}</div>
                  </td>
                  <td className="p-2.5 font-medium text-gray-800 dark:text-gray-200">{call.agentName}</td>
                  <td className="p-2.5 font-mono">{call.duration || '0m 45s'}</td>
                  <td className="p-2.5">
                    {(() => {
                      const sentiment = (call.sentiment || "positive").toLowerCase();
                      const score = typeof call.sentimentScore === "number" && !isNaN(call.sentimentScore)
                        ? Math.round(call.sentimentScore > 1 ? call.sentimentScore : call.sentimentScore * 100)
                        : 85;
                      const badgeClass =
                        sentiment === "positive"
                          ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                          : sentiment === "negative"
                          ? "bg-rose-500/10 text-rose-600 border border-rose-500/20"
                          : "bg-blue-500/10 text-blue-600 border border-blue-500/20";

                      return (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${badgeClass}`}>
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>{sentiment.toUpperCase()} ({score}%)</span>
                        </span>
                      );
                    })()}
                  </td>
                  <td className="p-2.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      {call.status}
                    </span>
                  </td>
                  <td className="p-2.5 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenTranscript(call);
                      }}
                      className="h-7 px-2.5 text-xs font-medium rounded bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white inline-flex items-center gap-1 shadow-xs cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Transcript</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Custom Date Range Picker Modal ── */}
      {showCustomDateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-xl shadow-2xl p-5 space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                <Calendar className="w-4 h-4 text-[var(--ui-accent,#0B5FD3)]" />
                <span>Select Custom Telephony Date Range</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomDateModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-sm font-bold"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full h-9 px-3 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 dark:text-gray-300 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full h-9 px-3 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#13243F] text-gray-900 dark:text-white"
                />
              </div>

              {customStartDate > customEndDate && (
                <p className="text-rose-600 text-[11px]">Start Date cannot be later than End Date.</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setShowCustomDateModal(false)}
                className="px-3 py-1.5 rounded text-xs border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={customStartDate > customEndDate}
                onClick={() => {
                  setShowCustomDateModal(false);
                  fetchMetrics(true);
                  showToast(`Applied custom range: ${customStartDate} to ${customEndDate}`);
                }}
                className="px-4 py-1.5 rounded text-xs bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                Apply Range
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Diarized Transcript Modal ── */}
      <VoiceDiarizedTranscriptModal
        isOpen={showTranscriptModal}
        onClose={() => setShowTranscriptModal(false)}
        session={selectedSessionForModal}
      />
    </div>
  );
}
