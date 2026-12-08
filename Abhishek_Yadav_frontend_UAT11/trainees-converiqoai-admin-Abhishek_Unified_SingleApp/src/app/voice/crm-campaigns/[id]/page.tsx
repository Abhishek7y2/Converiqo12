"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { voiceAgentService } from '@/services/voiceAgentService';
import {
  ArrowLeft,
  PhoneCall,
  Sliders,
  Users,
  DollarSign,
  PieChart as PieChartIcon,
  Play,
  Pause,
  Edit,
  Power,
  Search,
  SlidersHorizontal,
  Clock,
  RotateCcw,
  Timer,
  AlertTriangle,
  CheckCircle2,
  Phone,
  PhoneOff,
  Headphones,
  Mic,
  Sparkles,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Database,
  Volume2,
  VolumeX,
  Gauge,
  FileText,
  Activity,
  Send,
  UserCheck
} from 'lucide-react';

// Type definitions matching exact screenshot data
interface RecipientItem {
  id: string;
  phone: string;
  name: string;
  status: 'Pending' | 'Dialing' | 'Connected' | 'Completed' | 'Exhausted' | 'Undeliverable' | 'DNC';
  attempts: number;
  callId: string;
  nextAttempt: string;
}

interface CallRecordItem {
  id: string;
  phone: string;
  did: string;
  callStatus: 'DIALING' | 'CONNECTED' | 'COMPLETED' | 'BUSY' | 'FAILED' | 'VOICEMAIL';
  disposition: string;
  hangupCause: string;
  talkTime: string;
  callTime: string;
  recordingUrl?: string;
}

interface CampaignLogItem {
  id: string;
  event: string;
  actor: string;
  details: string;
  time: string;
}

interface LiveQueueCall {
  id: string;
  phone: string;
  name: string;
  agentName: string;
  status: 'DIALING' | 'IN_CALL' | 'WRAPPING_UP';
  durationSec: number;
  currentTranscript: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  intervention: 'none' | 'listening' | 'whispering' | 'taken_over';
}

export default function CampaignDetailsPage() {
  const params = useParams();
  const campaignId = (params?.id as string) || 'camp-101';

  // Navigation tab states: overview | report | recipients | calls | live_queue | logs
  const [activeTab, setActiveTab] = useState<'overview' | 'report' | 'recipients' | 'calls' | 'live_queue' | 'logs'>('overview');

  // Campaign Model State (initialized with realistic defaults matching screenshots 18_13_11 & 18_16_20)
  const isDraftDefault = campaignId.includes('70') || campaignId === 'camp-70';
  const [campaignTitle, setCampaignTitle] = useState(isDraftDefault ? 'Campaign' : 'TEST 2 - Q4 Real Estate Renewal');
  const [status, setStatus] = useState<'draft' | 'running' | 'paused' | 'completed'>(isDraftDefault ? 'draft' : 'completed');
  const [leadSource, setLeadSource] = useState('sample_lead_list');
  const [assignedAgent, setAssignedAgent] = useState(isDraftDefault ? 'Agent 159' : 'Agent 45 (Fenrir)');
  const [fallbackFlow, setFallbackFlow] = useState('None');
  const [pacingRatio, setPacingRatio] = useState(isDraftDefault ? '1x simultaneous calls' : '3x simultaneous calls');
  const [dailyBudget, setDailyBudget] = useState('Unlimited');
  const spentToDate = isDraftDefault ? '$0.00' : '$1.45';
  const estCostPerConnection = isDraftDefault ? '$0.00' : '$0.29';
  const [callingWindow, setCallingWindow] = useState('No calling window configured — this campaign can dial at any hour.');
  const [maxRetries, setMaxRetries] = useState(3);
  const [retryBackoff, setRetryBackoff] = useState(isDraftDefault ? '15 min' : '1 min');
  const [maxCallLength, setMaxCallLength] = useState('Unlimited');

  // Load real campaign details from backend
  useEffect(() => {
    if (!campaignId) return;
    voiceAgentService.getCampaignById(campaignId)
      .then((res) => {
        if (res?.data) {
          const d = res.data;
          if (d.name) setCampaignTitle(d.name);
          if (d.status) setStatus(d.status);
          if (d.assignedAgentName) setAssignedAgent(d.assignedAgentName);
          if (d.pacingRatio) setPacingRatio(`${d.pacingRatio}x simultaneous calls`);
        }
      })
      .catch((err) => console.warn('Could not load campaign details:', err));
  }, [campaignId]);

  // UI Modal Controls
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deactivateModalOpen, setDeactivateModalOpen] = useState(false);
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);

  // Column visibility settings (Screenshot 18_14_04)
  const [visibleColumns, setVisibleColumns] = useState({
    eventType: true,
    actorUserId: true,
    createdAt: true
  });

  // Filters & Table State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [currentPage, setCurrentPage] = useState(1);

  const recipients: RecipientItem[] = useMemo(() => [], []);

  const callRecords: CallRecordItem[] = useMemo(() => [], []);

  const [auditLogs, setAuditLogs] = useState<CampaignLogItem[]>([]);

  // Part D: Real-time Live Queue & Operator Intervention State
  const [liveCalls, setLiveCalls] = useState<LiveQueueCall[]>([
    {
      id: 'live-1',
      phone: '+1 (415) 890-2134',
      name: 'Eleanor Vance',
      agentName: assignedAgent,
      status: 'IN_CALL',
      durationSec: 104,
      currentTranscript: 'Customer: "Yes, I was looking for the property on Oak Ridge. Does it have a renovated garage?"',
      sentiment: 'positive',
      intervention: 'none'
    },
    {
      id: 'live-2',
      phone: '+1 (512) 349-8812',
      name: 'Marcus Brody',
      agentName: assignedAgent,
      status: 'IN_CALL',
      durationSec: 42,
      currentTranscript: 'Agent: "We can schedule a walkthrough anytime this Saturday between 10 AM and 2 PM."',
      sentiment: 'neutral',
      intervention: 'none'
    },
    {
      id: 'live-3',
      phone: '+1 (206) 774-9021',
      name: 'Sophia Chen',
      agentName: assignedAgent,
      status: 'DIALING',
      durationSec: 11,
      currentTranscript: 'Ringing customer mobile endpoint...',
      sentiment: 'neutral',
      intervention: 'none'
    }
  ]);

  // Real-time call timer ticker for active calls
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveCalls((prev) =>
        prev.map((c) => ({
          ...c,
          durationSec: c.durationSec + 1
        }))
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format seconds to mm:ss
  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Operator Intervention Console Modals & State
  const [activeInterventionCall, setActiveInterventionCall] = useState<LiveQueueCall | null>(null);
  const [interventionMode, setInterventionMode] = useState<'listen' | 'whisper' | 'takeover' | null>(null);
  const [whisperMessage, setWhisperMessage] = useState('');
  const [whisperFeedback, setWhisperFeedback] = useState<string | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isOnHold, setIsOnHold] = useState(false);
  const [operatorNotes, setOperatorNotes] = useState('');

  // Audio recording player simulation modal
  const [activeRecordingCall, setActiveRecordingCall] = useState<CallRecordItem | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Status Action Handlers
  const handlePublishOrStart = () => {
    setStatus('running');
    setActiveTab('live_queue');
    const newLog: CampaignLogItem = {
      id: `log-${Date.now()}`,
      event: 'Started',
      actor: 'User 423',
      details: 'Dispatched 3 concurrent channels to outbound dialer',
      time: 'Just now'
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  const handlePause = () => {
    setStatus('paused');
    const newLog: CampaignLogItem = {
      id: `log-${Date.now()}`,
      event: 'Paused',
      actor: 'User 423',
      details: 'Throttling set to 0. Paused pending calls in queue.',
      time: 'Just now'
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  const handleDeactivate = () => {
    setStatus('completed');
    setDeactivateModalOpen(false);
  };

  // Whisper preset handler
  const handleSendWhisper = (text: string) => {
    if (!text.trim()) return;
    setWhisperFeedback(`Injected prompt into agent context at ${formatSeconds(activeInterventionCall?.durationSec || 0)}`);
    setWhisperMessage('');
    setTimeout(() => {
      setWhisperFeedback(null);
    }, 4000);
  };

  // Take Over Toggle
  const handleTakeoverCall = () => {
    if (!activeInterventionCall) return;
    setLiveCalls((prev) =>
      prev.map((c) =>
        c.id === activeInterventionCall.id ? { ...c, intervention: 'taken_over' } : c
      )
    );
  };

  const handleHandbackCall = () => {
    if (!activeInterventionCall) return;
    setLiveCalls((prev) =>
      prev.map((c) =>
        c.id === activeInterventionCall.id ? { ...c, intervention: 'none' } : c
      )
    );
    setInterventionMode(null);
    setActiveInterventionCall(null);
  };

  // Filtered Recipients
  const filteredRecipients = useMemo(() => {
    return recipients.filter((r) => {
      const matchesSearch =
        r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.phone.includes(searchQuery) ||
        r.callId.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [recipients, searchQuery, statusFilter]);

  // Filtered Calls
  const filteredCalls = useMemo(() => {
    return callRecords.filter((c) => {
      return (
        c.phone.includes(searchQuery) ||
        c.did.includes(searchQuery) ||
        c.callStatus.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [callRecords, searchQuery]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#070D18] text-[#1E293B] dark:text-[#E2E8F0] p-6 lg:p-8 space-y-6">
      {/* Top Breadcrumb Header matching Screenshot 18_13_11 */}
      <div>
        <Link
          href="/voice/crm-campaigns"
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 shadow-2xs transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Campaigns
        </Link>
      </div>

      {/* Main Campaign Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-gray-900 p-6 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs">
        <div className="space-y-2.5">
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            {campaignTitle}
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            {/* Status Badge */}
            {status === 'completed' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Completed
              </span>
            )}
            {status === 'running' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" /> Running
              </span>
            )}
            {status === 'paused' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> Paused
              </span>
            )}
            {status === 'draft' && (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                Draft
              </span>
            )}

            {/* Action Buttons */}
            {status === 'draft' && (
              <button
                onClick={handlePublishOrStart}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Publish
              </button>
            )}

            {status === 'paused' && (
              <button
                onClick={handlePublishOrStart}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Resume
              </button>
            )}

            {status === 'running' && (
              <button
                onClick={handlePause}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Pause className="w-3.5 h-3.5" /> Pause
              </button>
            )}

            <button
              onClick={() => setEditModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 transition-colors"
            >
              <Edit className="w-3.5 h-3.5" /> Edit
            </button>

            <button
              onClick={() => setDeactivateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              <Power className="w-3.5 h-3.5" /> Deactivate
            </button>
          </div>
        </div>

        {/* Right Telephone Icon Badge matching Screenshot 18_13_11 */}
        <div className="w-14 h-14 rounded-[var(--radius-lg,8px)] bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 shadow-2xs">
          <PhoneCall className="w-7 h-7" />
        </div>
      </div>

      {/* 4 KPI Metric Cards matching Screenshot 18_13_11 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Recipients */}
        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total recipients</span>
            <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
              {recipients.length}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Connected */}
        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Connected</span>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {isDraftDefault ? 0 : 4}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Phone className="w-5 h-5" />
          </div>
        </div>

        {/* Connect Rate */}
        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Connect rate</span>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
              {isDraftDefault ? '0.0%' : '80.0%'}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        {/* Spend */}
        <div className="bg-white dark:bg-gray-900 p-5 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Spend</span>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {spentToDate}
            </div>
          </div>
          <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Tab Navigation Header matching Screenshots */}
      <div className="border-b border-gray-200 dark:border-gray-800">
        <nav className="flex space-x-8 overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'report', label: 'Report' },
              { id: 'recipients', label: 'Recipients' },
              { id: 'calls', label: 'Calls' },
              { id: 'live_queue', label: 'Live Queue & Monitor' },
              { id: 'logs', label: 'Logs' }
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 text-sm font-semibold whitespace-nowrap transition-colors relative ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}
              >
                {tab.label}
                {tab.id === 'live_queue' && status === 'running' && (
                  <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                )}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW (Screenshot 18_13_11 & 18_16_20)                         */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 1. Core Configuration Card */}
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[var(--radius-md,4px)] bg-purple-50 dark:bg-purple-950/50 flex items-center justify-center text-purple-600 dark:text-purple-400">
                  <Sliders className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Core configuration</h3>
              </div>
              <button
                onClick={() => setEditModalOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 transition-colors"
              >
                Edit configuration
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Lead Source */}
              <div className="space-y-1.5">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400">
                  Lead Source
                </span>
                <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 flex items-center gap-3 text-sm font-semibold text-gray-900 dark:text-white">
                  <Database className="w-4 h-4 text-blue-500" />
                  <span>{leadSource}</span>
                </div>
              </div>

              {/* AI Voice Agent */}
              <div className="space-y-1.5">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400">
                  AI Voice Agent
                </span>
                <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 flex items-center gap-3 text-sm font-semibold text-gray-900 dark:text-white">
                  <Activity className="w-4 h-4 text-emerald-500" />
                  <span>{assignedAgent}</span>
                </div>
              </div>

              {/* Fallback Flow */}
              <div className="space-y-1.5">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400">
                  Fallback Flow
                </span>
                <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 flex items-center gap-3 text-sm font-semibold text-gray-900 dark:text-white">
                  <FileText className="w-4 h-4 text-amber-500" />
                  <span>{fallbackFlow}</span>
                </div>
              </div>

              {/* Pacing Ratio */}
              <div className="space-y-1.5">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-gray-500 dark:text-gray-400">
                  Pacing Ratio
                </span>
                <div className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 flex items-center gap-3 text-sm font-semibold text-gray-900 dark:text-white">
                  <Gauge className="w-4 h-4 text-indigo-500" />
                  <span>{pacingRatio}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Financials & Usage Card (with Radial Progress Gauge) */}
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-6 space-y-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[var(--radius-md,4px)] bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <PieChartIcon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Financials & usage</h3>
            </div>

            <div className="flex flex-col md:flex-row items-center gap-8 pt-2">
              {/* Radial Progress Gauge matching Screenshot */}
              <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    className="stroke-gray-100 dark:stroke-gray-800 fill-none"
                    strokeWidth="10"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    className="stroke-emerald-500 fill-none transition-all duration-1000 ease-out"
                    strokeWidth="10"
                    strokeDasharray={2 * Math.PI * 40}
                    strokeDashoffset={isDraftDefault ? 2 * Math.PI * 40 : 2 * Math.PI * 40 * 0.95}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold text-gray-900 dark:text-white">
                    {isDraftDefault ? '0%' : '5%'}
                  </span>
                  <span className="text-[11px] text-gray-400 font-medium">Used</span>
                </div>
              </div>

              {/* Budget Details Grid */}
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/40 dark:bg-gray-800/30">
                  <span className="text-xs text-gray-400 font-medium">Daily Budget</span>
                  <div className="text-lg font-bold text-gray-900 dark:text-white mt-1">{dailyBudget}</div>
                </div>

                <div className="p-4 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/40 dark:bg-gray-800/30">
                  <span className="text-xs text-gray-400 font-medium">Spent to Date</span>
                  <div className="text-lg font-bold text-gray-900 dark:text-white mt-1">{spentToDate}</div>
                </div>

                <div className="sm:col-span-2 p-4 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/40 dark:bg-gray-800/30">
                  <span className="text-xs text-gray-400 font-medium">Est. Cost / Connection</span>
                  <div className="text-lg font-bold text-gray-900 dark:text-white mt-1">{estCostPerConnection}</div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Schedule & Retry Policy Card */}
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-6 space-y-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[var(--radius-md,4px)] bg-purple-50 dark:bg-purple-950/50 flex items-center justify-center text-purple-600 dark:text-purple-400">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Schedule & retry policy</h3>
            </div>

            {/* Calling Window Notice */}
            <div className="p-4 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 text-center text-xs text-gray-500 dark:text-gray-400">
              {callingWindow}
            </div>

            {/* Configured Rows */}
            <div className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
              <div className="py-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-600 dark:text-gray-300 font-medium">
                  <RotateCcw className="w-4 h-4 text-gray-400" /> Max Retries
                </span>
                <span className="font-bold text-gray-900 dark:text-white">{maxRetries}</span>
              </div>

              <div className="py-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-600 dark:text-gray-300 font-medium">
                  <Timer className="w-4 h-4 text-gray-400" /> Retry Backoff
                </span>
                <span className="font-bold text-gray-900 dark:text-white">{retryBackoff}</span>
              </div>

              <div className="py-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-600 dark:text-gray-300 font-medium">
                  <Clock className="w-4 h-4 text-gray-400" /> Max Call Length
                </span>
                <span className="font-bold text-gray-900 dark:text-white">{maxCallLength}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: REPORT (Screenshot 18_13_25)                                       */}
      {/* ========================================================================= */}
      {activeTab === 'report' && (
        <div className="space-y-6">
          {/* REACH Section */}
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-6 space-y-4 shadow-xs">
            <span className="text-[11px] uppercase tracking-wider font-bold text-gray-400">
              Reach
            </span>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <Users className="w-3.5 h-3.5" /> Total Leads
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">5</div>
                <div className="h-1 bg-blue-600 rounded-full w-full" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <Phone className="w-3.5 h-3.5" /> Dialed
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{isDraftDefault ? 0 : 1}</div>
                <div className="h-1 bg-blue-600 rounded-full w-1/4" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <RotateCcw className="w-3.5 h-3.5" /> Retried
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{isDraftDefault ? 0 : 1}</div>
                <div className="h-1 bg-blue-600 rounded-full w-3/4" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <PhoneCall className="w-3.5 h-3.5" /> Connected
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{isDraftDefault ? 0 : 0}</div>
                <div className="h-1 bg-gray-200 dark:bg-gray-700 rounded-full w-full" />
              </div>
            </div>
          </div>

          {/* PERFORMANCE Section */}
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-6 space-y-4 shadow-xs">
            <span className="text-[11px] uppercase tracking-wider font-bold text-gray-400">
              Performance
            </span>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  % Connect Rate
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">0.0%</div>
                <div className="h-0.5 bg-gray-100 dark:bg-gray-800 rounded-full w-full" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <Clock className="w-3.5 h-3.5" /> Avg Talk Time
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">0s</div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <DollarSign className="w-3.5 h-3.5" /> Cost Estimate
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">$0</div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
                  <Gauge className="w-3.5 h-3.5" /> Budget Remaining
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">No cap</div>
              </div>
            </div>
          </div>

          {/* NEEDS ATTENTION Section */}
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-5 shadow-xs">
            <span className="text-[11px] uppercase tracking-wider font-bold text-gray-400 block mb-1.5">
              Needs Attention
            </span>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              All clear — no fallback failures or DNC additions.
            </p>
          </div>

          {/* Side-by-Side Analytics: Disposition Breakdown & Fallback Nodes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Disposition Breakdown Donut matching Screenshot */}
            <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <PieChartIcon className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-gray-900 dark:text-white">Disposition breakdown</h4>
              </div>

              {/* Donut Chart */}
              <div className="flex flex-col items-center justify-center py-6">
                <div className="relative w-44 h-44 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      className="stroke-purple-600 fill-none"
                      strokeWidth="16"
                      strokeDasharray="226"
                      strokeDashoffset="60"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      className="stroke-blue-500 fill-none"
                      strokeWidth="16"
                      strokeDasharray="226"
                      strokeDashoffset="180"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-extrabold text-gray-900 dark:text-white">5</span>
                    <span className="text-[10px] uppercase font-semibold text-gray-400">outcomes</span>
                  </div>
                </div>

                {/* Legend matching Screenshot 18_13_25 */}
                <div className="flex items-center justify-center gap-4 mt-6 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-600" /> EXHAUSTED
                  </span>
                  <span className="flex items-center gap-1.5 text-blue-500 dark:text-blue-400">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> UNDELIVERABLE
                  </span>
                </div>
              </div>
            </div>

            {/* Fallback nodes reached */}
            <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Sliders className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-gray-900 dark:text-white">Fallback nodes reached</h4>
              </div>

              <div className="h-56 flex items-center justify-center text-xs text-gray-400">
                No data available
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: RECIPIENTS (Screenshot 18_13_37 & 18_18_18)                        */}
      {/* ========================================================================= */}
      {activeTab === 'recipients' && (
        <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
          {/* Controls Bar matching Screenshot */}
          <div className="p-4 border-b border-gray-200/80 dark:border-gray-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* All columns selector */}
              <div className="relative">
                <select className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden">
                  <option>All columns</option>
                  <option>Phone</option>
                  <option>Name</option>
                  <option>Status</option>
                  <option>Call ID</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
              </div>

              {/* Search input */}
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search all columns..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              {/* All statuses filter */}
              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Connected">Connected</option>
                  <option value="Exhausted">Exhausted</option>
                  <option value="Undeliverable">Undeliverable</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
              </div>
            </div>

            {/* View Popover Trigger */}
            <div className="relative">
              <button
                onClick={() => setColumnMenuOpen(!columnMenuOpen)}
                className="px-3.5 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> View
              </button>

              {columnMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-[var(--radius-md,4px)] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3 shadow-lg z-20 space-y-2 text-xs">
                  <span className="font-bold text-gray-500 dark:text-gray-400 uppercase text-[10px]">Toggle columns</span>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Phone</span>
                    <input
                      type="checkbox"
                      checked={visibleColumns.eventType}
                      onChange={() => setVisibleColumns((v) => ({ ...v, eventType: !v.eventType }))}
                      className="rounded text-blue-600"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Attempts</span>
                    <input
                      type="checkbox"
                      checked={visibleColumns.actorUserId}
                      onChange={() => setVisibleColumns((v) => ({ ...v, actorUserId: !v.actorUserId }))}
                      className="rounded text-blue-600"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Call ID</span>
                    <input
                      type="checkbox"
                      checked={visibleColumns.createdAt}
                      onChange={() => setVisibleColumns((v) => ({ ...v, createdAt: !v.createdAt }))}
                      className="rounded text-blue-600"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 uppercase font-semibold border-b border-gray-200 dark:border-gray-800">
                <tr>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Attempts</th>
                  <th className="px-5 py-3">Call ID</th>
                  <th className="px-5 py-3">Next Attempt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-mono">
                {filteredRecipients.map((rec) => (
                  <tr key={rec.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                    <td className="px-5 py-3.5 font-bold text-gray-900 dark:text-white">
                      {rec.phone}
                    </td>
                    <td className="px-5 py-3.5 font-sans font-medium text-gray-700 dark:text-gray-300">
                      {rec.name}
                    </td>
                    <td className="px-5 py-3.5 font-sans">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-gray-600 dark:text-gray-300">
                      {rec.attempts}
                    </td>
                    <td className="px-5 py-3.5 text-gray-500 dark:text-gray-400 text-[11px]">
                      {rec.callId}
                    </td>
                    <td className="px-5 py-3.5 text-gray-400">
                      {rec.nextAttempt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Footer matching Screenshot 18_13_37 */}
          <div className="p-4 border-t border-gray-200/80 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
            <div>Count: {filteredRecipients.length}</div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => setRowsPerPage(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300"
                >
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <span>Page {currentPage} of 1</span>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage <= 1}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setCurrentPage((p) => p + 1)}
                  disabled={currentPage >= 1}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage >= 1}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 disabled:opacity-50"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: CALLS (Screenshot 18_13_45 & 18_18_28)                             */}
      {/* ========================================================================= */}
      {activeTab === 'calls' && (
        <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
          {/* Controls Bar */}
          <div className="p-4 border-b border-gray-200/80 dark:border-gray-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <select className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden">
                  <option>All columns</option>
                  <option>Phone</option>
                  <option>DID</option>
                  <option>Status</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
              </div>

              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search all columns..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <button className="px-3.5 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
              <SlidersHorizontal className="w-3.5 h-3.5" /> View
            </button>
          </div>

          {/* Empty State vs Populated Table */}
          {filteredCalls.length === 0 ? (
            <div className="py-20 text-center text-xs text-gray-400">
              No results found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 uppercase font-semibold border-b border-gray-200 dark:border-gray-800">
                  <tr>
                    <th className="px-5 py-3">Phone</th>
                    <th className="px-5 py-3">DID</th>
                    <th className="px-5 py-3">Call Status</th>
                    <th className="px-5 py-3">Disposition</th>
                    <th className="px-5 py-3">Hangup Cause</th>
                    <th className="px-5 py-3">Talk Time</th>
                    <th className="px-5 py-3">Call Time</th>
                    <th className="px-5 py-3">Recording</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-mono">
                  {filteredCalls.map((call) => (
                    <tr key={call.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                      <td className="px-5 py-3.5 font-bold text-gray-900 dark:text-white">
                        {call.phone}
                      </td>
                      <td className="px-5 py-3.5 text-gray-600 dark:text-gray-300 font-mono">
                        {call.did}
                      </td>
                      <td className="px-5 py-3.5 font-sans font-semibold">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider ${
                            call.callStatus === 'CONNECTED'
                              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : call.callStatus === 'DIALING'
                              ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                              : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                          }`}
                        >
                          {call.callStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-sans text-gray-700 dark:text-gray-300">
                        {call.disposition}
                      </td>
                      <td className="px-5 py-3.5 font-sans text-gray-500 dark:text-gray-400">
                        {call.hangupCause}
                      </td>
                      <td className="px-5 py-3.5 text-gray-900 dark:text-white font-bold">
                        {call.talkTime}
                      </td>
                      <td className="px-5 py-3.5 font-sans text-gray-500 dark:text-gray-400">
                        {call.callTime}
                      </td>
                      <td className="px-5 py-3.5 font-sans">
                        {call.recordingUrl ? (
                          <button
                            onClick={() => {
                              setActiveRecordingCall(call);
                              setIsPlayingAudio(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-100"
                          >
                            <Play className="w-3 h-3 fill-current" /> Play
                          </button>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Calls Footer */}
          <div className="p-4 border-t border-gray-200/80 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
            <div>Count: {filteredCalls.length}</div>
            <div className="flex items-center gap-4">
              <span>Rows per page: 20</span>
              <span>Page 1 of 1</span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: PART D — LIVE QUEUE & OPERATOR INTERVENTION CONSOLE                */}
      {/* ========================================================================= */}
      {activeTab === 'live_queue' && (
        <div className="space-y-6">
          {/* Real-time Telephony Status Header */}
          <div className="bg-[#0B1528] text-white rounded-[var(--radius-lg,8px)] p-6 border border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Live Outbound Telephony Stream
                </span>
              </div>
              <h3 className="text-xl font-extrabold">Real-Time Dispatch & Concurrency Monitor</h3>
              <p className="text-xs text-indigo-200">
                Active Concurrent Lines: {liveCalls.filter((c) => c.status === 'IN_CALL').length} / 50 Allocated • Pacing Ratio: {pacingRatio}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="px-3 py-1.5 rounded-lg bg-white/10 backdrop-blur-xs border border-white/20 text-xs font-mono">
                Latency: 24ms
              </span>
              <button
                onClick={() => {
                  const newLive: LiveQueueCall = {
                    id: `live-${Date.now()}`,
                    phone: '+1 (650) 441-' + Math.floor(1000 + Math.random() * 9000),
                    name: 'Generated Lead ' + Math.floor(Math.random() * 100),
                    agentName: assignedAgent,
                    status: 'DIALING',
                    durationSec: 1,
                    currentTranscript: 'Connecting line via SIP trunk...',
                    sentiment: 'neutral',
                    intervention: 'none'
                  };
                  setLiveCalls([newLive, ...liveCalls]);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-xs font-bold transition-colors"
              >
                + Simulate New Call
              </button>
            </div>
          </div>

          {/* Active Calls Grid */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center justify-between">
              <span>Active Concurrent Calls ({liveCalls.length})</span>
              <span className="text-xs text-gray-400 font-normal">Operator Intervention Deck Enabled</span>
            </h4>

            <div className="grid grid-cols-1 gap-4">
              {liveCalls.map((call) => (
                <div
                  key={call.id}
                  className={`bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border p-5 transition-all shadow-xs space-y-4 ${
                    call.intervention === 'taken_over'
                      ? 'border-amber-500 ring-2 ring-amber-500/20'
                      : call.intervention === 'listening'
                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                      : 'border-gray-200/80 dark:border-gray-800'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400 font-mono font-bold">
                        <PhoneCall className="w-5 h-5 animate-pulse" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className="text-sm font-bold text-gray-900 dark:text-white">{call.name}</h5>
                          <span className="text-xs font-mono text-gray-500 dark:text-gray-400">{call.phone}</span>
                        </div>
                        <div className="text-xs text-gray-400 flex items-center gap-2 mt-0.5">
                          <span>Agent: {call.agentName}</span>
                          <span>•</span>
                          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            Duration: {formatSeconds(call.durationSec)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Status Pill & Intervention Indicators */}
                    <div className="flex items-center gap-2">
                      {call.intervention === 'taken_over' && (
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                          HUMAN TAKEOVER ACTIVE
                        </span>
                      )}
                      {call.intervention === 'listening' && (
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300 flex items-center gap-1">
                          <Headphones className="w-3 h-3" /> LISTENING IN
                        </span>
                      )}

                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold tracking-wide ${
                          call.status === 'IN_CALL'
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                        }`}
                      >
                        {call.status}
                      </span>
                    </div>
                  </div>

                  {/* Audio Waveform Visualizer & Live Transcript Feed */}
                  <div className="p-3 rounded-[var(--radius-md,4px)] bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    {/* Simulated Waveform Bars */}
                    <div className="flex items-center gap-1 shrink-0 h-6">
                      {[40, 70, 25, 90, 60, 30, 85, 45, 95, 50, 75, 35].map((h, i) => (
                        <div
                          key={i}
                          style={{ height: `${h}%` }}
                          className={`w-1 rounded-full transition-all duration-300 ${
                            call.status === 'IN_CALL' ? 'bg-emerald-500 animate-pulse' : 'bg-gray-300 dark:bg-gray-600'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Diarized live transcript preview */}
                    <div className="text-xs text-gray-700 dark:text-gray-300 italic font-mono truncate flex-1">
                      {call.currentTranscript}
                    </div>

                    {/* Operator Intervention Control Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Listen In */}
                      <button
                        onClick={() => {
                          setActiveInterventionCall(call);
                          setInterventionMode('listen');
                          setLiveCalls((prev) =>
                            prev.map((c) => (c.id === call.id ? { ...c, intervention: 'listening' } : c))
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 transition-colors"
                        title="Listen silently to this live call"
                      >
                        <Headphones className="w-3.5 h-3.5 text-blue-500" /> Listen In
                      </button>

                      {/* Whisper to Agent */}
                      <button
                        onClick={() => {
                          setActiveInterventionCall(call);
                          setInterventionMode('whisper');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        title="Inject coaching instructions to AI Agent"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-purple-600" /> Whisper
                      </button>

                      {/* Take Over Call */}
                      {call.intervention === 'taken_over' ? (
                        <button
                          onClick={handleHandbackCall}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Hand Back
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setActiveInterventionCall(call);
                            setInterventionMode('takeover');
                            handleTakeoverCall();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                          title="Handoff customer to human operator"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> Take Over
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: LOGS (Screenshot 18_13_53 & 18_18_44)                              */}
      {/* ========================================================================= */}
      {activeTab === 'logs' && (
        <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200/80 dark:border-gray-800 shadow-xs overflow-hidden">
          {/* Controls Bar */}
          <div className="p-4 border-b border-gray-200/80 dark:border-gray-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <select className="appearance-none pl-3 pr-8 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 focus:outline-hidden">
                  <option>All columns</option>
                  <option>Event</option>
                  <option>Actor</option>
                  <option>Time</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-3 pointer-events-none text-gray-400" />
              </div>

              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search all columns..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>

            <button
              onClick={() => setColumnMenuOpen(!columnMenuOpen)}
              className="px-3.5 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> View
            </button>
          </div>

          {/* Logs Table matching Screenshot 18_13_53 */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 uppercase font-semibold border-b border-gray-200 dark:border-gray-800">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Details</th>
                  <th className="px-5 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                    <td className="px-5 py-3.5 font-sans">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                        {log.event}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-gray-800 dark:text-gray-200">
                      {log.actor}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-gray-500 dark:text-gray-400 text-[11px]">
                      {log.details}
                    </td>
                    <td className="px-5 py-3.5 text-gray-500 dark:text-gray-400">
                      {log.time}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Logs Footer */}
          <div className="p-4 border-t border-gray-200/80 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
            <div>Count: {auditLogs.length}</div>
            <div className="flex items-center gap-4">
              <span>Rows per page: 50</span>
              <span>Page 1 of 1</span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* OPERATOR INTERVENTION MODALS (Listen In, Whisper, Take Over)              */}
      {/* ========================================================================= */}

      {/* 1. LISTEN IN MODAL */}
      {interventionMode === 'listen' && activeInterventionCall && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200 dark:border-gray-800 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-4 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-600">
                  <Headphones className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white">Operator Silent Monitor</h4>
                  <p className="text-xs text-gray-400">Listening to: {activeInterventionCall.name} ({activeInterventionCall.phone})</p>
                </div>
              </div>
              <button
                onClick={() => setInterventionMode(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Status Indicator */}
            <div className="p-3 rounded-[var(--radius-md,4px)] bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs text-blue-800 dark:text-blue-300 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Operator Audio Channel Connected (Muted to Customer)
              </span>
              <span className="font-mono font-bold">{formatSeconds(activeInterventionCall.durationSec)}</span>
            </div>

            {/* Audio Waveform Meter */}
            <div className="h-20 bg-gray-900 rounded-[var(--radius-md,4px)] flex items-center justify-center gap-1.5 p-4">
              {[20, 50, 80, 45, 90, 30, 70, 95, 60, 40, 85, 55, 30, 75, 50].map((h, idx) => (
                <div
                  key={idx}
                  style={{ height: `${h}%` }}
                  className="w-1.5 rounded-full bg-emerald-400 animate-pulse transition-all duration-200"
                />
              ))}
            </div>

            {/* Volume & Audio Controls */}
            <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300">
              <span className="flex items-center gap-2">
                {isAudioMuted ? <VolumeX className="w-4 h-4 text-red-500" /> : <Volume2 className="w-4 h-4 text-blue-500" />}
                Monitor Volume
              </span>
              <button
                onClick={() => setIsAudioMuted(!isAudioMuted)}
                className="px-2.5 py-1 rounded-md border border-gray-200 dark:border-gray-700 text-xs font-semibold"
              >
                {isAudioMuted ? 'Unmute Headset' : 'Mute Headset'}
              </button>
            </div>

            {/* Operator Quick Notes */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-500">Live Operator QA Notes</label>
              <textarea
                rows={2}
                value={operatorNotes}
                onChange={(e) => setOperatorNotes(e.target.value)}
                placeholder="Type note to append to call transcript log..."
                className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs focus:outline-hidden"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setInterventionMode('whisper')}
                className="px-3.5 py-2 rounded-[var(--radius-md,4px)] bg-purple-600 text-white text-xs font-bold hover:bg-purple-700"
              >
                Switch to Whisper
              </button>
              <button
                onClick={() => setInterventionMode(null)}
                className="px-3.5 py-2 rounded-[var(--radius-md,4px)] bg-gray-100 dark:bg-gray-800 text-xs font-semibold hover:bg-gray-200"
              >
                Close Monitor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. WHISPER TO AGENT MODAL */}
      {interventionMode === 'whisper' && activeInterventionCall && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200 dark:border-gray-800 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-4 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-purple-50 dark:bg-purple-950 flex items-center justify-center text-purple-600">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white">AI Agent Whisper Console</h4>
                  <p className="text-xs text-gray-400">Target: {activeInterventionCall.agentName}</p>
                </div>
              </div>
              <button
                onClick={() => setInterventionMode(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {whisperFeedback && (
              <div className="p-3 rounded-[var(--radius-md,4px)] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{whisperFeedback}</span>
              </div>
            )}

            {/* Quick Preset Prompts */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Quick Coaching Presets
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  'Offer 10% closing discount',
                  'Confirm inspection on Thursday at 2 PM',
                  'Mention 1-year home warranty included',
                  'Ask if pre-approval letter is available'
                ].map((chip) => (
                  <button
                    key={chip}
                    onClick={() => handleSendWhisper(chip)}
                    className="px-3 py-1.5 rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50/50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 hover:bg-purple-100 text-xs font-medium transition-colors"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Whisper Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Custom Instruction to AI Agent
              </label>
              <div className="relative">
                <textarea
                  rows={3}
                  value={whisperMessage}
                  onChange={(e) => setWhisperMessage(e.target.value)}
                  placeholder="e.g., Ask the customer if they prefer virtual tour or in-person walkthrough..."
                  className="w-full p-3 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs focus:outline-hidden focus:border-purple-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-gray-400 italic">
                Only the AI agent hears/reads this guidance; customer does not.
              </span>
              <button
                disabled={!whisperMessage.trim()}
                onClick={() => handleSendWhisper(whisperMessage)}
                className="px-4 py-2 rounded-[var(--radius-md,4px)] bg-purple-600 text-white text-xs font-bold hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Inject Prompt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. TAKE OVER CALL MODAL */}
      {interventionMode === 'takeover' && activeInterventionCall && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-red-200 dark:border-red-900 max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-4 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-red-50 dark:bg-red-950 flex items-center justify-center text-red-600">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 dark:text-white">Live Human Operator Call Takeover</h4>
                  <p className="text-xs text-gray-400">Caller: {activeInterventionCall.name} ({activeInterventionCall.phone})</p>
                </div>
              </div>
              <button
                onClick={() => setInterventionMode(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Call Takeover Active Alert */}
            <div className="p-4 rounded-[var(--radius-md,4px)] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                AI Agent Muted — You are Live on the Audio Line
              </div>
              <p>
                Your microphone is routed directly to the customer. When finished, you can hand the call back to the AI agent or terminate the session.
              </p>
            </div>

            {/* Operator Telephony Controls */}
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => setIsAudioMuted(!isAudioMuted)}
                className={`p-3 rounded-[var(--radius-md,4px)] border text-xs font-bold flex flex-col items-center gap-2 ${
                  isAudioMuted
                    ? 'border-red-500 bg-red-50 text-red-600 dark:bg-red-950/50'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                }`}
              >
                {isAudioMuted ? <Mic className="w-5 h-5 text-red-500 line-through" /> : <Mic className="w-5 h-5 text-emerald-500" />}
                {isAudioMuted ? 'Unmute Mic' : 'Mute Mic'}
              </button>

              <button
                onClick={() => setIsOnHold(!isOnHold)}
                className={`p-3 rounded-[var(--radius-md,4px)] border text-xs font-bold flex flex-col items-center gap-2 ${
                  isOnHold
                    ? 'border-amber-500 bg-amber-50 text-amber-600 dark:bg-amber-950/50'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                }`}
              >
                <Pause className="w-5 h-5 text-amber-500" />
                {isOnHold ? 'Resume Call' : 'Place on Hold'}
              </button>

              <button
                onClick={handleHandbackCall}
                className="p-3 rounded-[var(--radius-md,4px)] border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex flex-col items-center gap-2"
              >
                <RotateCcw className="w-5 h-5 text-emerald-600" />
                Hand Back to AI
              </button>
            </div>

            {/* End Call Button */}
            <div className="pt-2">
              <button
                onClick={() => {
                  setLiveCalls((prev) => prev.filter((c) => c.id !== activeInterventionCall.id));
                  setInterventionMode(null);
                  setActiveInterventionCall(null);
                }}
                className="w-full py-2.5 rounded-[var(--radius-md,4px)] bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-2"
              >
                <PhoneOff className="w-4 h-4" /> End Call Immediately
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* EDIT CONFIGURATION MODAL (Screenshot 18_16_20 "Edit configuration")       */}
      {/* ========================================================================= */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200 dark:border-gray-800 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3 dark:border-gray-800">
              <h4 className="font-bold text-gray-900 dark:text-white text-base">Edit Campaign Configuration</h4>
              <button onClick={() => setEditModalOpen(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Campaign Title</label>
                <input
                  type="text"
                  value={campaignTitle}
                  onChange={(e) => setCampaignTitle(e.target.value)}
                  className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 font-semibold"
                />
              </div>

              <div>
                <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Assigned AI Agent</label>
                <input
                  type="text"
                  value={assignedAgent}
                  onChange={(e) => setAssignedAgent(e.target.value)}
                  className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Pacing Ratio</label>
                  <select
                    value={pacingRatio}
                    onChange={(e) => setPacingRatio(e.target.value)}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  >
                    <option value="1x simultaneous calls">1x simultaneous calls</option>
                    <option value="3x simultaneous calls">3x simultaneous calls</option>
                    <option value="5x simultaneous calls">5x simultaneous calls</option>
                    <option value="10x simultaneous calls">10x simultaneous calls</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Daily Budget</label>
                  <input
                    type="text"
                    value={dailyBudget}
                    onChange={(e) => setDailyBudget(e.target.value)}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Max Retries</label>
                  <input
                    type="number"
                    value={maxRetries}
                    onChange={(e) => setMaxRetries(Number(e.target.value))}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Retry Backoff</label>
                  <input
                    type="text"
                    value={retryBackoff}
                    onChange={(e) => setRetryBackoff(e.target.value)}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Lead Source</label>
                  <input
                    type="text"
                    value={leadSource}
                    onChange={(e) => setLeadSource(e.target.value)}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Fallback Flow</label>
                  <input
                    type="text"
                    value={fallbackFlow}
                    onChange={(e) => setFallbackFlow(e.target.value)}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Max Call Length</label>
                  <input
                    type="text"
                    value={maxCallLength}
                    onChange={(e) => setMaxCallLength(e.target.value)}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>

                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Calling Window Policy</label>
                  <input
                    type="text"
                    value={callingWindow}
                    onChange={(e) => setCallingWindow(e.target.value)}
                    className="w-full p-2.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t dark:border-gray-800">
              <button
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 rounded-[var(--radius-md,4px)] bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DEACTIVATE CONFIRMATION MODAL                                             */}
      {/* ========================================================================= */}
      {deactivateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-red-200 dark:border-red-900 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[var(--radius-md,4px)] bg-red-50 dark:bg-red-950 flex items-center justify-center text-red-600">
                <Power className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-gray-900 dark:text-white">Deactivate Campaign</h4>
                <p className="text-xs text-gray-400">Are you sure you want to halt this campaign?</p>
              </div>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300">
              Deactivating this campaign will stop all outbound dialers and return all uncalled leads to the pool.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeactivateModalOpen(false)}
                className="px-4 py-2 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleDeactivate}
                className="px-4 py-2 rounded-[var(--radius-md,4px)] bg-red-600 text-white text-xs font-bold hover:bg-red-700"
              >
                Yes, Deactivate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* AUDIO RECORDING PLAYBACK MODAL                                            */}
      {/* ========================================================================= */}
      {activeRecordingCall && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[var(--radius-lg,8px)] border border-gray-200 dark:border-gray-800 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <Headphones className="w-4 h-4 text-blue-600" />
                <h4 className="font-bold text-gray-900 dark:text-white text-sm">Call Audio Recording</h4>
              </div>
              <button onClick={() => setActiveRecordingCall(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-gray-500">
                <span>Phone: {activeRecordingCall.phone}</span>
                <span>Talk Time: {activeRecordingCall.talkTime}</span>
              </div>
              <div className="text-gray-400">Timestamp: {activeRecordingCall.callTime}</div>
            </div>

            {/* Audio Waveform Scrubber Simulation */}
            <div className="p-4 rounded-[var(--radius-md,4px)] bg-gray-900 text-white space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-emerald-400">
                <span>00:42</span>
                <span>{activeRecordingCall.talkTime}</span>
              </div>
              <div className="h-10 flex items-center justify-center gap-1">
                {[30, 60, 90, 40, 80, 20, 50, 95, 70, 30, 85, 40, 60, 25, 90, 50, 75].map((h, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${h}%` }}
                    className={`w-1 rounded-full ${isPlayingAudio ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setIsPlayingAudio(!isPlayingAudio)}
                className="px-5 py-2 rounded-[var(--radius-md,4px)] bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2"
              >
                {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                {isPlayingAudio ? 'Pause Audio' : 'Play Audio'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
