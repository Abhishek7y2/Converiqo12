"use client";

import React, { useState } from "react";
import {
  Code2,
  ChevronDown,
  Search,
  Check,
  Copy,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Bot,
  Globe,
  Lock,
  Key,
  Shield,
  Palette,
  Sliders,
  CheckCircle2,
  PhoneCall,
  Volume2,
} from "lucide-react";

export interface IframeAgent {
  id: string;
  name: string;
  model: string;
  badge: string;
  color: string;
  description: string;
}

const AGENTS_LIST: IframeAgent[] = [
  { id: "agent-1", name: "Real Estate Agent", model: "gpt-4o-mini", badge: "RE", color: "bg-blue-600", description: "Property inquiries, price quotes, site visit booking" },
  { id: "agent-2", name: "Collegehai Lead Qualifying Agent", model: "gpt-4o-mini", badge: "CL", color: "bg-amber-600", description: "Course counseling, admission qualifications, fees" },
  { id: "agent-3", name: "Got It 4 All", model: "gpt-4o-mini", badge: "GI", color: "bg-indigo-600", description: "General support and product discovery assistant" },
  { id: "agent-4", name: "miss 25 whatsapp", model: "gpt-4o-mini", badge: "M2", color: "bg-rose-600", description: "WhatsApp messaging and catalog order intake" },
  { id: "agent-5", name: "Ledgers24 Sales Agent", model: "gemini-1.5-flash", badge: "LS", color: "bg-emerald-600", description: "Accounting SaaS pricing, demo bookings, GST modules" },
  { id: "agent-6", name: "SAP Kidney centre", model: "gpt-4o-mini", badge: "SK", color: "bg-teal-600", description: "Doctor consultations, appointment booking, OPD hours" },
  { id: "agent-7", name: "BFSI - Finnora Demo Agent", model: "gpt-4o-mini", badge: "B-", color: "bg-cyan-600", description: "Loan eligibility, credit score inquiry, policy status" },
  { id: "agent-8", name: "Edtech Hindi Demo", model: "gpt-4o-mini", badge: "EH", color: "bg-violet-600", description: "Hindi language student guidance and batch details" },
];

export default function IframeEmbedPage() {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Step 1: Connect
  const [selectedAgent, setSelectedAgent] = useState<IframeAgent>(AGENTS_LIST[0]);
  const [isAgentDropdownOpen, setIsAgentDropdownOpen] = useState(false);
  const [agentSearch, setAgentSearch] = useState("");
  const [authType, setAuthType] = useState<"Session JWT" | "Agent secret">("Session JWT");

  // Step 2: Customize
  const [hostDomain, setHostDomain] = useState("your-app.com");
  const [widgetPosition, setWidgetPosition] = useState<"bottom-right" | "bottom-left">("bottom-right");
  const [brandColor, setBrandColor] = useState("#2563EB");
  const [greetingText, setGreetingText] = useState("Hi! Talk with our AI agent live.");
  const [enableVoiceWaves, setEnableVoiceWaves] = useState(true);

  // Step 3: Install
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedIframe, setCopiedIframe] = useState(false);

  const filteredAgents = AGENTS_LIST.filter(
    (a) =>
      a.name.toLowerCase().includes(agentSearch.toLowerCase()) ||
      a.model.toLowerCase().includes(agentSearch.toLowerCase())
  );

  const embedScriptCode = `<script 
  src="https://cdn.converiqo.ai/voice-widget.js" 
  data-agent-id="${selectedAgent.id}" 
  data-auth-mode="${authType === "Session JWT" ? "jwt" : "secret"}"
  data-theme-color="${brandColor}"
  data-position="${widgetPosition}"
  async
></script>`;

  const embedIframeCode = `<iframe
  src="https://embed.converiqo.ai/voice/${selectedAgent.id}?color=${encodeURIComponent(brandColor)}&position=${widgetPosition}"
  width="380"
  height="540"
  allow="microphone"
  style="border:none;border-radius:16px;box-shadow:0 20px 25px -5px rgba(0,0,0,0.1);"
></iframe>`;

  const copyToClipboard = (text: string, type: "script" | "iframe") => {
    navigator.clipboard.writeText(text);
    if (type === "script") {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } else {
      setCopiedIframe(true);
      setTimeout(() => setCopiedIframe(false), 2000);
    }
  };

  return (
    <div className="w-full space-y-6 animate-in fade-in select-none max-w-6xl mx-auto">
      {/* Top Header matching Screenshot 18_25_34 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Code2 className="h-6 w-6 text-blue-600" />
            iFrame / Embed
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Deploy interactive web voice widgets directly into any website or customer portal
          </p>
        </div>

        {/* Step Indicator Pills */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setCurrentStep(1)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              currentStep === 1
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
            }`}
          >
            1. Connect
          </button>
          <button
            type="button"
            onClick={() => setCurrentStep(2)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              currentStep === 2
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
            }`}
          >
            2. Customize
          </button>
          <button
            type="button"
            onClick={() => setCurrentStep(3)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              currentStep === 3
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
            }`}
          >
            3. Install
          </button>
        </div>
      </div>

      {/* Interactive iFrame & Auth Pipeline Box matching Screenshot 18_25_34 */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-gradient-to-r from-blue-50/50 via-white to-purple-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800 p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <span className="h-2 w-2 rounded-full bg-blue-600 animate-ping" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Interactive iFrame &amp; Auth Pipeline
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          {/* Host Website Box */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 dark:bg-amber-950/20 p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 text-xl font-bold">
              👤
            </div>
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                Host Website
              </span>
              <span className="rounded bg-amber-200/60 dark:bg-amber-900/50 px-2 py-0.5 text-[11px] font-mono text-amber-800 dark:text-amber-200 mt-1 inline-block">
                {hostDomain}
              </span>
            </div>
          </div>

          {/* Agent Engine Box */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-blue-200/80 bg-blue-50/40 dark:bg-blue-950/20 p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Agent Engine
                </span>
                <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Agent
                </span>
              </div>
              <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold block mt-0.5">
                {selectedAgent.name} ({selectedAgent.model})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* STEP 1: CONNECT */}
      {currentStep === 1 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
          {/* 1. Which agent answers? */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 font-bold text-xs">
                1
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Which agent answers?
              </h2>
            </div>

            <div className="relative">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Agent (required)
              </label>

              <button
                type="button"
                onClick={() => setIsAgentDropdownOpen(!isAgentDropdownOpen)}
                className="w-full flex items-center justify-between h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-100 transition-colors"
              >
                <div className="flex items-center gap-2.5 truncate">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white ${selectedAgent.color}`}
                  >
                    {selectedAgent.badge}
                  </span>
                  <span className="truncate">{selectedAgent.name}</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    ({selectedAgent.model})
                  </span>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {/* Searchable Dropdown matching Screenshot 18_25_45 */}
              {isAgentDropdownOpen && (
                <div className="absolute left-0 right-0 mt-2 z-50 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-2xl space-y-1 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95">
                  <div className="relative px-2 py-1 border-b border-slate-100 dark:border-slate-800 mb-1">
                    <Search className="h-3.5 w-3.5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={agentSearch}
                      onChange={(e) => setAgentSearch(e.target.value)}
                      placeholder="Search by name, model or provider..."
                      className="w-full h-8 pl-8 pr-3 text-xs bg-slate-50 dark:bg-slate-800 rounded-lg outline-none text-slate-900 dark:text-white"
                      autoFocus
                    />
                  </div>

                  {filteredAgents.map((agent) => (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => {
                        setSelectedAgent(agent);
                        setIsAgentDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white ${agent.color}`}
                        >
                          {agent.badge}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {agent.name}
                          </p>
                          <p className="text-[10px] text-slate-500 font-mono">
                            &bull; {agent.model}
                          </p>
                        </div>
                      </div>
                      {selectedAgent.id === agent.id && (
                        <Check className="h-4 w-4 text-blue-600" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {selectedAgent.description}
            </p>
          </div>

          {/* 2. Authentication Selection */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 font-bold text-xs">
                2
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Authentication
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAuthType("Session JWT")}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  authType === "Session JWT"
                    ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50"
                }`}
              >
                <Shield className="h-4 w-4 text-blue-600 mb-1.5" />
                <span className="text-xs font-bold block text-slate-900 dark:text-white">
                  Session JWT
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5 block leading-tight">
                  Dynamic short-lived token per visitor session
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAuthType("Agent secret")}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  authType === "Agent secret"
                    ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50"
                }`}
              >
                <Key className="h-4 w-4 text-blue-600 mb-1.5" />
                <span className="text-xs font-bold block text-slate-900 dark:text-white">
                  Agent secret
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5 block leading-tight">
                  Static bearer secret with origin whitelisting
                </span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authorized Host Domain
              </label>
              <input
                type="text"
                value={hostDomain}
                onChange={(e) => setHostDomain(e.target.value)}
                placeholder="your-app.com"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: CUSTOMIZE */}
      {currentStep === 2 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
              Widget Appearance &amp; Position
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Widget Position on Screen
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setWidgetPosition("bottom-right")}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    widgetPosition === "bottom-right"
                      ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold"
                      : "border-slate-200 dark:border-slate-700 text-slate-600"
                  }`}
                >
                  Bottom Right (Default)
                </button>
                <button
                  type="button"
                  onClick={() => setWidgetPosition("bottom-left")}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    widgetPosition === "bottom-left"
                      ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold"
                      : "border-slate-200 dark:border-slate-700 text-slate-600"
                  }`}
                >
                  Bottom Left
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Brand Accent Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-9 w-14 rounded cursor-pointer border border-slate-200"
                />
                <input
                  type="text"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-9 w-28 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Greeting Banner Text
              </label>
              <input
                type="text"
                value={greetingText}
                onChange={(e) => setGreetingText(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Live Preview Box */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center relative min-h-[300px]">
            <span className="absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Live Mockup
            </span>

            {/* Mock Floating Widget */}
            <div className="w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 text-center space-y-3">
              <div
                className="h-12 w-12 rounded-full mx-auto flex items-center justify-center text-white shadow-md"
                style={{ backgroundColor: brandColor }}
              >
                <PhoneCall className="h-6 w-6 animate-pulse" />
              </div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                {selectedAgent.name}
              </h3>
              <p className="text-[11px] text-slate-500">{greetingText}</p>
              <button
                type="button"
                className="w-full py-2 rounded-xl text-xs font-bold text-white shadow-xs"
                style={{ backgroundColor: brandColor }}
              >
                Start Live Voice Call
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: INSTALL */}
      {currentStep === 3 && (
        <div className="space-y-5 animate-in fade-in">
          {/* Method A: Embed Script Tag */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Option 1: Recommended Script Tag (Floating Widget)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Paste this snippet right before the &lt;/body&gt; tag on your website.
                </p>
              </div>

              <button
                type="button"
                onClick={() => copyToClipboard(embedScriptCode, "script")}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all"
              >
                {copiedScript ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Script</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-slate-900 text-blue-300 font-mono text-xs overflow-x-auto">
              {embedScriptCode}
            </pre>
          </div>

          {/* Method B: Inline iFrame */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Option 2: Inline Responsive iFrame Container
                </h3>
                <p className="text-[11px] text-slate-500">
                  Embed directly inside an existing dashboard, modal, or support page container.
                </p>
              </div>

              <button
                type="button"
                onClick={() => copyToClipboard(embedIframeCode, "iframe")}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all"
              >
                {copiedIframe ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy iFrame</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-3.5 rounded-xl bg-slate-900 text-emerald-300 font-mono text-xs overflow-x-auto">
              {embedIframeCode}
            </pre>
          </div>
        </div>
      )}

      {/* Navigation Footer Controls */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          disabled={currentStep === 1}
          onClick={() => setCurrentStep((p) => (p > 1 ? ((p - 1) as 1 | 2) : 1))}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Previous Step</span>
        </button>

        {currentStep < 3 ? (
          <button
            type="button"
            onClick={() => setCurrentStep((p) => (p < 3 ? ((p + 1) as 2 | 3) : 3))}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all"
          >
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => alert("Widget deployment configuration verified and live on CDN.")}
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Finish Deployment</span>
          </button>
        )}
      </div>
    </div>
  );
}
