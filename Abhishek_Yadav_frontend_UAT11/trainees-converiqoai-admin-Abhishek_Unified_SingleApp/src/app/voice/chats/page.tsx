"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Paperclip,
  Camera,
  Mic,
  ArrowRight,
  Bot,
  Search,
  MessageSquare,
  Clock,
  ChevronRight,
  Headphones,
  CheckCircle2,
  Building2,
  Calendar,
  PhoneCall,
  ShoppingCart
} from "lucide-react";
import { voiceAgentService } from "@/services/voiceAgentService";

interface AgentOption {
  id: string;
  name: string;
  code: string;
  role: string;
  avatarColor: string;
  icon: any;
  status: "active" | "training" | "idle";
  samplePrompt: string;
  description: string;
  language: string;
}

interface RecentSessionItem {
  id: string;
  agentName: string;
  lastMessage: string;
  time: string;
  turns: number;
  status: string;
}

export default function VoiceChatsPage() {
  const router = useRouter();
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [recentSessions, setRecentSessions] = useState<RecentSessionItem[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<AgentOption>({
    id: "",
    name: "Loading Agents...",
    code: "#LIVE",
    role: "Voice & Chat AI",
    avatarColor: "from-blue-600 to-indigo-600",
    icon: Bot,
    status: "active",
    samplePrompt: "Namaste! Mujhe aapki service ke baare mein jaankari chahiye.",
    description: "Loading live AI agents from backend...",
    language: "Hindi + English",
  });
  const [inputQuery, setInputQuery] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [agRes, sessRes] = await Promise.all([
          voiceAgentService.getAgents(),
          voiceAgentService.getSessions(),
        ]);
        const rawAgents = Array.isArray(agRes?.data) ? agRes.data : [];
        const colors = [
          "from-blue-600 to-indigo-600",
          "from-emerald-500 to-teal-700",
          "from-purple-600 to-pink-600",
          "from-amber-500 to-orange-600",
        ];
        const mappedAgents: AgentOption[] = rawAgents.map((a: any, idx: number) => ({
          id: a.id,
          name: a.name,
          code: `#${String(a.id).slice(0, 8).toUpperCase()}`,
          role: a.role || a.department || "Conversational AI Executive",
          avatarColor: colors[idx % colors.length],
          icon: Bot,
          status: a.status === "active" ? "active" : "idle",
          samplePrompt:
            a.greetingMessage ||
            `Namaste! Mujhe ${a.name} ki services ke baare mein jaankari chahiye.`,
          description:
            a.description ||
            a.systemPrompt?.slice(0, 140) ||
            "Live AI agent connected to your tenant knowledge base.",
          language: a.language || "Hindi + English",
        }));
        if (mappedAgents.length > 0) {
          setAgents(mappedAgents);
          setSelectedAgent(mappedAgents[0]);
        }

        const rawSessions = Array.isArray(sessRes?.data) ? sessRes.data : [];
        setRecentSessions(
          rawSessions.slice(0, 6).map((s: any) => ({
            id: s.id,
            agentName: s.agentName || "AI Agent",
            lastMessage: s.summary || "Session completed.",
            time: s.time ? new Date(s.time).toLocaleString() : "Recent",
            turns: 1,
            status: s.status || "Completed",
          }))
        );
      } catch (err) {
        console.error("[VoiceChats] Failed to load live agents/sessions:", err);
      }
    })();
  }, []);

  const handleStartSession = (agentId: string, initialPrompt?: string) => {
    if (!agentId) return;
    const targetUrl = `/voice/chats/session/${agentId}${initialPrompt ? `?prompt=${encodeURIComponent(initialPrompt)}` : ""}`;
    router.push(targetUrl);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgent.id) return;
    if (!inputQuery.trim()) {
      handleStartSession(selectedAgent.id);
      return;
    }
    handleStartSession(selectedAgent.id, inputQuery.trim());
  };

  const filteredAgents = agents.filter(
    (ag) =>
      ag.name.toLowerCase().includes(filterQuery.toLowerCase()) ||
      ag.role.toLowerCase().includes(filterQuery.toLowerCase()) ||
      ag.description.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="min-h-[calc(100vh-64px)] flex flex-col bg-slate-50/70 dark:bg-[#080F1E] text-slate-800 dark:text-slate-100 relative overflow-x-hidden">
      {/* Subtle Doodle Background Pattern Simulation */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.035] dark:opacity-[0.05]"
        style={{
          backgroundImage: `radial-gradient(#4f46e5 1px, transparent 1px), radial-gradient(#38bdf8 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
          backgroundPosition: "0 0, 16px 16px"
        }}
      />

      {/* Top Navigation Bar */}
      <div className="relative z-10 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0E1C33]/80 backdrop-blur-md px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/voice/playground"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Back to Playground"
          >
            <ChevronRight className="w-5 h-5 rotate-180" />
          </Link>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">Chat Session</h1>
          </div>
          <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 font-medium">
            AI Multimodal Dialogue
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/voice/agents"
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
          >
            Manage Agents
          </Link>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <Link
            href="/voice/sessions"
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
          >
            View Logs
          </Link>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col items-center">
        {/* Glowing Center Hero */}
        <div className="text-center flex flex-col items-center mb-8">
          <div className="relative mb-5 group cursor-pointer">
            <div className="absolute -inset-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-400 rounded-full blur-xl opacity-40 group-hover:opacity-60 transition duration-500 animate-pulse" />
            <div className="relative w-16 h-16 rounded-full bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-500 flex items-center justify-center text-white shadow-xl ring-4 ring-white/60 dark:ring-slate-800/80">
              <Sparkles className="w-8 h-8 drop-shadow" />
            </div>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-700 dark:from-indigo-400 dark:via-purple-300 dark:to-sky-400 bg-clip-text text-transparent pb-1">
            Ask me anything...
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-md">
            Select an agent below and start your conversation.
          </p>
        </div>

        {/* Input Bar Pill */}
        <form
          onSubmit={handleFormSubmit}
          className="w-full max-w-2xl bg-white dark:bg-[#11213D] border border-slate-200 dark:border-slate-700/80 shadow-xl shadow-indigo-500/5 rounded-full px-3 py-2 sm:px-4 sm:py-2.5 flex items-center gap-2 sm:gap-3 transition-all focus-within:ring-2 focus-within:ring-indigo-500/40 focus-within:border-indigo-500 mb-10"
        >
          <button
            type="button"
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Attach file or context"
          >
            <Paperclip className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder={`Ask ${selectedAgent.name} or type prompt...`}
            className="flex-1 bg-transparent border-none outline-none text-sm sm:text-base text-slate-800 dark:text-slate-100 placeholder-slate-400 font-normal px-1"
          />

          <button
            type="button"
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition hidden sm:inline-flex"
            title="Visual OCR / Camera input"
          >
            <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={() => setIsRecording(!isRecording)}
            className={`p-2 rounded-full transition ${
              isRecording
                ? "bg-rose-500 text-white animate-pulse"
                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
            title={isRecording ? "Stop voice input" : "Voice dictation"}
          >
            <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="submit"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 active:scale-95 transition"
            title="Start Chat"
          >
            <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </form>

        {/* Agent Cards Section */}
        <div className="w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                Select AI Agent Persona
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose an agent optimized for your conversation domain
              </p>
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Search agent personas..."
                className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13243F] text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAgents.map((agent) => {
              const Icon = agent.icon;
              const isSelected = selectedAgent.id === agent.id;
              return (
                <div
                  key={agent.id}
                  onClick={() => setSelectedAgent(agent)}
                  className={`group relative rounded-xl border p-4 sm:p-5 transition cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? "border-indigo-600 dark:border-indigo-500 bg-white dark:bg-[#11213D] shadow-lg shadow-indigo-500/10 ring-2 ring-indigo-500/20"
                      : "border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-[#0E1C33]/70 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl bg-gradient-to-tr ${agent.avatarColor} text-white flex items-center justify-center shadow-md`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                            {agent.name}
                          </h4>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {agent.code}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{agent.role}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Ready</span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {agent.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      {agent.language}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartSession(agent.id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition"
                    >
                      <span>Open Session</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Session History Snippet */}
        <div className="w-full mt-10">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Recent Dialogue Transcripts</span>
            </h3>
            <Link
              href="/voice/session-history"
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              See all sessions
            </Link>
          </div>

          <div className="space-y-2">
            {recentSessions.map((session) => (
              <div
                key={session.id}
                onClick={() => handleStartSession(session.id)}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1C33] hover:border-indigo-400 dark:hover:border-indigo-600 transition flex items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                        {session.agentName}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-medium">
                        {session.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-md">
                      {session.lastMessage}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-right">
                  <div>
                    <span className="text-[10px] text-slate-400 block">{session.time}</span>
                    <span className="text-[10px] font-mono text-slate-500">{session.turns} turns</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
