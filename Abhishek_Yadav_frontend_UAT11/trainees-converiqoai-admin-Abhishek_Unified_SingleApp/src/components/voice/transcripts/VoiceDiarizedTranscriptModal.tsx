'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  resolveRecordingStreamUrl,
  isProtectedVoiceAudioUrl,
  fetchAuthenticatedAudioBlob,
  downloadRecordingAudio,
} from '@/utils/audioStream';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  RotateCcw,
  RotateCw,
  Download,
  Sparkles,
  Bot,
  User,
  Phone,
  CheckCircle2,
  Copy,
  Check
} from 'lucide-react';

export interface DiarizedTurn {
  id: string;
  speaker: 'agent' | 'caller';
  speakerName: string;
  timestamp: string; // e.g. "0:12"
  seconds: number;
  text: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
}

export interface VoiceSessionRecord {
  id: string;
  callSid: string;
  agentId: string;
  agentName: string;
  agentAvatar: string;
  callerNumber: string;
  callerName?: string;
  direction: 'inbound' | 'outbound';
  startTime: string;
  duration: string;
  durationSeconds: number;
  disposition: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number; // e.g. 94
  recordingUrl?: string;
  summary: string[];
  actionItems: string[];
  extractedEntities: Record<string, string>;
  transcript: DiarizedTurn[];
}

export interface VoiceDiarizedTranscriptModalProps {
  isOpen?: boolean;
  onClose: () => void;
  session?: VoiceSessionRecord | null;
  callId?: string;
}

const FALLBACK_SESSION: VoiceSessionRecord = {
  id: 'call-901',
  callSid: 'CA99a81b72c3d4e5f6',
  agentId: 'ag-101',
  agentName: 'Sarah - Inbound Concierge',
  agentAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  callerNumber: '+1 (555) 392-1084',
  callerName: 'Jonathan Pierce',
  direction: 'inbound',
  startTime: 'Today at 11:24 AM',
  duration: '2m 14s',
  durationSeconds: 134,
  disposition: 'Resolved by AI (Appointment Booked)',
  sentiment: 'positive',
  sentimentScore: 94,
  summary: [
    'Caller inquired about renewal discounts on enterprise subscription tiers.',
    'Agent Sarah provided the tier pricing matrix and confirmed 15% incentive.',
    'Scheduled an executive follow-up appointment for tomorrow at 2:00 PM.',
    'Dispatched calendar invitation via SMS.'
  ],
  actionItems: [
    'Send SMS confirmation link to +1 (555) 392-1084',
    'Update HubSpot Deal status to "Negotiation/Review"',
    'Notify Account Executive of scheduled 2:00 PM briefing'
  ],
  extractedEntities: {
    Company: 'Pierce Industrial Systems',
    'Current Tier': 'Enterprise Core (10 Seats)',
    'Target Tier': 'Enterprise Unlimited (25 Seats)',
    'Appointment Slot': 'Tomorrow, 2:00 PM EST'
  },
  transcript: [
    {
      id: 't-1',
      speaker: 'agent',
      speakerName: 'Sarah',
      timestamp: '0:02',
      seconds: 2,
      text: 'Hello! Thank you for calling ORBIT Enterprise. My name is Sarah. How may I assist you today?',
      sentiment: 'positive'
    },
    {
      id: 't-2',
      speaker: 'caller',
      speakerName: 'Jonathan Pierce',
      timestamp: '0:08',
      seconds: 8,
      text: 'Hi Sarah. Our annual enterprise subscription expires next month, and we want to discuss pricing options for expanding from 10 to 25 seats.',
      sentiment: 'neutral'
    },
    {
      id: 't-3',
      speaker: 'agent',
      speakerName: 'Sarah',
      timestamp: '0:16',
      seconds: 16,
      text: 'I would be delighted to assist with your expansion, Jonathan. We currently offer a 15% renewal incentive for annual multi-seat agreements signed before the 15th.',
      sentiment: 'positive'
    },
    {
      id: 't-4',
      speaker: 'caller',
      speakerName: 'Jonathan Pierce',
      timestamp: '0:25',
      seconds: 25,
      text: 'That sounds very competitive. Can we schedule a brief 15-minute call with our account manager tomorrow afternoon to finalize the contract?',
      sentiment: 'positive'
    },
    {
      id: 't-5',
      speaker: 'agent',
      speakerName: 'Sarah',
      timestamp: '0:34',
      seconds: 34,
      text: 'Absolutely! I have 2:00 PM EST open on your account manager calendar. Shall I lock that slot in and dispatch a calendar invitation to your mobile?',
      sentiment: 'positive'
    },
    {
      id: 't-6',
      speaker: 'caller',
      speakerName: 'Jonathan Pierce',
      timestamp: '0:42',
      seconds: 42,
      text: 'Perfect, 2:00 PM works great. Go ahead and book it.',
      sentiment: 'positive'
    },
    {
      id: 't-7',
      speaker: 'agent',
      speakerName: 'Sarah',
      timestamp: '0:48',
      seconds: 48,
      text: 'All set! Your consultation is confirmed for tomorrow at 2:00 PM. A calendar link has been sent to your phone. Is there anything else I can help with today?',
      sentiment: 'positive'
    },
    {
      id: 't-8',
      speaker: 'caller',
      speakerName: 'Jonathan Pierce',
      timestamp: '0:56',
      seconds: 56,
      text: 'No, that was super fast and easy. Thanks so much Sarah!',
      sentiment: 'positive'
    }
  ]
};

export default function VoiceDiarizedTranscriptModal({
  isOpen = true,
  onClose,
  session = null,
  callId
}: VoiceDiarizedTranscriptModalProps) {
  const activeSession = session || (callId ? { ...FALLBACK_SESSION, id: callId } : FALLBACK_SESSION);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [activeTab, setActiveTab] = useState<'transcript' | 'summary' | 'entities'>('transcript');
  const [copiedText, setCopiedText] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const resolvedRecordingUrl = resolveRecordingStreamUrl(activeSession.recordingUrl) || '';
  const isProtectedApiAudio = isProtectedVoiceAudioUrl(resolvedRecordingUrl);
  const [blobAudioUrl, setBlobAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setAudioError(false);
    setBlobAudioUrl(null);
    if (!isProtectedApiAudio || !resolvedRecordingUrl) return;

    fetchAuthenticatedAudioBlob(resolvedRecordingUrl)
      .then(({ objectUrl }) => {
        if (!active) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        createdUrl = objectUrl;
        setBlobAudioUrl(createdUrl);
      })
      .catch(() => {
        if (active) setAudioError(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [resolvedRecordingUrl, isProtectedApiAudio]);

  const playbackAudioSrc = isProtectedApiAudio ? blobAudioUrl || '' : resolvedRecordingUrl;
  const hasRealAudio = Boolean(playbackAudioSrc) && !audioError;

  const duration = audioDuration > 0 ? Math.round(audioDuration) : activeSession.durationSeconds || 0;

  // Sync audio element playback speed & mute
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // Reset on open/close or session change
  useEffect(() => {
    if (!isOpen) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
      setCurrentTime(0);
      setAudioDuration(0);
      setAudioError(false);
    }
  }, [isOpen, activeSession?.id]);

  if (!isOpen || !activeSession) return null;

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const togglePlayPause = () => {
    if (!hasRealAudio || !audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (sec: number) => {
    const clamped = Math.max(0, Math.min(duration || 0, sec));
    setCurrentTime(clamped);
    if (audioRef.current && hasRealAudio) {
      audioRef.current.currentTime = clamped;
    }
  };

  const handleCopyTranscript = () => {
    const fullText = activeSession.transcript
      .map(t => `[${t.timestamp}] ${t.speakerName}: ${t.text}`)
      .join('\n');
    navigator.clipboard.writeText(fullText);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded shadow-2xl flex flex-col overflow-hidden text-[var(--ui-text-primary)]">
        {/* Modal Header */}
        <div className="p-4 border-b border-[var(--ui-border)] flex items-center justify-between bg-[var(--ui-shell)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[var(--ui-accent)]/15 border border-[var(--ui-accent)]/30 flex items-center justify-center text-[var(--ui-accent)]">
              <Phone className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight">
                  Voice Call: {activeSession.callerName || activeSession.callerNumber}
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--ui-surface)] border border-[var(--ui-border)] font-mono text-[var(--ui-text-muted)]">
                  {activeSession.callSid}
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                  activeSession.sentiment === 'positive'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : activeSession.sentiment === 'negative'
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  {activeSession.sentiment.toUpperCase()} ({activeSession.sentimentScore}%)
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--ui-text-muted)] mt-0.5">
                <span>Agent: <strong className="text-[var(--ui-text-primary)] font-medium">{activeSession.agentName}</strong></span>
                <span>•</span>
                <span>{activeSession.startTime}</span>
                <span>•</span>
                <span>Duration: {activeSession.duration}</span>
                <span>•</span>
                <span>Status: <strong className="text-emerald-500 font-medium">{activeSession.disposition}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyTranscript}
              className="h-8 px-2.5 text-xs font-medium rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] hover:bg-[var(--ui-shell)] text-[var(--ui-text-secondary)] transition-colors inline-flex items-center gap-1.5"
              title="Copy Plain Text Transcript"
            >
              {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedText ? 'Copied!' : 'Copy'}</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] hover:bg-[var(--ui-shell)] text-[var(--ui-text-secondary)] hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Synchronized Audio Scrubber Bar */}
        <div className="px-6 py-3.5 bg-[var(--ui-shell)]/70 border-b border-[var(--ui-border)]">
          {playbackAudioSrc && (
            <audio
              ref={audioRef}
              src={playbackAudioSrc}
              preload="metadata"
              onLoadedMetadata={() => {
                if (audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
                  setAudioDuration(audioRef.current.duration);
                }
              }}
              onTimeUpdate={() => {
                if (audioRef.current) {
                  setCurrentTime(audioRef.current.currentTime);
                }
              }}
              onEnded={() => {
                setIsPlaying(false);
                setCurrentTime(0);
              }}
              onError={() => {
                setAudioError(true);
                setIsPlaying(false);
              }}
            />
          )}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleSeek(Math.max(0, currentTime - 5))}
                disabled={!hasRealAudio}
                className="p-1.5 rounded hover:bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text-primary)] disabled:opacity-40 disabled:cursor-not-allowed"
                title="Rewind 5s"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={togglePlayPause}
                disabled={!hasRealAudio}
                className="w-8 h-8 rounded-full bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white flex items-center justify-center shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                title={hasRealAudio ? (isPlaying ? 'Pause' : 'Play Call Recording') : 'No audio recording available'}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>

              <button
                onClick={() => handleSeek(Math.min(duration, currentTime + 5))}
                disabled={!hasRealAudio}
                className="p-1.5 rounded hover:bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text-primary)] disabled:opacity-40 disabled:cursor-not-allowed"
                title="Fast Forward 5s"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Time readout */}
            <span className="text-xs font-mono font-medium text-[var(--ui-text-primary)] min-w-[70px]">
              {formatSeconds(currentTime)} / {formatSeconds(duration)}
            </span>

            {/* Scrubber slider & Waveform */}
            <div className="flex-1 relative flex items-center">
              {hasRealAudio ? (
                <input
                  type="range"
                  min="0"
                  max={Math.max(1, duration)}
                  value={currentTime}
                  onChange={e => handleSeek(Number(e.target.value))}
                  className="w-full accent-[var(--ui-accent)] cursor-pointer h-1.5 bg-[var(--ui-border)] rounded"
                />
              ) : (
                <div className="w-full text-[11px] text-[var(--ui-text-muted)] italic px-2">
                  {audioError
                    ? 'Audio recording unavailable or expired.'
                    : 'No audio recording saved for this session yet. Start a live Voice Playground or Twilio call to record audio.'}
                </div>
              )}
            </div>

            {/* Speed selection */}
            <div className="flex items-center gap-1">
              {[1.0, 1.25, 1.5].map(spd => (
                <button
                  key={spd}
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                    playbackSpeed === spd
                      ? 'bg-[var(--ui-accent)] text-white'
                      : 'text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface)]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            {/* Volume toggle */}
            <button
              onClick={() => setIsMuted(!isMuted)}
              className="p-1.5 rounded hover:bg-[var(--ui-surface)] text-[var(--ui-text-muted)]"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="px-6 border-b border-[var(--ui-border)] flex items-center gap-4 bg-[var(--ui-surface)]">
          {[
            { id: 'transcript', label: 'Diarized Audio Transcript', count: activeSession.transcript.length },
            { id: 'summary', label: 'AI Executive Summary & Actions', count: activeSession.summary.length },
            { id: 'entities', label: 'Extracted CRM Fields', count: Object.keys(activeSession.extractedEntities).length }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as 'transcript' | 'summary' | 'entities')}
              className={`py-2.5 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'border-[var(--ui-accent)] text-[var(--ui-accent)] font-semibold'
                  : 'border-transparent text-[var(--ui-text-secondary)] hover:text-[var(--ui-text-primary)]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[var(--ui-shell)] border border-[var(--ui-border)]">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Modal Tab Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* TAB 1: DIARIZED TRANSCRIPT */}
          {activeTab === 'transcript' && (
            <div className="space-y-3.5">
              {activeSession.transcript.map(turn => {
                const isAgent = turn.speaker === 'agent';
                const isCurrentlySpoken = currentTime >= turn.seconds && currentTime < turn.seconds + 5;

                return (
                  <div
                    key={turn.id}
                    onClick={() => handleSeek(turn.seconds)}
                    className={`flex gap-3 group cursor-pointer transition-colors p-2 rounded ${
                      isCurrentlySpoken ? 'bg-[var(--ui-accent)]/10 ring-1 ring-[var(--ui-accent)]/40' : 'hover:bg-[var(--ui-shell)]/50'
                    } ${isAgent ? 'justify-start' : 'justify-end'}`}
                  >
                    {isAgent && (
                      <div className="w-7 h-7 rounded-full bg-[var(--ui-accent)]/20 border border-[var(--ui-accent)]/40 flex items-center justify-center text-[var(--ui-accent)] shrink-0 mt-0.5">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div className={`max-w-[78%] flex flex-col ${isAgent ? 'items-start' : 'items-end'}`}>
                      <div className="flex items-center gap-2 mb-1 text-[11px] text-[var(--ui-text-muted)]">
                        <span className="font-semibold text-[var(--ui-text-primary)]">{turn.speakerName}</span>
                        <span>•</span>
                        <span className="font-mono">{turn.timestamp}</span>
                        {isCurrentlySpoken && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--ui-accent)] text-white font-mono animate-pulse">
                            ACTIVE
                          </span>
                        )}
                      </div>

                      <div className={`p-3 rounded text-xs leading-relaxed ${
                        isAgent
                          ? 'bg-[var(--ui-shell)] border border-[var(--ui-border)] text-[var(--ui-text-primary)] rounded-tl-none'
                          : 'bg-[var(--ui-accent)] text-white rounded-tr-none'
                      }`}>
                        {turn.text}
                      </div>
                    </div>

                    {!isAgent && (
                      <div className="w-7 h-7 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-slate-200 shrink-0 mt-0.5">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: AI SUMMARY */}
          {activeTab === 'summary' && (
            <div className="space-y-6">
              <div className="bg-[var(--ui-shell)] border border-[var(--ui-border)] rounded p-4">
                <h3 className="text-xs font-semibold text-[var(--ui-text-primary)] flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-[var(--ui-accent)]" />
                  <span>AI Executive Call Brief</span>
                </h3>
                <ul className="space-y-2">
                  {activeSession.summary.map((point, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[var(--ui-text-secondary)]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--ui-accent)] mt-1.5 shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[var(--ui-shell)] border border-[var(--ui-border)] rounded p-4">
                <h3 className="text-xs font-semibold text-[var(--ui-text-primary)] flex items-center gap-2 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Automated Action Items & Follow-ups</span>
                </h3>
                <div className="space-y-2">
                  {activeSession.actionItems.map((item, i) => (
                    <div key={i} className="flex items-center gap-2.5 p-2 rounded bg-[var(--ui-surface)] border border-[var(--ui-border)] text-xs text-[var(--ui-text-primary)]">
                      <input type="checkbox" defaultChecked className="rounded accent-[var(--ui-accent)] cursor-pointer" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EXTRACTED ENTITIES */}
          {activeTab === 'entities' && (
            <div className="bg-[var(--ui-shell)] border border-[var(--ui-border)] rounded p-4">
              <h3 className="text-xs font-semibold text-[var(--ui-text-primary)] mb-3">
                Extracted CRM Variables & Parameter Mappings
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(activeSession.extractedEntities).map(([key, val]) => (
                  <div key={key} className="p-2.5 rounded bg-[var(--ui-surface)] border border-[var(--ui-border)]">
                    <span className="text-[10px] text-[var(--ui-text-muted)] font-mono uppercase">{key}</span>
                    <div className="text-xs font-semibold text-[var(--ui-text-primary)] mt-0.5 truncate">{val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-[var(--ui-border)] bg-[var(--ui-shell)] flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
          <div className="flex items-center gap-2">
            <span>Telephony Trunk: <strong>Twilio SIP (US-East)</strong></span>
            <span>•</span>
            <span>Audio Codec: <strong>Opus 48kHz</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={!hasRealAudio}
              onClick={() => {
                if (!resolvedRecordingUrl) return;
                void downloadRecordingAudio(
                  resolvedRecordingUrl,
                  activeSession.callSid || 'call-recording'
                );
              }}
              className="h-8 px-3 text-xs font-medium rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] hover:bg-[var(--ui-shell)] text-[var(--ui-text-primary)] inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{hasRealAudio ? 'Download Audio' : 'No Audio'}</span>
            </button>
            <button
              onClick={onClose}
              className="h-8 px-4 text-xs font-medium rounded bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
