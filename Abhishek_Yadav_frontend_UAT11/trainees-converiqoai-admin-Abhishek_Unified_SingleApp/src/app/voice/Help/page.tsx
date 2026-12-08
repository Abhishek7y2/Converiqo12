"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import {
  HelpCircle,
  BookOpen,
  Bot,
  Share2,
  AlertTriangle,
  Mail,
  Search,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  PhoneCall,
  Terminal,
  Send
} from 'lucide-react';

export default function HelpDocumentationPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSubmitted, setSupportSubmitted] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<string | null>('faq-1');

  const GUIDES = [
    {
      id: 'guide-getting-started',
      category: 'getting-started',
      title: 'Getting Started with ORBIT Voice',
      description: 'Overview of the AI Voice architecture, WebRTC audio pipeline, and foundational workflow.',
      readTime: '4 min read',
      steps: [
        'Connect your telephony carrier trunk (Twilio or private SIP PBX) in Settings.',
        'Configure your default voice synthesis provider (ElevenLabs, Cartesia, or OpenAI).',
        'Create your first autonomous Voice Agent in the Agent Studio.',
        'Simulate a conversation in the Playground to evaluate latency and adherence.'
      ]
    },
    {
      id: 'guide-agent-setup',
      category: 'agents',
      title: 'Voice Agent 7-Step Creation Guide',
      description: 'How to craft responsive persona prompts, bind domain knowledge, and configure dynamic OpenAPI tools.',
      readTime: '6 min read',
      steps: [
        'Step 1 (Identity): Define agent persona, primary language (e.g. Hindi, English), and department.',
        'Step 2 (Voice Provider): Choose synthesis engine and preview voice pitch.',
        'Step 3 (Dynamics): Calibrate voice speed (1.0x), stability, and interruption sensitivity.',
        'Step 4 (Model): Select reasoning LLM (Claude 3.5 Sonnet / GPT-4o) and context budget.',
        'Step 5 (Prompt): Write guardrailed system directives and negative constraint lists.',
        'Step 6 (Knowledge & Tools): Bind RAG vector documents and external action functions.',
        'Step 7 (Review): Test simulated audio turn-taking and deploy to production.'
      ]
    },
    {
      id: 'guide-voice-providers',
      category: 'providers',
      title: 'Voice Engine Comparison & Benchmarks',
      description: 'Understanding latency, style expressiveness, and multi-lingual tradeoffs across providers.',
      readTime: '5 min read',
      comparison: [
        { name: 'ElevenLabs Turbo v2.5', latency: '~220ms', strength: 'Human emotion, accents, voice cloning', languages: '32+' },
        { name: 'Cartesia Sonic', latency: '~120ms', strength: 'Ultra-low turn latency, fast interruption', languages: '15+' },
        { name: 'OpenAI Realtime', latency: '~280ms', strength: 'Native speech-to-speech reasoning', languages: '50+' },
        { name: 'Retell AI', latency: '~450ms', strength: 'Turnkey telephony integration', languages: '20+' }
      ]
    },
    {
      id: 'guide-campaign-setup',
      category: 'campaigns',
      title: 'Outbound Voice Campaigns Guide',
      description: 'High-throughput outbound dialer configuration, CSV formatting, and compliance concurrency limits.',
      readTime: '5 min read',
      steps: [
        'Upload verified audience list via CSV with phone numbers formatted in E.164 (+1..., +91...).',
        'Assign a dedicated AI Voice Agent with tuned outbound greeting.',
        'Set concurrency limits (1 to 50 concurrent lines) based on carrier trunk throughput.',
        'Configure retry attempts (1 to 3 retries on Busy or Voicemail).',
        'Monitor live answer rates, answered vs voicemail splits, and operator intervention.'
      ]
    },
    {
      id: 'guide-integrations',
      category: 'integrations',
      title: 'Enterprise CRM & Webhook Integration',
      description: 'Two-way synchronization with HubSpot, Salesforce, Google Calendar, and custom REST API templates.',
      readTime: '4 min read',
      steps: [
        'Authorize OAuth or API tokens in the Integration Center.',
        'Use the API Template Builder to define HTTP endpoints triggered during active calls.',
        'Insert dynamic variables like {{customer_name}}, {{caller_phone}}, {{sentiment_score}}.',
        'Test endpoints directly in the template runner to verify 200 OK payloads.'
      ]
    }
  ];

  const TROUBLESHOOTING_ITEMS = [
    {
      id: 'faq-1',
      question: 'Why does the call latency feel delayed (> 800ms)?',
      answer:
        'Latency is the sum of STT transcription + LLM token generation + TTS audio chunk streaming. To achieve sub-second latency, use Cartesia Sonic or ElevenLabs Turbo v2.5, set LLM max tokens to < 100, and ensure Server Neural VAD turn delay is configured to 180ms.'
    },
    {
      id: 'faq-2',
      question: 'SIP Error 488: Not Acceptable Here',
      answer:
        'This error indicates an audio codec mismatch during SIP SDP negotiation. Verify in Settings > SIP that Opus (48kHz) or G.711u (PCMU) is enabled on your carrier trunk.'
    },
    {
      id: 'faq-3',
      question: 'Browser Microphone Permission Not Prompting',
      answer:
        'For security compliance, ORBIT Voice does not prompt for microphone access on page load. It requests access strictly when you click "Start Voice Call" in the Playground.'
    },
    {
      id: 'faq-4',
      question: 'Webhooks Failing with Signature Verification Errors',
      answer:
        'Ensure your server validates the Converiqo-Signature header using HMAC-SHA256 with the exact signing secret found in Settings > Webhooks.'
    }
  ];

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportMessage.trim()) return;
    setSupportSubmitted(true);
    setTimeout(() => {
      setSupportSubmitted(false);
      setSupportMessage('');
    }, 4000);
  };

  const filteredGuides = GUIDES.filter(g =>
    g.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-8">
      {/* Top Banner (Enterprise Surface) */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-6 shadow-xs space-y-4">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm,2px)] bg-blue-50 dark:bg-blue-950/40 text-[var(--ui-accent,#0B5FD3)] text-xs font-semibold">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>ORBIT Enterprise Voice Documentation</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--ui-text,#181818)] dark:text-white">
            How can we assist your voice operations?
          </h1>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] leading-relaxed">
            Explore step-by-step guides, voice provider benchmarks, REST API documentation, and carrier SIP troubleshooting.
          </p>
        </div>

        {/* Search Input */}
        <div className="max-w-lg">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search setup guides, API endpoints, error codes..."
              className="w-full pl-10 pr-4 py-2 text-xs rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-transparent text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--ui-accent,#0B5FD3)]"
            />
          </div>
        </div>
      </div>

      {/* Quick Nav Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Agent Studio', icon: Bot, href: '/voice/agents/new', desc: '7-step creation wizard' },
          { label: 'Voice Playground', icon: PhoneCall, href: '/voice/playground', desc: 'Interactive audio simulator' },
          { label: 'API Connectors', icon: Share2, href: '/voice/integration-center-connectors', desc: 'CRMs & API templates' },
          { label: 'System Settings', icon: Terminal, href: '/voice/settings', desc: 'SIP & Webhook configs' }
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <Link
              key={idx}
              href={item.href}
              className="p-4 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] hover:border-[var(--ui-accent,#0B5FD3)] transition-all group shadow-xs"
            >
              <div className="w-8 h-8 rounded bg-blue-50 dark:bg-blue-950/40 text-[var(--ui-accent,#0B5FD3)] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
                <Icon className="w-4 h-4" />
              </div>
              <h2 className="text-xs font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center justify-between">
                <span>{item.label}</span>
                <ChevronRight className="w-3 h-3 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
              </h2>
              <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] dark:text-[#A0AEBD] mt-0.5">
                {item.desc}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Guides Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
          <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--ui-accent,#0B5FD3)]" />
            Implementation & Operational Guides
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGuides.map(guide => (
            <div
              key={guide.id}
              className="p-5 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] space-y-3 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] text-gray-400 mb-1">
                  <span className="uppercase font-mono tracking-wider text-[var(--ui-accent,#0B5FD3)] font-semibold">
                    {guide.category}
                  </span>
                  <span>{guide.readTime}</span>
                </div>
                <h3 className="text-xs font-bold text-[var(--ui-text,#181818)] dark:text-white">
                  {guide.title}
                </h3>
                <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-1 leading-relaxed">
                  {guide.description}
                </p>

                {guide.steps && (
                  <ul className="mt-3 space-y-1.5 text-[11px] text-gray-600 dark:text-gray-300">
                    {guide.steps.slice(0, 3).map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 font-bold text-[10px]">
                          {i + 1}
                        </span>
                        <span className="line-clamp-2">{s}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {guide.comparison && (
                  <div className="mt-3 overflow-x-auto text-[11px]">
                    <table className="w-full text-left">
                      <thead className="text-[10px] text-gray-400 uppercase border-b">
                        <tr>
                          <th className="py-1">Engine</th>
                          <th className="py-1">Latency</th>
                          <th className="py-1">Strength</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                        {guide.comparison.map((c, i) => (
                          <tr key={i}>
                            <td className="py-1 font-semibold">{c.name}</td>
                            <td className="py-1 font-mono text-emerald-600">{c.latency}</td>
                            <td className="py-1 text-gray-500">{c.strength}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Troubleshooting FAQ Section */}
      <div className="space-y-4">
        <div className="border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
          <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            Troubleshooting & Diagnostic FAQ
          </h2>
          <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] mt-0.5">
            Quick resolutions for latency anomalies, SIP status codes, and WebRTC streaming.
          </p>
        </div>

        <div className="space-y-2">
          {TROUBLESHOOTING_ITEMS.map(item => {
            const isExpanded = expandedFaq === item.id;
            return (
              <div
                key={item.id}
                className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-md,4px)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedFaq(isExpanded ? null : item.id)}
                  aria-expanded={isExpanded}
                  className="w-full p-3.5 text-left flex items-center justify-between text-xs font-bold text-[var(--ui-text,#181818)] dark:text-white hover:bg-gray-50/50 dark:hover:bg-gray-900/30"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </button>
                {isExpanded && (
                  <div className="px-3.5 pb-3.5 text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8] leading-relaxed border-t border-gray-100 dark:border-gray-800 pt-2.5">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Support Entry Point Form */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded-[var(--radius-lg,8px)] p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] pb-3">
          <Mail className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
          <div>
            <h2 className="text-sm font-bold text-[var(--ui-text,#181818)] dark:text-white">
              Enterprise Voice Support & SLA Escalation
            </h2>
            <p className="text-xs text-[var(--ui-text-sub,#6B6B6B)] dark:text-[#ACB9C8]">
              Direct line to our Telephony Operations Center (TOC). 15-minute SLA for P1 outages.
            </p>
          </div>
        </div>

        {supportSubmitted ? (
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <strong>Ticket Dispatched (#TOC-84920):</strong> A senior telephony engineer has been paged. You will receive an incident response update shortly.
            </div>
          </div>
        ) : (
          <form onSubmit={handleSupportSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Incident Severity
                </label>
                <select className="w-full text-xs h-9 px-2 border rounded bg-transparent dark:text-white">
                  <option value="p1">P1 Critical — Production Trunk Outage (15 min SLA)</option>
                  <option value="p2">P2 Major — Degraded Call Quality / High Latency</option>
                  <option value="p3">P3 Minor — Configuration Guidance or Inquiries</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Associated Agent or Campaign ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. agent-159 / campaign-4"
                  className="w-full text-xs h-9 px-3 border rounded bg-transparent font-mono dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Detailed Issue Description
              </label>
              <textarea
                rows={3}
                required
                value={supportMessage}
                onChange={e => setSupportMessage(e.target.value)}
                placeholder="Include call SID, timestamp, customer phone number, or SIP failure status codes..."
                className="w-full text-xs p-3 border rounded bg-transparent dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 bg-[var(--ui-accent,#0B5FD3)] hover:bg-[#094bb5] text-white text-xs font-semibold rounded transition-colors shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Dispatch Support Ticket</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
