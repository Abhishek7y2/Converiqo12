import { OrchestratorRequest } from './orchestrator.types';

/**
 * Reusable channel adapters normalizing channel-specific payloads into OrchestratorRequest.
 * Enables Playground, Twilio Voice, WhatsApp, Web Chat, and CRM to share one KnowledgeOrchestrator.
 */

export function toPlaygroundRequest(params: {
  tenantId: string | null;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  agentName?: string;
  systemPrompt?: string;
  allowedDocumentIds?: string[];
  callerPhone?: string;
  sessionId?: string;
  model?: string;
  temperature?: number;
}): OrchestratorRequest {
  const modelStr = String(params.model || '').toLowerCase();
  return {
    tenantId: params.tenantId,
    channel: 'PLAYGROUND',
    query: params.message,
    history: params.history,
    agentName: params.agentName,
    baseSystemPrompt: params.systemPrompt,
    allowedDocumentIds: params.allowedDocumentIds,
    callerPhone: params.callerPhone,
    sessionId: params.sessionId,
    modelProvider: modelStr.includes('gemini') ? 'gemini' : 'sarvam',
    modelName: params.model,
    temperature: params.temperature ?? 0.6,
  };
}

export function toTwilioVoiceRequest(params: {
  tenantId: string | null;
  speechResult: string;
  agentName: string;
  baseSystemPrompt?: string;
  allowedDocumentIds?: string[];
  callerPhone?: string;
  modelProvider?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): OrchestratorRequest {
  return {
    tenantId: params.tenantId,
    channel: 'VOICE_TWILIO',
    query: params.speechResult,
    history: params.history ?? [],
    agentName: params.agentName,
    baseSystemPrompt: params.baseSystemPrompt,
    allowedDocumentIds: params.allowedDocumentIds,
    callerPhone: params.callerPhone,
    modelProvider: String(params.modelProvider || '').toLowerCase().includes('gemini')
      ? 'gemini'
      : 'sarvam',
    stripCitationsForSpeech: true,
  };
}

export function toWhatsAppRequest(params: {
  tenantId: string;
  messageText: string;
  customerPhone: string;
  allowedDocumentIds?: string[];
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): OrchestratorRequest {
  return {
    tenantId: params.tenantId,
    channel: 'WHATSAPP',
    query: params.messageText,
    history: params.history,
    allowedDocumentIds: params.allowedDocumentIds,
    callerPhone: params.customerPhone,
    modelProvider: 'sarvam',
  };
}

export function toWebChatRequest(params: {
  tenantId: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  allowedDocumentIds?: string[];
}): OrchestratorRequest {
  return {
    tenantId: params.tenantId,
    channel: 'WEB_CHAT',
    query: params.message,
    history: params.history,
    allowedDocumentIds: params.allowedDocumentIds,
    modelProvider: 'gemini',
  };
}

export function toCrmCopilotRequest(params: {
  tenantId: string;
  query: string;
  callerPhone?: string;
}): OrchestratorRequest {
  return {
    tenantId: params.tenantId,
    channel: 'CRM',
    query: params.query,
    callerPhone: params.callerPhone,
    modelProvider: 'gemini',
  };
}
