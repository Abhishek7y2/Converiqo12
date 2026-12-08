"use client";

import React, { useState, useEffect } from 'react';
import { apiClient } from '@/services/api/api-client';
import {
  Settings,
  Phone,
  Globe,
  Sliders,
  Bell,
  Save,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Server,
  Mic,
  Volume2,
  Lock,
  Radio
} from 'lucide-react';

export default function VoiceSettingsPage() {
  const [activeTab, setActiveTab] = useState<
    'general' | 'providers' | 'stt' | 'tts' | 'telephony' | 'sip' | 'webhooks' | 'notifications' | 'audio' | 'security'
  >('general');
  const [saved, setSaved] = useState(false);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 1. General Settings
  const [general, setGeneral] = useState({
    organizationName: 'ORBIT Enterprise AI Voice',
    defaultLanguage: 'en-US',
    timezone: 'Asia/Kolkata (IST +05:30)',
    concurrentCallLimit: 100,
    recordingRetentionDays: 90
  });

  // 2. Default Voice Provider
  const [voiceProvider, setVoiceProvider] = useState({
    primaryEngine: 'ElevenLabs',
    fallbackEngine: 'Cartesia',
    defaultVoiceId: '21m00Tcm4TlvDq8ikWAM (Rachel)',
    defaultSpeakingRate: 1.0,
    enableAutoFallback: true
  });

  // 3. Default STT Provider
  const [sttProvider, setSttProvider] = useState({
    engine: 'Deepgram Nova-2',
    modelTier: 'nova-2-general',
    punctuation: true,
    smartFormatting: true,
    interimResults: true,
    endpointingDelayMs: 200
  });

  // 4. Default TTS Provider
  const [ttsProvider, setTtsProvider] = useState({
    engine: 'ElevenLabs Turbo v2.5',
    latencyOptimization: 'Level 4 (Max Speed - 120ms)',
    outputFormat: 'PCM 24,000Hz 16-bit',
    stability: 0.65,
    similarityBoost: 0.8
  });

  // 5. Telephony Configuration
  const [telephony, setTelephony] = useState({
    carrier: 'Twilio Elastic SIP Trunking',
    outboundCallerId: '+1 (555) 019-2834',
    backupCallerId: '+1 (555) 019-8821',
    maxConcurrentChannels: 50,
    enableLocalNumberPresence: true
  });

  // 6. SIP Settings
  const [sip, setSip] = useState({
    sipDomain: 'sip.converiqo-telephony.internal',
    sipPort: 5061,
    transportProtocol: 'TLS (Encrypted)',
    codecPreference: 'Opus (48kHz Wideband) -> PCMU (G.711u)',
    srtpEncryption: 'Mandatory AES-128-CM-HMAC-SHA1-80'
  });

  // 7. Webhook Defaults
  const [webhook, setWebhook] = useState({
    endpointUrl: 'https://api.converiqo.com/v1/telephony/events',
    secret: '',
    retryAttempts: 3,
    timeoutSeconds: 5,
    events: ['call.initiated', 'call.answered', 'call.completed', 'call.failed', 'transcript.turn']
  });

  // 8. Notification Preferences
  const [notifications, setNotifications] = useState({
    alertOnFailedCalls: true,
    failureSpikeThresholdPercent: 5,
    alertOnLowBalance: true,
    balanceThresholdUsd: 100,
    alertOnNegativeSentimentSpike: true,
    notificationChannels: ['email', 'slack', 'webhook']
  });

  // 9. Audio Configuration
  const [audio, setAudio] = useState({
    sampleRate: '24000',
    noiseSuppression: 'high',
    echoCancellation: true,
    automaticGainControl: true,
    silenceTimeoutSeconds: 15,
    turnDetectionSensitivity: 'balanced'
  });

  // 10. Security-Related Settings
  const [security, setSecurity] = useState({
    enforceMtls: true,
    ipWhitelisting: '198.51.100.0/24, 203.0.113.15',
    tokenExpirationHours: 24,
    redactPiiInTranscripts: true,
    pciDssComplianceMode: true
  });

  const toggleReveal = (key: string) => {
    setRevealedSecrets(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const copySecret = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  useEffect(() => {
    let mounted = true;
    apiClient
      .get('/api/v1/admin/config/voice_settings')
      .then((res) => {
        if (!mounted) return;
        const d = res.data?.data;
        if (!d || typeof d !== 'object') return;
        if (d.general) setGeneral((p) => ({ ...p, ...d.general }));
        if (d.voiceProvider) setVoiceProvider((p) => ({ ...p, ...d.voiceProvider }));
        if (d.sttProvider) setSttProvider((p) => ({ ...p, ...d.sttProvider }));
        if (d.ttsProvider) setTtsProvider((p) => ({ ...p, ...d.ttsProvider }));
        if (d.telephony) setTelephony((p) => ({ ...p, ...d.telephony }));
        if (d.sip) setSip((p) => ({ ...p, ...d.sip }));
        if (d.webhook) setWebhook((p) => ({ ...p, ...d.webhook }));
        if (d.notifications) setNotifications((p) => ({ ...p, ...d.notifications }));
        if (d.audio) setAudio((p) => ({ ...p, ...d.audio }));
        if (d.security) setSecurity((p) => ({ ...p, ...d.security }));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = async () => {
    try {
      await apiClient.put('/api/v1/admin/config/voice_settings', {
        data: { general, voiceProvider, sttProvider, ttsProvider, telephony, sip, webhook, notifications, audio, security },
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error('Failed to save voice settings:', err);
    }
  };

  const TABS = [
    { id: 'general', label: '1. General', icon: Settings },
    { id: 'providers', label: '2. Voice Provider', icon: Sliders },
    { id: 'stt', label: '3. Speech-to-Text', icon: Mic },
    { id: 'tts', label: '4. Text-to-Speech', icon: Volume2 },
    { id: 'telephony', label: '5. Telephony', icon: Phone },
    { id: 'sip', label: '6. SIP Settings', icon: Server },
    { id: 'webhooks', label: '7. Webhooks', icon: Globe },
    { id: 'notifications', label: '8. Notifications', icon: Bell },
    { id: 'audio', label: '9. Audio & VAD', icon: Radio },
    { id: 'security', label: '10. Security', icon: Lock }
  ] as const;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
            <h1 className="text-xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              AI Voice Enterprise Settings
            </h1>
          </div>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-1">
            Global voice orchestration, STT/TTS synthesis engines, carrier SIP trunking, webhooks, and security policies.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          aria-label="Save Settings Changes"
          className="flex items-center gap-1.5 px-4 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded-[var(--radius-md,4px)] transition-colors shadow-xs focus-visible:ring-2 focus-visible:ring-blue-400 self-start sm:self-auto"
        >
          {saved ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>Saved Successfully</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Save Changes</span>
            </>
          )}
        </button>
      </div>

      {/* Tabs Navigation (10 Categories with Horizontal Scrolling for Tablets & Mobile) */}
      <div className="flex border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] space-x-1 overflow-x-auto no-scrollbar pb-0.5">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[var(--ui-accent,#0B5FD3)] rounded-t ${
                isActive
                  ? 'border-[var(--ui-accent,#0B5FD3)] text-[var(--ui-accent,#0B5FD3)] font-semibold bg-[var(--ui-accent,#0B5FD3)]/5'
                  : 'border-transparent text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] hover:text-[var(--ui-text,#181818)] hover:border-gray-300'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Settings Form Container */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-4 sm:p-6 shadow-xs">
        {/* 1. GENERAL SETTINGS */}
        {activeTab === 'general' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                General Voice Workspace Settings
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Core organization identity, localization, and data retention windows.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={general.organizationName}
                  onChange={e => setGeneral({ ...general, organizationName: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Default Language & Locale
                </label>
                <select
                  value={general.defaultLanguage}
                  onChange={e => setGeneral({ ...general, defaultLanguage: e.target.value })}
                  className="w-full text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                >
                  <option value="en-US">English (United States) - en-US</option>
                  <option value="en-IN">English (India) - en-IN</option>
                  <option value="hi-IN">Hindi (India) - hi-IN</option>
                  <option value="es-ES">Spanish (Spain) - es-ES</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Timezone
                </label>
                <input
                  type="text"
                  value={general.timezone}
                  onChange={e => setGeneral({ ...general, timezone: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Call Recording Retention (Days)
                </label>
                <input
                  type="number"
                  min="30"
                  max="365"
                  value={general.recordingRetentionDays}
                  onChange={e => setGeneral({ ...general, recordingRetentionDays: Number(e.target.value) })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* 2. DEFAULT VOICE PROVIDER */}
        {activeTab === 'providers' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Primary Voice Engine & Fallback Routing
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Configure default voice engine and automated multi-cloud failover policies.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Default Voice Engine
                </label>
                <select
                  value={voiceProvider.primaryEngine}
                  onChange={e => setVoiceProvider({ ...voiceProvider, primaryEngine: e.target.value })}
                  className="w-full text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                >
                  <option value="ElevenLabs">ElevenLabs Turbo v2.5</option>
                  <option value="Cartesia">Cartesia Sonic (120ms)</option>
                  <option value="OpenAI">OpenAI Realtime Voice</option>
                  <option value="Retell">Retell AI Native Voice</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Automated Fallback Engine
                </label>
                <select
                  value={voiceProvider.fallbackEngine}
                  onChange={e => setVoiceProvider({ ...voiceProvider, fallbackEngine: e.target.value })}
                  className="w-full text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                >
                  <option value="Cartesia">Cartesia Sonic (Ultra-low latency)</option>
                  <option value="ElevenLabs">ElevenLabs Multi-lingual</option>
                  <option value="OpenAI">OpenAI Realtime</option>
                </select>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Default Master Voice Preset ID
                </label>
                <input
                  type="text"
                  value={voiceProvider.defaultVoiceId}
                  onChange={e => setVoiceProvider({ ...voiceProvider, defaultVoiceId: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* 3. DEFAULT STT PROVIDER */}
        {activeTab === 'stt' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Speech-to-Text (STT) Transcription Pipeline
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Real-time audio stream transcription models with custom endpointing thresholds.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Default STT Provider
                </label>
                <select
                  value={sttProvider.engine}
                  onChange={e => setSttProvider({ ...sttProvider, engine: e.target.value })}
                  className="w-full text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                >
                  <option value="Deepgram Nova-2">Deepgram Nova-2 (Streamed WebRTC)</option>
                  <option value="OpenAI Whisper">OpenAI Whisper Large-v3</option>
                  <option value="Google Speech v2">Google Speech-to-Text v2 (Chirp)</option>
                  <option value="AssemblyAI">AssemblyAI Conformer-2</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Speech Endpointing Delay (ms)
                </label>
                <input
                  type="number"
                  min="100"
                  max="600"
                  step="50"
                  value={sttProvider.endpointingDelayMs}
                  onChange={e => setSttProvider({ ...sttProvider, endpointingDelayMs: Number(e.target.value) })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* 4. DEFAULT TTS PROVIDER */}
        {activeTab === 'tts' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Text-to-Speech (TTS) Voice Synthesis
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Audio streaming format and latency optimization profiles for synthesized speech.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  TTS Engine Profile
                </label>
                <select
                  value={ttsProvider.engine}
                  onChange={e => setTtsProvider({ ...ttsProvider, engine: e.target.value })}
                  className="w-full text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                >
                  <option value="ElevenLabs Turbo v2.5">ElevenLabs Turbo v2.5</option>
                  <option value="Cartesia Sonic">Cartesia Sonic (120ms)</option>
                  <option value="OpenAI Realtime TTS">OpenAI Realtime TTS</option>
                  <option value="PlayHT 2.0">PlayHT 2.0 Turbo</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Latency Optimization Profile
                </label>
                <input
                  type="text"
                  value={ttsProvider.latencyOptimization}
                  onChange={e => setTtsProvider({ ...ttsProvider, latencyOptimization: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        {/* 5. TELEPHONY CONFIGURATION */}
        {activeTab === 'telephony' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Carrier Telephony & Outbound Caller ID Pools
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Manage primary caller ID and concurrent trunk capacity limits.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Primary Outbound Caller ID
                </label>
                <input
                  type="text"
                  value={telephony.outboundCallerId}
                  onChange={e => setTelephony({ ...telephony, outboundCallerId: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Backup Caller ID (Failover)
                </label>
                <input
                  type="text"
                  value={telephony.backupCallerId}
                  onChange={e => setTelephony({ ...telephony, backupCallerId: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* 6. SIP SETTINGS */}
        {activeTab === 'sip' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                SIP Signaling & SRTP Audio Encryption
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Private PBX SIP domain, port configuration, and codec negotiation order.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  SIP Domain
                </label>
                <input
                  type="text"
                  value={sip.sipDomain}
                  onChange={e => setSip({ ...sip, sipDomain: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  SIP Signaling Port
                </label>
                <input
                  type="number"
                  value={sip.sipPort}
                  onChange={e => setSip({ ...sip, sipPort: Number(e.target.value) })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Codec Negotiation Priority
                </label>
                <input
                  type="text"
                  value={sip.codecPreference}
                  onChange={e => setSip({ ...sip, codecPreference: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* 7. WEBHOOK DEFAULTS */}
        {activeTab === 'webhooks' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Global Webhook Dispatcher & Secret Signing
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Dispatches JSON payloads on call events with HMAC SHA-256 signature headers.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Webhook Endpoint URL
                </label>
                <input
                  type="url"
                  value={webhook.endpointUrl}
                  onChange={e => setWebhook({ ...webhook, endpointUrl: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  HMAC SHA-256 Secret (Masked)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={revealedSecrets.webhook ? 'text' : 'password'}
                      value={webhook.secret}
                      readOnly
                      className="w-full text-xs h-9 px-3 pr-10 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-gray-50 dark:bg-gray-900 font-mono dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => toggleReveal('webhook')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {revealedSecrets.webhook ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => copySecret('webhook', webhook.secret)}
                    className="h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded text-xs font-medium hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center gap-1.5"
                  >
                    {copiedId === 'webhook' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'webhook' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 8. NOTIFICATION PREFERENCES */}
        {activeTab === 'notifications' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Telephony Incident & Anomaly Notifications
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Real-time alerts for call failure spikes, carrier outages, or low prepaid credit.
              </p>
            </div>

            <div className="space-y-3">
              <label className="flex items-center justify-between p-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white block">
                    Alert on Call Failure Spikes
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Notify when call drop rate exceeds {notifications.failureSpikeThresholdPercent}% within 5 minutes.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={notifications.alertOnFailedCalls}
                  onChange={e => setNotifications({ ...notifications, alertOnFailedCalls: e.target.checked })}
                  className="rounded text-[var(--ui-accent,#0B5FD3)]"
                />
              </label>

              <label className="flex items-center justify-between p-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white block">
                    Prepaid SIP Balance Threshold Alert
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Alert finance team when remaining balance falls below ${notifications.balanceThresholdUsd}.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={notifications.alertOnLowBalance}
                  onChange={e => setNotifications({ ...notifications, alertOnLowBalance: e.target.checked })}
                  className="rounded text-[var(--ui-accent,#0B5FD3)]"
                />
              </label>
            </div>
          </div>
        )}

        {/* 9. AUDIO CONFIGURATION */}
        {activeTab === 'audio' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Audio Digital Signal Processing (DSP) & VAD
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                Hardware noise cancellation, acoustic echo suppression, and conversational turn timeouts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Noise Suppression Level
                </label>
                <select
                  value={audio.noiseSuppression}
                  onChange={e => setAudio({ ...audio, noiseSuppression: e.target.value })}
                  className="w-full text-xs h-9 px-2 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
                >
                  <option value="high">High (DeepFilterNet Neural DSP)</option>
                  <option value="medium">Medium (Standard Spectral Subtraction)</option>
                  <option value="low">Low (Minimal filtering)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Dead Air / Silence Timeout (Seconds)
                </label>
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={audio.silenceTimeoutSeconds}
                  onChange={e => setAudio({ ...audio, silenceTimeoutSeconds: Number(e.target.value) })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>
            </div>
          </div>
        )}

        {/* 10. SECURITY-RELATED SETTINGS */}
        {activeTab === 'security' && (
          <div className="space-y-5">
            <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Enterprise Security, Encryption & Compliance
              </h2>
              <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
                IP access control lists, mutual TLS certificates, and PII anonymization policies.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                  Allowed Telephony IP CIDR Range
                </label>
                <input
                  type="text"
                  value={security.ipWhitelisting}
                  onChange={e => setSecurity({ ...security, ipWhitelisting: e.target.value })}
                  className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white font-mono"
                />
              </div>

              <div className="space-y-3 pt-2 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                <label className="flex items-center justify-between p-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded cursor-pointer">
                  <div>
                    <span className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white block">
                      Enforce Mutual TLS (mTLS) on SIP Signaling
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Rejects unauthenticated connections from non-verified carrier IP subnets.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={security.enforceMtls}
                    onChange={e => setSecurity({ ...security, enforceMtls: e.target.checked })}
                    className="rounded text-[var(--ui-accent,#0B5FD3)]"
                  />
                </label>

                <label className="flex items-center justify-between p-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded cursor-pointer">
                  <div>
                    <span className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white block">
                      Redact PII in Transcripts & Audio Recordings (HIPAA/GDPR)
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Anonymizes credit cards, passwords, and sensitive personal identifiers in real time.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={security.redactPiiInTranscripts}
                    onChange={e => setSecurity({ ...security, redactPiiInTranscripts: e.target.checked })}
                    className="rounded text-[var(--ui-accent,#0B5FD3)]"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
