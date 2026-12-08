"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Pause,
  Play,
  Headphones,
  PhoneOff,
  Radio,
  Clock,
  Send,
  Sparkles
} from 'lucide-react';
import { LiveCallSession } from '@/types/voice';
import voiceAgentService from '@/services/voiceAgentService';

export default function CampaignLiveMonitorPage() {
  const params = useParams();
  const campaignId = params.id as string;
  const [isRunning, setIsRunning] = useState(true);
  const [calls, setCalls] = useState<LiveCallSession[]>([]);
  const [selectedCall, setSelectedCall] = useState<LiveCallSession | null>(null);
  const [whisperText, setWhisperText] = useState('');
  const [interventionFeedback, setInterventionFeedback] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    voiceAgentService
      .getSessions()
      .then((res) => {
        if (!mounted || !Array.isArray(res?.data)) return;
        const mapped: LiveCallSession[] = res.data.slice(0, 10).map((s: any, idx: number) => ({
          id: String(s.id || s.callSid || `call-${idx}`),
          callSid: String(s.callSid || `CA-${idx}`),
          callerNumber: String(s.caller || 'Unknown'),
          callerName: String(s.callerName || 'Voice Caller'),
          agentName: String(s.agentName || 'Voice Agent'),
          duration: String(s.duration || `${s.durationSeconds || 0}s`),
          durationSeconds: Number(s.durationSeconds || 0),
          status: (s.status || 'active') as any,
          sentiment: (String(s.sentiment || 'neutral').toLowerCase().includes('pos')
            ? 'positive'
            : String(s.sentiment || '').toLowerCase().includes('neg')
            ? 'negative'
            : 'neutral') as any,
          sentimentScore: Number(s.sentimentScore || 75),
          liveSnippet: String(s.transcript || s.remarks || 'No transcript available yet.'),
          interventionState: 'none',
        }));
        setCalls(mapped);
        if (mapped.length > 0) setSelectedCall(mapped[0]);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [campaignId]);

  const handleIntervention = (type: 'listen' | 'whisper' | 'takeover') => {
    if (!selectedCall) return;

    if (type === 'listen') {
      setSelectedCall({ ...selectedCall, interventionState: 'listening' });
      setInterventionFeedback(`🎧 Operator bridged into call ${selectedCall.callerNumber} (Silent Listen-In Active)`);
    } else if (type === 'whisper') {
      if (!whisperText.trim()) return;
      setInterventionFeedback(`🗣️ Whispered guidance sent to agent: "${whisperText}"`);
      setWhisperText('');
    } else if (type === 'takeover') {
      setSelectedCall({ ...selectedCall, interventionState: 'taken_over', status: 'transferred' });
      setInterventionFeedback(`🚨 Human Supervisor took over call ${selectedCall.callerNumber}. AI Agent disconnected.`);
    }

    setTimeout(() => setInterventionFeedback(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <Link
            href="/voice/campaigns"
            className="p-2 border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Q4 Enterprise Renewal Outreach</h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                RUNNING (18 LINES ACTIVE)
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Campaign ID: {campaignId} • Assigned Agent: Sarah - Inbound Concierge • Caller ID: +1 (800) 555-0199
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className={`h-8 px-3 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all ${
              isRunning
                ? 'border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                : 'bg-green-600 text-white'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause Dialing' : 'Resume Dialing'}
          </button>
        </div>
      </div>

      {/* Campaign Progress & Outcome Analytics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold mb-1">Total Contacts</div>
          <div className="text-xl font-bold text-gray-900 dark:text-white">1,500</div>
          <div className="text-[10px] text-gray-400 mt-0.5">Audience uploaded</div>
        </div>

        <div className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold mb-1">Answered (Live)</div>
          <div className="text-xl font-bold text-green-600">1,020</div>
          <div className="text-[10px] text-green-700 dark:text-green-400 mt-0.5">89.4% pickup rate</div>
        </div>

        <div className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold mb-1">Voicemail Left</div>
          <div className="text-xl font-bold text-indigo-600">80</div>
          <div className="text-[10px] text-gray-400 mt-0.5">AI Dropped Message</div>
        </div>

        <div className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold mb-1">Busy / No Answer</div>
          <div className="text-xl font-bold text-amber-600">25</div>
          <div className="text-[10px] text-gray-400 mt-0.5">Scheduled for retry</div>
        </div>

        <div className="p-3.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold mb-1">Qualified Outcome</div>
          <div className="text-xl font-bold text-blue-600">980</div>
          <div className="text-[10px] text-blue-700 dark:text-blue-300 mt-0.5">96.1% Resolution</div>
        </div>
      </div>

      {/* Intervention Banner */}
      {interventionFeedback && (
        <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg text-xs font-semibold text-blue-900 dark:text-blue-200 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
          {interventionFeedback}
        </div>
      )}

      {/* 2-Column Live Console: Active Stream vs. Intervention Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Calling Queue Stream */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-green-500" /> Live Concurrent Calls ({calls.length})
            </h2>
            <span className="text-[11px] text-gray-500">Click call to inspect or intervene</span>
          </div>

          <div className="space-y-2">
            {calls.map((call) => {
              const isSelected = selectedCall?.id === call.id;
              return (
                <div
                  key={call.id}
                  onClick={() => setSelectedCall(call)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30 ring-1 ring-blue-600'
                      : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                      <span className="text-xs font-bold text-gray-900 dark:text-white">{call.callerName}</span>
                      <span className="text-[11px] font-mono text-gray-500">{call.callerNumber}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-gray-600 dark:text-gray-300 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-gray-400" /> {call.duration}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                          call.sentiment === 'positive'
                            ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300'
                            : call.sentiment === 'negative'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                            : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                        }`}
                      >
                        {call.sentiment.toUpperCase()} ({call.sentimentScore}%)
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-gray-600 dark:text-gray-400 italic line-clamp-2 bg-gray-50 dark:bg-gray-800/40 p-2 rounded border border-gray-100 dark:border-gray-800">
                    {call.liveSnippet}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Operator Intervention Console */}
        <div className="lg:col-span-5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-5 space-y-5">
          {selectedCall ? (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
                <div>
                  <div className="text-xs font-bold text-gray-900 dark:text-white">Operator Intervention Deck</div>
                  <div className="text-[11px] text-gray-500">Target: {selectedCall.callerName} ({selectedCall.callerNumber})</div>
                </div>
                <span className="text-[10px] font-mono bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 px-2 py-0.5 rounded">
                  {selectedCall.callSid}
                </span>
              </div>

              {/* Action Buttons: Listen In, Take Over */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleIntervention('listen')}
                  className={`h-9 px-3 text-xs font-semibold rounded-md border flex items-center justify-center gap-1.5 transition-all ${
                    selectedCall.interventionState === 'listening'
                      ? 'border-green-600 bg-green-50 text-green-800 dark:bg-green-950/60 dark:text-green-300 ring-1 ring-green-600'
                      : 'border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-800 dark:text-gray-200'
                  }`}
                >
                  <Headphones className="w-4 h-4 text-green-600" />
                  {selectedCall.interventionState === 'listening' ? 'Listening Live' : 'Listen In (Muted)'}
                </button>

                <button
                  type="button"
                  onClick={() => handleIntervention('takeover')}
                  className="h-9 px-3 text-xs font-semibold rounded-md bg-red-600 hover:bg-red-700 text-white flex items-center justify-center gap-1.5 shadow-sm transition-all"
                >
                  <PhoneOff className="w-4 h-4" />
                  Take Over Call
                </button>
              </div>

              {/* Audio Waveform Simulator for Listen-in */}
              {selectedCall.interventionState === 'listening' && (
                <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-lg border border-gray-200 dark:border-gray-800 space-y-2">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-gray-500">Live Audio Stream</span>
                    <span className="font-mono text-green-600 font-bold">24kbps • Opus Mono</span>
                  </div>
                  <div className="flex items-center gap-1 h-6">
                    {[6, 14, 22, 10, 18, 28, 12, 8, 20, 24, 16, 30, 8, 14, 20].map((h, i) => (
                      <span
                        key={i}
                        style={{ height: `${h}px` }}
                        className="flex-1 bg-green-500 rounded-full animate-pulse"
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Whisper to Agent Section */}
              <div className="space-y-2 pt-2 border-t border-gray-200 dark:border-gray-800">
                <label className="block text-xs font-bold text-gray-800 dark:text-gray-200">
                  Whisper Guidance to Agent (Silent to Caller)
                </label>
                <p className="text-[11px] text-gray-500">
                  Injected directly into the agent reasoning context to steer the next turn without caller hearing you.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Offer 20% discount if they commit today..."
                    value={whisperText}
                    onChange={(e) => setWhisperText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleIntervention('whisper')}
                    className="h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 flex-1 focus:outline-none focus:ring-1 focus:ring-blue-500 text-gray-900 dark:text-white"
                  />
                  <button
                    onClick={() => handleIntervention('whisper')}
                    className="h-8 px-3 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center gap-1 shadow-sm"
                  >
                    <Send className="w-3 h-3" /> Whisper
                  </button>
                </div>
              </div>

              {/* Live Snippet Box */}
              <div className="space-y-1.5 pt-2 border-t border-gray-200 dark:border-gray-800">
                <div className="text-xs font-bold text-gray-800 dark:text-gray-200">Real-Time Speech Stream</div>
                <div className="p-3 bg-gray-50 dark:bg-gray-950/40 border border-gray-200 dark:border-gray-800 rounded-md text-xs text-gray-700 dark:text-gray-300 font-mono leading-relaxed">
                  {selectedCall.liveSnippet}
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-xs text-gray-500">
              Select an active call from the left to engage in live monitoring or operator intervention.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
