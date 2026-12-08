"use client";
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  Eye,
  Activity,
  Globe,
  Monitor,
  Smartphone,
  Tablet,
  MousePointer,
  FormInput,
  MessageCircle,
  Download,
  Trash2,
  X,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Code2,
  Layers,
  Bot,
  User,
  Compass,
  Laptop
} from 'lucide-react';
import { cn } from '@/utils/cn';

export interface SessionData {
  visitor_id: string;
  session_id: string;
  session_number: number;
  start_time: string;
  last_activity: string;
  end_time?: string;
  is_active: boolean;

  current_page: string;
  current_url?: string;
  landing_page_url?: string;
  page_views?: Array<{
    url: string;
    title: string;
    page_name?: string;
    timestamp: string;
    time_spent: number;
    scroll_depth: number;
  }>;
  navigation_path?: string[];
  exit_page?: string;

  interactions?: Array<{
    type: string;
    element: string;
    timestamp: string;
    page?: string;
    data?: unknown;
  }>;
  chatbot_events?: Array<{
    type: string;
    event_type?: string;
    timestamp: string;
    message?: string;
    text?: string;
    data?: unknown;
  }>;
  form_interactions?: Array<{
    type: string;
    element?: string;
    timestamp: string;
    action?: string;
    form_id?: string;
    field_name?: string;
    data?: unknown;
  }>;
  custom_events?: Array<{
    type: string;
    timestamp: string;
    name?: string;
    data?: unknown;
  }>;

  total_time_on_site: number;
  time_on_page?: number;
  active_time?: number;
  idle_time?: number;

  device_type: string;
  browser_info?: {
    name?: string;
    version?: string;
  };
  operating_system?: {
    name?: string;
    version?: string;
  };
  screen_resolution?: string;
  language?: string;
  timezone?: string;

  ip_address?: string;
  geo_location?: {
    country?: string;
    city?: string;
    region?: string;
  };
  referrer?: string;
  user_agent?: string;

  utm_parameters?: {
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_term?: string;
    utm_content?: string;
  };
  traffic_channel?: string;

  scroll_depth?: number;
  is_returning_user?: boolean;
}

export interface EnterpriseSessionDetailsModalProps {
  session: SessionData | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleteSession?: (sessionId: string) => Promise<void>;
}

type ModalTab = 'timeline' | 'pages' | 'events' | 'technical' | 'json';

interface JourneyEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  category: 'start' | 'page' | 'interaction' | 'form' | 'chat' | 'end';
  badge?: string;
  metadata?: {
    url?: string;
    duration?: number;
    scroll?: number;
    element?: string;
    action?: string;
  };
}

const safeArrayLen = (arr: unknown): number => (Array.isArray(arr) ? arr.length : 0);

const truncateId = (id: string, maxLen = 14) =>
  !id ? '—' : id.length > maxLen ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;

const formatDuration = (seconds: number) => {
  if (!seconds || seconds <= 0) return '0s';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

const formatTime = (ts: string) => {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '—';
  }
};

const formatDate = (ts: string) => {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '—';
  }
};

const isSessionActive = (s: SessionData | null) => {
  if (!s) return false;
  if (s.is_active === false) return false;
  try {
    const diff = (Date.now() - new Date(s.last_activity).getTime()) / 1000;
    return diff < 1800; // 30 minutes
  } catch {
    return false;
  }
};

export const EnterpriseSessionDetailsModal: React.FC<EnterpriseSessionDetailsModalProps> = ({
  session,
  isOpen,
  onClose,
  onDeleteSession
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('timeline');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDeletingSession, setIsDeletingSession] = useState(false);

  // Keyboard shortcut Esc to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset tab to timeline on new open
  useEffect(() => {
    if (isOpen) {
      setActiveTab('timeline');
      setCopiedKey(null);
    }
  }, [isOpen, session?.session_id]);

  const handleCopy = useCallback((text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }, []);

  const handleDownloadJSON = useCallback(() => {
    if (!session) return;
    const blob = new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `session_${session.session_id || 'export'}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [session]);

  const handleDelete = async () => {
    if (!session || !onDeleteSession) return;
    if (!confirm(`Are you sure you want to delete session ${session.session_id}?`)) return;
    try {
      setIsDeletingSession(true);
      await onDeleteSession(session.session_id);
      onClose();
    } catch (err) {
      console.error('Failed to delete session:', err);
    } finally {
      setIsDeletingSession(false);
    }
  };

  // Compile full user journey events in chronological order
  const journeyTimeline = useMemo(() => {
    if (!session) return [];
    const events: JourneyEvent[] = [];

    // 1. Session start
    if (session.start_time) {
      events.push({
        id: 'start',
        timestamp: session.start_time,
        title: 'Session Started',
        description: `Visitor landed on ${session.landing_page_url || session.current_page || 'Website'} via ${session.traffic_channel || 'Direct'} channel`,
        category: 'start',
        badge: session.traffic_channel || 'Direct',
        metadata: { url: session.landing_page_url || session.current_page }
      });
    }

    // 2. Page views
    if (Array.isArray(session.page_views)) {
      session.page_views.forEach((pv, i) => {
        events.push({
          id: `pv-${i}`,
          timestamp: pv.timestamp || session.start_time,
          title: `Viewed: ${pv.title || pv.page_name || 'Web Page'}`,
          description: pv.url,
          category: 'page',
          badge: `${formatDuration(pv.time_spent || 0)} · ${pv.scroll_depth || 0}% scroll`,
          metadata: { url: pv.url, duration: pv.time_spent, scroll: pv.scroll_depth }
        });
      });
    }

    // 3. Interactions / Clicks
    if (Array.isArray(session.interactions)) {
      session.interactions.forEach((it, i) => {
        events.push({
          id: `it-${i}`,
          timestamp: it.timestamp || session.start_time,
          title: `Clicked: ${it.element || 'Element'}`,
          description: it.page ? `On ${it.page}` : `Type: ${it.type || 'click'}`,
          category: 'interaction',
          badge: it.type || 'click',
          metadata: { element: it.element }
        });
      });
    }

    // 4. Form events
    if (Array.isArray(session.form_interactions)) {
      session.form_interactions.forEach((fi, i) => {
        events.push({
          id: `fi-${i}`,
          timestamp: fi.timestamp || session.start_time,
          title: `Form ${fi.action || 'Input'}: ${fi.field_name || fi.element || 'Field'}`,
          description: `Form ID: ${fi.form_id || 'form'}`,
          category: 'form',
          badge: fi.action || 'input',
          metadata: { action: fi.action, element: fi.field_name }
        });
      });
    }

    // 5. Chatbot events
    if (Array.isArray(session.chatbot_events)) {
      session.chatbot_events.forEach((cb, i) => {
        events.push({
          id: `cb-${i}`,
          timestamp: cb.timestamp || session.start_time,
          title: `Chatbot: ${cb.type || cb.event_type || 'Dialogue Event'}`,
          description: cb.message || cb.text || 'Chatbot interaction recorded',
          category: 'chat',
          badge: cb.type || 'chat'
        });
      });
    }

    // 6. Session end / status
    const active = isSessionActive(session);
    events.push({
      id: 'end',
      timestamp: session.end_time || session.last_activity || session.start_time,
      title: active ? 'Session In Progress' : 'Session Completed',
      description: active
        ? 'Visitor currently active on site (within last 30 minutes)'
        : `Session ended. Total time on site: ${formatDuration(session.total_time_on_site || 0)}`,
      category: 'end',
      badge: active ? 'Active' : 'Ended'
    });

    // Sort chronologically
    return events.sort((a, b) => {
      const tA = new Date(a.timestamp).getTime();
      const tB = new Date(b.timestamp).getTime();
      if (isNaN(tA) || isNaN(tB)) return 0;
      return tA - tB;
    });
  }, [session]);

  if (!isOpen || !session) return null;

  const active = isSessionActive(session);
  const totalEvents =
    safeArrayLen(session.interactions) +
    safeArrayLen(session.form_interactions) +
    safeArrayLen(session.chatbot_events);
  const uniqueUrls = new Set(session.page_views?.map((p) => p.url) || []).size;
  const startEpoch = session.start_time ? new Date(session.start_time).getTime() : 0;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.97, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.97, opacity: 0, y: 12 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200/80 dark:border-gray-800 max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col my-auto"
        >
          {/* ── Modal Header Bar ── */}
          <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-gray-900 border-b border-gray-200/80 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            {/* Left: Icon & Title & Badges */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  'w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-xs shrink-0',
                  active
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-600'
                    : 'bg-gradient-to-br from-blue-500 to-indigo-600'
                )}
              >
                {session.device_type?.toLowerCase() === 'mobile' ? (
                  <Smartphone className="w-4.5 h-4.5" />
                ) : session.device_type?.toLowerCase() === 'tablet' ? (
                  <Tablet className="w-4.5 h-4.5" />
                ) : (
                  <Laptop className="w-4.5 h-4.5" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                    Session #{session.session_number || 1}
                  </h3>

                  {/* Status Badge */}
                  <span
                    className={cn(
                      'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border',
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                    )}
                  >
                    <span
                      className={cn(
                        'w-1.5 h-1.5 rounded-full mr-1.5',
                        active ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
                      )}
                    />
                    {active ? 'Active Now' : 'Session Ended'}
                  </span>

                  {/* Visitor Type */}
                  <span
                    className={cn(
                      'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border',
                      session.is_returning_user
                        ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                        : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                    )}
                  >
                    {session.is_returning_user ? 'Returning Visitor' : 'New Visitor'}
                  </span>

                  {/* Channel */}
                  {session.traffic_channel && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                      {session.traffic_channel}
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate flex items-center gap-1.5">
                  <span>{formatDate(session.start_time)} at {formatTime(session.start_time)}</span>
                  <span>·</span>
                  <span className="font-mono text-[11px] text-gray-400 dark:text-gray-500">
                    ID: {truncateId(session.session_id, 16)}
                  </span>
                </p>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Copy Session ID */}
              <button
                type="button"
                onClick={() => handleCopy(session.session_id, 'session_id')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/80 transition-colors shadow-2xs cursor-pointer"
                title="Copy Session ID"
              >
                {copiedKey === 'session_id' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-600 font-semibold">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-gray-400" />
                    <span className="hidden sm:inline">Copy ID</span>
                  </>
                )}
              </button>

              {/* Export JSON */}
              <button
                type="button"
                onClick={handleDownloadJSON}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/80 transition-colors shadow-2xs cursor-pointer"
                title="Download JSON Export"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span className="hidden sm:inline">JSON</span>
              </button>

              {/* Delete Session */}
              {onDeleteSession && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeletingSession}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-900/30 transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
                  title="Delete this session"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              )}

              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ml-1 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* ── Enterprise Metric Highlights Strip ── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 px-4 sm:px-6 py-2.5 bg-gray-50/80 dark:bg-gray-800/40 border-b border-gray-200/70 dark:border-gray-800 shrink-0">
            {/* 1. Duration */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-gray-900/80 border border-gray-200/60 dark:border-gray-700/60 flex items-center gap-2.5 shadow-2xs">
              <div className="w-7 h-7 rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500">Duration</p>
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {formatDuration(session.total_time_on_site || 0)}
                </p>
              </div>
            </div>

            {/* 2. Pages */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-gray-900/80 border border-gray-200/60 dark:border-gray-700/60 flex items-center gap-2.5 shadow-2xs">
              <div className="w-7 h-7 rounded-md bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <Layers className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500">Pages</p>
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {safeArrayLen(session.page_views)} <span className="text-xs font-normal text-gray-400">({uniqueUrls} uniq)</span>
                </p>
              </div>
            </div>

            {/* 3. Interactions */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-gray-900/80 border border-gray-200/60 dark:border-gray-700/60 flex items-center gap-2.5 shadow-2xs">
              <div className="w-7 h-7 rounded-md bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <MousePointer className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500">Interactions</p>
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {totalEvents} <span className="text-xs font-normal text-gray-400">events</span>
                </p>
              </div>
            </div>

            {/* 4. Scroll Depth */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-gray-900/80 border border-gray-200/60 dark:border-gray-700/60 flex items-center gap-2.5 shadow-2xs">
              <div className="w-7 h-7 rounded-md bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Activity className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500">Scroll Depth</p>
                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200">{session.scroll_depth || 0}%</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 h-1.5 rounded-full mt-1 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, session.scroll_depth || 0))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 5. Device & Location */}
            <div className="col-span-2 sm:col-span-1 p-2.5 rounded-lg bg-white dark:bg-gray-900/80 border border-gray-200/60 dark:border-gray-700/60 flex items-center gap-2.5 shadow-2xs">
              <div className="w-7 h-7 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Globe className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 dark:text-gray-500">Client</p>
                <p className="text-xs font-bold text-gray-900 dark:text-white truncate" title={session.browser_info?.name}>
                  {session.browser_info?.name || 'Browser'} · {session.operating_system?.name || session.device_type || 'Desktop'}
                </p>
              </div>
            </div>
          </div>

          {/* ── Enterprise Tab Navigation ── */}
          <div className="px-4 sm:px-6 bg-white dark:bg-gray-900 border-b border-gray-200/80 dark:border-gray-800 flex items-center gap-1 sm:gap-2 overflow-x-auto shrink-0 scrollbar-none">
            {(
              [
                { id: 'timeline', label: 'User Journey', icon: Compass, count: journeyTimeline.length },
                { id: 'pages', label: 'Page Trail', icon: Layers, count: safeArrayLen(session.page_views) },
                { id: 'events', label: 'Interactions & Chat', icon: MousePointer, count: totalEvents },
                { id: 'technical', label: 'Device & Network', icon: Monitor },
                { id: 'json', label: 'Raw JSON', icon: Code2 }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center gap-2 py-2.5 px-3 border-b-2 text-xs font-semibold whitespace-nowrap transition-all -mb-px cursor-pointer',
                    isSelected
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/40 dark:bg-blue-950/20'
                      : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/40'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {'count' in tab && tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={cn(
                        'px-1.5 py-0.2 rounded-full text-[10px] font-bold',
                        isSelected
                          ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ── Modal Scrollable Body ── */}
          <div className="p-4 sm:p-6 overflow-y-auto max-h-[calc(92vh-175px)] space-y-4">
            {/* ════ TAB 1: USER JOURNEY TIMELINE ════ */}
            {activeTab === 'timeline' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                      Chronological Session Timeline
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Audited step-by-step visitor lifecycle with relative time offsets
                    </p>
                  </div>
                  <span className="text-xs font-medium text-gray-400">
                    {journeyTimeline.length} recorded milestones
                  </span>
                </div>

                {journeyTimeline.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-gray-200 dark:border-gray-800 text-gray-400 text-xs">
                    No journey events recorded for this session.
                  </div>
                ) : (
                  <div className="relative pl-6 sm:pl-8 space-y-4 before:absolute before:left-3 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200 dark:before:bg-gray-800">
                    {journeyTimeline.map((ev, index) => {
                      const evEpoch = ev.timestamp ? new Date(ev.timestamp).getTime() : startEpoch;
                      const offsetSec =
                        startEpoch > 0 && evEpoch >= startEpoch ? Math.round((evEpoch - startEpoch) / 1000) : 0;

                      return (
                        <div key={ev.id || index} className="relative group">
                          {/* Node Icon */}
                          <div
                            className={cn(
                              'absolute -left-6 sm:-left-8 top-1 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-white dark:ring-gray-900 z-10 transition-transform group-hover:scale-110',
                              ev.category === 'start'
                                ? 'bg-emerald-500 text-white'
                                : ev.category === 'page'
                                ? 'bg-blue-500 text-white'
                                : ev.category === 'interaction'
                                ? 'bg-amber-500 text-white'
                                : ev.category === 'form'
                                ? 'bg-rose-500 text-white'
                                : ev.category === 'chat'
                                ? 'bg-purple-500 text-white'
                                : 'bg-gray-500 text-white'
                            )}
                          >
                            {ev.category === 'start' && <Compass className="w-3 h-3" />}
                            {ev.category === 'page' && <Eye className="w-3 h-3" />}
                            {ev.category === 'interaction' && <MousePointer className="w-3 h-3" />}
                            {ev.category === 'form' && <FormInput className="w-3 h-3" />}
                            {ev.category === 'chat' && <MessageCircle className="w-3 h-3" />}
                            {ev.category === 'end' && <CheckCircle2 className="w-3 h-3" />}
                          </div>

                          {/* Event Card */}
                          <div className="p-3 rounded-xl border border-gray-200/70 dark:border-gray-800 bg-white dark:bg-gray-900/70 shadow-2xs hover:border-gray-300 dark:hover:border-gray-700 transition-colors">
                            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-gray-900 dark:text-white">
                                  {ev.title}
                                </span>
                                {ev.badge && (
                                  <span className="px-2 py-0.2 rounded-md text-[10px] font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200/60 dark:border-gray-700/60">
                                    {ev.badge}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 text-[11px] text-gray-400 dark:text-gray-500">
                                <span className="font-mono text-blue-600 dark:text-blue-400 font-semibold">
                                  +{formatDuration(offsetSec)}
                                </span>
                                <span>·</span>
                                <span>{formatTime(ev.timestamp)}</span>
                              </div>
                            </div>

                            <p className="text-xs text-gray-600 dark:text-gray-400 break-all">{ev.description}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ════ TAB 2: PAGE NAVIGATION TRAIL ════ */}
            {activeTab === 'pages' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                      Page Views Audit Trail
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Full breakdown of visited pages, reading duration, and scroll depths
                    </p>
                  </div>
                  <span className="text-xs font-medium text-gray-400">
                    {safeArrayLen(session.page_views)} total views
                  </span>
                </div>

                {safeArrayLen(session.page_views) === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-gray-200 dark:border-gray-800 text-gray-400 text-xs">
                    No detailed page navigation items recorded for this session.
                  </div>
                ) : (
                  <div className="border border-gray-200/80 dark:border-gray-800 rounded-xl overflow-hidden bg-white dark:bg-gray-900">
                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                      {session.page_views?.map((pv, idx) => {
                        const isLanding = idx === 0;
                        const isExit = idx === (session.page_views?.length ?? 1) - 1 && !active;

                        return (
                          <div
                            key={idx}
                            className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/70 dark:hover:bg-gray-800/30 transition-colors"
                          >
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs font-bold shrink-0 mt-0.5">
                                {idx + 1}
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h5 className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                                    {pv.title || pv.page_name || 'Untitled Page'}
                                  </h5>

                                  {isLanding && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                      Landing Page
                                    </span>
                                  )}
                                  {isExit && (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                                      Exit Page
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 mt-1">
                                  <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate font-mono">
                                    {pv.url}
                                  </p>
                                  {pv.url && (
                                    <a
                                      href={pv.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-gray-400 hover:text-blue-600 shrink-0"
                                      title="Open page in new tab"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Page Metrics */}
                            <div className="flex items-center gap-5 shrink-0 pl-9 sm:pl-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-gray-100 dark:border-gray-800">
                              <div>
                                <span className="text-[10px] uppercase font-semibold text-gray-400 block">Time Spent</span>
                                <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                                  {formatDuration(pv.time_spent || 0)}
                                </span>
                              </div>

                              <div>
                                <span className="text-[10px] uppercase font-semibold text-gray-400 block">Scroll</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                                    {pv.scroll_depth || 0}%
                                  </span>
                                  <div className="w-12 bg-gray-200 dark:bg-gray-700 h-1.5 rounded-full overflow-hidden">
                                    <div
                                      className="bg-emerald-500 h-full rounded-full"
                                      style={{ width: `${Math.min(100, Math.max(0, pv.scroll_depth || 0))}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="text-right">
                                <span className="text-[10px] uppercase font-semibold text-gray-400 block">Timestamp</span>
                                <span className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                                  {formatTime(pv.timestamp)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ════ TAB 3: INTERACTIONS & CHAT TRANSCRIPT ════ */}
            {activeTab === 'events' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left: DOM & Form Interactions */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                      <MousePointer className="w-3.5 h-3.5 text-blue-600" />
                      DOM & Form Interactions
                    </h4>
                    <span className="text-[11px] text-gray-400 font-medium">
                      {safeArrayLen(session.interactions) + safeArrayLen(session.form_interactions)} events
                    </span>
                  </div>

                  <div className="border border-gray-200/80 dark:border-gray-800 rounded-xl overflow-hidden bg-white dark:bg-gray-900 divide-y divide-gray-100 dark:divide-gray-800 max-h-[380px] overflow-y-auto">
                    {safeArrayLen(session.interactions) === 0 && safeArrayLen(session.form_interactions) === 0 ? (
                      <div className="p-6 text-center text-gray-400 text-xs">
                        No click or form events recorded in this session.
                      </div>
                    ) : (
                      <>
                        {session.interactions?.map((it, idx) => (
                          <div key={`it-${idx}`} className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  {it.type || 'click'}
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-white truncate">
                                  {it.element || 'Element'}
                                </span>
                              </div>
                              {it.page && (
                                <p className="text-[11px] text-gray-400 dark:text-gray-500 truncate mt-0.5">
                                  Page: {it.page}
                                </p>
                              )}
                            </div>
                            <span className="text-[11px] text-gray-400 font-mono shrink-0">
                              {formatTime(it.timestamp)}
                            </span>
                          </div>
                        ))}

                        {session.form_interactions?.map((fi, idx) => (
                          <div key={`fi-${idx}`} className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                  form:{fi.action || 'input'}
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-white truncate">
                                  {fi.field_name || fi.element || 'Form Field'}
                                </span>
                              </div>
                              <p className="text-[11px] text-gray-400 dark:text-gray-500 truncate mt-0.5">
                                Form: {fi.form_id || 'unnamed'}
                              </p>
                            </div>
                            <span className="text-[11px] text-gray-400 font-mono shrink-0">
                              {formatTime(fi.timestamp)}
                            </span>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>

                {/* Right: Chatbot Conversation Transcript */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5 text-purple-600" />
                      Chatbot Dialogue Transcript
                    </h4>
                    <span className="text-[11px] text-gray-400 font-medium">
                      {safeArrayLen(session.chatbot_events)} dialogues
                    </span>
                  </div>

                  <div className="border border-gray-200/80 dark:border-gray-800 rounded-xl p-3 bg-gray-50/50 dark:bg-gray-900/50 max-h-[380px] overflow-y-auto space-y-2.5">
                    {safeArrayLen(session.chatbot_events) === 0 ? (
                      <div className="p-8 text-center text-gray-400 text-xs">
                        No chatbot conversation occurred in this session.
                      </div>
                    ) : (
                      session.chatbot_events?.map((cb, idx) => {
                        const isUserMsg = cb.type === 'user_message' || cb.type === 'user_input';

                        return (
                          <div
                            key={`cb-${idx}`}
                            className={cn('flex items-start gap-2 max-w-[90%]', isUserMsg ? 'ml-auto flex-row-reverse' : 'mr-auto')}
                          >
                            {/* Avatar */}
                            <div
                              className={cn(
                                'w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-white text-[10px] font-bold mt-0.5',
                                isUserMsg ? 'bg-blue-600' : 'bg-purple-600'
                              )}
                            >
                              {isUserMsg ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                            </div>

                            {/* Bubble */}
                            <div
                              className={cn(
                                'p-2.5 rounded-2xl text-xs shadow-2xs leading-relaxed',
                                isUserMsg
                                  ? 'bg-blue-600 text-white rounded-tr-none'
                                  : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200/70 dark:border-gray-700/70 rounded-tl-none'
                              )}
                            >
                              <p>{cb.message || cb.text || cb.type}</p>
                              <div
                                className={cn(
                                  'flex items-center justify-end gap-1.5 mt-1 text-[9px]',
                                  isUserMsg ? 'text-blue-100' : 'text-gray-400'
                                )}
                              >
                                <span>{cb.type}</span>
                                <span>·</span>
                                <span>{formatTime(cb.timestamp)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ════ TAB 4: DEVICE, NETWORK & ATTRIBUTION ════ */}
            {activeTab === 'technical' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {/* 1. Device & Client Environment */}
                <div className="rounded-xl border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800">
                    <Monitor className="w-4 h-4 text-blue-600" />
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                      Device & Client
                    </h4>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Device Type</span>
                      <span className="font-semibold text-gray-900 dark:text-white capitalize">
                        {session.device_type || 'Desktop'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Browser</span>
                      <span className="font-medium text-gray-800 dark:text-gray-200">
                        {session.browser_info?.name || 'Unknown'}{' '}
                        {session.browser_info?.version ? `v${session.browser_info.version}` : ''}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Operating System</span>
                      <span className="font-medium text-gray-800 dark:text-gray-200">
                        {session.operating_system?.name || 'Unknown'}{' '}
                        {session.operating_system?.version || ''}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Resolution</span>
                      <span className="font-mono text-gray-700 dark:text-gray-300">
                        {session.screen_resolution || 'Not specified'}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-[10px] uppercase font-semibold text-gray-400">User Agent</span>
                        {session.user_agent && (
                          <button
                            type="button"
                            onClick={() => handleCopy(session.user_agent || '', 'ua')}
                            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === 'ua' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedKey === 'ua' ? 'Copied' : 'Copy'}</span>
                          </button>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-gray-600 dark:text-gray-400 break-all p-2 rounded-md bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800">
                        {session.user_agent || '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. Network & Geolocation */}
                <div className="rounded-xl border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800">
                    <Globe className="w-4 h-4 text-emerald-600" />
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                      Network & Geo
                    </h4>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-[10px] uppercase font-semibold text-gray-400">IP Address</span>
                        {session.ip_address && (
                          <button
                            type="button"
                            onClick={() => handleCopy(session.ip_address || '', 'ip')}
                            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            {copiedKey === 'ip' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedKey === 'ip' ? 'Copied' : 'Copy'}</span>
                          </button>
                        )}
                      </div>
                      <span className="font-mono font-semibold text-gray-900 dark:text-white">
                        {session.ip_address || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Location</span>
                      <span className="font-medium text-gray-800 dark:text-gray-200">
                        {session.geo_location?.city
                          ? `${session.geo_location.city}, ${session.geo_location.region || ''} ${session.geo_location.country || ''}`
                          : session.geo_location?.country || 'Not available'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Timezone</span>
                      <span className="font-medium text-gray-800 dark:text-gray-200">
                        {session.timezone || 'UTC'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Language</span>
                      <span className="font-medium text-gray-800 dark:text-gray-200">
                        {session.language || 'en'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Marketing & Attribution */}
                <div className="rounded-xl border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800">
                    <Compass className="w-4 h-4 text-purple-600" />
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                      Attribution & UTM
                    </h4>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Traffic Channel</span>
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        {session.traffic_channel || 'Direct'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Referrer</span>
                      <span className="font-mono text-[11px] text-gray-700 dark:text-gray-300 break-all">
                        {session.referrer || 'Direct / None'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block mb-0.5">Landing Page</span>
                      <span className="font-mono text-[11px] text-gray-700 dark:text-gray-300 break-all">
                        {session.landing_page_url || session.current_page || '—'}
                      </span>
                    </div>

                    {session.utm_parameters && Object.keys(session.utm_parameters).length > 0 && (
                      <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-1">
                        <span className="text-[10px] uppercase font-semibold text-gray-400 block">UTM Parameters</span>
                        {session.utm_parameters.utm_source && (
                          <p className="text-[11px] text-gray-600 dark:text-gray-300">
                            <span className="text-gray-400">source:</span> {session.utm_parameters.utm_source}
                          </p>
                        )}
                        {session.utm_parameters.utm_medium && (
                          <p className="text-[11px] text-gray-600 dark:text-gray-300">
                            <span className="text-gray-400">medium:</span> {session.utm_parameters.utm_medium}
                          </p>
                        )}
                        {session.utm_parameters.utm_campaign && (
                          <p className="text-[11px] text-gray-600 dark:text-gray-300">
                            <span className="text-gray-400">campaign:</span> {session.utm_parameters.utm_campaign}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ════ TAB 5: RAW JSON PAYLOAD ════ */}
            {activeTab === 'json' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                      Raw Session JSON Document
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Full un-sanitized MongoDB unified_sessions document for technical verification
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(JSON.stringify(session, null, 2), 'raw_json')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 shadow-2xs transition-colors cursor-pointer"
                    >
                      {copiedKey === 'raw_json' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600 font-semibold">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-gray-400" />
                          <span>Copy JSON</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJSON}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shadow-2xs transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .json</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-950 p-4 overflow-x-auto max-h-[420px] shadow-inner text-gray-200 font-mono text-[11px] leading-relaxed">
                  <pre>{JSON.stringify(session, null, 2)}</pre>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default EnterpriseSessionDetailsModal;
