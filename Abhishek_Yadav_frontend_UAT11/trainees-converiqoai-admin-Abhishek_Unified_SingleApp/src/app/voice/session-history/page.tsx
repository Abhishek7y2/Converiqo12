"use client";

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Search,
  PhoneCall,
  Clock,
  Activity,
  Play,
  Pause,
  VolumeX,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Copy,
  Bot,
  ArrowRight,
  Loader2
} from 'lucide-react';
import { voiceAgentService } from '@/services/voiceAgentService';
import { VoiceAgent } from '@/types/voice';
import { useAuthenticatedAudio } from '@/hooks/useAuthenticatedAudio';

function SessionAudioCell({
  recordingUrl,
  durationSeconds,
  onUnavailable,
}: {
  recordingUrl?: string | null;
  durationSeconds?: number;
  onUnavailable: () => void;
}) {
  const { hasAudio, status, errorMessage, isPlaying, togglePlay } = useAuthenticatedAudio({
    recordingUrl,
    fallbackDurationSeconds: durationSeconds,
    preloadBlob: false,
  });

  if (!recordingUrl || status === 'unavailable') {
    return (
      <button
        type="button"
        onClick={onUnavailable}
        className="inline-flex items-center gap-1 text-[11px] text-gray-400 italic hover:text-gray-600 cursor-pointer"
        title="No call recording available"
      >
        <VolumeX className="w-3 h-3" /> Unavailable
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (!hasAudio || status === 'error') {
          onUnavailable();
          return;
        }
        void togglePlay();
      }}
      disabled={status === 'loading'}
      title={status === 'error' ? errorMessage || 'Recording unavailable' : isPlaying ? 'Pause call audio' : 'Play call audio'}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
        status === 'error'
          ? 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800'
          : isPlaying
          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
          : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50'
      }`}
    >
      {status === 'loading' ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading...
        </>
      ) : isPlaying ? (
        <>
          <Pause className="w-3.5 h-3.5 fill-current" /> Pause
        </>
      ) : (
        <>
          <Play className="w-3.5 h-3.5 fill-current" /> Play Call
        </>
      )}
    </button>
  );
}

export interface CallSessionRecord {
  id: string;
  callSid: string;
  dateTime: string;
  timestamp: string;
  customerPhone: string;
  customerName: string;
  agentName: string;
  agentId: string;
  duration: string;
  durationSeconds: number;
  outcome: 'Completed' | 'Transferred' | 'Voicemail' | 'Busy' | 'Failed' | 'Timeout' | string;
  sentiment: 'Positive' | 'Neutral' | 'Negative' | string;
  sentimentScore: number;
  hasRecording: boolean;
  recordingUrl?: string;
  cost: string;
  turnsCount: number;
  snippet: string;
}

export default function SessionHistoryPage() {
  const [sessions, setSessions] = useState<CallSessionRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [agentsList, setAgentsList] = useState<VoiceAgent[]>([]);
  const [metrics, setMetrics] = useState({
    total: 0,
    active: 0,
    avgDuration: '—',
    positiveSentiment: '—',
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('All');
  const [agentFilter, setAgentFilter] = useState('All');
  const [sentimentFilter, setSentimentFilter] = useState('All');
  const [outcomeFilter, setOutcomeFilter] = useState('All');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [isAudioUnavailableAlertOpen, setIsAudioUnavailableAlertOpen] = useState(false);

  // Copied feedback toast
  const [copiedSid, setCopiedSid] = useState<string | null>(null);

  const fetchSessionHistory = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      let rawCalls: any[] = [];
      try {
        const sessRes = await voiceAgentService.getSessions();
        if (Array.isArray(sessRes?.data)) {
          rawCalls = sessRes.data;
        }
      } catch (err) {
        console.warn('Sessions fetch error:', err);
      }

      const [metricsRes, agentsRes] = await Promise.all([
        voiceAgentService.getDashboardMetrics({ dateRange: '30d' }).catch((e) => {
          console.warn('Could not load metrics:', e);
          return null;
        }),
        voiceAgentService.getAgents({ pageSize: 100 }).catch(() => ({ data: [] as VoiceAgent[] })),
      ]);

      const agents: VoiceAgent[] = Array.isArray(agentsRes?.data) ? agentsRes.data : [];
      setAgentsList(agents);

      const recentCalls: any[] = rawCalls.length > 0
        ? rawCalls
        : Array.isArray(metricsRes?.data?.recentCalls)
        ? metricsRes.data.recentCalls
        : [];

      const mapped: CallSessionRecord[] = recentCalls.map((c: any, index: number) => {
        const dt = c.time ? new Date(c.time) : new Date();
        const dateFormatted = dt.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        const isToday = new Date().toDateString() === dt.toDateString();
        const timeLabel = isToday
          ? `Today, ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

        const durSec = typeof c.durationSeconds === 'number' ? c.durationSeconds : 75;
        const durFormatted = c.duration || `${Math.floor(durSec / 60)}m ${durSec % 60}s`;
        const rawSent = (c.sentiment || 'Positive').toString();
        const sentiment = rawSent.toLowerCase().includes('neg')
          ? 'Negative'
          : rawSent.toLowerCase().includes('neu')
          ? 'Neutral'
          : 'Positive';

        const score = typeof c.sentimentScore === 'number'
          ? Math.round(c.sentimentScore > 1 ? c.sentimentScore : c.sentimentScore * 100)
          : 85;

        return {
          id: c.id || `call-${index}`,
          callSid: c.callSid || `CA-${(c.id || `${Date.now()}`).slice(-8).toUpperCase()}`,
          dateTime: dateFormatted,
          timestamp: timeLabel,
          customerPhone: c.caller || 'Unknown',
          customerName: c.callerName || 'Voice Caller',
          agentName: c.agentName || 'Voice Agent',
          agentId: c.agentId || 'ag-live',
          duration: durFormatted,
          durationSeconds: durSec,
          outcome: c.status || 'Completed',
          sentiment,
          sentimentScore: score,
          hasRecording: Boolean(c.recordingUrl),
          recordingUrl: c.recordingUrl || undefined,
          cost: '$0.04',
          turnsCount: typeof c.turnsCount === 'number' ? c.turnsCount : 2,
          snippet: c.summary || 'Voice conversation completed via AI Voice Telephony.',
        };
      });

      setSessions(mapped);

      // KPI Metrics calculation from real data
      const totalProcessed = mapped.length;
      const totalSec = mapped.reduce((acc, m) => acc + m.durationSeconds, 0);
      const avgDur = mapped.length > 0
        ? `${Math.floor(totalSec / mapped.length / 60)}m ${Math.floor((totalSec / mapped.length) % 60)}s`
        : '—';

      const posCount = mapped.filter((m) => m.sentiment === 'Positive').length;
      const posPct = mapped.length > 0 ? `${Math.round((posCount / mapped.length) * 100)}%` : '—';

      setMetrics({
        total: totalProcessed,
        active: 0,
        avgDuration: avgDur,
        positiveSentiment: posPct,
      });
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load call session records.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessionHistory();
  }, [fetchSessionHistory]);

  const handleCopySid = (sid: string) => {
    navigator.clipboard.writeText(sid);
    setCopiedSid(sid);
    setTimeout(() => setCopiedSid(null), 2500);
  };

  // Filtered Sessions
  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        s.customerPhone.includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.callSid.toLowerCase().includes(q) ||
        s.agentName.toLowerCase().includes(q) ||
        s.snippet.toLowerCase().includes(q);

      const matchesDate =
        dateFilter === 'All' ||
        (dateFilter === 'Today' && s.timestamp.includes('Today')) ||
        (dateFilter === 'Yesterday' && s.timestamp.includes('Yesterday'));

      const matchesAgent = agentFilter === 'All' || s.agentName.includes(agentFilter);
      const matchesSentiment = sentimentFilter === 'All' || s.sentiment === sentimentFilter;
      const matchesOutcome = outcomeFilter === 'All' || s.outcome === outcomeFilter;

      return matchesSearch && matchesDate && matchesAgent && matchesSentiment && matchesOutcome;
    });
  }, [sessions, searchQuery, dateFilter, agentFilter, sentimentFilter, outcomeFilter]);

  // Pagination calculation
  const totalPages = Math.ceil(filteredSessions.length / rowsPerPage) || 1;
  const paginatedSessions = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredSessions.slice(start, start + rowsPerPage);
  }, [filteredSessions, currentPage, rowsPerPage]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#070D18] text-[#1E293B] dark:text-[#E2E8F0] p-6 lg:p-8 space-y-6">
      {/* Top Header matching enterprise console */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-gray-900 p-6 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Telephony CDR & Speech Intelligence
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            Call Sessions & Transcripts
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Enterprise call records, speaker diarization, audio recordings, and automated sentiment evaluations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/voice/playground"
            className="px-4 py-2 rounded-[var(--radius-md,4px)] bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" /> Launch Voice Playground
          </Link>
        </div>
      </div>

      {/* 4 Executive KPI Cards matching enterprise telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Sessions</span>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
              {isLoading ? '...' : metrics.total.toLocaleString()}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <PhoneCall className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Active / Live</span>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {isLoading ? '...' : metrics.active}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Activity className="w-5 h-5 animate-pulse" />
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Avg Duration</span>
            <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {isLoading ? '...' : metrics.avgDuration}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Positive Sentiment</span>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {isLoading ? '...' : metrics.positiveSentiment}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Enterprise Filters & Search Bar */}
      <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Global Search Input */}
          <div className="relative flex-1 min-w-[280px]">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              placeholder="Search by customer phone, name, call SID, agent, or transcript..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date Filter */}
            <div className="relative">
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden"
              >
                <option value="All">All Dates</option>
                <option value="Today">Today</option>
                <option value="Yesterday">Yesterday</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
            </div>

            {/* Agent Filter */}
            <div className="relative">
              <select
                value={agentFilter}
                onChange={(e) => setAgentFilter(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden"
              >
                <option value="All">All Agents</option>
                {agentsList.map((ag) => (
                  <option key={ag.id} value={ag.name}>
                    {ag.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
            </div>

            {/* Sentiment Filter */}
            <div className="relative">
              <select
                value={sentimentFilter}
                onChange={(e) => setSentimentFilter(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden"
              >
                <option value="All">All Sentiments</option>
                <option value="Positive">Positive</option>
                <option value="Neutral">Neutral</option>
                <option value="Negative">Negative</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
            </div>

            {/* Outcome Filter */}
            <div className="relative">
              <select
                value={outcomeFilter}
                onChange={(e) => setOutcomeFilter(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden"
              >
                <option value="All">All Outcomes</option>
                <option value="Completed">Completed</option>
                <option value="Transferred">Transferred</option>
                <option value="Voicemail">Voicemail</option>
                <option value="Busy">Busy</option>
                <option value="Failed">Failed</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
            </div>

            {/* Reset Filters */}
            {(searchQuery || dateFilter !== 'All' || agentFilter !== 'All' || sentimentFilter !== 'All' || outcomeFilter !== 'All') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setDateFilter('All');
                  setAgentFilter('All');
                  setSentimentFilter('All');
                  setOutcomeFilter('All');
                }}
                className="p-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500"
                title="Reset filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Enterprise Data Table matching Part A specifications */}
      <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 uppercase font-semibold border-b border-gray-200 dark:border-gray-800">
              <tr>
                <th className="px-5 py-3.5">Date & Time</th>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">AI Voice Agent</th>
                <th className="px-5 py-3.5">Duration</th>
                <th className="px-5 py-3.5">Outcome</th>
                <th className="px-5 py-3.5">Sentiment</th>
                <th className="px-5 py-3.5">Audio Recording</th>
                <th className="px-5 py-3.5 text-right">Diarized Transcript</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-gray-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                      <span className="text-xs">Loading live call sessions...</span>
                    </div>
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-rose-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="w-6 h-6" />
                      <span className="text-xs">{loadError}</span>
                      <button
                        onClick={fetchSessionHistory}
                        className="mt-2 px-3 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 font-semibold"
                      >
                        Retry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : paginatedSessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-gray-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Bot className="w-8 h-8 text-gray-300 dark:text-gray-600" />
                      <span className="text-sm font-medium text-gray-600 dark:text-gray-300">No call sessions found</span>
                      <span className="text-xs text-gray-400">
                        Make a call in the Voice Telephony Playground to see live call logs and transcripts here.
                      </span>
                      <Link
                        href="/voice/playground"
                        className="mt-2 text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                      >
                        Open Voice Playground <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedSessions.map((session) => (
                  <tr key={session.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                    {/* Date and Time */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="font-semibold text-gray-900 dark:text-white">{session.dateTime}</div>
                      <div className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono">{session.callSid}</span>
                        <button
                          onClick={() => handleCopySid(session.callSid)}
                          title="Copy Call SID"
                          className="hover:text-blue-500"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {copiedSid === session.callSid && (
                          <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>
                        )}
                      </div>
                    </td>

                    {/* Customer Phone & Name */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center text-[10px] font-bold">
                          {session.customerName.charAt(0)}
                        </span>
                        <span>{session.customerName}</span>
                      </div>
                      <div className="text-[11px] font-mono text-gray-500 dark:text-gray-400 mt-0.5">
                        {session.customerPhone}
                      </div>
                    </td>

                    {/* AI Agent */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                          <Bot className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-800 dark:text-gray-200">
                          {session.agentName}
                        </span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-mono mt-0.5 block">
                        Turns: {session.turnsCount} • Cost: {session.cost}
                      </span>
                    </td>

                    {/* Duration */}
                    <td className="px-5 py-4 whitespace-nowrap font-mono font-bold text-gray-900 dark:text-white">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-xs">
                        <Clock className="w-3 h-3 text-gray-400" />
                        {session.duration}
                      </span>
                    </td>

                    {/* Outcome Chip */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          session.outcome === 'Completed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                            : session.outcome === 'Transferred'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                            : session.outcome === 'Voicemail'
                            ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400 border border-purple-200 dark:border-purple-800'
                            : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-800'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {session.outcome}
                      </span>
                    </td>

                    {/* Sentiment */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                          session.sentiment === 'Positive'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : session.sentiment === 'Neutral'
                            ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                            : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                        }`}
                      >
                        {session.sentiment} ({session.sentimentScore}%)
                      </span>
                    </td>

                    {/* Recording Player Action */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <SessionAudioCell
                        recordingUrl={session.recordingUrl}
                        durationSeconds={session.durationSeconds}
                        onUnavailable={() => setIsAudioUnavailableAlertOpen(true)}
                      />
                    </td>

                    {/* Transcript Action Button */}
                    <td className="px-5 py-4 whitespace-nowrap text-right">
                      <Link
                        href={`/unified-session-analysis?sessionId=${session.id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 text-xs font-bold transition-colors"
                      >
                        <span>View Analysis</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination & Footer */}
        <div className="p-4 border-t border-gray-200/80 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
          <div>
            Showing {paginatedSessions.length} of {filteredSessions.length} total call sessions
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span>Rows per page</span>
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            <span>
              Page {currentPage} of {totalPages}
            </span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage <= 1}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-40"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage >= totalPages}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-40"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Audio Unavailable Modal Alert */}
      {isAudioUnavailableAlertOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200 dark:border-gray-800 max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-amber-50 dark:bg-amber-950 flex items-center justify-center text-amber-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white text-sm">Recording Unavailable</h4>
                <p className="text-[11px] text-gray-400">SIP End-to-End Encryption</p>
              </div>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300">
              Audio media was not recorded or has been purged according to compliance and retention policies. The full diarized transcript remains accessible.
            </p>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setIsAudioUnavailableAlertOpen(false)}
                className="px-4 py-2 rounded-[var(--radius-md,4px)] bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
