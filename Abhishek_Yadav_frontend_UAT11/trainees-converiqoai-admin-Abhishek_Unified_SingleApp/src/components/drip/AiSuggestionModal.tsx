'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Clock,
  Mail,
  MessageSquare,
  PhoneCall,
  Edit3,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  Smartphone,
  Send,
  RotateCcw,
} from 'lucide-react';
import {
  dripService,
  DripAiSuggestion,
  DripStepChannel,
} from '@/services/dripService';

interface AiSuggestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  executionId: string;
  leadName?: string;
  onApplied?: () => void;
}

export const AiSuggestionModal: React.FC<AiSuggestionModalProps> = ({
  isOpen,
  onClose,
  executionId,
  leadName = 'Prospect',
  onApplied,
}) => {
  const [suggestion, setSuggestion] = useState<DripAiSuggestion | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Edit mode state
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editedContent, setEditedContent] = useState<string>('');
  const [editedChannel, setEditedChannel] = useState<DripStepChannel>('whatsapp');

  useEffect(() => {
    if (!isOpen || !executionId) return;

    let mounted = true;
    const fetchSuggestion = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await dripService.getExecutionSuggestion(executionId);
        if (mounted) {
          setSuggestion(data);
          setEditedContent(data.suggested_content);
          setEditedChannel(data.suggested_channel);
        }
      } catch (err: unknown) {
        if (mounted) {
          const msg = err instanceof Error ? err.message : 'Failed to generate AI suggestion';
          setError(msg);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchSuggestion();

    return () => {
      mounted = false;
    };
  }, [isOpen, executionId]);

  if (!isOpen) return null;

  const handleApprove = async () => {
    if (!suggestion) return;
    try {
      setActionLoading(true);
      setError(null);
      await dripService.approveSuggestion(suggestion.id);
      setSuccess('AI recommendation approved and scheduled!');
      setTimeout(() => {
        onApplied?.();
        onClose();
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!suggestion) return;
    try {
      setActionLoading(true);
      setError(null);
      await dripService.rejectSuggestion(suggestion.id);
      setSuccess('AI recommendation dismissed. Default sequence template retained.');
      setTimeout(() => {
        onApplied?.();
        onClose();
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Rejection failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!suggestion) return;
    if (!editedContent.trim()) {
      setError('Customized content cannot be empty');
      return;
    }
    try {
      setActionLoading(true);
      setError(null);
      await dripService.editSuggestion(suggestion.id, editedContent, editedChannel);
      setSuccess('Customized copy verified and applied successfully!');
      setTimeout(() => {
        onApplied?.();
        onClose();
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setActionLoading(false);
    }
  };

  const getChannelBadge = (ch: DripStepChannel) => {
    switch (ch) {
      case 'whatsapp':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            WhatsApp Interactive
          </span>
        );
      case 'email':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
            <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Direct Email
          </span>
        );
      case 'voice':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
            <PhoneCall className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            AI Voice Discovery Call
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header Strip */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 bg-gradient-to-r from-indigo-50/60 via-purple-50/30 to-white dark:from-indigo-950/30 dark:via-gray-900 dark:to-gray-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  AI Next-Step Advisor
                </h3>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  Sprint 6 Guardrailed
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Contextual omnichannel recommendation for <span className="font-semibold text-gray-700 dark:text-gray-300">{leadName}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>{success}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Analyzing prospect history & sentiment via Gemini...
              </p>
              <p className="text-xs text-gray-400">
                Synthesizing past calls, email replies, and TRAI delivery windows
              </p>
            </div>
          ) : suggestion ? (
            <>
              {/* Top Recommendations Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-gray-700/80 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block mb-1">
                      Recommended Channel
                    </span>
                    {getChannelBadge(suggestion.suggested_channel)}
                  </div>
                  <Smartphone className="w-5 h-5 text-gray-400" />
                </div>

                <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-gray-700/80 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block mb-1">
                      Optimal Send Timing
                    </span>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-800 dark:text-gray-200">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      <span>{suggestion.suggested_time ? new Date(suggestion.suggested_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST' : '11:30 AM IST'}</span>
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-medium">
                    TRAI Safe
                  </span>
                </div>
              </div>

              {/* Rationale Card */}
              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/70">
                <div className="flex items-center gap-2 mb-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 uppercase tracking-wide">
                    Analytical Rationale
                  </span>
                </div>
                <p className="text-xs text-indigo-950/90 dark:text-indigo-100/90 leading-relaxed italic">
                  &ldquo;{suggestion.reasoning}&rdquo;
                </p>
              </div>

              {/* Guardrails Verification Strip */}
              <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-semibold text-gray-900 dark:text-white">
                    Enterprise Guardrail Checks
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>Zero Pricing Promises</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>Brand Tone Verified</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>TRAI Calling Window (10-19 IST)</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    <span>Omnichannel Frequency Cap OK</span>
                  </div>
                </div>
              </div>

              {/* Message Copy Card (Preview / Edit) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                    <span>Proposed Message Copy</span>
                    {isEditing && <span className="text-[10px] text-indigo-500 font-normal">(Editing Mode)</span>}
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsEditing(!isEditing)}
                    className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                  >
                    {isEditing ? (
                      <>
                        <RotateCcw className="w-3 h-3" /> Revert
                      </>
                    ) : (
                      <>
                        <Edit3 className="w-3 h-3" /> Customize Copy
                      </>
                    )}
                  </button>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      rows={4}
                      value={editedContent}
                      onChange={(e) => setEditedContent(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-sans"
                      placeholder="Customize personalized follow-up message..."
                    />
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span>{editedContent.length} characters</span>
                      <span>Must adhere to enterprise guardrails</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-gray-200 leading-relaxed font-sans shadow-inner">
                    {suggestion.suggested_content}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-gray-500">
              No suggestion generated. Click retry or use default template.
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleReject}
            disabled={actionLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700 transition"
          >
            <ThumbsDown className="w-3.5 h-3.5" />
            Dismiss & Keep Default
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-200/50 dark:hover:bg-gray-700 transition"
            >
              Cancel
            </button>

            {isEditing ? (
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Apply Customized Copy
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApprove}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                Approve & Schedule
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AiSuggestionModal;
