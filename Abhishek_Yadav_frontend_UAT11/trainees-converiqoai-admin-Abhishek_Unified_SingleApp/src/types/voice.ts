export interface VoiceAgent {
  id: string;
  name: string;
  role: string;
  department: string;
  personaTitle: string;
  provider: 'ElevenLabs' | 'Retell' | 'OpenAI' | 'Cartesia' | 'Gemini' | 'Sarvam AI';
  voiceName: string;
  voiceId?: string;
  phone: string;
  status: 'active' | 'draft' | 'paused' | 'archived';
  lastActivity: string;
  callsHandled: number;
  successRate: number;
  avgLatencyMs: number;
  avatarUrl: string;
  avatarBg: string;
  description?: string;
  speakingRate?: number;
  stability?: number;
  interruptionSensitivity?: 'gentle' | 'balanced' | 'aggressive';
  backgroundAmbience?: 'none' | 'subtle_office' | 'coffee_shop';
  modelProvider?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  greetingMessage?: string;
  fallbackMessage?: string;
  forbiddenWords?: string[];
  knowledgeDocs?: string[];
  boundTools?: string[];
  noiseSuppression?: 'low' | 'medium' | 'high';
  silenceTimeoutMs?: number;
  webhookUrl?: string;
  postCallSms?: boolean;
  postCallCrmSync?: boolean;
  isRunnable?: boolean;
  executionStatus?: string;
  executionBlocker?: string;
}

export interface VoiceCampaign {
  id: string;
  name: string;
  assignedAgent: string;
  assignedAgentId: string;
  totalContacts: number;
  completedCalls: number;
  successfulCalls: number;
  status: 'active' | 'scheduled' | 'completed' | 'draft';
  progress: number;
  startTime: string;
  concurrencyLimit: number;
  callerId: string;
  objective?: string;
  answeredCalls?: number;
  voicemailCalls?: number;
  busyCalls?: number;
  failedCalls?: number;
}

export interface LiveCallSession {
  id: string;
  callSid: string;
  callerNumber: string;
  callerName: string;
  agentName: string;
  agentId?: string;
  duration: string;
  durationSeconds: number;
  timestamp?: string;
  status: 'active' | 'completed' | 'transferred' | 'failed';
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
  liveSnippet: string;
  interventionState?: 'none' | 'listening' | 'whispering' | 'taken_over';
  cost?: string;
}

export interface IntegrationConnector {
  id: string;
  name: string;
  description: string;
  category: 'CRM' | 'Telephony' | 'Calendar' | 'Payment' | 'Messaging';
  icon: string;
  status: 'connected' | 'available' | 'requires_auth';
  lastSync?: string;
  connectedAccounts?: number;
}

export interface OpenApiToolDefinition {
  id: string;
  name: string;
  description: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  parameters: {
    name: string;
    type: 'string' | 'number' | 'boolean' | 'object';
    description: string;
    required: boolean;
  }[];
  enabledAgentsCount: number;
  authRequired: boolean;
}

export interface CredentialSecret {
  id: string;
  name: string;
  service: string;
  maskedKey: string;
  status: 'active' | 'expiring' | 'expired';
  createdAt: string;
  lastUsed: string;
}

export interface KnowledgeDocument {
  id: string;
  fileName: string;
  fileSize: string;
  chunkCount: number;
  tokenCount: number;
  status: 'ready' | 'vectorizing' | 'failed';
  lastUpdated: string;
  category: string;
}
