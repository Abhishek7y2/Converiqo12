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
}

export const voiceAgentService = new VoiceAgentService();
export default voiceAgentService;
