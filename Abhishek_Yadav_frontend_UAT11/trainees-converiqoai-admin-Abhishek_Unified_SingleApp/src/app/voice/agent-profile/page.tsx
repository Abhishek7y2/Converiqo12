"use client";

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { voiceAgentService } from '@/services/voiceAgentService';
import apiClient from '@/services/api/api-client';
import {
  Bot,
  Sliders,
  Sparkles,
  Volume2,
  Brain,
  FileText,
  BookOpen,
  Wrench,
  Link2,
  PhoneCall,
  Play,
  CheckCircle2,
  AlertCircle,
  Save,
  ArrowLeft,
  Mic,
  MicOff,
  History,
  Webhook,
  Send,
  Trash2,
  Search,
  MoreVertical,
  RefreshCw,
  X,
  Phone,
  Share2,
  Database
} from 'lucide-react';
import VoiceDiarizedTranscriptModal from '@/components/voice/VoiceDiarizedTranscriptModal';

interface AgentProfileState {
  id: string;
  name: string;
  role: string;
  department: string;
  personaTitle: string;
  status: 'active' | 'draft' | 'paused' | 'archived';
  provider: 'ElevenLabs' | 'Gemini' | 'OpenAI' | 'Retell' | 'Cartesia';
  voiceId: string;
  voiceName: string;
  phone: string;
  avatarUrl?: string;
  tags: string[];
  description: string;
  deployedChannels: string[];

  // Voice tab
  voiceMode: 'speech_to_speech' | 'cascaded';
  realtimeProvider: string;
  realtimeModel: string;
  realtimeVoice: string;
  realtimeLanguage: string;
  stability: number;
  similarityBoost: number;
  styleExaggeration: number;
  backgroundSound: string;
  fallbackToCascaded: boolean;

  // Model tab
  modelProvider: string;
  temperature: number;
  maxTokens: number;
  slidingWindow: number;
  timeoutSeconds: number;
  reasoningEffort: 'low' | 'medium' | 'high';

  // Prompt tab
  systemPrompt: string;
  firstMessage: string;
  contextText: string;
  forbiddenWords: string[];
  fallbackMessage: string;

  // Knowledge tab
  knowledgeSearch: boolean;
  knowledgeDocs: string[];
  similarityThreshold: number;
  citationSettings: boolean;

  // Tools tab
  boundTools: string[];
  subAgents: { id: string; name: string; routingDescription: string }[];

  // Integrations tab
  integrations: { id: string; name: string; authType: string; enabled: boolean }[];

  // Audio / Silence tab
  noiseSuppression: 'low' | 'medium' | 'high';
  silenceTimeoutMs: number;
  speechEndDetection: 'gentle' | 'balanced' | 'aggressive';
  codec: string;

  // Webhooks tab
  webhookUrl: string;
  webhookSecret: string;
  webhookEvents: string[];

  // Post-call tab
  postCallWhatsapp: boolean;
  postCallSms: boolean;
  postCallCrmSync: boolean;
  postCallEmailAlert: boolean;
}

const INITIAL_PROFILE: AgentProfileState = {
  id: '159',
  name: 'Real Estate Agent',
  role: 'Inbound Property Consultation & Scheduling',
  department: 'Sales & Appointments',
  personaTitle: 'Senior Commercial Property Specialist',
  status: 'active',
  provider: 'Gemini',
  voiceId: 'Fenrir',
  voiceName: 'Fenrir - Expressive Warm',
  phone: '917965263106',
  tags: ['Real Estate', 'BHK Consultation', 'Appointments', 'Inbound'],
  description: 'AI Voice Agent specialized in residential apartment queries, budget qualification, location filtering, and scheduling site visits with Sameer Kumar.',
  deployedChannels: ['PSTN Voice', 'Web', 'WhatsApp'],

  // Voice
  voiceMode: 'speech_to_speech',
  realtimeProvider: 'Gemini',
  realtimeModel: 'gemini-3.1-flash-live-preview',
  realtimeVoice: 'Fenrir',
  realtimeLanguage: 'English (India)',
  stability: 0.75,
  similarityBoost: 0.85,
  styleExaggeration: 0.20,
  backgroundSound: 'none',
  fallbackToCascaded: false,

  // Model
  modelProvider: 'gpt-4o-mini',
  temperature: 0.7,
  maxTokens: 1024,
  slidingWindow: 15,
  timeoutSeconds: 15,
  reasoningEffort: 'medium',

  // Prompt
  systemPrompt: `STEP 10 (Close)
User gives slot. resolve in date and start time
Say: "Perfect {name}, mai aapka {resolved slot} book kr leti hoon. Mr. Sameer Kumar aapko aapka dream apartment dhundhne mein help karenge. Aur Wo jaldi hi aapse connect karenge. Thank you, aapka din achha rahe."
End the call.

DATA TO CAPTURE
lead_id, name, type, budget, purpose, bhk, possession, slot`,
  firstMessage: 'Hi',
  contextText: 'Real estate residential catalog: 2BHK and 3BHK high-rise apartments located in Sector 72 and Golf Course Extension. Prices start at 1.45 Cr.',
  forbiddenWords: ['competitor', 'cheaper', 'guarantee 100%', 'lawsuit', 'unlimited refund'],
  fallbackMessage: "I apologize, I didn't quite catch that. Could you please specify your preferred location or budget?",

  // Knowledge
  knowledgeSearch: true,
  knowledgeDocs: ['MBBS 2026.pdf', 'MAKUNAI_RBAC_TRD.pdf', 'Untitled spreadsheet (4).xlsx', 'Rajshree Medical AI Calling Agent - data-1.xlsx'],
  similarityThreshold: 0.82,
  citationSettings: true,

  // Tools
  boundTools: ['google_calendar__check_availability', 'google_calendar__create_event', 'call_transfer'],
  subAgents: [],

  // Integrations
  integrations: [
    { id: 'google_meet', name: 'Google Meet', authType: 'OAUTH 2', enabled: false },
    { id: 'google_calendar', name: 'Google Calendar', authType: 'OAUTH 2', enabled: true },
    { id: 'razorpay', name: 'Razorpay', authType: 'BASIC AUTH', enabled: false },
    { id: 'hubspot', name: 'HubSpot CRM', authType: 'OAUTH 2', enabled: true }
  ],

  // Audio / Silence
  noiseSuppression: 'high',
  silenceTimeoutMs: 650,
  speechEndDetection: 'balanced',
  codec: 'Opus 48kHz (Low Jitter)',

  // Webhooks
  webhookUrl: 'https://api.makunaiglobal.ai/v1/voice/webhooks',
  webhookSecret: '',
  webhookEvents: ['call.started', 'call.ended', 'tool.invoked', 'transcript.ready'],

  // Post-call
  postCallWhatsapp: true,
  postCallSms: true,
  postCallCrmSync: true,
  postCallEmailAlert: false
};

const TAB_DEFINITIONS = [
  { id: 'general', label: 'Configure', icon: Sliders },
  { id: 'voice', label: 'Voice', icon: Volume2 },
  { id: 'model', label: 'Model', icon: Brain },
  { id: 'prompt', label: 'Skill', icon: Sparkles },
  { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
  { id: 'tools', label: 'Tools & Integrations', icon: Wrench },
  { id: 'integrations', label: 'Integrations', icon: Link2 },
  { id: 'audio', label: 'Audio / Silence', icon: PhoneCall },
  { id: 'simulator', label: 'Phone', icon: Phone },
  { id: 'logs', label: 'Sessions', icon: History },
  { id: 'webhooks', label: 'Configuration', icon: Webhook },
  { id: 'postcall', label: 'Post-Call', icon: Send },
];

function AgentProfileContent() {
  const searchParams = useSearchParams();
  const agentIdFromUrl = searchParams.get('id') || '159';

  const [agent, setAgent] = useState<AgentProfileState>({
    ...INITIAL_PROFILE,
    id: agentIdFromUrl
  });

  const [activeTab, setActiveTab] = useState<string>('general');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [saveLoading, setSaveLoading] = useState<boolean>(false);
  const [avatarUploading, setAvatarUploading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadFromBackend = async () => {
      try {
        const res = await voiceAgentService.getAgents({ pageSize: 50 });
        const list = Array.isArray(res?.data) ? res.data : [];
        const matched =
          list.find((a) => a.id === agentIdFromUrl) || list[0];
        if (!mounted || !matched) return;
        setAgent((prev) => ({
          ...prev,
          id: matched.id,
          name: matched.name || prev.name,
          role: matched.role || prev.role,
          department: matched.department || prev.department,
          personaTitle: matched.personaTitle || prev.personaTitle,
          status: (String(matched.status || prev.status).toLowerCase() as AgentProfileState['status']),
          provider: (matched.provider as AgentProfileState['provider']) || prev.provider,
          voiceId: matched.voiceId || prev.voiceId,
          voiceName: matched.voiceName || prev.voiceName,
          phone: matched.phone || prev.phone,
          avatarUrl: matched.avatarUrl || prev.avatarUrl,
          description: matched.description || prev.description,
          stability: typeof matched.stability === 'number' ? matched.stability : prev.stability,
          modelProvider: matched.modelProvider || prev.modelProvider,
          temperature: typeof matched.temperature === 'number' ? matched.temperature : prev.temperature,
          maxTokens: typeof matched.maxTokens === 'number' ? matched.maxTokens : prev.maxTokens,
          systemPrompt: matched.systemPrompt || prev.systemPrompt,
          firstMessage: matched.greetingMessage || prev.firstMessage,
          fallbackMessage: matched.fallbackMessage || prev.fallbackMessage,
        }));
      } catch {
        // Keep initial profile fallback if backend is unreachable
      }
    };
    void loadFromBackend();
    return () => {
      mounted = false;
    };
  }, [agentIdFromUrl]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiClient.post('/api/v1/voice/agents/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.avatarUrl;
      if (url) {
        updateAgentField('avatarUrl', url);
        setFeedback({ type: 'success', message: 'Profile image uploaded to S3. Click Save to persist.' });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Failed to upload avatar image.',
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  // Floating Sandbox state
  const [isSandboxOpen, setIsSandboxOpen] = useState<boolean>(false);
  const [sandboxMessages, setSandboxMessages] = useState<{ sender: 'user' | 'agent'; text: string }[]>([
    { sender: 'agent', text: agent.firstMessage }
  ]);
  const [sandboxInput, setSandboxInput] = useState<string>('');
  const [isSandboxMicActive, setIsSandboxMicActive] = useState<boolean>(false);

  // Modals & sub-views
  const [selectedTranscriptCallId, setSelectedTranscriptCallId] = useState<string | null>(null);
  const [newTagInput, setNewTagInput] = useState<string>('');
  const [newForbiddenWord, setNewForbiddenWord] = useState<string>('');
  const [assignDocModalOpen, setAssignDocModalOpen] = useState<boolean>(false);
  const [addSubAgentModalOpen, setAddSubAgentModalOpen] = useState<boolean>(false);
  const [subAgentName, setSubAgentName] = useState<string>('');
  const [subAgentDesc, setSubAgentDesc] = useState<string>('');

  const updateAgentField = <K extends keyof AgentProfileState>(field: K, value: AgentProfileState[K]) => {
    setAgent((prev) => ({ ...prev, [field]: value }));
    setHasUnsavedChanges(true);
  };

  const handleSave = async () => {
    // Validation
    if (!agent.name.trim()) {
      setFeedback({ type: 'error', message: 'Agent Name is required.' });
      return;
    }
    if (!agent.firstMessage.trim()) {
      setFeedback({ type: 'error', message: 'First Greeting Message is required.' });
      return;
    }

    setSaveLoading(true);
    try {
      await voiceAgentService.updateAgent(agent.id, {
        name: agent.name,
        role: agent.role,
        department: agent.department,
        personaTitle: agent.personaTitle,
        status: agent.status,
        provider: agent.provider,
        voiceId: agent.voiceId,
        voiceName: agent.voiceName,
        phone: agent.phone,
        avatarUrl: agent.avatarUrl,
        description: agent.description,
        stability: agent.stability,
        modelProvider: agent.modelProvider,
        temperature: agent.temperature,
        maxTokens: agent.maxTokens,
        systemPrompt: agent.systemPrompt,
        greetingMessage: agent.firstMessage,
        fallbackMessage: agent.fallbackMessage,
      });
      setHasUnsavedChanges(false);
      setFeedback({ type: 'success', message: 'Agent profile saved to backend successfully!' });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || err?.message || 'Failed to save agent profile.',
      });
    } finally {
      setSaveLoading(false);
    }
  };

  const handleSandboxSend = () => {
    if (!sandboxInput.trim()) return;
    const userText = sandboxInput;
    setSandboxMessages((prev) => [...prev, { sender: 'user', text: userText }]);
    setSandboxInput('');

    setTimeout(() => {
      setSandboxMessages((prev) => [
        ...prev,
        {
          sender: 'agent',
          text: `Perfect! Regarding "${userText}", I can book a site visit slot with Mr. Sameer Kumar or confirm apartment availability. Which date works best for you?`
        }
      ]);
    }, 600);
  };

  const handleAddTag = () => {
    if (!newTagInput.trim()) return;
    if (!agent.tags.includes(newTagInput.trim())) {
      updateAgentField('tags', [...agent.tags, newTagInput.trim()]);
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    updateAgentField('tags', agent.tags.filter((t) => t !== tag));
  };

  const handleAddForbiddenWord = () => {
    if (!newForbiddenWord.trim()) return;
    if (!agent.forbiddenWords.includes(newForbiddenWord.trim())) {
      updateAgentField('forbiddenWords', [...agent.forbiddenWords, newForbiddenWord.trim()]);
    }
    setNewForbiddenWord('');
  };

  const handleRemoveForbiddenWord = (word: string) => {
    updateAgentField('forbiddenWords', agent.forbiddenWords.filter((w) => w !== word));
  };

  return (
    <div className="space-y-6 pb-12 relative">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3 rounded-lg text-xs font-semibold flex items-center justify-between border transition-all ${
            feedback.type === 'success'
              ? 'bg-green-50 dark:bg-green-950/40 text-green-800 dark:text-green-300 border-green-200 dark:border-green-800'
              : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-green-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TOP SECTION: Agent Workspace Card matching screenshot */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Agent Identity & Avatar */}
          <div className="flex items-center gap-3.5">
            <label className="w-12 h-12 rounded-full border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center relative shadow-xs cursor-pointer group overflow-hidden" title="Change Profile Photo (S3)">
              {agent.avatarUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={agent.avatarUrl} alt={agent.name} className="w-full h-full object-cover" />
              ) : (
                <Bot className="w-6 h-6 text-blue-600" />
              )}
              <span className="absolute inset-0 bg-black/50 text-white text-[9px] font-semibold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                {avatarUploading ? '...' : 'Edit'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={avatarUploading}
                onChange={handleAvatarUpload}
              />
            </label>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                <h1 className="text-lg font-bold text-gray-900 dark:text-white tracking-tight">{agent.name}</h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border flex items-center gap-1 ${
                    agent.status === 'active'
                      ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-800'
                      : 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                  {agent.status.charAt(0).toUpperCase() + agent.status.slice(1)}
                </span>
                <span className="text-[11px] font-mono text-gray-400">ID: {agent.id}</span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Provider: <strong className="text-gray-700 dark:text-gray-200">{agent.provider}</strong> • Assigned DID: <strong className="font-mono text-gray-700 dark:text-gray-200">{agent.phone}</strong>
              </p>
            </div>
          </div>

          {/* Action Buttons Right matching screenshot */}
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/voice/agents"
              className="h-8 px-3 text-xs font-medium border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Link>

            <button
              onClick={() => setIsSandboxOpen(true)}
              className="h-8 px-4 text-xs font-bold rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Test Agent
            </button>

            <button
              onClick={() => {
                const nextStatus = agent.status === 'active' ? 'paused' : 'active';
                updateAgentField('status', nextStatus);
              }}
              className="h-8 w-8 rounded-full border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:text-gray-800 dark:hover:text-white"
              title={agent.status === 'active' ? 'Pause Agent' : 'Activate Agent'}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            <button
              onClick={handleSave}
              disabled={saveLoading}
              className={`h-8 px-4 text-xs font-semibold rounded-md flex items-center gap-1.5 shadow-xs transition-all ${
                hasUnsavedChanges
                  ? 'bg-blue-600 hover:bg-blue-700 text-white ring-1 ring-blue-500 animate-pulse'
                  : 'border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              {saveLoading ? 'Saving...' : hasUnsavedChanges ? 'Save Changes *' : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* 12-Tab Scroll Strip matching screenshot */}
        <div className="pt-2 border-t border-gray-100 dark:border-gray-800 overflow-x-auto scrollbar-thin">
          <div className="flex items-center gap-2 min-w-max pb-1">
            {TAB_DEFINITIONS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-t-md transition-all border-b-2 ${
                    isActive
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30 font-bold'
                      : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* TAB CONTENT AREA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-12 space-y-6">
          {/* TAB 1: CONFIGURE / GENERAL (Screenshot 18_05_40.png) */}
          {activeTab === 'general' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Identity Card */}
              <div className="lg:col-span-7 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-5">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Identity</h2>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Agent Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={agent.name}
                    onChange={(e) => updateAgentField('name', e.target.value)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Model <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={agent.modelProvider}
                    onChange={(e) => updateAgentField('modelProvider', e.target.value)}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                  >
                    <option value="gpt-4o-mini">gpt-4o-mini</option>
                    <option value="gpt-4o">gpt-4o (Multimodal Realtime)</option>
                    <option value="claude-3-5-sonnet">claude-3-5-sonnet</option>
                    <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                  </select>
                </div>

                {/* Deployed Channels matching screenshot */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Deployed Channels
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {['Web', 'WhatsApp', 'PSTN Voice', 'Telegram', 'Email', 'Iframe Embed'].map((chan) => {
                      const isDeployed = agent.deployedChannels.includes(chan);
                      return (
                        <button
                          key={chan}
                          type="button"
                          onClick={() => {
                            const updated = isDeployed
                              ? agent.deployedChannels.filter((c) => c !== chan)
                              : [...agent.deployedChannels, chan];
                            updateAgentField('deployedChannels', updated);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border flex items-center gap-1.5 transition-all ${
                            chan === 'PSTN Voice'
                              ? 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 font-bold'
                              : isDeployed
                              ? 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/50 dark:text-blue-200'
                              : 'bg-gray-50 text-gray-500 border-gray-200 dark:bg-gray-800/50 dark:text-gray-400'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              chan === 'PSTN Voice'
                                ? 'bg-amber-500'
                                : isDeployed
                                ? 'bg-blue-600'
                                : 'bg-gray-300'
                            }`}
                          ></span>
                          {chan}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Department & Tags */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Tags & Department
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {agent.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 text-[11px] bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-md border border-gray-200 dark:border-gray-700 flex items-center gap-1"
                      >
                        {t}
                        <button onClick={() => handleRemoveTag(t)}>
                          <X className="w-3 h-3 hover:text-red-500" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add tag and press Enter..."
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                      className="h-8 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 flex-1 text-gray-900 dark:text-white"
                    />
                    <button
                      onClick={handleAddTag}
                      type="button"
                      className="h-8 px-3 text-xs font-medium border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Internal Scope Description
                  </label>
                  <textarea
                    rows={3}
                    value={agent.description}
                    onChange={(e) => updateAgentField('description', e.target.value)}
                    className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Model Parameters Card matching screenshot 18_05_40.png */}
              <div className="lg:col-span-5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-6">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Model Parameters</h2>

                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Temperature</span>
                    <span className="font-mono text-gray-600 dark:text-gray-400">Value: <strong className="text-gray-900 dark:text-white">{agent.temperature}</strong></span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="1.0"
                    step="0.05"
                    value={agent.temperature}
                    onChange={(e) => updateAgentField('temperature', parseFloat(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Max Tokens</span>
                    <span className="font-mono text-gray-600 dark:text-gray-400">Value: <strong className="text-gray-900 dark:text-white">{agent.maxTokens}</strong></span>
                  </div>
                  <input
                    type="range"
                    min="256"
                    max="4096"
                    step="128"
                    value={agent.maxTokens}
                    onChange={(e) => updateAgentField('maxTokens', parseInt(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-gray-800 dark:text-gray-200">Sliding Window</span>
                    <span className="font-mono text-gray-600 dark:text-gray-400">Value: <strong className="text-gray-900 dark:text-white">{agent.slidingWindow}</strong></span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="50"
                    step="1"
                    value={agent.slidingWindow}
                    onChange={(e) => updateAgentField('slidingWindow', parseInt(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: VOICE (Screenshots 18_07_13.png & 18_10_17.png) */}
          {activeTab === 'voice' && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-6">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Voice Mode</h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Mode <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={agent.voiceMode}
                    onChange={(e) => updateAgentField('voiceMode', e.target.value as 'speech_to_speech' | 'cascaded')}
                    className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    <option value="speech_to_speech">Speech-to-Speech</option>
                    <option value="cascaded">Cascaded (STT -&gt; LLM -&gt; TTS)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Voice ID
                  </label>
                  <input
                    type="text"
                    placeholder="Please enter voice ID"
                    value={agent.voiceId}
                    onChange={(e) => updateAgentField('voiceId', e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Realtime Provider <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={agent.realtimeProvider}
                      onChange={(e) => updateAgentField('realtimeProvider', e.target.value)}
                      className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    >
                      <option value="Gemini">Gemini</option>
                      <option value="OpenAI">OpenAI Realtime</option>
                      <option value="ElevenLabs">ElevenLabs</option>
                      <option value="Retell">Retell</option>
                      <option value="Cartesia">Cartesia</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Realtime Model <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={agent.realtimeModel}
                      onChange={(e) => updateAgentField('realtimeModel', e.target.value)}
                      className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                    >
                      <option value="gemini-3.1-flash-live-preview">gemini-3.1-flash-live-preview</option>
                      <option value="gpt-4o-realtime-preview">gpt-4o-realtime-preview</option>
                      <option value="eleven-turbo-v2_5">eleven-turbo-v2_5</option>
                      <option value="sonic-english">sonic-english</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Realtime Voice <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={agent.realtimeVoice}
                      onChange={(e) => updateAgentField('realtimeVoice', e.target.value)}
                      className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    >
                      <option value="Fenrir">Fenrir</option>
                      <option value="Puck">Puck</option>
                      <option value="Aoede">Aoede</option>
                      <option value="Rachel">Rachel</option>
                      <option value="Adam">Adam</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Realtime Language <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={agent.realtimeLanguage}
                      onChange={(e) => updateAgentField('realtimeLanguage', e.target.value)}
                      className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    >
                      <option value="English (India)">English (India)</option>
                      <option value="English (US)">English (US)</option>
                      <option value="English (UK)">English (UK)</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Spanish">Spanish</option>
                    </select>
                  </div>
                </div>

                {/* Acoustic Sliders: Stability, Similarity, Style, Background */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-gray-700 dark:text-gray-300">Stability</span>
                      <span className="font-mono text-blue-600 font-bold">{agent.stability}</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={agent.stability}
                      onChange={(e) => updateAgentField('stability', parseFloat(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-gray-700 dark:text-gray-300">Similarity Boost</span>
                      <span className="font-mono text-blue-600 font-bold">{agent.similarityBoost}</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={agent.similarityBoost}
                      onChange={(e) => updateAgentField('similarityBoost', parseFloat(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-gray-700 dark:text-gray-300">Style Exaggeration</span>
                      <span className="font-mono text-blue-600 font-bold">{agent.styleExaggeration}</span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="1.0"
                      step="0.05"
                      value={agent.styleExaggeration}
                      onChange={(e) => updateAgentField('styleExaggeration', parseFloat(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>

                {/* Fallback to cascaded toggle matching screenshot */}
                <div className="p-4 border border-gray-200 dark:border-gray-800 rounded-lg flex items-center justify-between bg-gray-50/50 dark:bg-gray-800/40">
                  <div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      Fallback to Cascaded <span className="text-[10px] text-gray-400 font-normal">ⓘ</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Retry with standard pipeline if realtime model fails
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={agent.fallbackToCascaded}
                    onChange={(e) => updateAgentField('fallbackToCascaded', e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MODEL */}
          {activeTab === 'model' && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-6">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Foundation LLM Reasoning</h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { id: 'gpt-4o-mini', name: 'OpenAI GPT-4o-mini', speed: 'Fastest', desc: 'Ultra lightweight, low cost, rapid telephony turns.' },
                  { id: 'gpt-4o', name: 'OpenAI GPT-4o', speed: 'Balanced', desc: 'Superior intent comprehension and tool execution.' },
                  { id: 'claude-3-5-sonnet', name: 'Claude 3.5 Sonnet', speed: 'Complex', desc: 'Best for intricate multi-step policy guidelines.' },
                ].map((m) => (
                  <div
                    key={m.id}
                    onClick={() => updateAgentField('modelProvider', m.id)}
                    className={`p-4 rounded-[var(--radius-md,4px)] border cursor-pointer transition-all ${
                      agent.modelProvider === m.id
                        ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30 ring-1 ring-blue-600'
                        : 'border-gray-200 dark:border-gray-800 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-gray-900 dark:text-white">{m.name}</span>
                      <span className="text-[10px] bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 px-1.5 py-0.5 rounded font-semibold">
                        {m.speed}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed">{m.desc}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-100 dark:border-gray-800">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Request Timeout Threshold: <strong className="font-mono text-blue-600">{agent.timeoutSeconds}s</strong>
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="30"
                    step="1"
                    value={agent.timeoutSeconds}
                    onChange={(e) => updateAgentField('timeoutSeconds', parseInt(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">If LLM fails to stream first token within this duration, fallback takes over.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Reasoning Effort Level
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'medium', 'high'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => updateAgentField('reasoningEffort', lvl)}
                        className={`h-8 text-xs font-semibold rounded-md border uppercase transition-colors ${
                          agent.reasoningEffort === lvl
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SKILL / PROMPT (Screenshot 18_05_51.png) */}
          {activeTab === 'prompt' && (
            <div className="space-y-6">
              {/* Prompt Hub Card */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    Prompt Hub <span className="text-red-500">*</span>
                  </h2>
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-600">
                    <button type="button" onClick={() => updateAgentField('systemPrompt', agent.systemPrompt + '\n// Enhanced policy')}>Generate</button>
                    <span>|</span>
                    <button type="button" onClick={() => updateAgentField('systemPrompt', agent.systemPrompt.trim() + '\nBe concise and professional.')}>Enhance</button>
                    <span>|</span>
                    <button type="button" onClick={() => alert('Viewing prompt version history...')}>Versions</button>
                    <span>|</span>
                    <button type="button" onClick={() => updateAgentField('systemPrompt', '')} className="text-red-500">Clear</button>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    rows={9}
                    value={agent.systemPrompt}
                    onChange={(e) => updateAgentField('systemPrompt', e.target.value)}
                    className="w-full p-4 font-mono text-xs border border-gray-200 dark:border-gray-700 rounded-[var(--radius-md,4px)] bg-gray-50/50 dark:bg-gray-950/40 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-blue-500 leading-relaxed"
                  />
                  <div className="text-right text-[11px] font-mono text-gray-400 mt-1">
                    {agent.systemPrompt.length} chars
                  </div>
                </div>
              </div>

              {/* Bottom 2 Cards: First Message & Context Text */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-3">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    First Message <span className="text-red-500">*</span>
                  </h3>
                  <textarea
                    rows={4}
                    value={agent.firstMessage}
                    onChange={(e) => updateAgentField('firstMessage', e.target.value)}
                    className="w-full p-3 text-xs border border-gray-200 dark:border-gray-700 rounded-[var(--radius-md,4px)] bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">Context Text</h3>
                    <button
                      type="button"
                      onClick={() => alert('Attach .md file dialog')}
                      className="px-2.5 py-1 text-xs font-semibold border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1"
                    >
                      Upload .md
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Additional context, knowledge base, or paste .md content..."
                    value={agent.contextText}
                    onChange={(e) => updateAgentField('contextText', e.target.value)}
                    className="w-full p-3 text-xs border border-gray-200 dark:border-gray-700 rounded-[var(--radius-md,4px)] bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Guardrails Card */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-3">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Forbidden Words & Compliance Guardrails</h3>
                <div className="flex flex-wrap gap-2 p-3 bg-gray-50 dark:bg-gray-800/40 rounded-lg border border-gray-100 dark:border-gray-800">
                  {agent.forbiddenWords.map((word) => (
                    <span
                      key={word}
                      className="px-2.5 py-1 text-xs bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 rounded-md border border-red-200 dark:border-red-900 flex items-center gap-1.5"
                    >
                      {word}
                      <button onClick={() => handleRemoveForbiddenWord(word)}>
                        <X className="w-3 h-3 hover:text-red-900" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add forbidden keyword..."
                    value={newForbiddenWord}
                    onChange={(e) => setNewForbiddenWord(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddForbiddenWord())}
                    className="h-8 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 flex-1 text-gray-900 dark:text-white"
                  />
                  <button
                    onClick={handleAddForbiddenWord}
                    type="button"
                    className="h-8 px-3 text-xs font-semibold bg-gray-800 hover:bg-gray-900 text-white rounded-md dark:bg-gray-700 dark:hover:bg-gray-600"
                  >
                    Add Guardrail
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: KNOWLEDGE (Screenshots 18_07_32.png & 18_07_56.png) */}
          {activeTab === 'knowledge' && (
            <div className="space-y-6">
              {/* Agent Config Top Card */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Agent Config</h2>

                <div className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800">
                  <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">Knowledge Search</span>
                  <input
                    type="checkbox"
                    checked={agent.knowledgeSearch}
                    onChange={(e) => updateAgentField('knowledgeSearch', e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">Knowledge Documents</span>
                  <button
                    type="button"
                    onClick={() => setAssignDocModalOpen(true)}
                    className="h-8 px-3.5 text-xs font-semibold rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 flex items-center gap-1"
                  >
                    + Assign Doc
                  </button>
                </div>
              </div>

              {/* Document Library Card matching screenshot 18_07_32.png */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300 flex items-center justify-center">
                      <Database className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">Document Library</h3>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                      {agent.knowledgeDocs.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search documents..."
                        className="h-8 pl-8 pr-3 text-xs border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                      />
                    </div>
                    <button className="p-2 border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-50">
                      <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
                    </button>
                  </div>
                </div>

                {/* Filter Pills matching screenshot */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {['All Documents', 'Pending', 'Processing', 'Completed', 'Failed', 'Paused'].map((pill, i) => (
                    <button
                      key={pill}
                      type="button"
                      className={`h-7 px-3 text-xs rounded-full font-medium whitespace-nowrap ${
                        i === 0
                          ? 'bg-blue-600 text-white font-semibold'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      {pill}
                    </button>
                  ))}
                </div>

                {/* 2-column doc card grid matching screenshot */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  {agent.knowledgeDocs.map((docName) => (
                    <div
                      key={docName}
                      className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between hover:border-gray-300"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-300 flex items-center justify-center font-bold text-xs">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[220px]">
                            {docName}
                          </div>
                          <div className="text-[11px] text-gray-400 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
                            <span className="text-green-600 font-semibold">Ready</span>
                            <span>• Added recently</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAssignDocModalOpen(true)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                          title="Assign to agents"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateAgentField('knowledgeDocs', agent.knowledgeDocs.filter((d) => d !== docName))}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                          title="Remove from agent"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: TOOLS & SUB-AGENTS (Screenshots 18_08_08.png & 18_08_31.png) */}
          {activeTab === 'tools' && (
            <div className="space-y-6">
              {/* Integrations & Connectors Card matching screenshot 18_08_08.png */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Integrations & Connectors</h2>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">AVAILABLE TO ATTACH</div>
                  {agent.integrations.map((integ) => (
                    <div
                      key={integ.id}
                      className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                          {integ.name.slice(0, 2)}
                        </div>
                        <div>
                          <span className="text-xs font-bold text-gray-900 dark:text-white">{integ.name}</span>
                          <span className="ml-2 text-[10px] px-2 py-0.5 rounded bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300 font-mono">
                            {integ.authType}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const updated = agent.integrations.map((i) =>
                            i.id === integ.id ? { ...i, enabled: !i.enabled } : i
                          );
                          updateAgentField('integrations', updated);
                        }}
                        className={`h-7 px-3 text-xs font-semibold rounded-md transition-colors ${
                          integ.enabled
                            ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300 border border-green-300'
                            : 'border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {integ.enabled ? '✓ Enabled' : '+ Enable'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tools Card */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">Tools</h3>
                  <button
                    type="button"
                    onClick={() => {
                      const newTool = 'new_custom_api_tool';
                      if (!agent.boundTools.includes(newTool)) {
                        updateAgentField('boundTools', [...agent.boundTools, newTool]);
                      }
                    }}
                    className="h-8 px-3 text-xs font-semibold rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    + Assign Tool
                  </button>
                </div>

                <div className="space-y-2">
                  {agent.boundTools.map((tool) => (
                    <div
                      key={tool}
                      className="p-3 rounded-lg border border-gray-200 dark:border-gray-800 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-blue-600" />
                        <span className="text-xs font-mono font-bold text-gray-900 dark:text-white">{tool}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 font-mono">
                          OpenAPI
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateAgentField('boundTools', agent.boundTools.filter((t) => t !== tool))}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sub-Agents Card matching screenshot 18_08_08.png & 18_08_21.png */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-gray-900 dark:text-white">Sub-Agents</h3>
                  <button
                    type="button"
                    onClick={() => setAddSubAgentModalOpen(true)}
                    className="h-8 px-3 text-xs font-semibold rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    + Add Sub-Agent
                  </button>
                </div>

                {agent.subAgents.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] space-y-2">
                    <Bot className="w-7 h-7 text-gray-400 mx-auto" />
                    <div className="text-xs font-bold text-gray-700 dark:text-gray-300">No sub-agents assigned</div>
                    <div className="text-[11px] text-gray-400 max-w-sm mx-auto">
                      Let this agent delegate work to other specialized agents in your workspace.
                    </div>
                    <button
                      type="button"
                      onClick={() => setAddSubAgentModalOpen(true)}
                      className="mt-2 h-7 px-3 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      + Add First Sub-Agent
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {agent.subAgents.map((sa) => (
                      <div key={sa.id} className="p-3 border rounded-lg flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-gray-900 dark:text-white">{sa.name}</div>
                          <div className="text-[11px] text-gray-500">{sa.routingDescription}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateAgentField('subAgents', agent.subAgents.filter((s) => s.id !== sa.id))}
                          className="text-gray-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: INTEGRATIONS */}
          {activeTab === 'integrations' && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Ecosystem Connectors</h2>
              <p className="text-xs text-gray-500">Enable real-time two-way synchronization for caller data and events.</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {[
                  { name: 'HubSpot CRM', status: 'Connected', desc: 'Auto-logs call outcomes, audio URLs, and transcript summaries.' },
                  { name: 'Google Calendar API', status: 'Connected', desc: 'Allows bot to check Sameer Kumar availability and book slots.' },
                  { name: 'Salesforce Enterprise', status: 'Available', desc: 'Updates Lead status and Opportunity stage automatically.' },
                  { name: 'Razorpay / Stripe', status: 'Available', desc: 'Generates secure single-use payment links via SMS.' }
                ].map((item) => (
                  <div key={item.name} className="p-4 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 dark:text-white">{item.name}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                        item.status === 'Connected' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 8: AUDIO / SILENCE */}
          {activeTab === 'audio' && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-6">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Telephony Audio & Silence Settings</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Silence Timeout (Barge-in speech end detection): <strong className="font-mono text-blue-600">{agent.silenceTimeoutMs}ms</strong>
                    </label>
                    <input
                      type="range"
                      min="400"
                      max="1200"
                      step="50"
                      value={agent.silenceTimeoutMs}
                      onChange={(e) => updateAgentField('silenceTimeoutMs', parseInt(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">Duration caller must remain quiet before agent considers the speech turn finished.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Noise Suppression DSP Level
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['low', 'medium', 'high'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => updateAgentField('noiseSuppression', lvl)}
                          className={`h-8 text-xs font-semibold rounded-md border uppercase ${
                            agent.noiseSuppression === lvl
                              ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold'
                              : 'border-gray-200 text-gray-600'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] space-y-2 text-xs">
                  <h3 className="font-bold text-gray-900 dark:text-white">Active Acoustic Codec</h3>
                  <div className="font-mono text-gray-600 dark:text-gray-300">• Protocol: SIP / WebRTC over TLS</div>
                  <div className="font-mono text-gray-600 dark:text-gray-300">• Audio Codec: {agent.codec}</div>
                  <div className="font-mono text-gray-600 dark:text-gray-300">• End-to-End Jitter Buffer: 20ms adaptive</div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: SIMULATOR / PHONE (Screenshot 18_08_51.png) */}
          {activeTab === 'simulator' && (
            <div className="space-y-6">
              {/* Card 1: Outbound Calling */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">Outbound Calling</h2>
                  <button type="button" className="text-xs text-blue-600 hover:underline">Release</button>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">ASSIGNED NUMBER</div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-mono font-bold">
                    <Phone className="w-3.5 h-3.5" />
                    <span>{agent.phone}</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Place Outbound Call */}
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Place Outbound Call</h3>
                <p className="text-xs text-gray-500">
                  Call will be placed from {agent.phone} via AI bridge.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Destination Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 919718594725"
                    className="w-full h-9 px-3 text-xs font-mono border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">Enter the full number with country code, no + or spaces.</p>
                </div>

                <button
                  type="button"
                  onClick={() => alert(`Placing test call to destination from ${agent.phone}...`)}
                  className="h-8 px-4 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" /> Call
                </button>
              </div>
            </div>
          )}

          {/* TAB 10: SESSIONS / LOGS (Screenshot 18_09_02.png) */}
          {activeTab === 'logs' && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <button className="h-7 px-3 text-xs font-bold rounded-full bg-blue-600 text-white">All (4)</button>
                  <button className="h-7 px-3 text-xs font-medium rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">Text (0)</button>
                  <button className="h-7 px-3 text-xs font-medium rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">Voice (4)</button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search sessions..."
                      className="h-8 pl-8 pr-3 text-xs border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    />
                  </div>
                  <button className="p-2 border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-50">
                    <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
                  </button>
                </div>
              </div>

              {/* Session rows matching screenshot 18_09_02.png */}
              <div className="space-y-2 pt-2">
                {[
                  { id: 'session_8c7f6603-293f-4d31-80f6-2b054bc09034', turns: 1, duration: '2m 43s', time: '1h ago' },
                  { id: 'session_512e38ff-01f2-48a0-97b5-7798b1a32991', turns: 2, duration: '3m 22s', time: '1h ago' },
                  { id: 'session_e29cd1e1-6114-411f-8290-6712399a88bc', turns: 2, duration: '1m 9s', time: '1h ago' },
                  { id: 'session_f381e7b2-9ac9-43c2-9011-8930129bc412', turns: 0, duration: '13s', time: '1h ago' },
                ].map((s) => (
                  <div
                    key={s.id}
                    onClick={() => setSelectedTranscriptCallId(s.id)}
                    className="p-3.5 rounded-[var(--radius-md,4px)] border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 flex items-center justify-between hover:border-blue-400 cursor-pointer transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center">
                        <Mic className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-gray-900 dark:text-white">{s.id.slice(0, 24)}...</span>
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                            • Idle
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">
                          Voice Session • WEB • {s.turns} turns • {s.duration} • Completed
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-gray-400">
                      <span>{s.time}</span>
                      <span className="text-blue-600 font-bold">→</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="text-center py-4 text-xs text-gray-400">
                You&apos;ve reached the beginning of session history • 4 total sessions
              </div>
            </div>
          )}

          {/* TAB 11: CONFIGURATION / WEBHOOKS (Screenshot 18_09_35.png) */}
          {activeTab === 'webhooks' && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">Agent Configuration (JSON)</h2>
                <button
                  type="button"
                  onClick={() => alert('Opening JSON inline raw editor...')}
                  className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                >
                  Edit
                </button>
              </div>

              {/* JSON code block matching screenshot 18_09_35.png */}
              <div className="p-4 rounded-[var(--radius-md,4px)] bg-gray-950 text-green-400 font-mono text-xs overflow-x-auto border border-gray-800 leading-relaxed">
                <pre>{JSON.stringify({
                  voice_mode_config: {
                    mode: agent.voiceMode,
                    realtime_provider: String(agent.realtimeProvider || "").toLowerCase(),
                    realtime_model: agent.realtimeModel,
                    realtime_voice: agent.realtimeVoice,
                    realtime_language: agent.realtimeLanguage,
                    fallback_to_cascaded: agent.fallbackToCascaded
                  },
                  model_config: {
                    model: agent.modelProvider,
                    temperature: agent.temperature,
                    max_tokens: agent.maxTokens,
                    sliding_window: agent.slidingWindow
                  },
                  telephony: {
                    phone: agent.phone,
                    silence_timeout_ms: agent.silenceTimeoutMs,
                    noise_suppression: agent.noiseSuppression
                  }
                }, null, 2)}</pre>
              </div>
            </div>
          )}

          {/* TAB 12: POST-CALL ACTIONS */}
          {activeTab === 'postcall' && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)] p-6 space-y-4">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Post-Call Automated Actions</h2>
              <p className="text-xs text-gray-500">Trigger multi-channel dispatch and CRM deal updates immediately following call completion.</p>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)]">
                  <div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white">Send Instant WhatsApp Confirmation</div>
                    <div className="text-xs text-gray-500">Sends apartment brochure and appointment confirmation via WhatsApp Cloud API.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={agent.postCallWhatsapp}
                    onChange={(e) => updateAgentField('postCallWhatsapp', e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)]">
                  <div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white">Send SMS Calendar Invitation</div>
                    <div className="text-xs text-gray-500">Dispatches Google Calendar invite link to caller&apos;s mobile number.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={agent.postCallSms}
                    onChange={(e) => updateAgentField('postCallSms', e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-md,4px)]">
                  <div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white">Sync Deal Stage & Transcript to HubSpot</div>
                    <div className="text-xs text-gray-500">Automatically creates Deal card and attaches call audio recording URL.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={agent.postCallCrmSync}
                    onChange={(e) => updateAgentField('postCallCrmSync', e.target.checked)}
                    className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FLOATING AGENT SANDBOX (Screenshots 18_08_51.png & 18_09_02.png) */}
      {isSandboxOpen && (
        <div className="fixed bottom-4 right-4 z-40 w-96 max-w-[90vw] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="p-3.5 bg-gray-50 dark:bg-gray-850 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-amber-500 font-bold">⚡</span>
              <span className="text-xs font-bold text-gray-900 dark:text-white">Agent Sandbox</span>
            </div>
            <button
              onClick={() => setIsSandboxOpen(false)}
              className="p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sandbox Chat Body with Illustration matching screenshot */}
          <div className="h-80 overflow-y-auto p-4 space-y-3 bg-gray-50/50 dark:bg-gray-950/40">
            {sandboxMessages.length <= 1 && (
              <div className="text-center py-6 space-y-2">
                <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-950/60 mx-auto flex items-center justify-center text-blue-600">
                  <Bot className="w-8 h-8" />
                </div>
                <div className="text-xs font-bold text-gray-900 dark:text-white">Let&apos;s test your agent!</div>
                <div className="text-[11px] text-gray-400">Speak into your mic or type a message below.</div>
              </div>
            )}

            {sandboxMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] p-3 rounded-[var(--radius-md,4px)] text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-br-none'
                      : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-bl-none shadow-xs'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Sandbox Input Bar matching screenshot */}
          <div className="p-3 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 space-y-2">
            <div className="flex gap-2 items-center">
              <button
                type="button"
                onClick={() => setIsSandboxMicActive(!isSandboxMicActive)}
                className={`p-2 rounded-lg transition-colors ${
                  isSandboxMicActive
                    ? 'bg-red-600 text-white animate-pulse'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                }`}
                title="Microphone"
              >
                {isSandboxMicActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                placeholder="Type a message..."
                value={sandboxInput}
                onChange={(e) => setSandboxInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSandboxSend()}
                className="h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50/50 dark:bg-gray-800 flex-1 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={handleSandboxSend}
                className="h-9 w-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-center text-[10px] text-gray-400 font-medium">
              Powered by ORBIT Engine ⚡
            </div>
          </div>
        </div>
      )}

      {/* Sub-Agent Modal (Screenshot 18_08_21.png) */}
      {addSubAgentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">Add Sub-Agent</h3>
              <button onClick={() => setAddSubAgentModalOpen(false)}>
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Delegate work to another agent. You can override how that agent is described to the orchestrator.
            </p>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Sub-Agent
              </label>
              <select
                value={subAgentName}
                onChange={(e) => setSubAgentName(e.target.value)}
                className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
              >
                <option value="">Select an active agent...</option>
                <option value="Escalation Specialist">Escalation Specialist</option>
                <option value="Billing Dispute Resolver">Billing Dispute Resolver</option>
                <option value="Sameer Kumar Scheduling Assistant">Sameer Kumar Scheduling Assistant</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Routing Description Override
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Use this agent for refunds and billing disputes..."
                value={subAgentDesc}
                onChange={(e) => setSubAgentDesc(e.target.value)}
                className="w-full p-2.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddSubAgentModalOpen(false)}
                className="h-8 px-4 text-xs font-medium border border-gray-200 dark:border-gray-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (subAgentName) {
                    updateAgentField('subAgents', [
                      ...agent.subAgents,
                      { id: `sa-${Date.now()}`, name: subAgentName, routingDescription: subAgentDesc || 'General delegation' }
                    ]);
                  }
                  setAddSubAgentModalOpen(false);
                }}
                className="h-8 px-4 text-xs font-bold rounded-lg bg-blue-600 text-white"
              >
                Add Sub-Agent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Doc Modal (Screenshot 18_07_56.png) */}
      {assignDocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[var(--radius-lg,8px)] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Agent Assignments</h3>
                <div className="text-[11px] text-gray-500">Attach document to active workspace agents</div>
              </div>
              <button onClick={() => setAssignDocModalOpen(false)}>
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>

            <div className="flex border-b border-gray-200 dark:border-gray-800 text-xs">
              <button className="pb-2 border-b-2 border-blue-600 font-bold text-blue-600">Assign To Agents</button>
              <button className="pb-2 px-4 text-gray-500">Remove (2)</button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Pick agents to assign...
              </label>
              <select className="w-full h-9 px-3 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800">
                <option value="all">All Real Estate Agents</option>
                <option value="sameer">Sameer Kumar Scheduling Assistant</option>
                <option value="inbound">Sarah - Inbound Concierge</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setAssignDocModalOpen(false)}
              className="w-full h-8 px-4 text-xs font-bold rounded-lg bg-blue-600 text-white"
            >
              Assign Document
            </button>
          </div>
        </div>
      )}

      {/* Transcript Modal */}
      {selectedTranscriptCallId && (
        <VoiceDiarizedTranscriptModal
          callId={selectedTranscriptCallId}
          onClose={() => setSelectedTranscriptCallId(null)}
        />
      )}
    </div>
  );
}

export default function AgentProfilePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-gray-500">Loading Agent Configuration Studio...</div>}>
      <AgentProfileContent />
    </Suspense>
  );
}
