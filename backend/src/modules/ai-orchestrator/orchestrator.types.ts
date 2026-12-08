export type QueryClassification = 'CHITCHAT' | 'STATIC_KB' | 'DYNAMIC_TXN' | 'HYBRID';

export type OrchestratorChannel = 'PLAYGROUND' | 'VOICE_TWILIO' | 'WEB_CHAT' | 'WHATSAPP' | 'CRM';

export interface EvidenceCitation {
  id: number;
  chunkId: string;
  documentId: string;
  fileName: string;
  heading: string | null;
  pageNumber: number | null;
  snippet: string;
}

export interface DynamicToolResult {
  toolName: string;
  status: 'OK' | 'NOT_FOUND' | 'VERIFICATION_REQUIRED' | 'ERROR';
  summary: string;
  data?: Record<string, any>;
}

export interface OrchestratorRequest {
  tenantId: string | null;
  channel: OrchestratorChannel;
  query: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  agentId?: string;
  agentName?: string;
  baseSystemPrompt?: string;
  allowedDocumentIds?: string[];
  sessionId?: string;
  callerPhone?: string;
  modelProvider?: 'sarvam' | 'gemini';
  modelName?: string;
  temperature?: number;
  stripCitationsForSpeech?: boolean;
}

export interface OrchestratorResponse {
  ragRunId: string;
  classification: QueryClassification;
  reply: string;
  spokenReply: string;
  citations: EvidenceCitation[];
  dynamicTools: DynamicToolResult[];
  model: string;
  provider: string;
  timings: {
    retrievalMs: number;
    dynamicToolsMs: number;
    llmMs: number;
    totalMs: number;
  };
  grounded: boolean;
}
