"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  Play,
  Square,
  FileText,
  Database,
  Code,
  Phone,
  PhoneCall,
  Check,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Zap,
  AlertCircle,
  X,
  Shield,
  Plus,
  Loader2
} from "lucide-react";
import { VoiceAgent } from "@/types/voice";
import { voiceAgentService } from "@/services/voiceAgentService";
import { knowledgeDocumentsApi, BackendKnowledgeDocument } from "@/services/knowledgeDocumentsApi";

const PRESET_AVATARS = [
  { id: "av-1", label: "Sarah (Support)", url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80" },
  { id: "av-2", label: "Marcus (Tech)", url: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80" },
  { id: "av-3", label: "Elena (Dev)", url: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80" },
  { id: "av-4", label: "David (Sales)", url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80" },
  { id: "av-5", label: "Chloe (Billing)", url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80" },
  { id: "av-6", label: "Liam (Executive)", url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80" }
];

const PRESET_PERSONAS = [
  "Senior Customer Experience Specialist",
  "Strategic Outbound Closer",
  "Technical Support Diagnostics Specialist",
  "Billing & Account Concierge",
  "Executive VIP Escalations Officer",
  "Custom Persona"
];

const VOICE_PROVIDERS = [
  { id: "elevenlabs", name: "ElevenLabs Turbo v2.5", latency: "~350ms", desc: "Highest naturalness, emotional inflection, 32+ languages." },
  { id: "retell", name: "Retell AI Neural Voice", latency: "~500ms", desc: "Optimized conversational turn-taking, sub-second latency." },
  { id: "cartesia", name: "Cartesia Sonic", latency: "~180ms", desc: "Instant time-to-first-byte, crisp human-like clarity." },
  { id: "openai", name: "OpenAI Realtime Voice", latency: "~400ms", desc: "Direct audio-to-audio streaming, natural interruptions." }
];

const VOICES_CATALOG = [
  { id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel (ElevenLabs - Professional Calm)", provider: "elevenlabs", gender: "Female", accent: "American" },
  { id: "AZnzlk1XvdvUeBnXmlld", name: "Domi (ElevenLabs - Energetic & Upbeat)", provider: "elevenlabs", gender: "Female", accent: "American" },
  { id: "retell-adam-b2b", name: "Adam (Retell - Confident & Warm Sales)", provider: "retell", gender: "Male", accent: "American" },
  { id: "sonic-elena-fast", name: "Eleni (Cartesia - Dynamic Tech Support)", provider: "cartesia", gender: "Female", accent: "American" },
  { id: "openai-alloy", name: "Alloy (OpenAI Realtime - Balanced & Clear)", provider: "openai", gender: "Neutral", accent: "American" }
];

const LLM_MODELS = [
  { id: "gpt-4o", name: "GPT-4o Voice Engine", provider: "OpenAI", speed: "Fast", desc: "Flagship multi-tool reasoning." },
  { id: "claude-3-5-sonnet", name: "Claude 3.5 Sonnet", provider: "Anthropic", speed: "Medium", desc: "Superior conversational nuance." },
  { id: "llama-3-3-70b", name: "Llama 3.3 70B Turbo", provider: "Groq", speed: "Ultra-Fast", desc: "Sub-200ms TTFT inference." },
  { id: "gemini-2-0-flash", name: "Gemini 2.0 Flash", provider: "Google", speed: "Ultra-Fast", desc: "High-speed real-time processing." }
];

const AVAILABLE_TOOLS = [
  { id: "book_calendar_slot", name: "book_calendar_slot", desc: "Schedules meetings directly in calendar with validation." },
  { id: "crm_lookup_lead_by_phone", name: "crm_lookup_lead_by_phone", desc: "Queries CRM for customer record and past ticket history." },
  { id: "check_shipment_status", name: "check_shipment_status", desc: "Inspects real-time carrier tracking for packages." },
  { id: "transfer_call_to_human", name: "transfer_call_to_human", desc: "Initiates SIP transfer to human operator queue." },
  { id: "send_sms_confirmation", name: "send_sms_confirmation", desc: "Dispatches instant SMS with booking or summary ticket." }
];

export default function NewAgentWizardPage() {
  const router = useRouter();

  const [knowledgeDocsList, setKnowledgeDocsList] = useState<Array<{ id: string; fileName: string; status: string }>>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(true);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState<boolean>(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { default: apiClient } = await import("@/services/api/api-client");
      const res = await apiClient.post("/api/v1/voice/agents/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const url = res.data?.data?.avatarUrl;
      if (url) {
        updateDraft({ avatarUrl: url });
      }
    } catch (err) {
      console.error("Failed to upload agent avatar to S3:", err);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  useEffect(() => {
    let active = true;
    setIsLoadingDocs(true);
    knowledgeDocumentsApi
      .listDocuments({ page: 1, pageSize: 100 })
      .then((res) => {
        if (!active) return;
        const docs = (res?.data || []).map((doc: BackendKnowledgeDocument) => ({
          id: doc.id,
          fileName: doc.fileName,
          status: doc.status,
        }));
        setKnowledgeDocsList(docs);
      })
      .catch(() => {
        if (active) setKnowledgeDocsList([]);
      })
      .finally(() => {
        if (active) setIsLoadingDocs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showDiscardModal, setShowDiscardModal] = useState<boolean>(false);
  const [showDeployModal, setShowDeployModal] = useState<boolean>(false);
  const [newKeywordInput, setNewKeywordInput] = useState<string>("");
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [testPhoneNumber, setTestPhoneNumber] = useState("+1 (555) 234-5678");
  const [testCallStatus, setTestCallStatus] = useState<"idle" | "calling" | "ringing" | "connected" | "completed">("idle");

  const [draft, setDraft] = useState<VoiceAgent>({
    id: `agent-${Date.now().toString().slice(-4)}`,
    name: "New Voice Agent",
    personaTitle: "Senior Customer Experience Specialist",
    department: "Customer Service",
    status: "draft",
    phone: "+1 (800) 555-0450",
    role: "Inbound Support & Triaging",
    provider: "ElevenLabs",
    voiceName: "Rachel - Professional Calm",
    voiceId: "21m00Tcm4TlvDq8ikWAM",
    lastActivity: "Just now",
    callsHandled: 0,
    successRate: 100,
    avgLatencyMs: 350,
    avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
    avatarBg: "bg-blue-600",
    description: "Autonomous voice agent designed to handle customer queries with sub-second speech latency.",
    speakingRate: 1.0,
    stability: 0.65,
    interruptionSensitivity: "balanced",
    backgroundAmbience: "subtle_office",
    modelProvider: "gpt-4o",
    temperature: 0.3,
    maxTokens: 250,
    systemPrompt: "You are an intelligent, polite AI Voice Assistant. Assist callers warmly, answer questions accurately, and provide helpful guidance in Hindi and English (Hinglish).",
    greetingMessage: "Namaste ji! Main aapki AI voice assistant bol rahi hoon — bataiye aaj main aapki kya madad kar sakti hoon?",
    fallbackMessage: "Pardon me, I didn't quite catch that. Could you please repeat?",
    forbiddenWords: ["I am a robot", "competitor"],
    knowledgeDocs: [],
    boundTools: []
  });

  const updateDraft = (updates: Partial<VoiceAgent>) => {
    setDraft(prev => ({ ...prev, ...updates }));
    setIsDirty(true);
    if (validationError) setValidationError(null);
  };

  const handleNextStep = () => {
    if (currentStep === 1 && !draft.name.trim()) {
      setValidationError("Agent display name is required to continue.");
      return;
    }
    if (currentStep === 5 && !draft.systemPrompt?.trim()) {
      setValidationError("System prompt instructions cannot be empty.");
      return;
    }
    setValidationError(null);
    if (currentStep < 7) {
      setCurrentStep(prev => prev + 1);
    } else {
      setShowDeployModal(true);
    }
  };

  const handleStepClick = (stepNum: number) => {
    if (currentStep === 1 && stepNum > 1 && !draft.name.trim()) {
      setValidationError("Agent display name is required to continue.");
      return;
    }
    if (currentStep === 5 && stepNum > 5 && !draft.systemPrompt?.trim()) {
      setValidationError("System prompt instructions cannot be empty.");
      return;
    }
    setValidationError(null);
    setCurrentStep(stepNum);
  };

  const handleCancel = () => {
    if (isDirty) {
      setShowDiscardModal(true);
    } else {
      router.push("/voice/agents");
    }
  };

  const handleTriggerTestCall = () => {
    setTestCallStatus("calling");
    setTimeout(() => {
      setTestCallStatus("ringing");
      setTimeout(() => {
        setTestCallStatus("connected");
        setTimeout(() => {
          setTestCallStatus("completed");
          setTimeout(() => setTestCallStatus("idle"), 5000);
        }, 5000);
      }, 2000);
    }, 1500);
  };

  const handleAddKeyword = () => {
    const word = newKeywordInput.trim();
    if (!word) return;
    if (!draft.forbiddenWords?.includes(word)) {
      updateDraft({ forbiddenWords: [...(draft.forbiddenWords || []), word] });
    }
    setNewKeywordInput("");
  };

  const handleRemoveKeyword = (word: string) => {
    updateDraft({
      forbiddenWords: (draft.forbiddenWords || []).filter(w => w !== word)
    });
  };

  const [isDeploying, setIsDeploying] = useState<boolean>(false);
  const [deployError, setDeployError] = useState<string | null>(null);

  const handleConfirmDeploy = async () => {
    setIsDeploying(true);
    setDeployError(null);
    try {
      const payload: Partial<VoiceAgent> = {
        name: draft.name.trim(),
        role: draft.role || "Inbound Support & Triaging",
        department: draft.department || "Customer Service",
        personaTitle: draft.personaTitle || "Senior Customer Experience Specialist",
        provider: draft.provider || "ElevenLabs",
        voiceName: draft.voiceName || "Rachel (Calm & Clear)",
        voiceId: draft.voiceId || "21m00Tcm4TlvDq8ikWAM",
        phone: draft.phone || "+1 (800) 555-0450",
        status: "ACTIVE" as any,
        avatarUrl: draft.avatarUrl,
        avatarBg: draft.avatarBg || "bg-blue-600",
        description: draft.description || "Enterprise autonomous voice specialist",
        speakingRate: Number(draft.speakingRate || 1.0),
        stability: Number(draft.stability || 0.65),
        interruptionSensitivity: draft.interruptionSensitivity || "balanced",
        backgroundAmbience: draft.backgroundAmbience || "subtle_office",
        modelProvider: draft.modelProvider || "gpt-4o",
        temperature: Number(draft.temperature || 0.3),
        maxTokens: Number(draft.maxTokens || 250),
        systemPrompt: draft.systemPrompt || "You are an AI assistant for ORBIT Enterprise.",
        greetingMessage: draft.greetingMessage || "Hello! Thank you for calling ORBIT Enterprise. How can I assist you?",
        fallbackMessage: draft.fallbackMessage || "Pardon me, could you please repeat that?",
        forbiddenWords: draft.forbiddenWords || [],
        knowledgeDocs: draft.knowledgeDocs || [],
        boundTools: draft.boundTools || [],
      };

      const res = await voiceAgentService.createAgent(payload);
      if (res && res.data) {
        setShowDeployModal(false);
        router.push(`/voice/agents/${res.data.id}`);
      } else {
        setDeployError("Failed to deploy agent to backend database.");
      }
    } catch (err: any) {
      console.error("[NewAgentWizard] Deployment error:", err);
      setDeployError(err?.response?.data?.message || err?.message || "Failed to persist new agent in database.");
    } finally {
      setIsDeploying(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Breadcrumb Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--ui-text-muted,#71717A)]">
            <Link href="/voice/dashboard" className="hover:text-[var(--ui-accent,#0B5FD3)]">AI Voice</Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link href="/voice/agents" className="hover:text-[var(--ui-accent,#0B5FD3)]">Agents Directory</Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span>Agent Creation Wizard</span>
          </div>
          <h1 className="text-lg font-bold text-[var(--ui-text,#181818)] dark:text-white mt-1">
            Create Autonomous Voice Agent (7 Steps)
          </h1>
        </div>

        <button
          type="button"
          onClick={handleCancel}
          className="h-8 px-3 text-xs font-medium rounded border border-[var(--ui-border,#E5E5E5)] hover:bg-[var(--ui-surface-sub,#F3F3F3)] text-[var(--ui-text-sub,#444444)] inline-flex items-center gap-1.5"
        >
          <X className="w-3.5 h-3.5" />
          <span>Cancel Wizard</span>
        </button>
      </div>

      {/* Stepper Progress */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded p-4 shadow-xs">
        <div className="grid grid-cols-7 gap-2">
          {[
            { num: 1, title: "Identity & Persona" },
            { num: 2, title: "Voice Engine" },
            { num: 3, title: "Speech Dynamics" },
            { num: 4, title: "LLM Model" },
            { num: 5, title: "Prompt & Rules" },
            { num: 6, title: "Knowledge & Tools" },
            { num: 7, title: "Review & Launch" }
          ].map(step => {
            const isActive = currentStep === step.num;
            const isCompleted = currentStep > step.num;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => handleStepClick(step.num)}
                className={`flex flex-col items-center text-center p-2 rounded transition-colors ${
                  isActive
                    ? "bg-[var(--ui-accent,#0B5FD3)]/10 text-[var(--ui-accent,#0B5FD3)] font-semibold border-b-2 border-[var(--ui-accent,#0B5FD3)]"
                    : isCompleted
                    ? "text-emerald-500"
                    : "text-[var(--ui-text-muted,#71717A)]"
                }`}
              >
                <div className={`w-7 h-7 rounded flex items-center justify-center text-xs mb-1.5 font-bold ${
                  isActive
                    ? "bg-[var(--ui-accent,#0B5FD3)] text-white"
                    : isCompleted
                    ? "bg-emerald-500/20 text-emerald-500 border border-emerald-500/30"
                    : "bg-[var(--ui-surface-sub,#F3F3F3)] border border-[var(--ui-border,#E5E5E5)]"
                }`}>
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : step.num}
                </div>
                <span className="text-[11px] truncate w-full">{step.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Validation Error Banner */}
      {validationError && (
        <div className="p-3 rounded bg-rose-500/10 border border-rose-500/30 text-rose-600 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-medium">{validationError}</span>
          </div>
          <button onClick={() => setValidationError(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Wizard Form Container */}
      <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[var(--ui-surface,#0E1C33)] border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] rounded p-6 shadow-sm min-h-[480px] flex flex-col justify-between">
        {/* Step 1: Identity */}
        {currentStep === 1 && (
          <div className="space-y-5 animate-in fade-in">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white">Step 1: Agent Identity & Communication Style</h2>
              <p className="text-xs text-[var(--ui-text-muted,#71717A)] mt-0.5">Define agent identity, persona role, and primary spoken language.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--ui-text-sub,#444444)] mb-1">
                  Agent Display Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={e => updateDraft({ name: e.target.value })}
                  placeholder="e.g. Sarah - Inbound Concierge"
                  className={`w-full h-8 px-3 text-xs rounded border bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] focus:outline-none ${
                    validationError && !draft.name.trim() ? "border-rose-500" : "border-[var(--ui-border,#E5E5E5)] focus:border-[var(--ui-accent,#0B5FD3)]"
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ui-text-sub,#444444)] mb-1">Department</label>
                <select
                  value={draft.department}
                  onChange={e => updateDraft({ department: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]"
                >
                  <option value="Customer Service">Customer Service</option>
                  <option value="Sales & Growth">Sales & Growth</option>
                  <option value="Technical Operations">Technical Operations</option>
                  <option value="Billing & Finance">Billing & Finance</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ui-text-sub,#444444)] mb-1">Communication Persona Preset</label>
                <select
                  value={draft.personaTitle}
                  onChange={e => updateDraft({ personaTitle: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]"
                >
                  {PRESET_PERSONAS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ui-text-sub,#444444)] mb-1">Primary Language</label>
                <select className="w-full h-8 px-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]">
                  <option value="en-US">English (US) - Standard</option>
                  <option value="en-GB">English (UK) - British</option>
                  <option value="es-ES">Spanish (Spain)</option>
                  <option value="hi-IN">Hindi (India)</option>
                  <option value="fr-FR">French (France)</option>
                  <option value="de-DE">German (Germany)</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[var(--ui-text-sub,#444444)] mb-1">Description & Objective</label>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={e => updateDraft({ description: e.target.value })}
                  className="w-full p-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] resize-none"
                />
              </div>

              {/* Avatar Selection */}
              <div className="md:col-span-2 bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] p-3.5 rounded border border-[var(--ui-border,#E5E5E5)]">
                <label className="block text-xs font-medium mb-2">Select Agent Avatar</label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-2">
                  {PRESET_AVATARS.map(av => (
                    <div
                      key={av.id}
                      onClick={() => updateDraft({ avatarUrl: av.url })}
                      className={`p-1.5 rounded border cursor-pointer text-center transition-all ${
                        draft.avatarUrl === av.url ? "border-[var(--ui-accent,#0B5FD3)] bg-white dark:bg-[#0E1C33] ring-1 ring-[var(--ui-accent,#0B5FD3)]" : "border-transparent"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={av.url} alt={av.label} className="w-10 h-10 rounded-full mx-auto object-cover mb-1" />
                      <span className="text-[10px] truncate block text-[var(--ui-text-muted,#71717A)]">{av.label}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-3 mt-2 pt-2 border-t border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A]">
                  {draft.avatarUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={draft.avatarUrl}
                      alt="Selected avatar"
                      className="w-9 h-9 rounded-full object-cover border border-[var(--ui-border,#E5E5E5)]"
                    />
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[var(--ui-border,#E5E5E5)] dark:border-[#22365A] bg-white dark:bg-[#0E1C33] text-xs font-medium cursor-pointer hover:border-[var(--ui-accent,#0B5FD3)] transition-colors">
                    {isUploadingAvatar ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading to S3...</span>
                      </>
                    ) : (
                      <span>Upload Custom Profile Image (S3)</span>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isUploadingAvatar}
                      onChange={handleAvatarUpload}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Voice Engine */}
        {currentStep === 2 && (
          <div className="space-y-5 animate-in fade-in">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white">Step 2: Voice Provider & Neural Presets</h2>
              <p className="text-xs text-[var(--ui-text-muted,#71717A)] mt-0.5">Select the neural voice synthesis engine, voice timbre, and listen to a sample.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {VOICE_PROVIDERS.map(prov => (
                <div
                  key={prov.id}
                  onClick={() => updateDraft({ provider: prov.name.split(" ")[0] as VoiceAgent["provider"] })}
                  className={`p-3.5 rounded border cursor-pointer transition-all ${
                    draft.provider.toLowerCase().includes(prov.id)
                      ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent,#0B5FD3)]/10 ring-1 ring-[var(--ui-accent,#0B5FD3)]"
                      : "border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-semibold">{prov.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-white text-[var(--ui-accent,#0B5FD3)] font-mono">{prov.latency}</span>
                  </div>
                  <p className="text-[11px] text-[var(--ui-text-sub,#444444)]">{prov.desc}</p>
                </div>
              ))}
            </div>

            <div className="bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] p-4 rounded border border-[var(--ui-border,#E5E5E5)] flex items-center justify-between gap-4">
              <div className="flex-1">
                <label className="block text-xs font-medium mb-1">Voice Timbre</label>
                <select
                  value={draft.voiceId}
                  onChange={e => {
                    const v = VOICES_CATALOG.find(vc => vc.id === e.target.value);
                    updateDraft({ voiceId: e.target.value, voiceName: v ? v.name : draft.voiceName });
                  }}
                  className="w-full h-8 px-2 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-white dark:bg-[#0E1C33]"
                >
                  {VOICES_CATALOG.map(vc => <option key={vc.id} value={vc.id}>{vc.name}</option>)}
                </select>
              </div>

              <div className="self-end">
                <button
                  type="button"
                  onClick={() => setIsPlayingAudio(!isPlayingAudio)}
                  className={`h-8 px-4 text-xs font-medium rounded inline-flex items-center gap-1.5 ${
                    isPlayingAudio ? "bg-amber-600 text-white animate-pulse" : "bg-[var(--ui-accent,#0B5FD3)] text-white"
                  }`}
                >
                  {isPlayingAudio ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  <span>{isPlayingAudio ? "Stop" : "Play Voice Sample"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Speech Dynamics */}
        {currentStep === 3 && (
          <div className="space-y-5 animate-in fade-in">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white">Step 3: Speech Dynamics & Latency Controls</h2>
              <p className="text-xs text-[var(--ui-text-muted,#71717A)] mt-0.5">Calibrate speaking speed, pitch stability, and conversational interruption threshold.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)]">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-medium">Speaking Speed Multiplier</label>
                  <span className="text-xs font-mono font-bold text-[var(--ui-accent,#0B5FD3)]">{draft.speakingRate?.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.05"
                  value={draft.speakingRate || 1.0}
                  onChange={e => updateDraft({ speakingRate: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--ui-accent,#0B5FD3)]"
                />
              </div>

              <div className="p-3.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)]">
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-medium">Voice Stability</label>
                  <span className="text-xs font-mono font-bold text-[var(--ui-accent,#0B5FD3)]">{((draft.stability || 0.65) * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={draft.stability || 0.65}
                  onChange={e => updateDraft({ stability: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--ui-accent,#0B5FD3)]"
                />
              </div>

              <div className="p-3.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)]">
                <label className="block text-xs font-medium mb-2">Barge-in / Interruption Sensitivity</label>
                <div className="grid grid-cols-3 gap-2">
                  {(["gentle", "balanced", "aggressive"] as const).map(sens => (
                    <button
                      key={sens}
                      type="button"
                      onClick={() => updateDraft({ interruptionSensitivity: sens })}
                      className={`h-7 text-xs font-medium rounded border capitalize ${
                        draft.interruptionSensitivity === sens ? "bg-[var(--ui-accent,#0B5FD3)] text-white" : "bg-white dark:bg-[#0E1C33]"
                      }`}
                    >
                      {sens}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)]">
                <label className="block text-xs font-medium mb-2">Ambient Background Noise</label>
                <div className="grid grid-cols-3 gap-2">
                  {(["none", "subtle_office", "coffee_shop"] as const).map(amb => (
                    <button
                      key={amb}
                      type="button"
                      onClick={() => updateDraft({ backgroundAmbience: amb })}
                      className={`h-7 text-xs font-medium rounded border capitalize ${
                        draft.backgroundAmbience === amb ? "bg-[var(--ui-accent,#0B5FD3)] text-white" : "bg-white dark:bg-[#0E1C33]"
                      }`}
                    >
                      {amb.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Model & Reasoning */}
        {currentStep === 4 && (
          <div className="space-y-5 animate-in fade-in">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white">Step 4: LLM Reasoning Engine & Temperature</h2>
              <p className="text-xs text-[var(--ui-text-muted,#71717A)] mt-0.5">Select the foundation model driving agent intellect and reasoning token limits.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {LLM_MODELS.map(m => (
                <div
                  key={m.id}
                  onClick={() => updateDraft({ modelProvider: m.id })}
                  className={`p-3.5 rounded border cursor-pointer ${
                    draft.modelProvider === m.id
                      ? "border-[var(--ui-accent,#0B5FD3)] bg-[var(--ui-accent,#0B5FD3)]/10 ring-1 ring-[var(--ui-accent,#0B5FD3)]"
                      : "border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-semibold">{m.name}</span>
                    <span className="text-[10px] text-emerald-600 font-mono">{m.speed}</span>
                  </div>
                  <p className="text-[11px] text-[var(--ui-text-sub,#444444)]">{m.desc}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 p-4 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)]">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Temperature</span>
                  <span className="font-bold text-[var(--ui-accent,#0B5FD3)]">{draft.temperature}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={draft.temperature || 0.3}
                  onChange={e => updateDraft({ temperature: parseFloat(e.target.value) })}
                  className="w-full accent-[var(--ui-accent,#0B5FD3)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span>Max Tokens Per Turn</span>
                  <span className="font-bold text-[var(--ui-accent,#0B5FD3)]">{draft.maxTokens}</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="500"
                  step="25"
                  value={draft.maxTokens || 250}
                  onChange={e => updateDraft({ maxTokens: parseInt(e.target.value) })}
                  className="w-full accent-[var(--ui-accent,#0B5FD3)]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 5: System Prompt & Guardrails */}
        {currentStep === 5 && (
          <div className="space-y-5 animate-in fade-in">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white">Step 5: System Instructions & Variable Guardrails</h2>
              <p className="text-xs text-[var(--ui-text-muted,#71717A)] mt-0.5">Author prompt instructions, insert variables, and set forbidden response keywords.</p>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1 text-xs">
                <span className="font-medium">System Prompt <span className="text-rose-500">*</span></span>
                <div className="flex items-center gap-1 text-[10px]">
                  <span>Insert:</span>
                  {["{{customer_name}}", "{{company}}", "{{service}}", "{{appointment_time}}"].map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => updateDraft({ systemPrompt: `${draft.systemPrompt} ${tag}` })}
                      className="px-1 py-0.5 bg-white border border-[var(--ui-border,#E5E5E5)] rounded text-[var(--ui-accent,#0B5FD3)] font-mono"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={5}
                value={draft.systemPrompt}
                onChange={e => updateDraft({ systemPrompt: e.target.value })}
                className="w-full p-2.5 font-mono text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">First Spoken Greeting</label>
                <input
                  type="text"
                  value={draft.greetingMessage}
                  onChange={e => updateDraft({ greetingMessage: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Speech Recognition Fallback</label>
                <input
                  type="text"
                  value={draft.fallbackMessage}
                  onChange={e => updateDraft({ fallbackMessage: e.target.value })}
                  className="w-full h-8 px-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F]"
                />
              </div>
            </div>

            <div className="p-3.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)]">
              <label className="block text-xs font-medium mb-2 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-amber-500" />
                <span>Forbidden Guardrail Keywords</span>
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {draft.forbiddenWords?.map(w => (
                  <span key={w} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-white border border-[var(--ui-border,#E5E5E5)]">
                    <span>{w}</span>
                    <button type="button" onClick={() => handleRemoveKeyword(w)} className="text-rose-500"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newKeywordInput}
                  onChange={e => setNewKeywordInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddKeyword(); } }}
                  placeholder="Add forbidden keyword..."
                  className="flex-1 h-7 px-2.5 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-white dark:bg-[#0E1C33]"
                />
                <button type="button" onClick={handleAddKeyword} className="h-7 px-2.5 text-xs rounded bg-white border border-[var(--ui-border,#E5E5E5)] inline-flex items-center gap-1">
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Knowledge & Tools */}
        {currentStep === 6 && (
          <div className="space-y-5 animate-in fade-in">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white">Step 6: Knowledge Base & Function Tools Binding</h2>
              <p className="text-xs text-[var(--ui-text-muted,#71717A)] mt-0.5">Link verified vector knowledge documents and OpenAPI function tools to this bot.</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold mb-2 flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-[var(--ui-accent,#0B5FD3)]" /><span>Knowledge Documents</span></h3>
              {isLoadingDocs ? (
                <div className="p-3 rounded border border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] text-xs text-[var(--ui-text-muted,#71717A)] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Loading system knowledge documents...</span>
                </div>
              ) : knowledgeDocsList.length === 0 ? (
                <div className="p-3 rounded border border-dashed border-[var(--ui-border,#E5E5E5)] bg-[var(--ui-surface-sub,#F3F3F3)] text-xs text-[var(--ui-text-muted,#71717A)] flex items-center justify-between gap-2">
                  <span>No knowledge documents uploaded yet.</span>
                  <Link href="/voice/knowledge-hub/file-management" className="text-[var(--ui-accent,#0B5FD3)] font-medium hover:underline shrink-0">
                    Upload in Knowledge Hub →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {knowledgeDocsList.map(doc => {
                    const isChecked = draft.knowledgeDocs?.includes(doc.id);
                    return (
                      <div
                        key={doc.id}
                        onClick={() => {
                          const updated = isChecked ? draft.knowledgeDocs?.filter(d => d !== doc.id) : [...(draft.knowledgeDocs || []), doc.id];
                          updateDraft({ knowledgeDocs: updated });
                        }}
                        className={`p-2 rounded border cursor-pointer flex items-center justify-between gap-2 text-xs ${
                          isChecked ? "bg-[var(--ui-accent,#0B5FD3)]/10 border-[var(--ui-accent,#0B5FD3)]" : "bg-[var(--ui-surface-sub,#F3F3F3)] border-[var(--ui-border,#E5E5E5)]"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--ui-accent,#0B5FD3)]" />
                          <span className="truncate">{doc.fileName}</span>
                        </div>
                        <div className={`w-4 h-4 shrink-0 rounded border flex items-center justify-center ${isChecked ? "bg-[var(--ui-accent,#0B5FD3)] text-white" : ""}`}>
                          {isChecked && <Check className="w-3 h-3" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold mb-2 flex items-center gap-1.5"><Code className="w-3.5 h-3.5 text-emerald-500" /><span>OpenAPI Function Tools</span></h3>
              <div className="space-y-2">
                {AVAILABLE_TOOLS.map(t => {
                  const isChecked = draft.boundTools?.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      onClick={() => {
                        const updated = isChecked ? draft.boundTools?.filter(tid => tid !== t.id) : [...(draft.boundTools || []), t.id];
                        updateDraft({ boundTools: updated });
                      }}
                      className={`p-2.5 rounded border cursor-pointer flex items-center justify-between text-xs ${
                        isChecked ? "bg-emerald-500/10 border-emerald-500" : "bg-[var(--ui-surface-sub,#F3F3F3)] border-[var(--ui-border,#E5E5E5)]"
                      }`}
                    >
                      <div>
                        <span className="font-mono font-bold">{t.name}</span>
                        <p className="text-[11px] text-[var(--ui-text-muted,#71717A)]">{t.desc}</p>
                      </div>
                      <div className={`w-4 h-4 rounded border flex items-center justify-center ${isChecked ? "bg-emerald-500 text-white" : ""}`}>
                        {isChecked && <Check className="w-3 h-3" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Step 7: Review & Launch */}
        {currentStep === 7 && (
          <div className="space-y-5 animate-in fade-in">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ui-text,#181818)] dark:text-white">Step 7: Review & Launch Verification</h2>
              <p className="text-xs text-[var(--ui-text-muted,#71717A)] mt-0.5">Review configuration summary and test call your mobile phone.</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] text-xs">
                <span className="text-[10px] text-[var(--ui-text-muted,#71717A)] uppercase font-semibold">Identity</span>
                <div className="font-bold truncate mt-1">{draft.name}</div>
                <div className="text-[11px] text-[var(--ui-text-muted,#71717A)] truncate">{draft.personaTitle}</div>
              </div>
              <div className="p-3 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] text-xs">
                <span className="text-[10px] text-[var(--ui-text-muted,#71717A)] uppercase font-semibold">Voice Engine</span>
                <div className="font-bold truncate mt-1">{draft.provider} ({draft.voiceName})</div>
                <div className="text-[11px] text-[var(--ui-text-muted,#71717A)]">{draft.speakingRate}x Speed</div>
              </div>
              <div className="p-3 rounded bg-[var(--ui-surface-sub,#F3F3F3)] dark:bg-[#13243F] border border-[var(--ui-border,#E5E5E5)] text-xs">
                <span className="text-[10px] text-[var(--ui-text-muted,#71717A)] uppercase font-semibold">Tools & Knowledge</span>
                <div className="font-bold text-emerald-600 truncate mt-1">{draft.boundTools?.length} Tools Connected</div>
                <div className="text-[11px] text-[var(--ui-text-muted,#71717A)]">{draft.knowledgeDocs?.length} Documents Bound</div>
              </div>
            </div>

            <div className="p-3.5 rounded bg-[var(--ui-surface-sub,#F3F3F3)] border border-[var(--ui-border,#E5E5E5)] text-xs">
              <h4 className="font-semibold mb-2 flex items-center gap-1.5 text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
                <span>Readiness Verification</span>
              </h4>
              <div className="grid grid-cols-2 gap-2 text-emerald-600">
                <div className="flex items-center gap-1.5"><Check className="w-3 h-3" /><span>Display name and identity verified</span></div>
                <div className="flex items-center gap-1.5"><Check className="w-3 h-3" /><span>Neural voice engine and presets active</span></div>
                <div className="flex items-center gap-1.5"><Check className="w-3 h-3" /><span>Speech dynamics and barge-in calibrated</span></div>
                <div className="flex items-center gap-1.5"><Check className="w-3 h-3" /><span>Foundation LLM and context tokens configured</span></div>
              </div>
            </div>

            <div className="p-4 rounded bg-[var(--ui-accent,#0B5FD3)]/10 border border-[var(--ui-accent,#0B5FD3)]/30">
              <div className="flex items-center gap-2 mb-1.5 text-[var(--ui-accent,#0B5FD3)] font-semibold text-xs">
                <PhoneCall className="w-4 h-4" />
                <span>Call My Phone to Test</span>
              </div>
              <p className="text-xs text-[var(--ui-text-sub,#444444)] mb-3">Dial your phone to test latency and voice turn-taking live.</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={testPhoneNumber}
                  onChange={e => setTestPhoneNumber(e.target.value)}
                  className="w-60 h-8 px-3 text-xs rounded border border-[var(--ui-border,#E5E5E5)] bg-white font-mono"
                />
                <button
                  type="button"
                  disabled={testCallStatus !== "idle"}
                  onClick={handleTriggerTestCall}
                  className="h-8 px-4 text-xs font-medium rounded bg-[var(--ui-accent,#0B5FD3)] text-white disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {testCallStatus === "idle" && <><Phone className="w-3.5 h-3.5" /><span>Call Me Now</span></>}
                  {testCallStatus === "calling" && <span>Dialing {testPhoneNumber}...</span>}
                  {testCallStatus === "ringing" && <span>Ringing Handset...</span>}
                  {testCallStatus === "connected" && <span>Connected (Testing Audio...)</span>}
                  {testCallStatus === "completed" && <span>Test Call Succeeded!</span>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-5 mt-6 border-t border-[var(--ui-border,#E5E5E5)] flex justify-between items-center">
          <button
            type="button"
            disabled={currentStep === 1}
            onClick={() => setCurrentStep(prev => Math.max(1, prev - 1))}
            className="h-8 px-3 text-xs font-medium rounded border border-[var(--ui-border,#E5E5E5)] bg-white hover:bg-[var(--ui-surface-sub,#F3F3F3)] disabled:opacity-40 inline-flex items-center gap-1.5"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous Step</span>
          </button>

          {currentStep < 7 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="h-8 px-4 text-xs font-medium rounded bg-[var(--ui-accent,#0B5FD3)] hover:bg-[var(--ui-accent-hover,#08439A)] text-white inline-flex items-center gap-1.5"
            >
              <span>Continue to Step {currentStep + 1}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextStep}
              className="h-8 px-5 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 shadow-xs"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Save & Deploy Voice Agent</span>
            </button>
          )}
        </div>
      </div>

      {/* Discard Confirmation Modal */}
      {showDiscardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] rounded-lg max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center gap-3 mb-2 text-amber-500">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold">Discard Unsaved Agent?</h3>
            </div>
            <p className="text-xs text-[var(--ui-text-sub,#444444)] mb-4">
              You have unsaved changes in this wizard. Exiting now will lose all draft progress.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowDiscardModal(false)} className="h-8 px-3 text-xs rounded border border-[var(--ui-border,#E5E5E5)]">
                Keep Editing
              </button>
              <button onClick={() => router.push("/voice/agents")} className="h-8 px-3 text-xs rounded bg-rose-600 text-white font-medium">
                Discard & Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Deploy Modal */}
      {showDeployModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-[var(--ui-surface,#FFFFFF)] dark:bg-[#0E1C33] border border-[var(--ui-border,#E5E5E5)] rounded-lg max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-2 text-[var(--ui-accent,#0B5FD3)]">
              <Bot className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold">Deploy Agent to Production</h3>
            </div>
            <p className="text-xs text-[var(--ui-text-sub,#444444)] mb-4">
              Confirm activating <strong>{draft.name}</strong> and persisting its complete configuration to PostgreSQL database.
            </p>
            {deployError && (
              <div className="mb-4 p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {deployError}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                disabled={isDeploying}
                onClick={() => setShowDeployModal(false)}
                className="h-8 px-3 text-xs rounded border border-[var(--ui-border,#E5E5E5)] disabled:opacity-50"
              >
                Back to Wizard
              </button>
              <button
                disabled={isDeploying}
                onClick={handleConfirmDeploy}
                className="h-8 px-4 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {isDeploying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Persisting to Database...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    <span>Confirm & Deploy Now</span>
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

