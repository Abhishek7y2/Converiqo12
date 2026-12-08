"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Bot,
  Plus,
  Search,
  Play,
  Square,
  ChevronRight,
  LayoutGrid,
  List,
  MoreVertical,
  Copy,
  Sliders,
  Radio,
  Power,
  Trash2,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  PhoneCall,
  Activity,
  Award,
  X
} from "lucide-react";
import { VoiceAgent } from "@/types/voice";
import { voiceAgentService } from "@/services/voiceAgentService";

export default function AgentsDirectoryPage() {
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [openMenuAgentId, setOpenMenuAgentId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionInProgressId, setActionInProgressId] = useState<string | null>(null);
  const [agentPendingDelete, setAgentPendingDelete] = useState<VoiceAgent | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3600);
  };

  const fetchAgents = async (manual = false) => {
    if (manual) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await voiceAgentService.getAgents();
      if (res && res.data) {
        // Map status to lowercase for UI consistency
        const mapped = res.data.map((a: any) => ({
          ...a,
          status: (a.status?.toLowerCase() || "draft") as any,
          phone: a.phone || "Unassigned",
          callsHandled: typeof a.callsHandled === "number" ? a.callsHandled : 0,
          successRate: typeof a.successRate === "number" ? a.successRate : null,
          avgLatencyMs: typeof a.avgLatencyMs === "number" ? a.avgLatencyMs : null,
          lastActivity: a.lastActivity || "No recent activity",
          avatarUrl:
            a.avatarUrl ||
            "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
        }));
        setAgents(mapped);
        if (manual) showToast("Voice agents list refreshed from database.");
      } else {
        setErrorMessage("Failed to load voice agents from database.");
      }
    } catch (err: any) {
      console.warn("[AgentsDirectory] Failed to fetch agents:", err);
      if (err?.response?.status === 401 && typeof window !== "undefined") {
        localStorage.removeItem("access_token");
      }
      setErrorMessage(err?.response?.data?.message || err?.message || "Failed to connect to backend voice agent engine.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, []);

  const filteredAgents = useMemo(() => {
    return agents.filter((agent) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        agent.name.toLowerCase().includes(q) ||
        agent.role.toLowerCase().includes(q) ||
        (agent.department && agent.department.toLowerCase().includes(q)) ||
        (agent.provider && agent.provider.toLowerCase().includes(q)) ||
        (agent.phone && agent.phone.includes(q));

      const matchesDept = departmentFilter === "all" || agent.department === departmentFilter;
      const matchesStatus =
        statusFilter === "all" ||
        agent.status === statusFilter ||
        (statusFilter === "archived" && agent.status === "paused");

      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [agents, searchQuery, departmentFilter, statusFilter]);

  // Dynamic Statistics from genuine database records
  const totalCallsCount = useMemo(() => {
    return agents.reduce((sum, a) => sum + (a.callsHandled || 0), 0);
  }, [agents]);

  const activeBotsCount = useMemo(() => {
    return agents.filter((a) => a.status === "active").length;
  }, [agents]);

  const avgSuccessRate = useMemo(() => {
    const withRates = agents.filter(
      (a) => typeof a.successRate === "number" && (a.callsHandled ?? 0) > 0
    );
    if (withRates.length === 0) return null;
    return Number(
      (withRates.reduce((sum, a) => sum + (a.successRate as number), 0) / withRates.length).toFixed(1)
    );
  }, [agents]);

  // Real voice audio playback using neural TTS
  const togglePlayAudio = async (agent: VoiceAgent) => {
    if (playingVoiceId === agent.id) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setPlayingVoiceId(null);
      return;
    }

    setPlayingVoiceId(agent.id);
    showToast(`Loading neural audio sample for ${agent.name}...`);

    try {
      const res = await voiceAgentService.playAgentSample(
        agent.id,
        agent.greetingMessage ||
          `Hello! Thank you for calling ORBIT Enterprise. My name is ${agent.name.split(" - ")[0]}. How may I assist you today?`,
        "en-IN"
      );

      if (res.success && res.data?.audioBase64) {
        const audioSrc = `data:${res.data.audioMimeType || "audio/wav"};base64,${res.data.audioBase64}`;
        const audio = new Audio(audioSrc);
        audioRef.current = audio;

        audio.onended = () => setPlayingVoiceId(null);
        audio.onerror = () => fallbackSpeech(agent);

        await audio.play();
        showToast(`Playing neural audio sample for ${agent.name}`);
      } else {
        fallbackSpeech(agent);
      }
    } catch {
      fallbackSpeech(agent);
    }
  };

  const fallbackSpeech = (agent: VoiceAgent) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        agent.greetingMessage || `Hello from ${agent.name}. I handle enterprise telephony with sub-second latency.`
      );
      utterance.lang = "en-IN";
      utterance.onend = () => setPlayingVoiceId(null);
      utterance.onerror = () => setPlayingVoiceId(null);
      window.speechSynthesis.speak(utterance);
      showToast(`Playing speech sample for ${agent.name}`);
    } else {
      setPlayingVoiceId(null);
      showToast(`Could not play audio for ${agent.name}`);
    }
  };

  // Real Database Status Toggle (Active / Paused)
  const handleToggleStatus = async (agent: VoiceAgent) => {
    const newStatus: "active" | "paused" = agent.status === "active" ? "paused" : "active";
    setActionInProgressId(agent.id);
    setOpenMenuAgentId(null);

    try {
      await voiceAgentService.updateAgent(agent.id, {
        status: newStatus.toLowerCase() as any,
      });

      setAgents((prev) =>
        prev.map((a) => (a.id === agent.id ? { ...a, status: newStatus } : a))
      );
      showToast(`Agent "${agent.name}" status updated to ${newStatus.toUpperCase()} in database.`);
    } catch (err: any) {
      showToast(`Failed to update status: ${err?.response?.data?.message || err?.message}`);
    } finally {
      setActionInProgressId(null);
    }
  };

  // Open in-app confirmation modal instead of native browser confirm()
  const handleDeleteAgent = (agent: VoiceAgent) => {
    setOpenMenuAgentId(null);
    setAgentPendingDelete(agent);
  };

  // Confirmed Real Database Deletion
  const confirmDeleteAgent = async () => {
    const agent = agentPendingDelete;
    if (!agent) return;

    setActionInProgressId(agent.id);

    try {
      await voiceAgentService.deleteAgent(agent.id);
      setAgents((prev) => prev.filter((a) => a.id !== agent.id));
      setAgentPendingDelete(null);
      showToast(`Agent "${agent.name}" permanently deleted from database.`);
    } catch (err: any) {
      showToast(`Delete failed: ${err?.response?.data?.message || err?.message}`);
    } finally {
      setActionInProgressId(null);
    }
  };

  // Real Database Duplication
  const handleDuplicateAgent = async (agent: VoiceAgent) => {
    setActionInProgressId(agent.id);
    setOpenMenuAgentId(null);

    try {
      const res = await voiceAgentService.createAgent({
        name: `${agent.name} (Copy)`,
        role: agent.role,
        department: agent.department,
        personaTitle: agent.personaTitle,
        provider: agent.provider,
        voiceName: agent.voiceName,
        phone: agent.phone || "+1 (800) 555-0100",
        status: "draft" as any,
        description: agent.description,
        modelProvider: agent.modelProvider,
        temperature: agent.temperature,
        systemPrompt: agent.systemPrompt,
        greetingMessage: agent.greetingMessage,
      });

      if (res.data) {
        const createdMapped = {
          ...res.data,
          status: "draft" as any,
          phone: res.data.phone || "Unassigned",
          callsHandled: 0,
          successRate: null as any,
          lastActivity: "Just now",
        };
        setAgents((prev) => [createdMapped, ...prev]);
        showToast(`Duplicated "${agent.name}" as new draft agent in database.`);
      }
    } catch (err: any) {
      showToast(`Duplication failed: ${err?.response?.data?.message || err?.message}`);
    } finally {
      setActionInProgressId(null);
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 bg-[var(--ui-accent,#0B5FD3)] text-white text-xs font-medium rounded shadow-lg animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Banner Navigation */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 p-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[16px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] flex items-center gap-2">
              <Bot className="w-5 h-5 text-[var(--ui-accent,#0B5FD3)]" />
              Autonomous Voice Agents Directory
            </h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/30 text-[var(--ui-accent,#0B5FD3)] font-mono font-medium">
              {isLoading ? "LOADING..." : `${activeBotsCount} BOTS ACTIVE`}
            </span>
          </div>
          <p className="text-[12px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] mt-0.5">
            Real-time management of autonomous neural voice agents with dynamic database persistence
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchAgents(true)}
            disabled={isRefreshing}
            className="h-8 px-2.5 rounded-[var(--radius-md,4px)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] hover:bg-[var(--ui-surface-sub,#F3F3F3)] text-xs font-medium text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
            title="Refresh agents from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-blue-600" : ""}`} />
            <span>Refresh</span>
          </button>

          <Link
            href="/voice/agents/new"
            className="h-8 px-3.5 rounded-[var(--radius-md,4px)] bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Agent</span>
          </Link>
        </div>
      </div>

      {/* Dynamic KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Total Registered Agents</span>
            <Bot className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold mt-1 text-[var(--ui-text,#181818)] dark:text-white">
            {isLoading ? "..." : agents.length}
          </div>
          <span className="text-[10px] text-gray-500 font-mono">Persisted in PostgreSQL</span>
        </div>

        <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Active Telephony Bots</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold mt-1 text-[var(--ui-text,#181818)] dark:text-white">
            {isLoading ? "..." : activeBotsCount}
          </div>
          <span className="text-[10px] text-emerald-600 font-medium">Ready for Inbound Calls</span>
        </div>

        <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Total Calls Handled</span>
            <PhoneCall className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-xl font-bold mt-1 text-[var(--ui-text,#181818)] dark:text-white">
            {isLoading ? "..." : totalCallsCount.toLocaleString()}
          </div>
          <span className="text-[10px] text-gray-500">Live operational volume</span>
        </div>

        <div className="p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs">
          <div className="flex items-center justify-between text-xs text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]">
            <span>Average Success Rate</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold mt-1 text-emerald-600">
            {isLoading ? "..." : errorMessage ? "Unavailable" : avgSuccessRate !== null ? `${avgSuccessRate}%` : "N/A"}
          </div>
          <span className="text-[10px] text-gray-500">First contact resolution</span>
        </div>
      </div>

      {/* Error state */}
      {errorMessage && (
        <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-[var(--radius-md,4px)] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => {
              if (typeof window !== "undefined") {
                localStorage.removeItem("access_token");
              }
              fetchAgents(true);
            }}
            className="text-xs font-semibold text-red-700 dark:text-red-300 underline hover:no-underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ui-text-faint,#6B6B6B)]" />
          <input
            type="text"
            placeholder="Search agents by name, role, phone, synthesizer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-[12px] rounded-[var(--radius-md,4px)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] focus:outline-none focus:border-[var(--ui-accent,#0B5FD3)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] text-[var(--ui-text,#181818)] dark:text-[#E7ECF1]"
          >
            <option value="all">All Departments</option>
            <option value="Customer Service">Customer Service</option>
            <option value="Sales & Growth">Sales & Growth</option>
            <option value="Technical Operations">Technical Operations</option>
            <option value="Billing & Finance">Billing & Finance</option>
          </select>

          <div className="flex items-center bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] p-0.5 rounded border border-[var(--ui-border,#E5E5E5)]">
            {["all", "active", "draft", "archived"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`h-7 px-2.5 rounded-[var(--radius-sm,2px)] text-[11px] font-medium capitalize transition-colors ${
                  statusFilter === st
                    ? "bg-[var(--ui-accent,#0B5FD3)] text-white font-semibold"
                    : "text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] p-0.5 rounded border border-[var(--ui-border,#E5E5E5)]">
            <button
              onClick={() => setViewMode("grid")}
              className={`h-7 px-2 rounded-[var(--radius-sm,2px)] text-xs ${
                viewMode === "grid"
                  ? "bg-white dark:bg-[#0E1C33] text-[var(--ui-accent,#0B5FD3)] font-semibold shadow-2xs"
                  : "text-[var(--ui-text-sub,#444444)]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`h-7 px-2 rounded-[var(--radius-sm,2px)] text-xs ${
                viewMode === "table"
                  ? "bg-white dark:bg-[#0E1C33] text-[var(--ui-accent,#0B5FD3)] font-semibold shadow-2xs"
                  : "text-[var(--ui-text-sub,#444444)]"
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="p-12 text-center rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)]">
          <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-[var(--ui-accent,#0B5FD3)]" />
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Loading Agents from Database...</p>
          <p className="text-xs text-gray-500 mt-1">Connecting to Neon PostgreSQL serverless cluster</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filteredAgents.length === 0 && (
        <div className="p-12 text-center rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)]">
          <Bot className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">No Voice Agents Found</h3>
          <p className="text-xs text-gray-500 mt-1 mb-4">
            {searchQuery || departmentFilter !== "all" || statusFilter !== "all"
              ? "No agents match your active filter criteria."
              : "No voice agents are registered in your workspace yet."}
          </p>
          <Link
            href="/voice/agents/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--ui-accent,#0B5FD3)] text-white text-xs font-semibold rounded shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Agent</span>
          </Link>
        </div>
      )}

      {/* Grid View */}
      {!isLoading && viewMode === "grid" && filteredAgents.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredAgents.map((agent) => (
            <div
              key={agent.id}
              className="p-4 rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] shadow-xs flex flex-col justify-between hover:border-[var(--ui-accent,#0B5FD3)]/60 transition-all relative"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={agent.avatarUrl}
                        alt={agent.name}
                        className="w-10 h-10 rounded-full object-cover border border-[var(--ui-border,#E5E5E5)] shrink-0"
                      />
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#0E1C33] ${
                          agent.status === "active"
                            ? "bg-emerald-500"
                            : agent.status === "paused"
                            ? "bg-amber-500"
                            : "bg-blue-500"
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/voice/agents/${agent.id}`}
                        className="text-[13px] font-semibold text-[var(--ui-text,#181818)] dark:text-[#E7ECF1] hover:text-[var(--ui-accent,#0B5FD3)] truncate block"
                      >
                        {agent.name}
                      </Link>
                      <div className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] truncate">
                        {agent.department || "Enterprise"} • {agent.lastActivity}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase ${
                        agent.status === "active"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : agent.status === "paused"
                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                          : "bg-blue-50 text-blue-700 border border-blue-200"
                      }`}
                    >
                      {agent.status}
                    </span>

                    <div className="relative">
                      <button
                        onClick={() => setOpenMenuAgentId(openMenuAgentId === agent.id ? null : agent.id)}
                        className="w-7 h-7 rounded hover:bg-[var(--ui-surface-sub,#F3F3F3)] flex items-center justify-center text-[var(--ui-text-sub,#444444)]"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {openMenuAgentId === agent.id && (
                        <div className="absolute right-0 top-8 z-30 w-44 rounded bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] shadow-lg py-1 text-xs animate-in fade-in">
                          <Link
                            href={`/voice/agents/${agent.id}`}
                            className="w-full px-3 py-1.5 hover:bg-[var(--ui-surface-sub,#F3F3F3)] flex items-center gap-2"
                          >
                            <Sliders className="w-3.5 h-3.5 text-[var(--ui-accent,#0B5FD3)]" />
                            <span>Edit Deep Config</span>
                          </Link>
                          <Link
                            href={`/voice/playground?agentId=${agent.id}`}
                            className="w-full px-3 py-1.5 hover:bg-[var(--ui-surface-sub,#F3F3F3)] flex items-center gap-2"
                          >
                            <Radio className="w-3.5 h-3.5 text-purple-500" />
                            <span>Test Playground</span>
                          </Link>
                          <button
                            onClick={() => handleDuplicateAgent(agent)}
                            disabled={actionInProgressId === agent.id}
                            className="w-full text-left px-3 py-1.5 hover:bg-[var(--ui-surface-sub,#F3F3F3)] flex items-center gap-2"
                          >
                            <Copy className="w-3.5 h-3.5 text-blue-500" />
                            <span>Duplicate</span>
                          </button>
                          <button
                            onClick={() => handleToggleStatus(agent)}
                            disabled={actionInProgressId === agent.id}
                            className="w-full text-left px-3 py-1.5 hover:bg-[var(--ui-surface-sub,#F3F3F3)] flex items-center gap-2"
                          >
                            <Power
                              className={`w-3.5 h-3.5 ${agent.status === "active" ? "text-amber-500" : "text-emerald-500"}`}
                            />
                            <span>{agent.status === "active" ? "Deactivate" : "Activate"}</span>
                          </button>
                          <div className="border-t border-[var(--ui-border,#E5E5E5)] my-1" />
                          <button
                            onClick={() => handleDeleteAgent(agent)}
                            disabled={actionInProgressId === agent.id}
                            className="w-full text-left px-3 py-1.5 hover:bg-rose-500/10 text-rose-600 flex items-center gap-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Agent</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[var(--ui-text-sub,#444444)] dark:text-[#ACB9C8] line-clamp-2 mb-3">
                  {agent.personaTitle || agent.description || "Enterprise autonomous voice specialist"}
                </p>

                <div className="grid grid-cols-2 gap-2 p-2.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] text-xs mb-3">
                  <div>
                    <span className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)]">Synthesizer</span>
                    <p className="font-semibold truncate">{agent.provider || "Sarvam AI"}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)]">Inbound DID</span>
                    <p className="font-mono truncate">{agent.phone || "Unassigned"}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)]">Calls Handled</span>
                    <p className="font-bold">{agent.callsHandled?.toLocaleString() || "0"}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)]">Success Rate</span>
                    <p className="font-bold text-emerald-600">
                      {typeof agent.successRate === "number" ? `${agent.successRate}%` : "N/A"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[var(--ui-border,#E5E5E5)]">
                <button
                  onClick={() => togglePlayAudio(agent)}
                  className={`flex-1 h-8 text-[12px] font-medium rounded inline-flex items-center justify-center gap-1.5 transition-colors ${
                    playingVoiceId === agent.id
                      ? "bg-amber-600 text-white animate-pulse"
                      : "border border-[var(--ui-border,#E5E5E5)] hover:bg-[var(--ui-surface-sub,#F3F3F3)]"
                  }`}
                >
                  {playingVoiceId === agent.id ? (
                    <Square className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                  <span>{playingVoiceId === agent.id ? "Stop Sample" : "Play Voice"}</span>
                </button>

                <Link
                  href={`/voice/agents/${agent.id}`}
                  className="h-8 px-3 rounded bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white text-[12px] font-medium inline-flex items-center gap-1"
                >
                  <span>Configure</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Table View */}
      {!isLoading && viewMode === "table" && filteredAgents.length > 0 && (
        <div className="rounded-[var(--radius-md,4px)] bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--ui-surface-sub,#F3F3F3)] border-b border-[var(--ui-border,#E5E5E5)] text-[10px] uppercase font-semibold text-[var(--ui-text-sub,#444444)]">
              <tr>
                <th className="p-3">Agent & Persona</th>
                <th className="p-3">Department</th>
                <th className="p-3">Synthesizer</th>
                <th className="p-3">Assigned DID</th>
                <th className="p-3">Status</th>
                <th className="p-3">Calls</th>
                <th className="p-3">Success %</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ui-border,#E5E5E5)]">
              {filteredAgents.map((agent) => (
                <tr key={agent.id} className="hover:bg-[var(--ui-surface-sub,#F3F3F3)]/60">
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={agent.avatarUrl}
                        alt={agent.name}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div>
                        <Link
                          href={`/voice/agents/${agent.id}`}
                          className="font-semibold hover:text-[var(--ui-accent,#0B5FD3)]"
                        >
                          {agent.name}
                        </Link>
                        <div className="text-[10px] text-[var(--ui-text-faint,#6B6B6B)]">{agent.personaTitle}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 font-medium">{agent.department || "Enterprise"}</td>
                  <td className="p-3 font-semibold">{agent.provider}</td>
                  <td className="p-3 font-mono">{agent.phone}</td>
                  <td className="p-3">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase ${
                        agent.status === "active"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {agent.status}
                    </span>
                  </td>
                  <td className="p-3 font-mono">{agent.callsHandled?.toLocaleString() || "0"}</td>
                  <td className="p-3 font-bold text-emerald-600">
                   {typeof agent.successRate === "number" ? `${agent.successRate}%` : "N/A"}
                 </td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => togglePlayAudio(agent)}
                        className={`h-7 px-2 text-[11px] rounded border border-[var(--ui-border,#E5E5E5)] ${
                          playingVoiceId === agent.id ? "bg-amber-600 text-white" : ""
                        }`}
                      >
                        {playingVoiceId === agent.id ? (
                          <Square className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3 fill-current" />
                        )}
                      </button>
                      <Link
                        href={`/voice/agents/${agent.id}`}
                        className="h-7 px-2.5 text-xs font-medium rounded bg-[var(--ui-accent,#0B5FD3)] text-white inline-flex items-center"
                      >
                        Configure
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              </tbody>
          </table>
        </div>
      )}

      {/* In-App Delete Confirmation Modal */}
      {agentPendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-agent-modal-title"
          onClick={() => {
            if (actionInProgressId !== agentPendingDelete.id) {
              setAgentPendingDelete(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-lg bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] dark:border-slate-700 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--ui-border,#E5E5E5)] dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                </div>
                <div>
                  <h3
                    id="delete-agent-modal-title"
                    className="text-sm font-semibold text-[var(--ui-text-main,#161616)] dark:text-white"
                  >
                    Delete AI Agent
                  </h3>
                  <p className="text-[11px] text-[var(--ui-text-faint,#6B6B6B)] dark:text-slate-400">
                    Permanent action — cannot be undone
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={actionInProgressId === agentPendingDelete.id}
                onClick={() => setAgentPendingDelete(null)}
                className="p-1 rounded text-[var(--ui-text-faint,#6B6B6B)] hover:bg-[var(--ui-surface-sub,#F3F3F3)] dark:hover:bg-slate-800 disabled:opacity-50"
                aria-label="Close confirmation dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-3 text-xs text-[var(--ui-text-sub,#444444)] dark:text-slate-300">
              <p>
                Are you sure you want to permanently delete{" "}
                <span className="font-semibold text-[var(--ui-text-main,#161616)] dark:text-white">
                  &ldquo;{agentPendingDelete.name}&rdquo;
                </span>
                ?
              </p>
              <div className="p-2.5 rounded bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  This removes the agent configuration, bound prompts, and voice routing settings from the database.
                </span>
              </div>
            </div>

            <div className="px-5 py-3 bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#0A1426] border-t border-[var(--ui-border,#E5E5E5)] dark:border-slate-700 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={actionInProgressId === agentPendingDelete.id}
                onClick={() => setAgentPendingDelete(null)}
                className="h-8 px-3 rounded border border-[var(--ui-border,#E5E5E5)] dark:border-slate-700 bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] text-xs font-medium text-[var(--ui-text-main,#161616)] dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionInProgressId === agentPendingDelete.id}
                onClick={confirmDeleteAgent}
                className="h-8 px-3.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {actionInProgressId === agentPendingDelete.id ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Agent</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
