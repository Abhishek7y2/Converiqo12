'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Play,
  Pause,
  Square,
  FastForward,
  Send,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Mail,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  History,
} from 'lucide-react';
import {
  dripService,
  LeadJourneyResponse,
  DripStepChannel,
} from '@/services/dripService';
import { AiSuggestionModal } from '@/components/drip/AiSuggestionModal';

interface LeadDripPanelProps {
  leadId: string;
  leadName?: string;
  dense?: boolean;
}

export const LeadDripPanel: React.FC<LeadDripPanelProps> = ({
  leadId,
  leadName,
  dense = false,
}) => {
  const [journey, setJourney] = useState<LeadJourneyResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modals & form state
  const [selectedSequenceId, setSelectedSequenceId] = useState<string>('');
  const [stopModalOpen, setStopModalOpen] = useState<boolean>(false);
  const [stopReason, setStopReason] = useState<string>('Lead converted or requested hold');
  const [showEventLogs, setShowEventLogs] = useState<boolean>(false);
  const [suggestionModalExecutionId, setSuggestionModalExecutionId] = useState<string | null>(null);

  const fetchJourney = useCallback(async () => {
    if (!leadId) return;
    try {
      setLoading(true);
      setErrorMessage(null);
      const data = await dripService.getLeadJourney(leadId);
      setJourney(data);
      if (data.available_sequences?.length > 0 && !selectedSequenceId) {
        setSelectedSequenceId(data.available_sequences[0].id);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load drip journey';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  }, [leadId, selectedSequenceId]);

  useEffect(() => {
    fetchJourney();
  }, [fetchJourney]);

  const handleEnroll = async () => {
    if (!selectedSequenceId) return;
    try {
      setActionLoading(true);
      setErrorMessage(null);
      await dripService.enrollLead(leadId, selectedSequenceId);
      setSuccessMessage('Lead enrolled successfully into drip sequence!');
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchJourney();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Enrollment failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePause = async () => {
    if (!journey?.enrollment?.id) return;
    try {
      setActionLoading(true);
      setErrorMessage(null);
      await dripService.pauseEnrollment(journey.enrollment.id, 'Manual pause from lead profile');
      setSuccessMessage('Drip sequence paused');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchJourney();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Pause failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResume = async () => {
    if (!journey?.enrollment?.id) return;
    try {
      setActionLoading(true);
      setErrorMessage(null);
      await dripService.resumeEnrollment(journey.enrollment.id);
      setSuccessMessage('Drip sequence resumed');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchJourney();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Resume failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStop = async () => {
    if (!journey?.enrollment?.id) return;
    try {
      setActionLoading(true);
      setErrorMessage(null);
      await dripService.stopEnrollment(journey.enrollment.id, stopReason);
      setStopModalOpen(false);
      setSuccessMessage('Drip sequence stopped immediately. Pending dispatches cancelled.');
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchJourney();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Stop failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSkipStep = async () => {
    if (!journey?.enrollment?.id) return;
    if (!confirm('Are you sure you want to skip the current step and advance to the next?')) return;
    try {
      setActionLoading(true);
      setErrorMessage(null);
      await dripService.skipStep(journey.enrollment.id);
      setSuccessMessage('Advanced to next step');
      setTimeout(() => setSuccessMessage(null), 3000);
      await fetchJourney();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Skip failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDispatchNow = async () => {
    if (!journey?.enrollment?.id) return;
    if (!confirm('Dispatch this step immediately? Respects quiet hours and compliance.')) return;
    try {
      setActionLoading(true);
      setErrorMessage(null);
      const res = await dripService.dispatchNow(journey.enrollment.id);
      setSuccessMessage(res.message || 'Current step dispatched successfully');
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchJourney();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Dispatch failed');
    } finally {
      setActionLoading(false);
    }
  };

  const getChannelIcon = (channel: DripStepChannel) => {
    switch (channel) {
      case 'email':
        return <Mail className="w-3.5 h-3.5 text-blue-500" />;
      case 'whatsapp':
        return <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />;
      case 'voice':
        return <PhoneCall className="w-3.5 h-3.5 text-purple-500" />;
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'active':
      case 'waiting':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            In Flight ({status})
          </span>
        );
      case 'paused':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <Pause className="w-3 h-3 text-amber-500" />
            Paused
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <CheckCircle2 className="w-3 h-3 text-blue-500" />
            Completed
          </span>
        );
      case 'stopped':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
            <Square className="w-3 h-3 text-gray-500" />
            Stopped
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
            {status || 'Not Enrolled'}
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-xs flex items-center justify-center gap-3 text-gray-500 dark:text-gray-400 text-sm">
        <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
        Loading Drip Marketing Journey...
      </div>
    );
  }

  const enrollment = journey?.enrollment;
  const sequence = journey?.sequence;
  const executions = journey?.executions || [];
  const events = journey?.events || [];
  const isEnrolled = journey?.is_enrolled;
  const isPaused = enrollment?.status === 'paused';
  const isTerminal =
    enrollment?.status === 'completed' ||
    enrollment?.status === 'stopped';

  return (
    <div className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xs overflow-hidden transition-all ${dense ? 'text-xs' : ''}`}>
      {/* Top Header */}
      <div className="px-5 py-3.5 border-b border-gray-100 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-blue-50/40 via-white to-purple-50/30 dark:from-gray-800 dark:via-gray-800 dark:to-gray-800">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-blue-100 dark:bg-blue-900/60 rounded-lg text-blue-600 dark:text-blue-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Drip Marketing Journey
              </h3>
              {enrollment && getStatusBadge(enrollment.status)}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {sequence
                ? `${sequence.name} (v${enrollment?.sequence_version || 1})`
                : 'Automated multi-channel touchpoint progression'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchJourney}
            disabled={loading}
            className="p-1.5 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
            title="Refresh Journey"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Messages */}
      {errorMessage && (
        <div className="mx-5 mt-3 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div className="mx-5 mt-3 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Content Body */}
      <div className="p-5 space-y-5">
        {/* CASE 1: NOT ENROLLED */}
        {!enrollment || (!isEnrolled && isTerminal) ? (
          <div className="space-y-4">
            {enrollment && isTerminal && (
              <div className="p-3.5 rounded-lg bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-700 text-xs">
                <span className="font-semibold text-gray-700 dark:text-gray-300">
                  Previous Sequence: {sequence?.name || enrollment.sequence_id}
                </span>{' '}
                <span className="text-gray-500">
                  ended with status <strong>{enrollment.status.toUpperCase()}</strong>
                  {enrollment.stop_reason ? ` (${enrollment.stop_reason})` : ''}.
                </span>
              </div>
            )}

            <div className="p-5 rounded-xl border-2 border-dashed border-blue-200 dark:border-blue-900/60 bg-blue-50/30 dark:bg-blue-950/20 text-center space-y-3">
              <div className="inline-flex p-2.5 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Lead Not Currently in Active Drip
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto mt-0.5">
                  Enroll {leadName || 'this lead'} into an automated nurture sequence across Email,
                  WhatsApp, and AI Voice calls.
                </p>
              </div>

              {journey?.available_sequences && journey.available_sequences.length > 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-lg mx-auto pt-1">
                  <select
                    value={selectedSequenceId}
                    onChange={(e) => setSelectedSequenceId(e.target.value)}
                    className="text-xs px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  >
                    {journey.available_sequences.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.steps_count} steps)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleEnroll}
                    disabled={actionLoading || !selectedSequenceId}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs disabled:opacity-50 transition"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {actionLoading ? 'Enrolling...' : 'Enroll in Sequence'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  No active drip sequences found. Create and activate a sequence in the Drip
                  Marketing tab first.
                </p>
              )}
            </div>
          </div>
        ) : (
          /* CASE 2: ACTIVELY ENROLLED */
          <div className="space-y-5">
            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-gray-50 dark:bg-gray-750/70 rounded-xl border border-gray-200/80 dark:border-gray-700/80">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                  Current Step: <strong>Step {enrollment.current_step_order}</strong> of{' '}
                  {sequence?.steps.length || 0}
                </span>
                {enrollment.next_step_due_at && (
                  <span className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-blue-500" />
                    Due:{' '}
                    {new Date(enrollment.next_step_due_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    IST
                  </span>
                )}
              </div>

              {/* 1-Click Control Buttons */}
              <div className="flex items-center gap-1.5">
                {/* AI Advisor */}
                {executions.find((e) => e.step_order === enrollment.current_step_order && (e.status === 'scheduled' || e.status === 'preflight_passed')) && (
                  <button
                    type="button"
                    onClick={() => {
                      const cur = executions.find((e) => e.step_order === enrollment.current_step_order && (e.status === 'scheduled' || e.status === 'preflight_passed'));
                      if (cur) setSuggestionModalExecutionId(cur.id);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white shadow-xs transition"
                    title="Get context-aware AI suggestion for channel, timing, and copy"
                  >
                    <Sparkles className="w-3 h-3 animate-pulse" />
                    AI Advisor
                  </button>
                )}

                {/* Send Now */}
                <button
                  type="button"
                  onClick={handleDispatchNow}
                  disabled={actionLoading || isPaused}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50 transition"
                  title="Dispatch current step immediately"
                >
                  <Send className="w-3 h-3" />
                  Send Now
                </button>

                {/* Skip Step */}
                <button
                  type="button"
                  onClick={handleSkipStep}
                  disabled={actionLoading || isPaused}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition"
                  title="Skip to next step"
                >
                  <FastForward className="w-3 h-3 text-blue-500" />
                  Skip
                </button>

                {/* Pause or Resume */}
                {isPaused ? (
                  <button
                    type="button"
                    onClick={handleResume}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white shadow-xs disabled:opacity-50 transition"
                  >
                    <Play className="w-3 h-3" />
                    Resume
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePause}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-gray-800 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 transition"
                  >
                    <Pause className="w-3 h-3" />
                    Pause
                  </button>
                )}

                {/* Stop Drip */}
                <button
                  type="button"
                  onClick={() => setStopModalOpen(true)}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-gray-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition"
                  title="Immediately stop sequence (< 5s SLA)"
                >
                  <Square className="w-3 h-3" />
                  Stop
                </button>
              </div>
            </div>

            {/* Visual Step Progression Stepper */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Sequence Progression ({sequence?.steps.length || 0} Steps)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {sequence?.steps.map((step) => {
                  const exec = executions.find((e) => e.step_order === step.step_order);
                  const isCurrent = enrollment.current_step_order === step.step_order;
                  const isSent = exec?.status === 'sent' || exec?.status === 'delivered';
                  const isFailed = exec?.status === 'failed';
                  const isSkipped = exec?.status === 'skipped';

                  let borderClass = 'border-gray-200 dark:border-gray-700';
                  let bgClass = 'bg-white dark:bg-gray-800';

                  if (isSent) {
                    borderClass = 'border-emerald-300 dark:border-emerald-800';
                    bgClass = 'bg-emerald-50/40 dark:bg-emerald-950/20';
                  } else if (isCurrent) {
                    borderClass = 'border-blue-500 ring-2 ring-blue-500/20';
                    bgClass = 'bg-blue-50/50 dark:bg-blue-950/30';
                  }

                  return (
                    <div
                      key={step.id || step.step_order}
                      className={`p-3 rounded-xl border ${borderClass} ${bgClass} relative flex flex-col justify-between transition-all`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                            {step.step_order}
                          </span>
                          <span className="text-xs font-semibold capitalize text-gray-800 dark:text-gray-200">
                            {step.channel}
                          </span>
                        </div>
                        {getChannelIcon(step.channel)}
                      </div>

                      <div className="mt-2 space-y-1">
                        <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 truncate">
                          Tpl: {step.template_ref}
                        </p>
                        <p className="text-[10px] text-gray-500">
                          {step.day_offset === 0 ? 'Day 0 (Immediate)' : `Day +${step.day_offset}`}{' '}
                          • {step.send_window || '10:00-19:00'}
                        </p>
                      </div>

                      <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-[10px]">
                        {isSent ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Sent
                          </span>
                        ) : isFailed ? (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Failed
                          </span>
                        ) : isSkipped ? (
                          <span className="text-gray-500 font-medium">Skipped</span>
                        ) : isCurrent ? (
                          <span className="text-blue-600 dark:text-blue-400 font-bold animate-pulse flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Next in Line
                          </span>
                        ) : (
                          <span className="text-gray-400">Scheduled</span>
                        )}

                        {exec?.executed_at && (
                          <span className="text-gray-400">
                            {new Date(exec.executed_at).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        )}
                      </div>

                      {isCurrent && exec?.id && (exec.status === 'scheduled' || exec.status === 'preflight_passed') && (
                        <button
                          type="button"
                          onClick={() => setSuggestionModalExecutionId(exec.id)}
                          className="mt-2 w-full py-1 px-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold flex items-center justify-center gap-1 border border-indigo-200 dark:border-indigo-800 transition shadow-2xs"
                        >
                          <Sparkles className="w-3 h-3 text-indigo-500 animate-pulse" />
                          AI Recommendation
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Audit Trail Toggle */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowEventLogs(!showEventLogs)}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-medium"
              >
                <History className="w-3.5 h-3.5" />
                {showEventLogs ? 'Hide Audit Log History' : `View Audit Log History (${events.length} events)`}
              </button>

              {showEventLogs && (
                <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-750/70 rounded-xl border border-gray-200 dark:border-gray-700 space-y-2 max-h-56 overflow-y-auto text-xs">
                  {events.length === 0 ? (
                    <p className="text-gray-400">No events recorded yet.</p>
                  ) : (
                    events.map((evt) => (
                      <div
                        key={evt.id}
                        className="flex items-start justify-between gap-2 py-1 border-b border-gray-100 dark:border-gray-700/60 last:border-0"
                      >
                        <div>
                          <span className="font-semibold text-gray-800 dark:text-gray-200">
                            [{evt.event_type}]
                          </span>{' '}
                          <span className="text-gray-600 dark:text-gray-400">
                            {JSON.stringify(evt.payload || {})}
                          </span>
                        </div>
                        <span className="text-[10px] text-gray-400 whitespace-nowrap">
                          {new Date(evt.recorded_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Immediate Stop Modal */}
      {stopModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in-50">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-700 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2 bg-rose-100 dark:bg-rose-950/60 rounded-xl">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Stop Drip Sequence
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Target SLA: immediate cancellation (&lt; 5 seconds)
                </p>
              </div>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Stopping the sequence will cancel all future scheduled emails, WhatsApp messages, and
              AI voice calls for this lead.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Reason for Stopping *
              </label>
              <input
                type="text"
                value={stopReason}
                onChange={(e) => setStopReason(e.target.value)}
                placeholder="e.g., Prospect converted / requested no more contact"
                className="w-full text-xs px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStopModalOpen(false)}
                disabled={actionLoading}
                className="px-3.5 py-2 text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStop}
                disabled={actionLoading || !stopReason.trim()}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-xs disabled:opacity-50 transition"
              >
                {actionLoading ? 'Stopping...' : 'Confirm Stop Sequence'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Next-Step Advisor Modal */}
      {suggestionModalExecutionId && (
        <AiSuggestionModal
          isOpen={Boolean(suggestionModalExecutionId)}
          onClose={() => setSuggestionModalExecutionId(null)}
          executionId={suggestionModalExecutionId}
          leadName={leadName || journey?.lead_id}
          onApplied={() => fetchJourney()}
        />
      )}
    </div>
  );
};
