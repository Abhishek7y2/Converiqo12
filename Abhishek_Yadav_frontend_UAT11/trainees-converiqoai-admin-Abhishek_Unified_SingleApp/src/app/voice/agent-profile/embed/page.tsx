"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Code,
  Copy,
  Check,
  Smartphone,
  Monitor,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Sparkles,
  ArrowLeft,
  Sliders,
  ShieldCheck
} from 'lucide-react';

export default function EmbeddedVoiceWidgetPage() {
  const [selectedAgentId, setSelectedAgentId] = useState('agent-159');
  const [widgetPosition, setWidgetPosition] = useState<'bottom-right' | 'bottom-left'>('bottom-right');
  const [accentColor, setAccentColor] = useState('#0B5FD3');
  const [ctaTitle, setCtaTitle] = useState('Speak with AI Assistant');
  const [greetingText, setGreetingText] = useState('Namaste! How can I assist you today?');
  const [embedMode, setEmbedMode] = useState<'script' | 'iframe'>('script');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [copiedType, setCopiedType] = useState<'script' | 'iframe' | null>(null);

  // Widget preview interactive call simulator state
  const [isCalling, setIsCalling] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const AGENTS = [
    { id: 'agent-159', name: 'Riya / Fenrir (Real Estate)', role: 'Sales SDR', voice: 'Rachel (ElevenLabs)' },
    { id: 'agent-152', name: 'Dr. Sarah (Healthcare)', role: 'Triage Specialist', voice: 'Cartesia Sonic' },
    { id: 'agent-160', name: 'Aarav (Customer Support)', role: 'Billing Inquiries', voice: 'OpenAI Realtime' }
  ];

  const scriptCode = `<script\n  src="https://cdn.converiqo.com/voice-widget.v1.js"\n  data-agent-id="${selectedAgentId}"\n  data-color="${accentColor}"\n  data-position="${widgetPosition}"\n  data-title="${ctaTitle}"\n  async>\n</script>`;

  const iframeCode = `<iframe\n  src="https://embed.converiqo.com/voice/${selectedAgentId}?color=${accentColor.replace('#', '')}&position=${widgetPosition}"\n  width="380"\n  height="560"\n  frameborder="0"\n  allow="microphone"\n  title="ORBIT Intelligence Voice Widget">\n</iframe>`;

  const copyCode = (type: 'script' | 'iframe', text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleStartCall = () => {
    setIsCalling(true);
    setCallDuration(1);
  };

  const handleEndCall = () => {
    setIsCalling(false);
    setCallDuration(0);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/voice/agents"
              className="p-1 text-gray-400 hover:text-gray-600 rounded transition-colors mr-1"
              title="Back to Agents"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Code className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
            <h1 className="text-xl font-bold text-[var(--ui-text,#181818)] dark:text-white">
              Embedded Voice Widget Studio
            </h1>
          </div>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-1">
            Deploy an interactive, browser-based WebRTC voice agent widget directly onto your website with a single snippet.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/voice/playground"
            className="flex items-center gap-1.5 px-3 py-1.5 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#13243F]"
          >
            <PhoneCall className="w-3.5 h-3.5 text-blue-600" />
            <span>Test in Playground</span>
          </Link>
        </div>
      </div>

      {/* Main 12-Col Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Configuration Controls (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <Sliders className="w-4 h-4 text-[var(--ui-accent,#0B5FD3)]" />
              <span>Widget Customization</span>
            </h2>

            {/* Select Voice Agent */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                Assigned Voice Agent
              </label>
              <select
                value={selectedAgentId}
                onChange={e => setSelectedAgentId(e.target.value)}
                className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
              >
                {AGENTS.map(ag => (
                  <option key={ag.id} value={ag.id}>
                    {ag.name} ({ag.role})
                  </option>
                ))}
              </select>
            </div>

            {/* CTA Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                Call-to-Action Headline
              </label>
              <input
                type="text"
                value={ctaTitle}
                onChange={e => setCtaTitle(e.target.value)}
                className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
              />
            </div>

            {/* Greeting Prompt */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                Initial Greeting Text
              </label>
              <input
                type="text"
                value={greetingText}
                onChange={e => setGreetingText(e.target.value)}
                className="w-full text-xs h-9 px-3 border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded bg-transparent dark:text-white"
              />
            </div>

            {/* Color Accent Picker */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                Brand Accent Color
              </label>
              <div className="flex items-center gap-2">
                {['#0B5FD3', '#4F46E5', '#059669', '#7C3AED', '#DC2626'].map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAccentColor(color)}
                    style={{ backgroundColor: color }}
                    className={`w-7 h-7 rounded-full transition-transform ${
                      accentColor === color ? 'ring-2 ring-offset-2 ring-gray-900 scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
                <input
                  type="text"
                  value={accentColor}
                  onChange={e => setAccentColor(e.target.value)}
                  className="w-24 text-xs h-7 px-2 font-mono border rounded bg-transparent text-center"
                />
              </div>
            </div>

            {/* Floating Position */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--ui-text,#181818)] dark:text-white">
                Screen Float Position
              </label>
              <div className="flex gap-2">
                {[
                  { id: 'bottom-right', label: 'Bottom Right' },
                  { id: 'bottom-left', label: 'Bottom Left' }
                ].map(pos => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setWidgetPosition(pos.id as typeof widgetPosition)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded border transition-colors ${
                      widgetPosition === pos.id
                        ? 'border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent,#0B5FD3)]/10 text-[var(--ui-accent,#0B5FD3)] font-semibold'
                        : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Embed Code Snippet Card */}
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
              <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
                Embed Integration Snippet
              </h2>

              <div className="flex bg-gray-100 dark:bg-gray-800 p-0.5 rounded text-xs">
                <button
                  type="button"
                  onClick={() => setEmbedMode('script')}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    embedMode === 'script' ? 'bg-white dark:bg-gray-900 font-semibold shadow-xs' : 'text-gray-500'
                  }`}
                >
                  HTML Script
                </button>
                <button
                  type="button"
                  onClick={() => setEmbedMode('iframe')}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    embedMode === 'iframe' ? 'bg-white dark:bg-gray-900 font-semibold shadow-xs' : 'text-gray-500'
                  }`}
                >
                  iFrame Embed
                </button>
              </div>
            </div>

            <div className="relative">
              <pre className="text-[11px] font-mono text-emerald-400 bg-gray-950 p-4 rounded-lg overflow-x-auto border border-gray-800 leading-relaxed">
                {embedMode === 'script' ? scriptCode : iframeCode}
              </pre>

              <button
                type="button"
                onClick={() =>
                  copyCode(embedMode, embedMode === 'script' ? scriptCode : iframeCode)
                }
                className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium flex items-center gap-1 transition-colors"
              >
                {copiedType === embedMode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedType === embedMode ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-gray-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Microphone permissions are requested strictly upon caller activation.</span>
            </div>
          </div>
        </div>

        {/* Right Column: Live Interactive Device Preview (7 Cols) */}
        <div className="lg:col-span-7 flex flex-col space-y-3">
          {/* Viewport Toggles */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Live Interactive Preview
            </span>

            <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 p-0.5 rounded">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`p-1.5 rounded transition-colors ${
                  previewDevice === 'desktop' ? 'bg-white dark:bg-gray-900 text-blue-600 shadow-xs' : 'text-gray-500'
                }`}
                title="Desktop View"
              >
                <Monitor className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`p-1.5 rounded transition-colors ${
                  previewDevice === 'mobile' ? 'bg-white dark:bg-gray-900 text-blue-600 shadow-xs' : 'text-gray-500'
                }`}
                title="Mobile View"
              >
                <Smartphone className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Browser / Phone Shell Frame */}
          <div
            className={`border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] bg-gray-100 dark:bg-gray-900/60 p-4 flex items-center justify-center min-h-[560px] relative overflow-hidden transition-all shadow-inner`}
          >
            {/* Mock website background */}
            <div
              className={`bg-white dark:bg-[#0B1730] border border-gray-200 dark:border-gray-800 rounded-lg shadow-xl relative overflow-hidden transition-all ${
                previewDevice === 'mobile' ? 'w-[360px] h-[520px]' : 'w-full h-[520px]'
              }`}
            >
              {/* Fake website top bar */}
              <div className="h-9 border-b border-gray-200 dark:border-gray-800 px-3 flex items-center justify-between text-xs text-gray-400 bg-gray-50 dark:bg-gray-900">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="text-[10px] font-mono">https://yourcompany.com</span>
                <span />
              </div>

              {/* Fake website content */}
              <div className="p-6 space-y-4">
                <div className="h-6 bg-gray-200 dark:bg-gray-800 rounded w-2/3 animate-pulse" />
                <div className="h-3 bg-gray-100 dark:bg-gray-800/60 rounded w-full" />
                <div className="h-3 bg-gray-100 dark:bg-gray-800/60 rounded w-4/5" />
                <div className="h-3 bg-gray-100 dark:bg-gray-800/60 rounded w-3/4" />
              </div>

              {/* FLOATING VOICE WIDGET PREVIEW */}
              <div
                className={`absolute bottom-5 ${
                  widgetPosition === 'bottom-right' ? 'right-5' : 'left-5'
                } z-20 transition-all`}
              >
                {!isCalling ? (
                  /* Collapsed Floating Widget Bubble */
                  <div className="flex flex-col items-end gap-2">
                    <div className="px-3 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-lg text-[11px] font-medium text-gray-800 dark:text-gray-200 animate-in fade-in slide-in-from-bottom-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                      <span>{greetingText}</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartCall}
                      style={{ backgroundColor: accentColor }}
                      className="px-4 py-3 rounded-full text-white font-semibold text-xs flex items-center gap-2 shadow-xl hover:opacity-95 transition-all hover:scale-105"
                    >
                      <Mic className="w-4 h-4 animate-pulse" />
                      <span>{ctaTitle}</span>
                    </button>
                  </div>
                ) : (
                  /* Expanded Active Voice Session Card */
                  <div className="w-72 bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] shadow-xl p-4 space-y-3 animate-in zoom-in-95">
                    <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-xs font-bold text-gray-900 dark:text-white">
                          Riya (AI Assistant)
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-600 bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.5 rounded">
                        Live 00:0{callDuration}
                      </span>
                    </div>

                    {/* Audio frequency bars animation */}
                    <div className="h-12 bg-gray-50 dark:bg-gray-900 rounded-lg flex items-center justify-center gap-1 px-3">
                      {[40, 75, 90, 50, 85, 95, 60, 80, 45, 90].map((h, i) => (
                        <span
                          key={i}
                          style={{ height: `${h}%`, backgroundColor: accentColor }}
                          className="w-1.5 rounded-full animate-pulse transition-all"
                        />
                      ))}
                    </div>

                    <p className="text-[11px] text-gray-500 text-center italic">
                      &ldquo;Namaste! Mai Riya hoon. Aapki kya sahayata kar sakti hoon?&rdquo;
                    </p>

                    {/* In-Call Controls */}
                    <div className="flex items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsMuted(!isMuted)}
                        className={`p-2.5 rounded-full border transition-colors ${
                          isMuted ? 'bg-amber-500 text-white' : 'border-gray-200 text-gray-600'
                        }`}
                        title={isMuted ? 'Unmute' : 'Mute'}
                      >
                        {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={handleEndCall}
                        className="px-4 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <PhoneOff className="w-4 h-4" />
                        <span>End Call</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
