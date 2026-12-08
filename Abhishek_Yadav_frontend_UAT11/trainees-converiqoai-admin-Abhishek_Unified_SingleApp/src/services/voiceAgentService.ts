import apiClient from '@/services/api/api-client';
import { VoiceAgent } from '@/types/voice';

export interface CustomToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  required: boolean;
}

export interface CustomTool {
  id: string;
  tenantId?: string;
  name: string;
  description: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  endpoint: string;
  parameters: CustomToolParameter[];
  timeoutMs: number;
  status: 'Active' | 'Testing' | 'Disabled';
  authRequired: boolean;
  enabledAgentsCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  message: string;
  meta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface SingleResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

class VoiceAgentService {
  // =========================================================================
  // VOICE AGENTS
  // =========================================================================

  async getAgents(params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
    department?: string;
  }): Promise<PaginatedResponse<VoiceAgent>> {
    const res = await apiClient.get<PaginatedResponse<VoiceAgent>>('/api/v1/voice/agents', { params });
    return res.data;
  }

  async getAgentById(id: string): Promise<SingleResponse<VoiceAgent>> {
    const res = await apiClient.get<SingleResponse<VoiceAgent>>(`/api/v1/voice/agents/${id}`);
    return res.data;
  }

  async createAgent(payload: Partial<VoiceAgent>): Promise<SingleResponse<VoiceAgent>> {
    const res = await apiClient.post<SingleResponse<VoiceAgent>>('/api/v1/voice/agents', payload);
    return res.data;
  }

  async updateAgent(id: string, payload: Partial<VoiceAgent>): Promise<SingleResponse<VoiceAgent>> {
    const res = await apiClient.patch<SingleResponse<VoiceAgent>>(`/api/v1/voice/agents/${id}`, payload);
    return res.data;
  }

  async deleteAgent(id: string): Promise<{ success: boolean; data: { id: string; deleted: boolean } }> {
    const res = await apiClient.delete<{ success: boolean; data: { id: string; deleted: boolean } }>(
      `/api/v1/voice/agents/${id}`
    );
    return res.data;
  }

  async assembleAgentContext(
    id: string,
    payload: {
      query?: string;
      callerPhone?: string;
      variables?: Record<string, any>;
      maxContextTokens?: number;
    }
  ): Promise<SingleResponse<any>> {
    const res = await apiClient.post<SingleResponse<any>>(`/api/v1/voice/agents/${id}/context`, payload);
    return res.data;
  }

  // =========================================================================
  // CUSTOM TOOLS
  // =========================================================================

  async getTools(params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: string;
  }): Promise<PaginatedResponse<CustomTool>> {
    const res = await apiClient.get<PaginatedResponse<CustomTool>>('/api/v1/voice/tools', { params });
    return res.data;
  }

  async getToolById(id: string): Promise<SingleResponse<CustomTool>> {
    const res = await apiClient.get<SingleResponse<CustomTool>>(`/api/v1/voice/tools/${id}`);
    return res.data;
  }

  async createTool(payload: Partial<CustomTool>): Promise<SingleResponse<CustomTool>> {
    const res = await apiClient.post<SingleResponse<CustomTool>>('/api/v1/voice/tools', payload);
    return res.data;
  }

  async updateTool(id: string, payload: Partial<CustomTool>): Promise<SingleResponse<CustomTool>> {
    const res = await apiClient.patch<SingleResponse<CustomTool>>(`/api/v1/voice/tools/${id}`, payload);
    return res.data;
  }

  async deleteTool(id: string): Promise<{ success: boolean; data: { id: string; deleted: boolean } }> {
    const res = await apiClient.delete<{ success: boolean; data: { id: string; deleted: boolean } }>(
      `/api/v1/voice/tools/${id}`
    );
    return res.data;
  }

  async executeTool(id: string, parameters: Record<string, any>): Promise<any> {
    const res = await apiClient.post(`/api/v1/voice/tools/${id}/execute`, parameters);
    return res.data;
  }

  // =========================================================================
  // VOICE AI DASHBOARD METRICS & TELEMETRY
  // =========================================================================

  async getDashboardMetrics(params?: {
    dateRange?: string;
    granularity?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<SingleResponse<any>> {
    const res = await apiClient.get<SingleResponse<any>>('/api/v1/voice/dashboard/metrics', { params });
    return res.data;
  }

  async exportDashboardCSV(dateRange = '7d', startDate?: string, endDate?: string): Promise<string> {
    const res = await apiClient.get<string>('/api/v1/voice/dashboard/export', {
      params: { dateRange, startDate, endDate },
      responseType: 'text',
    });
    return res.data;
  }

  async playAgentSample(agentId: string, text?: string, languageCode = 'en-IN'): Promise<SingleResponse<{
    agentId: string;
    agentName: string;
    text: string;
    audioBase64: string;
    audioMimeType: string;
    ttsMs: number;
  }>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/agents/sample', {
      agentId,
      text,
      languageCode,
    });
    return res.data;
  }
  async sendSimulatorChat(
    message: string,
    history: Array<{ role?: string; sender?: string; content?: string; text?: string }> = [],
    options: {
      agentId?: string;
      agentName?: string;
      systemPrompt?: string;
      model?: string;
      languageCode?: string;
      temperature?: number;
      callerPhone?: string;
    } = {}
  ): Promise<SingleResponse<{
    reply: string;
    audioBase64: string;
    audioMimeType: string;
    latency: {
      llmMs: number;
      ttsMs: number;
      retrievalMs?: number;
      totalMs: number;
    };
    model: string;
    provider: string;
    citations?: Array<{
      id: number;
      chunkId: string;
      documentId: string;
      fileName: string;
      heading: string | null;
      pageNumber: number | null;
      snippet: string;
    }>;
    ragRunId?: string;
    classification?: string;
    grounded?: boolean;
  }>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/playground/chat', {
      message,
      history,
      ...options,
    });
    return res.data;
  }

  async sendSimulatorChatStream(
    message: string,
    history: Array<{ role?: string; sender?: string; content?: string; text?: string }> = [],
    options: {
      agentId?: string;
      agentName?: string;
      systemPrompt?: string;
      model?: string;
      languageCode?: string;
      temperature?: number;
      callerPhone?: string;
    } = {},
    callbacks: {
      onToken?: (data: { token: string }) => void;
      onAudio?: (data: { index: number; totalPackets?: number; text: string; audioBase64: string; ttsMs?: number }) => void;
      onDone?: (data: {
        reply: string;
        citations?: any[];
        grounded?: boolean;
        llmMs?: number;
        retrievalMs?: number;
        ttsMs?: number;
        totalMs?: number;
      }) => void;
    } = {}
  ): Promise<void> {
    const apiBase =
      typeof window !== 'undefined' && window.location.hostname === 'adminabhishek.converiqo.tech'
        ? 'https://py-adminabhishek.converiqo.tech'
        : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
    const tenantId = typeof window !== 'undefined' ? localStorage.getItem('tenant_id') : null;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (tenantId) headers['x-tenant-id'] = tenantId;

    try {
      const res = await fetch(`${apiBase.replace(/\/$/, '')}/api/v1/voice/playground/chat-stream`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ message, history, ...options }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Streaming chat failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let sawDone = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          const lines = block.split(/\r?\n/);
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;
          try {
            const parsed = JSON.parse(dataLine);
            if (eventName === 'token') callbacks.onToken?.(parsed);
            else if (eventName === 'audio') callbacks.onAudio?.(parsed);
            else if (eventName === 'done') {
              sawDone = true;
              callbacks.onDone?.(parsed);
            } else if (eventName === 'error') {
              throw new Error(parsed?.message || 'SSE error');
            }
          } catch (err) {
            if (eventName === 'error') throw err;
          }
        }
      }

      if (!sawDone) {
        throw new Error('SSE stream ended without done event');
      }
    } catch {
      // Fallback to authenticated apiClient /chat (handles token refresh + cookies automatically)
      const fallback = await this.sendSimulatorChat(message, history, options);
      const d = fallback?.data;
      if (!d?.reply) {
        throw new Error('Backend chat response empty');
      }
      callbacks.onToken?.({ token: d.reply });
      if (d.audioBase64) {
        callbacks.onAudio?.({
          index: 0,
          totalPackets: 1,
          text: d.reply,
          audioBase64: d.audioBase64,
          ttsMs: d.latency?.ttsMs,
        });
      }
      callbacks.onDone?.({
        reply: d.reply,
        citations: d.citations,
        grounded: d.grounded,
        llmMs: d.latency?.llmMs,
        retrievalMs: d.latency?.retrievalMs,
        ttsMs: d.latency?.ttsMs,
        totalMs: d.latency?.totalMs,
      });
    }
  }

  async getPlaygroundStatus(): Promise<SingleResponse<any>> {
    const res = await apiClient.get<SingleResponse<any>>('/api/v1/voice/playground/status');
    return res.data;
  }

  async getPlaygroundToken(roomName: string, participantName = 'Caller User'): Promise<SingleResponse<{ token: string; roomName?: string }>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/playground/token', {
      roomName,
      participantName,
    });
    return res.data;
  }

  async createPlaygroundLead(payload: Record<string, any>): Promise<SingleResponse<any>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/playground/lead', payload);
    return res.data;
  }

  async uploadPlaygroundRecording(payload: {
    callSid: string;
    leadId?: string;
    audioBase64?: string;
    mimeType?: string;
    durationSeconds?: number;
    transcriptTurns?: any[];
    agentName?: string;
    callerName?: string;
  }): Promise<SingleResponse<any>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/playground/recording', payload);
    return res.data;
  }

  async getSessions(): Promise<SingleResponse<any[]>> {
    const res = await apiClient.get<SingleResponse<any[]>>('/api/v1/voice/sessions');
    return res.data;
  }

  async getSessionDetails(id: string): Promise<SingleResponse<any>> {
    const res = await apiClient.get<SingleResponse<any>>(`/api/v1/voice/sessions/${encodeURIComponent(id)}`);
    return res.data;
  }

  async testWebhook(webhookUrl: string, eventType = 'call.started'): Promise<SingleResponse<{
    delivered: boolean;
    statusCode: number;
    response: string;
    latencyMs: number;
  }>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/webhooks/test', {
      webhookUrl,
      eventType,
    });
    return res.data;
  }

  async initiateOutboundCall(payload: {
    toNumber: string;
    leadName?: string;
    agentName?: string;
    agentId?: string;
    modelProvider?: string;
  }): Promise<SingleResponse<any>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/telephony/twilio/call', {
      ...payload,
    });
    return res.data;
  }

  // =========================================================================
  // VOICE CAMPAIGNS (CRM TELEPHONY CAMPAIGNS)
  // =========================================================================

  async getCampaigns(): Promise<SingleResponse<any[]>> {
    const res = await apiClient.get<SingleResponse<any[]>>('/api/v1/voice/campaigns');
    return res.data;
  }

  async getCampaignById(id: string): Promise<SingleResponse<any>> {
    const res = await apiClient.get<SingleResponse<any>>(`/api/v1/voice/campaigns/${id}`);
    return res.data;
  }

  async createCampaign(payload: Record<string, any>): Promise<SingleResponse<any>> {
    const res = await apiClient.post<SingleResponse<any>>('/api/v1/voice/campaigns', payload);
    return res.data;
  }

  async updateCampaign(id: string, payload: Record<string, any>): Promise<SingleResponse<any>> {
    const res = await apiClient.patch<SingleResponse<any>>(`/api/v1/voice/campaigns/${id}`, payload);
    return res.data;
  }

  async deleteCampaign(id: string): Promise<SingleResponse<{ id: string; deleted: boolean }>> {
    const res = await apiClient.delete<SingleResponse<{ id: string; deleted: boolean }>>(`/api/v1/voice/campaigns/${id}`);
    return res.data;
  }

  async sendVoiceChatMessage(payload: {
    message: string;
    sessionId?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }): Promise<{
    success: boolean;
    reply: string;
    spokenReply?: string;
    citations?: Array<{ title?: string; source?: string; pageNumber?: number; heading?: string }>;
    intent?: string;
    toolCalls?: string[];
  }> {
    const res = await apiClient.post('/api/v1/voice/chats/message', payload);
    return res.data;
  }

  async transcribePlaygroundAudio(payload: {
    audioBase64: string;
    mimeType?: string;
    languageCode?: string;
  }): Promise<{ success: boolean; data: { transcript: string; sttMs: number; languageCode: string } }> {
    const res = await apiClient.post('/api/v1/voice/playground/stt', payload);
    return res.data;
  }
}

export const voiceAgentService = new VoiceAgentService();
export default voiceAgentService;
