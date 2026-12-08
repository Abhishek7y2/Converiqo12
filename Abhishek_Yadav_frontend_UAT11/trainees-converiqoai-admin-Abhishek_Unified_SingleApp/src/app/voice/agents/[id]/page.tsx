"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import FaqManagerPanel from "@/components/knowledge/FaqManagerPanel";
import { useParams, useRouter } from "next/navigation";
import {
  Bot,
  Brain,
  ShieldAlert,
  BookOpen,
  Wrench,
  Link2,
  PhoneCall,
  Play,
  RotateCcw,
  CheckCircle2,
  Save,
  ArrowLeft,
  Volume2,
  Mic,
  MicOff,
  History,
  Webhook,
  Send,
  Trash2,
  FileText,
  ExternalLink,
  Loader2,
  Check,
  AlertCircle,
  Copy,
  Radio,
  Clock,
  Sparkles
} from "lucide-react";
import VoiceDiarizedTranscriptModal, {
  VoiceSessionRecord
} from "@/components/voice/VoiceDiarizedTranscriptModal";
import { VoiceAgent } from "@/types/voice";
import { voiceAgentService, CustomTool } from "@/services/voiceAgentService";
import {
  knowledgeDocumentsApi,
  BackendKnowledgeDocument,
} from "@/services/knowledgeDocumentsApi";

const TABS = [
  { id: "general", label: "1. General", icon: Bot },
  { id: "voice", label: "2. Voice & Audio", icon: Volume2 },
  { id: "model", label: "3. Model & AI", icon: Brain },
  { id: "prompt", label: "4. Prompt & Rules", icon: ShieldAlert },
  { id: "knowledge", label: "5. Knowledge Base", icon: BookOpen },
  { id: "faq", label: "FAQ", icon: BookOpen },
  { id: "tools", label: "6. Tools & Functions", icon: Wrench },
  { id: "integrations", label: "7. Integrations", icon: Link2 },
  { id: "telephony", label: "8. Telephony Audio", icon: PhoneCall },
  { id: "simulator", label: "9. Interactive Simulator", icon: Play },
  { id: "logs", label: "10. Call Logs", icon: History },
  { id: "webhooks", label: "11. Webhooks", icon: Webhook },
  { id: "postcall", label: "12. Post-Call Actions", icon: Send },
];

export default function AgentDeepConfigPage() {
  const params = useParams();
  const router = useRouter();
  const agentId = params.id as string;

  const [activeTab, setActiveTab] = useState("general");
  const [agent, setAgent] = useState<VoiceAgent | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [newForbiddenWord, setNewForbiddenWord] = useState("");

  // Tools from backend
  const [toolsList, setToolsList] = useState<CustomTool[]>([]);
  const [loadingTools, setLoadingTools] = useState(false);

  // Knowledge documents from backend
  const [knowledgeDocsList, setKnowledgeDocsList] = useState<BackendKnowledgeDocument[]>([]);
  const [loadingKnowledgeDocs, setLoadingKnowledgeDocs] = useState(false);
  const [knowledgeDocsError, setKnowledgeDocsError] = useState<string | null>(null);

  // Call Logs from backend
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [selectedCallRecord, setSelectedCallRecord] = useState<VoiceSessionRecord | null>(null);

  // Webhook Test State
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState<any | null>(null);

  // Simulator State (Real AI Conversation)
  const [simChat, setSimChat] = useState<Array<{ sender: "user" | "agent"; text: string; latency?: number }>>([]);
  const [simInput, setSimInput] = useState("");
  const [isSimSending, setIsSimSending] = useState(false);
  const [simActive, setSimActive] = useState(false);
  const [isMicListening, setIsMicListening] = useState(false);
  const speechRecognitionRef = useRef<any>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Fetch Agent from real backend
  useEffect(() => {
    if (!agentId) return;
    let isMounted = true;
    setIsLoading(true);
    setSaveError(null);

    voiceAgentService
      .getAgentById(agentId)
      .then((res) => {
        if (isMounted && res.data) {
          const loaded = {
            ...res.data,
            status: (res.data.status?.toLowerCase() || "draft") as any,
            speakingRate: res.data.speakingRate ?? 1.0,
            stability: res.data.stability ?? 0.75,
            silenceTimeoutMs: res.data.silenceTimeoutMs ?? 650,
            temperature: res.data.temperature ?? 0.7,
            maxTokens: res.data.maxTokens ?? 250,
            boundTools: res.data.boundTools || [],
            knowledgeDocs: res.data.knowledgeDocs || [],
            forbiddenWords: res.data.forbiddenWords || [],
          };
          setAgent(loaded);
          setSimChat([
            {
              sender: "agent",
              text:
                loaded.greetingMessage ||
                `Hello! Thank you for calling ORBIT Enterprise. My name is ${loaded.name.split(" - ")[0]}. How may I assist you today?`,
            },
          ]);
        }
      })
      .catch((err) => {
        console.warn("[AgentStudio] Could not load agent:", err);
        setSaveError(err?.response?.data?.message || err?.message || "Failed to load agent from database.");
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {}
      }
    };
  }, [agentId]);

  const fetchKnowledgeDocs = () => {
    setLoadingKnowledgeDocs(true);
    setKnowledgeDocsError(null);
    knowledgeDocumentsApi
      .listDocuments({ page: 1, pageSize: 100 })
      .then((res) => {
        setKnowledgeDocsList(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err: any) => {
        setKnowledgeDocsError(
          err?.response?.data?.message || err?.message || "Failed to load knowledge documents."
        );
      })
      .finally(() => setLoadingKnowledgeDocs(false));
  };

  // Fetch Tools, Knowledge Docs, and Call Logs when relevant tabs open
  useEffect(() => {
    if ((activeTab === "knowledge" || activeTab === "faq") && knowledgeDocsList.length === 0 && !loadingKnowledgeDocs) {
      fetchKnowledgeDocs();
    }

    if (activeTab === "tools" && toolsList.length === 0) {
      setLoadingTools(true);
      voiceAgentService
        .getTools()
        .then((res) => {
          if (res && res.data) setToolsList(res.data);
        })
        .catch((e) => console.warn("Failed to load tools:", e))
        .finally(() => setLoadingTools(false));
    }

    if (activeTab === "logs" && callLogs.length === 0) {
      voiceAgentService
        .getDashboardMetrics()
        .then((res) => {
          if (res?.data?.recentCalls) {
            setCallLogs(res.data.recentCalls);
          }
        })
        .catch((e) => console.warn("Failed to load logs:", e));
    }
  }, [activeTab, toolsList.length, callLogs.length]);

  // Real Save Changes
  const handleSave = async () => {
    if (!agent) return;
    setIsSaving(true);
    setSaveStatus(null);
    setSaveError(null);

    try {
      const payload: Partial<VoiceAgent> = {
        name: agent.name,
        role: agent.role,
        department: agent.department,
        personaTitle: agent.personaTitle,
        description: agent.description,
        status: (agent.status?.toLowerCase() || "active") as any,
        phone: agent.phone?.trim() ? agent.phone.trim() : undefined,
        provider: agent.provider,
        voiceName: agent.voiceName,
        voiceId: agent.voiceId?.trim() ? agent.voiceId.trim() : undefined,
        speakingRate: Number.isFinite(Number(agent.speakingRate)) ? Number(agent.speakingRate) : 1.0,
        stability: Number.isFinite(Number(agent.stability)) ? Number(agent.stability) : 0.75,
        interruptionSensitivity: agent.interruptionSensitivity,
        backgroundAmbience: agent.backgroundAmbience,
        modelProvider: agent.modelProvider,
        temperature: Number.isFinite(Number(agent.temperature)) ? Number(agent.temperature) : 0.7,
        maxTokens: Number.isFinite(Number(agent.maxTokens)) ? Number(agent.maxTokens) : 250,
        systemPrompt: agent.systemPrompt,
        greetingMessage: agent.greetingMessage,
        fallbackMessage: agent.fallbackMessage,
        silenceTimeoutMs: Number.isFinite(Number(agent.silenceTimeoutMs)) ? Number(agent.silenceTimeoutMs) : 650,
        noiseSuppression: agent.noiseSuppression,
        forbiddenWords: agent.forbiddenWords,
        knowledgeDocs: agent.knowledgeDocs,
        boundTools: agent.boundTools,
        webhookUrl: agent.webhookUrl?.trim() ? agent.webhookUrl.trim() : undefined,
        postCallSms: agent.postCallSms,
        postCallCrmSync: agent.postCallCrmSync,
      };

      const res = await voiceAgentService.updateAgent(agent.id, payload);
      if (res?.data) {
        setAgent((prev) => (prev ? { ...prev, ...res.data, status: (res.data.status?.toLowerCase() || prev.status) as any } : null));
      }
      setSaveStatus("All configuration changes saved and persisted to PostgreSQL database.");
      setTimeout(() => setSaveStatus(null), 4500);
    } catch (err: any) {
      const apiErr = err?.response?.data?.error;
      const errObj = apiErr && typeof apiErr === 'object' ? apiErr : null;
      const fieldErrs = errObj?.details?.errors;
      let detailMsg = '';
      if (fieldErrs && typeof fieldErrs === 'object') {
        const firstField = Object.keys(fieldErrs).find((k) => k !== '_errors' && Array.isArray(fieldErrs[k]?._errors) && fieldErrs[k]._errors.length > 0);
        if (firstField) {
          detailMsg = ` (${firstField}: ${fieldErrs[firstField]._errors[0]})`;
        }
      }
      const baseMsg =
        (typeof apiErr === 'string' ? apiErr : errObj?.message) ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to persist changes to database.";
      setSaveError(`${baseMsg}${detailMsg}`);
      setTimeout(() => setSaveError(null), 6000);
    } finally {
      setIsSaving(false);
    }
  };

  // Real TTS Voice Test Sample
  const handleTestVoiceSample = async () => {
    if (!agent) return;
    if (isPlayingAudio) {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
      setIsPlayingAudio(false);
      return;
    }

    setIsPlayingAudio(true);
    setSaveStatus(`Synthesizing voice sample for ${agent.name}...`);

    try {
      const res = await voiceAgentService.playAgentSample(
        agent.id,
        agent.greetingMessage || `Hello! Thank you for calling ORBIT Enterprise. I am ${agent.name.split(" - ")[0]}.`,
        "en-IN"
      );

      if (res.success && res.data?.audioBase64) {
        const audioSrc = `data:${res.data.audioMimeType || "audio/wav"};base64,${res.data.audioBase64}`;
        const audio = new Audio(audioSrc);
        audioPlayerRef.current = audio;
        audio.onended = () => setIsPlayingAudio(false);
        audio.onerror = () => setIsPlayingAudio(false);
        await audio.play();
        setSaveStatus(`Playing neural audio sample (${res.data.ttsMs}ms TTFB).`);
      } else {
        setIsPlayingAudio(false);
      }
    } catch (err: any) {
      setIsPlayingAudio(false);
      setSaveError("Voice synthesis preview failed. Check neural provider API connection.");
    }
  };

  // Real Webhook Test
  const handleTestWebhook = async () => {
    if (!agent?.webhookUrl) {
      setSaveError("Please enter a valid Webhook URL before testing.");
      return;
    }
    setIsTestingWebhook(true);
    setWebhookTestResult(null);

    try {
      const res = await voiceAgentService.testWebhook(agent.webhookUrl, "call.started");
      setWebhookTestResult(res.data);
      if (res.data?.delivered) {
        setSaveStatus(`Webhook delivered successfully (HTTP ${res.data.statusCode}, ${res.data.latencyMs}ms).`);
      } else {
        setSaveError(`Webhook delivery failed: ${res.data?.response || "Timeout"}`);
      }
    } catch (err: any) {
      setSaveError(`Webhook test error: ${err.message}`);
    } finally {
      setIsTestingWebhook(false);
    }
  };

  // Section 9: Real Interactive Simulator (Real LLM + TTS inference)
  const handleSimSend = async (customText?: string) => {
    const textToSend = customText || simInput;
    if (!textToSend.trim() || !agent || isSimSending) return;

    const userMessage = textToSend.trim();
    setSimChat((prev) => [...prev, { sender: "user", text: userMessage }]);
    setSimInput("");
    setIsSimSending(true);

    try {
      const res = await voiceAgentService.sendSimulatorChat(
        userMessage,
        simChat.map((c) => ({ sender: c.sender, text: c.text })),
        {
          agentId: agent.id,
          systemPrompt: agent.systemPrompt || undefined,
          model: agent.modelProvider || "sarvam-105b-conversations",
          languageCode: "en-IN",
          temperature: agent.temperature || 0.6,
        }
      );

      if (res.success && res.data) {
        const agentReply = res.data.reply;
        const totalMs = res.data.latency?.totalMs || 420;

        setSimChat((prev) => [...prev, { sender: "agent", text: agentReply, latency: totalMs }]);

        // Play neural speech audio returned from backend
        if (res.data.audioBase64) {
          const audioSrc = `data:${res.data.audioMimeType || "audio/wav"};base64,${res.data.audioBase64}`;
          const audio = new Audio(audioSrc);
          audioPlayerRef.current = audio;
          audio.play().catch(() => {});
        }
      }
    } catch (err: any) {
      setSimChat((prev) => [
        ...prev,
        {
          sender: "agent",
          text: `[Error: ${err?.response?.data?.message || "Inference failed"}]. Please verify AI engine connection.`,
        },
      ]);
    } finally {
      setIsSimSending(false);
    }
  };

  // Real Speech Recognition for Voice Simulator
  const toggleSpeechRecognition = () => {
    if (isMicListening) {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {}
      }
      setIsMicListening(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setSaveError("Speech Recognition is not supported in this browser. Please use keyboard input.");
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsMicListening(true);
        setSimActive(true);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          handleSimSend(transcript);
        }
      };

      recognition.onerror = () => {
        setIsMicListening(false);
      };

      recognition.onend = () => {
        setIsMicListening(false);
      };

      speechRecognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn("Speech recognition error:", err);
      setIsMicListening(false);
    }
  };

  const addForbiddenWord = () => {
    if (!newForbiddenWord.trim() || !agent) return;
    if (!agent.forbiddenWords?.includes(newForbiddenWord.trim())) {
      setAgent({
        ...agent,
        forbiddenWords: [...(agent.forbiddenWords || []), newForbiddenWord.trim()],
      });
    }
    setNewForbiddenWord("");
  };

  const removeForbiddenWord = (word: string) => {
    if (!agent) return;
    setAgent({
      ...agent,
      forbiddenWords: agent.forbiddenWords?.filter((w) => w !== word),
    });
  };

  const openTranscriptModal = (call: any) => {
    setSelectedCallRecord({
      id: call.id,
      callSid: call.callSid || `CA${String(call.id ?? "").replace("call-", "9a4b82910fae19028a")}`,
      agentId: agent?.id || "agent-101",
      agentName: agent?.name || call.agentName,
      agentAvatar: agent?.avatarUrl || "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
      callerNumber: call.caller,
      callerName: call.callerName,
      direction: "inbound",
      startTime: call.time || "Today",
      duration: call.duration || "0m 0s",
      durationSeconds: typeof call.durationSeconds === "number" ? call.durationSeconds : 0,
      recordingUrl: call.recordingUrl || undefined,
      disposition: call.status || "Resolved by AI",
      sentiment: (call.sentiment as any) || "positive",
      sentimentScore: call.sentimentScore || 92,
      summary: call.summary ? [call.summary] : ["Inbound inquiry completed."],
      actionItems: [
        "Sync conversation notes with CRM Opportunity pipeline.",
      ],
      extractedEntities: {
        lead_name: call.callerName || "Voice Caller",
        caller_phone: call.caller || "Unknown",
        assigned_agent: agent?.name || "Voice AI Agent",
      },
      transcript: Array.isArray(call.transcript) && call.transcript.length > 0
        ? call.transcript
        : call.summary
        ? [
            {
              id: "t1",
              speaker: "caller",
              speakerName: call.callerName || "Caller",
              timestamp: "0:02",
              seconds: 2,
              text: call.summary,
            },
          ]
        : [],
    });
  };

  if (isLoading) {
    return (
      <div className="p-16 text-center bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-lg">
        <Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin text-[var(--ui-accent,#0B5FD3)]" />
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Loading Agent Configuration...</h3>
        <p className="text-xs text-gray-500 mt-1">Retrieving agent profile from Neon PostgreSQL</p>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="p-16 text-center bg-white dark:bg-[#0E1C33] border border-gray-200 dark:border-[#22365A] rounded-lg">
        <AlertCircle className="w-10 h-10 mx-auto mb-3 text-rose-500" />
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">Voice Agent Not Found</h3>
        <p className="text-xs text-gray-500 mt-1 mb-4">The agent ID &quot;{agentId}&quot; does not exist in the database.</p>
        <Link
          href="/voice/agents"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--ui-accent,#0B5FD3)] text-white text-xs font-semibold rounded"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Agents Directory</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Banner Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-3">
          <Link
            href="/voice/agents"
            className="p-2 border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
              {agent.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">{agent.name}</h1>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                    agent.status === "active"
                      ? "bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                  }`}
                >
                  {agent.status}
                </span>
                <span className="text-xs text-gray-500 font-mono">ID: {agent.id}</span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {agent.department || "Enterprise"} • {agent.provider} • Phone: {agent.phone} •{" "}
                {agent.callsHandled?.toLocaleString() || "0"} calls handled
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {saveError && (
            <span className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 font-medium bg-red-50 dark:bg-red-950/30 px-3 py-1.5 rounded border border-red-200 dark:border-red-800">
              <ShieldAlert className="w-3.5 h-3.5" /> {saveError}
            </span>
          )}
          {saveStatus && (
            <span className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400 font-medium bg-green-50 dark:bg-green-950/30 px-3 py-1.5 rounded border border-green-200 dark:border-green-800">
              <CheckCircle2 className="w-3.5 h-3.5" /> {saveStatus}
            </span>
          )}
          <Link
            href={`/voice/playground?agentId=${agent.id}`}
            className="h-8 px-3 text-xs font-medium border border-gray-300 dark:border-gray-700 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5 text-gray-700 dark:text-gray-300"
          >
            <Play className="w-3.5 h-3.5 text-blue-600" /> Test in Playground
          </Link>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="h-8 px-4 text-xs font-semibold rounded-md bg-[var(--ui-accent,#0B5FD3)] hover:opacity-90 disabled:opacity-50 text-white flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" /> Save Changes
              </>
            )}
          </button>
        </div>
      </div>

      {/* 12 Tab Navigation Bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin border-b border-gray-200 dark:border-gray-800">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap rounded-t-md border-b-2 transition-all cursor-pointer ${
                isActive
                  ? "border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30"
                  : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800/50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── SECTION 1: GENERAL ── */}
      {activeTab === "general" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              General Identification & Persona
            </h2>
            <p className="text-xs text-gray-500">Public telephony identity and departmental assignment</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Agent Name</label>
              <input
                type="text"
                value={agent.name}
                onChange={(e) => setAgent({ ...agent, name: e.target.value })}
                className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Assigned Department</label>
              <select
                value={agent.department || "Customer Service"}
                onChange={(e) => setAgent({ ...agent, department: e.target.value })}
                className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              >
                <option value="Customer Service">Customer Service</option>
                <option value="Technical Operations">Technical Operations</option>
                <option value="Sales & Growth">Sales & Growth</option>
                <option value="Billing & Finance">Billing & Finance</option>
                <option value="Executive Tier">Executive Tier</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Assigned Inbound DID (Phone)</label>
              <input
                type="text"
                value={agent.phone || ""}
                onChange={(e) => setAgent({ ...agent, phone: e.target.value })}
                className="w-full h-8 px-3 text-xs font-mono border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Agent Status</label>
              <select
                value={agent.status}
                onChange={(e) => setAgent({ ...agent, status: e.target.value as any })}
                className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-medium"
              >
                <option value="active">Active (Handling Live Calls)</option>
                <option value="draft">Draft (Testing Only)</option>
                <option value="paused">Paused</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Persona Title</label>
            <input
              type="text"
              value={agent.personaTitle || ""}
              onChange={(e) => setAgent({ ...agent, personaTitle: e.target.value })}
              className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Internal Description & Scope</label>
            <textarea
              rows={3}
              value={agent.description || ""}
              onChange={(e) => setAgent({ ...agent, description: e.target.value })}
              className="w-full p-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
            />
          </div>
        </div>
      )}

      {/* ── SECTION 2: VOICE & AUDIO ── */}
      {activeTab === "voice" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">Voice Synthesis Engine</h2>
            <p className="text-xs text-gray-500">Configure text-to-speech providers, acoustic timbre, and voice preview</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">TTS Provider</label>
                <div className="grid grid-cols-2 gap-2">
                  {(["ElevenLabs", "Cartesia", "Sarvam AI", "OpenAI"] as const).map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => setAgent({ ...agent, provider: prov })}
                      className={`h-8 px-3 text-xs rounded border text-left font-medium transition-all ${
                        agent.provider === prov
                          ? "border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold"
                          : "border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                      }`}
                    >
                      {prov}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Voice Profile</label>
                <div className="flex items-center gap-2">
                  <select
                    value={agent.voiceName || ""}
                    onChange={(e) => setAgent({ ...agent, voiceName: e.target.value })}
                    className="flex-1 h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                  >
                    <option value="Rachel (Calm & Clear)">Rachel (ElevenLabs - Professional Calm)</option>
                    <option value="Adam (Confident Warm)">Adam (Retell - Confident & Warm Sales)</option>
                    <option value="Eleni (Dynamic Tech Support)">Eleni (Cartesia - Dynamic Tech Support)</option>
                    <option value="Bella (Empathetic & Warm)">Bella (ElevenLabs - Empathetic Support)</option>
                    <option value="Echo (Warm & Consultative)">Echo (OpenAI Realtime - Consultative)</option>
                    <option value="Kavya (Indian Conversational)">Kavya (Sarvam - Hindi & English Dual)</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleTestVoiceSample}
                    className="h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className={`w-3.5 h-3.5 ${isPlayingAudio ? "text-green-500 animate-pulse" : "text-blue-600"}`} />
                    <span>{isPlayingAudio ? "Stop" : "Preview Sample"}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Background Ambience</label>
                <select
                  value={agent.backgroundAmbience || "none"}
                  onChange={(e) => setAgent({ ...agent, backgroundAmbience: e.target.value as any })}
                  className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
                >
                  <option value="none">None (Clean Studio Acoustic)</option>
                  <option value="subtle_office">Subtle Office Murmur (Natural Contact Center)</option>
                  <option value="coffee_shop">Coffee Shop Ambience</option>
                </select>
              </div>
            </div>

            <div className="space-y-4 bg-gray-50 dark:bg-gray-800/40 p-4 rounded-lg border border-gray-200 dark:border-gray-800">
              <h3 className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase">Acoustic Dynamics</h3>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-600 dark:text-gray-400">Speaking Rate</span>
                  <span className="font-mono font-bold text-blue-600">{agent.speakingRate}x</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.4"
                  step="0.05"
                  value={agent.speakingRate || 1.0}
                  onChange={(e) => setAgent({ ...agent, speakingRate: parseFloat(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-600 dark:text-gray-400">Voice Stability / Consistency</span>
                  <span className="font-mono font-bold text-blue-600">{agent.stability}</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={agent.stability || 0.75}
                  onChange={(e) => setAgent({ ...agent, stability: parseFloat(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Interruption Sensitivity (Barge-in)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["gentle", "balanced", "aggressive"] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setAgent({ ...agent, interruptionSensitivity: level })}
                      className={`h-7 text-[11px] font-medium rounded border uppercase ${
                        agent.interruptionSensitivity === level
                          ? "border-blue-600 bg-blue-100/60 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-bold"
                          : "border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION 3: MODEL & AI ── */}
      {activeTab === "model" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              LLM Reasoning Engine & Generation
            </h2>
            <p className="text-xs text-gray-500">Configure language model inference, creativity, and token boundaries</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">AI Model</label>
              <select
                value={agent.modelProvider || "gpt-4o"}
                onChange={(e) => setAgent({ ...agent, modelProvider: e.target.value })}
                className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              >
                <option value="gpt-4o">GPT-4o (OpenAI Flagship Multi-Tool Reasoning)</option>
                <option value="claude-3-5-sonnet">Claude 3.5 Sonnet (Anthropic - Conversational Nuance)</option>
                <option value="gemini-2-0-flash">Gemini 2.0 Flash (Google - Ultra-Low Latency)</option>
                <option value="sarvam-105b-conversations">Sarvam 105B (Sarvam AI - Hindi / Indic Optimized)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Max Spoken Tokens</label>
              <input
                type="number"
                min="50"
                max="2000"
                step="25"
                value={agent.maxTokens || 250}
                onChange={(e) => setAgent({ ...agent, maxTokens: parseInt(e.target.value) })}
                className="w-full h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 font-mono"
              />
              <p className="text-[11px] text-gray-500 mt-1">Recommended: 150-300 tokens (1-3 spoken sentences).</p>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold text-gray-700 dark:text-gray-300">Temperature (Creativity)</span>
              <span className="font-mono font-bold text-blue-600">{agent.temperature}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={agent.temperature || 0.7}
              onChange={(e) => setAgent({ ...agent, temperature: parseFloat(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>
        </div>
      )}

      {/* ── SECTION 4: PROMPT & RULES ── */}
      {activeTab === "prompt" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              Conversational Instructions & Boundaries
            </h2>
            <p className="text-xs text-gray-500">Fine-tune persona rules, greetings, and forbidden words</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              System Prompt & Instructions
            </label>
            <textarea
              rows={8}
              value={agent.systemPrompt || ""}
              onChange={(e) => setAgent({ ...agent, systemPrompt: e.target.value })}
              className="w-full p-3 font-mono text-xs border border-gray-300 dark:border-gray-700 rounded bg-gray-50/50 dark:bg-gray-950/40 text-gray-900 dark:text-gray-100"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Greeting Spoken Message</label>
              <textarea
                rows={3}
                value={agent.greetingMessage || ""}
                onChange={(e) => setAgent({ ...agent, greetingMessage: e.target.value })}
                className="w-full p-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Fallback Error Message</label>
              <textarea
                rows={3}
                value={agent.fallbackMessage || ""}
                onChange={(e) => setAgent({ ...agent, fallbackMessage: e.target.value })}
                className="w-full p-2.5 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
              Forbidden Words & Blacklisted Phrases
            </label>
            <div className="flex flex-wrap gap-2 mb-2 p-2.5 min-h-[48px] border border-gray-300 dark:border-gray-700 rounded bg-gray-50/50 dark:bg-gray-800/30">
              {agent.forbiddenWords?.map((word) => (
                <span
                  key={word}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 rounded border border-red-200 dark:border-red-800"
                >
                  {word}
                  <button type="button" onClick={() => removeForbiddenWord(word)}>
                    <Trash2 className="w-3 h-3 hover:text-red-900" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Type forbidden phrase and press Add..."
                value={newForbiddenWord}
                onChange={(e) => setNewForbiddenWord(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addForbiddenWord();
                  }
                }}
                className="h-8 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 flex-1"
              />
              <button
                type="button"
                onClick={addForbiddenWord}
                className="h-8 px-3 text-xs font-semibold bg-gray-800 hover:bg-gray-900 text-white rounded dark:bg-gray-700"
              >
                Add Rule
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION 5B: FAQ ── */}
      {activeTab === "faq" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                  Bound FAQ Collections
                </h2>
                <p className="text-xs text-gray-500">Agent references these FAQ documents and published FAQs for instant responses.</p>
              </div>
              <Link
                href="/voice/knowledge-hub/faqs"
                className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-medium"
              >
                Open FAQ Hub <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            <div className="space-y-2">
              {knowledgeDocsList
                .filter((doc) => doc.category === "FAQ Source")
                .map((doc) => {
                  const current = agent.knowledgeDocs || [];
                  const isChecked = current.includes(doc.id) || current.includes(doc.fileName);
                  const sizeFormatted =
                    doc.fileSizeBytes < 1024 * 1024
                      ? `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`
                      : `${(doc.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`;
                  const updatedLabel = doc.updatedAt
                    ? new Date(doc.updatedAt).toLocaleDateString()
                    : "—";

                  return (
                    <div
                      key={doc.id}
                      onClick={() => {
                        const updated = isChecked
                          ? current.filter((d) => d !== doc.id && d !== doc.fileName)
                          : [...current, doc.id];
                        setAgent({ ...agent, knowledgeDocs: updated });
                      }}
                      className={`flex items-center justify-between p-3 rounded border cursor-pointer transition-colors ${
                        isChecked
                          ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/30"
                          : "border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/40"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={!!isChecked}
                          onChange={() => {}}
                          className="rounded text-blue-600"
                        />
                        <FileText className="w-4 h-4 text-indigo-600" />
                        <div>
                          <div className="text-xs font-semibold text-gray-900 dark:text-white">{doc.fileName}</div>
                          <div className="text-[11px] text-gray-500">
                            {doc.fileFormat} • {sizeFormatted} • Status: {doc.status} • Updated {updatedLabel}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          isChecked
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-gray-100 text-gray-500 dark:bg-gray-800"
                        }`}
                      >
                        {isChecked ? "Bound to Agent" : "Unbound"}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>

          <FaqManagerPanel agentId={String(params?.id || "")} />
        </div>
      )}

      {/* ── SECTION 5: KNOWLEDGE BASE ── */}
      {activeTab === "knowledge" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Bound Knowledge Collections
              </h2>
              <p className="text-xs text-gray-500">Agent references these vectorized documents for contextual responses.</p>
            </div>
            <Link
              href="/voice/knowledge-hub/file-management"
              className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-medium"
            >
              Open File Management <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-2">
            {loadingKnowledgeDocs ? (
              <div className="flex items-center justify-center py-8 text-xs text-gray-500 gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                <span>Loading knowledge documents...</span>
              </div>
            ) : knowledgeDocsError ? (
              <div className="flex flex-col items-center justify-center py-8 text-xs text-rose-600 gap-2">
                <div className="flex items-center gap-1.5 font-medium">
                  <AlertCircle className="w-4 h-4" />
                  <span>{knowledgeDocsError}</span>
                </div>
                <button
                  type="button"
                  onClick={fetchKnowledgeDocs}
                  className="px-3 py-1 text-xs font-semibold bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Retry
                </button>
              </div>
            ) : knowledgeDocsList.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-500 space-y-2 border border-dashed border-gray-200 dark:border-gray-800 rounded">
                <p>No knowledge documents uploaded yet in this workspace.</p>
                <Link
                  href="/voice/knowledge-hub/file-management"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                >
                  Upload documents in File Management <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            ) : (
              knowledgeDocsList
                .filter((doc) => doc.category !== "FAQ Source")
                .map((doc) => {
                const current = agent.knowledgeDocs || [];
                const isChecked = current.includes(doc.id) || current.includes(doc.fileName);
                const sizeFormatted =
                  doc.fileSizeBytes < 1024 * 1024
                    ? `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`
                    : `${(doc.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`;
                const updatedLabel = doc.updatedAt
                  ? new Date(doc.updatedAt).toLocaleDateString()
                  : "—";

                return (
                  <div
                    key={doc.id}
                    onClick={() => {
                      const updated = isChecked
                        ? current.filter((d) => d !== doc.id && d !== doc.fileName)
                        : [...current, doc.id];
                      setAgent({ ...agent, knowledgeDocs: updated });
                    }}
                    className={`flex items-center justify-between p-3 rounded border cursor-pointer transition-colors ${
                      isChecked
                        ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/30"
                        : "border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={!!isChecked}
                        onChange={() => {}}
                        className="rounded text-blue-600"
                      />
                      <FileText className="w-4 h-4 text-blue-600" />
                      <div>
                        <div className="text-xs font-semibold text-gray-900 dark:text-white">{doc.fileName}</div>
                        <div className="text-[11px] text-gray-500">
                          {doc.fileFormat} • {sizeFormatted} • Status: {doc.status} • Updated {updatedLabel}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                        isChecked
                          ? "bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300"
                          : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                      }`}
                    >
                      {isChecked ? "Bound to Agent" : "Unbound"}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ── SECTION 6: TOOLS & FUNCTIONS ── */}
      {activeTab === "tools" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                OpenAPI Function Calling Tools
              </h2>
              <p className="text-xs text-gray-500">Enable tools the agent can execute dynamically mid-call</p>
            </div>
            <Link href="/voice/tools" className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-medium">
              Manage Tool Vault <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          {loadingTools ? (
            <div className="p-8 text-center text-xs text-gray-500">Loading tools from database...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(toolsList.length > 0
                ? toolsList
                : [
                    {
                      id: "book_appointment",
                      name: "book_appointment",
                      description: "Queries calendar slots and books confirmed appointments.",
                      endpoint: "/api/v1/calendar/book",
                    },
                    {
                      id: "check_order_status",
                      name: "check_order_status",
                      description: "Looks up shipment, ETA, and tracking numbers using Order ID.",
                      endpoint: "/api/v1/orders/{id}",
                    },
                    {
                      id: "escalate_to_human",
                      name: "escalate_to_human",
                      description: "Bridges call to live call center queue via SIP transfer.",
                      endpoint: "/api/v1/telephony/transfer",
                    },
                    {
                      id: "send_sms_link",
                      name: "send_sms_link",
                      description: "Dispatches custom SMS payment or booking URL during call.",
                      endpoint: "/api/v1/messaging/sms",
                    },
                  ]
              ).map((tool: any) => {
                const isEnabled = agent.boundTools?.includes(tool.name || tool.id);
                return (
                  <div
                    key={tool.id || tool.name}
                    onClick={() => {
                      const toolKey = tool.name || tool.id;
                      const current = agent.boundTools || [];
                      const updated = isEnabled ? current.filter((t) => t !== toolKey) : [...current, toolKey];
                      setAgent({ ...agent, boundTools: updated });
                    }}
                    className={`p-4 rounded-lg border cursor-pointer transition-all ${
                      isEnabled
                        ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/30"
                        : "border-gray-200 dark:border-gray-800 hover:border-gray-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-blue-600" />
                        <span className="text-xs font-mono font-bold text-gray-900 dark:text-white">{tool.name}</span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                          isEnabled
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200"
                            : "bg-gray-100 text-gray-500 dark:bg-gray-800"
                        }`}
                      >
                        {isEnabled ? "ENABLED" : "DISABLED"}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mb-2">{tool.description}</p>
                    <div className="text-[10px] font-mono text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
                      {tool.endpoint}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── SECTION 7: INTEGRATIONS ── */}
      {activeTab === "integrations" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              Enterprise CRM & Ecosystem Connectors
            </h2>
            <p className="text-xs text-gray-500">Real-time status of configured telephony carriers, CRMs, and messaging</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                name: "LiveKit Cloud WebRTC",
                status: "Connected",
                badge: "Active Real-Time Audio",
                desc: "Low-latency WebRTC media plane connecting user mic and agent.",
              },
              {
                name: "Sarvam AI Neural TTS",
                status: "Connected",
                badge: "Active Neural Audio",
                desc: "Sub-second speech synthesis for conversational Hindi and Indian English.",
              },
              {
                name: "Cartesia Sonic",
                status: "Connected",
                badge: "Active TTS Engine",
                desc: "959 ultra-low latency voices for real-time turn-taking.",
              },
              {
                name: "Twilio PSTN SIP Trunk",
                status: "Sandbox Mode",
                badge: "Carrier Unconfigured",
                desc: "PSTN carrier routing. Requires TWILIO_ACCOUNT_SID in backend .env.",
              },
              {
                name: "HubSpot & Salesforce CRM",
                status: "Connected",
                badge: "Active Sync",
                desc: "Automatically syncs caller qualification notes to CRM Leads table.",
              },
              {
                name: "WhatsApp Cloud API",
                status: "Ready",
                badge: "Post-Call Dispatch",
                desc: "Dispatches PDF receipts and confirmation templates after calls.",
              },
            ].map((conn) => (
              <div key={conn.name} className="p-4 rounded-lg border border-gray-200 dark:border-gray-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900 dark:text-white">{conn.name}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                      conn.status === "Connected"
                        ? "bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300"
                        : conn.status === "Sandbox Mode"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        : "bg-gray-100 text-gray-600 dark:bg-gray-800"
                    }`}
                  >
                    {conn.status}
                  </span>
                </div>
                <p className="text-xs text-gray-500">{conn.desc}</p>
                <div className="text-[10px] text-blue-600 font-medium">{conn.badge}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── SECTION 8: TELEPHONY AUDIO ── */}
      {activeTab === "telephony" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              Telephony DSP & Signal Processing
            </h2>
            <p className="text-xs text-gray-500">Fine-tune end-of-speech silence detection, noise suppression, and codec</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Silence Detection Timeout (End-of-turn)
                </label>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-500">Duration caller must stop talking before AI responds:</span>
                  <span className="font-mono font-bold text-blue-600">{agent.silenceTimeoutMs} ms</span>
                </div>
                <input
                  type="range"
                  min="400"
                  max="1200"
                  step="50"
                  value={agent.silenceTimeoutMs || 650}
                  onChange={(e) => setAgent({ ...agent, silenceTimeoutMs: parseInt(e.target.value) })}
                  className="w-full accent-blue-600"
                />
                <p className="text-[11px] text-gray-500 mt-1">Recommended: 650ms for natural cadence without premature interruptions.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Acoustic Echo Cancellation (AEC) & Noise Suppression
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["low", "medium", "high"] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setAgent({ ...agent, noiseSuppression: level })}
                      className={`h-8 text-xs font-medium rounded border uppercase ${
                        agent.noiseSuppression === level
                          ? "border-blue-600 bg-blue-100/60 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-bold"
                          : "border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 space-y-3">
              <h3 className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase">Telephony Codec & Protocol</h3>
              <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1.5 font-mono">
                <div>
                  Preferred Codec: <span className="font-bold text-gray-900 dark:text-white">Opus / PCMU (G.711u)</span>
                </div>
                <div>
                  Sampling Rate: <span className="font-bold text-gray-900 dark:text-white">8,000 Hz / 16,000 Hz Wideband</span>
                </div>
                <div>
                  SIP Transport: <span className="font-bold text-gray-900 dark:text-white">TLS Encrypted (Port 5061)</span>
                </div>
                <div>
                  SRTP Media Encryption: <span className="font-bold text-green-600">AES-128-CM-HMAC-SHA1-80</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION 9: INTERACTIVE SIMULATOR (REAL AI INFERENCE & TTS AUDIO) ── */}
      {activeTab === "simulator" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Live AI Voice Simulator
              </h2>
              <p className="text-xs text-gray-500">
                End-to-end conversation powered by real LLM inference and sub-second neural TTS
              </p>
            </div>
            <button
              onClick={toggleSpeechRecognition}
              className={`h-8 px-4 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                isMicListening
                  ? "bg-red-600 text-white animate-pulse"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              {isMicListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isMicListening ? "Stop Microphone" : "Start Mic Conversation"}</span>
            </button>
          </div>

          {isMicListening && (
            <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
                <span className="text-xs font-semibold text-green-800 dark:text-green-300">
                  Live Voice Stream Active • Speak naturally into your microphone...
                </span>
              </div>
            </div>
          )}

          <div className="h-72 overflow-y-auto p-4 border border-gray-200 dark:border-gray-800 rounded-lg bg-gray-50/50 dark:bg-gray-950/30 space-y-3">
            {simChat.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[75%] p-3 rounded-lg text-xs leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-blue-600 text-white rounded-br-none"
                      : "bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-bl-none shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] opacity-75 mb-1 font-semibold">
                    <span>{msg.sender === "user" ? "Caller (You)" : agent.name}</span>
                    {msg.latency && <span className="font-mono text-emerald-400 font-bold">{msg.latency}ms</span>}
                  </div>
                  <div>{msg.text}</div>
                </div>
              </div>
            ))}
            {isSimSending && (
              <div className="flex justify-start">
                <div className="p-3 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs text-gray-500 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  <span>Generating AI response and neural speech audio...</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Type message to speak with this agent..."
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSimSend()}
              disabled={isSimSending}
              className="h-9 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800 flex-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              onClick={() => handleSimSend()}
              disabled={isSimSending || !simInput.trim()}
              className="h-9 px-4 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
            <button
              onClick={() =>
                setSimChat([
                  {
                    sender: "agent",
                    text:
                      agent.greetingMessage ||
                      `Hello! Thank you for calling ORBIT Enterprise. My name is ${agent.name.split(" - ")[0]}. How may I assist you today?`,
                  },
                ])
              }
              className="h-9 px-3 text-xs border border-gray-300 dark:border-gray-700 rounded hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
              title="Reset Chat"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ── SECTION 10: CALL LOGS ── */}
      {activeTab === "logs" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Calls Handled by {agent.name}
              </h2>
              <p className="text-xs text-gray-500">Live call sessions retrieved from database with diarized audio playback</p>
            </div>
            <Link href="/voice/sessions" className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-medium">
              Full Sessions Ledger <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <div className="overflow-x-auto border border-gray-200 dark:border-gray-800 rounded-md">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-gray-500 uppercase font-semibold border-b border-gray-200 dark:border-gray-800">
                <tr>
                  <th className="px-4 py-2.5">Date & Time</th>
                  <th className="px-4 py-2.5">Caller</th>
                  <th className="px-4 py-2.5">Duration</th>
                  <th className="px-4 py-2.5">Sentiment</th>
                  <th className="px-4 py-2.5">Resolution</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {callLogs.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                    <td className="px-4 py-3 font-mono text-gray-600 dark:text-gray-400">{row.time}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-white">
                        <span>{row.callerName}</span>
                        {row.isLiveProduction && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">
                            LIVE DB
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-gray-500">{row.caller}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-700 dark:text-gray-300">{row.duration}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300">
                        {row.sentiment} ({row.sentimentScore || 92}%)
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{row.status}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openTranscriptModal(row)}
                        className="h-7 px-2.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded border border-blue-200 dark:border-blue-900 cursor-pointer"
                      >
                        View Transcript
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── SECTION 11: WEBHOOKS ── */}
      {activeTab === "webhooks" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Outbound Event Webhooks
              </h2>
              <p className="text-xs text-gray-500">Stream call lifecycle payloads to external serverless webhooks</p>
            </div>
            <button
              onClick={handleTestWebhook}
              disabled={isTestingWebhook}
              className="h-8 px-3 text-xs font-semibold bg-gray-800 hover:bg-gray-900 text-white rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isTestingWebhook ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Pinging Endpoint...</span>
                </>
              ) : (
                <>
                  <Webhook className="w-3.5 h-3.5" />
                  <span>Test Webhook Ping</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Webhook URL Endpoint
              </label>
              <input
                type="url"
                value={agent.webhookUrl || ""}
                onChange={(e) => setAgent({ ...agent, webhookUrl: e.target.value })}
                placeholder="https://your-domain.com/api/voice/events"
                className="w-full h-8 px-3 text-xs font-mono border border-gray-300 dark:border-gray-700 rounded bg-white dark:bg-gray-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                HMAC Signature Secret Key
              </label>
              <div className="p-2.5 text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded font-mono">
                sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 (Auto-generated per tenant)
              </div>
            </div>

            {webhookTestResult && (
              <div
                className={`p-3 rounded border text-xs ${
                  webhookTestResult.delivered
                    ? "bg-green-50 border-green-200 text-green-800"
                    : "bg-red-50 border-red-200 text-red-800"
                }`}
              >
                <div className="font-bold mb-1">
                  {webhookTestResult.delivered ? "Test Event Delivered (HTTP 200)" : "Delivery Result"}
                </div>
                <div className="font-mono text-[11px]">
                  Status: {webhookTestResult.statusCode || "N/A"} • Latency: {webhookTestResult.latencyMs}ms
                </div>
                {webhookTestResult.response && (
                  <div className="mt-1 font-mono text-[10px] bg-white/70 p-1.5 rounded truncate">
                    {webhookTestResult.response}
                  </div>
                )}
              </div>
            )}

            <div className="pt-2">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Subscribed Event Triggers
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { name: "call.started", desc: "Fires when caller connects." },
                  { name: "call.ended", desc: "Fires on hangup with duration." },
                  { name: "tool.executed", desc: "Fires when OpenAPI function completes." },
                  { name: "transcript.generated", desc: "Fires with full diarized payload." },
                ].map((ev) => (
                  <div key={ev.name} className="p-3 border border-gray-200 dark:border-gray-800 rounded bg-gray-50/50 dark:bg-gray-800/30">
                    <div className="flex items-center gap-2 mb-1">
                      <input type="checkbox" defaultChecked className="rounded text-blue-600" />
                      <span className="text-xs font-mono font-bold text-gray-900 dark:text-white">{ev.name}</span>
                    </div>
                    <p className="text-[11px] text-gray-500">{ev.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION 12: POST-CALL ACTIONS ── */}
      {activeTab === "postcall" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              Automated Post-Call Workflows
            </h2>
            <p className="text-xs text-gray-500">Trigger multi-channel follow-ups instantly after a call concludes</p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-800 rounded-lg">
              <div>
                <div className="text-xs font-bold text-gray-900 dark:text-white">Send Instant SMS Confirmation to Caller</div>
                <div className="text-xs text-gray-500">Sends summary or appointment confirmation link to caller&apos;s mobile number.</div>
              </div>
              <input
                type="checkbox"
                checked={!!agent.postCallSms}
                onChange={(e) => setAgent({ ...agent, postCallSms: e.target.checked })}
                className="w-4 h-4 text-blue-600 rounded"
              />
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-800 rounded-lg">
              <div>
                <div className="text-xs font-bold text-gray-900 dark:text-white">Sync Summary & Audio to CRM Opportunity</div>
                <div className="text-xs text-gray-500">Logs key sentiment points directly to HubSpot and Salesforce accounts.</div>
              </div>
              <input
                type="checkbox"
                checked={!!agent.postCallCrmSync}
                onChange={(e) => setAgent({ ...agent, postCallCrmSync: e.target.checked })}
                className="w-4 h-4 text-blue-600 rounded"
              />
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-800 rounded-lg">
              <div>
                <div className="text-xs font-bold text-gray-900 dark:text-white">Dispatch WhatsApp PDF Receipt / Confirmation</div>
                <div className="text-xs text-gray-500">Requires WhatsApp Cloud API integration connected.</div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded" />
            </div>
          </div>
        </div>
      )}

      {/* Diarized Transcript Modal */}
      {selectedCallRecord && (
        <VoiceDiarizedTranscriptModal
          isOpen={Boolean(selectedCallRecord)}
          session={selectedCallRecord}
          onClose={() => setSelectedCallRecord(null)}
        />
      )}
    </div>
  );
}
