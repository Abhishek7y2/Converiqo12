import apiClient from './api/api-client';

export interface InboxCitation {
  id: number;
  chunkId?: string;
  documentId?: string;
  fileName: string;
  heading?: string | null;
  pageNumber?: number | null;
  snippet?: string;
}

export interface BackendInboxConversation {
  id: string;
  tenantId: string;
  channel: 'WHATSAPP' | 'SMS' | 'CALL' | 'EMAIL' | 'WEBCHAT' | string;
  channelConversationId?: string | null;
  participantPhone?: string | null;
  participantEmail?: string | null;
  participantName?: string | null;
  contactId?: string | null;
  leadId?: string | null;
  assignedUserId?: string | null;
  status: string;
  isRead: boolean;
  unreadCount: number;
  lastActivityAt: string;
  lastMessagePreview?: string | null;
  lastMessageDirection?: string | null;
  metadata?: Record<string, any> | null;
  contact?: { id: string; name?: string; phone?: string; email?: string } | null;
  lead?: { id: string; name?: string; phone?: string; email?: string; status?: string } | null;
  assignedUser?: { id: string; firstName?: string; lastName?: string; email?: string } | null;
}

export interface BackendInboxActivity {
  id: string;
  tenantId: string;
  conversationId: string;
  channel: string;
  activityType: string;
  direction: 'INBOUND' | 'OUTBOUND' | 'MISSED' | string;
  senderType: 'CUSTOMER' | 'AGENT' | 'SYSTEM' | 'BOT' | string;
  senderId?: string | null;
  body: string;
  timestamp: string;
  metadata?: {
    agentName?: string;
    callSid?: string;
    ragRunId?: string;
    classification?: string;
    grounded?: boolean;
    citations?: InboxCitation[];
    [key: string]: any;
  } | null;
}

class InboxService {
  async listConversations(params?: {
    channel?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: BackendInboxConversation[]; pagination: any }> {
    const res = await apiClient.get('/api/v1/inbox/conversations', { params });
    const data = res.data?.data ?? res.data;
    return {
      items: Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [],
      pagination: data?.pagination ?? null,
    };
  }

  async listActivities(
    conversationId: string,
    params?: { page?: number; limit?: number }
  ): Promise<{ items: BackendInboxActivity[]; pagination: any }> {
    const res = await apiClient.get(`/api/v1/inbox/conversations/${conversationId}/activities`, {
      params,
    });
    const data = res.data?.data ?? res.data;
    return {
      items: Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [],
      pagination: data?.pagination ?? null,
    };
  }

  async assignConversation(conversationId: string, assignedUserId: string | null) {
    const res = await apiClient.patch(`/api/v1/inbox/conversations/${conversationId}/assign`, {
      assignedUserId,
    });
    return res.data;
  }

  async updateStatus(conversationId: string, status: string) {
    const res = await apiClient.patch(`/api/v1/inbox/conversations/${conversationId}/status`, {
      status,
    });
    return res.data;
  }

  async updateReadStatus(conversationId: string, isRead: boolean) {
    const res = await apiClient.patch(`/api/v1/inbox/conversations/${conversationId}/read`, {
      isRead,
    });
    return res.data;
  }

  async ingestActivity(payload: {
    channel: string;
    channelConversationId?: string;
    participantPhone?: string;
    participantName?: string;
    activityType?: string;
    direction: 'INBOUND' | 'OUTBOUND';
    senderType: 'CUSTOMER' | 'AGENT' | 'SYSTEM' | 'BOT';
    body: string;
    idempotencyKey?: string;
    metadata?: Record<string, any>;
  }) {
    const res = await apiClient.post('/api/v1/inbox/ingest', payload);
    return res.data;
  }

  async createWsTicket(): Promise<string> {
    const res = await apiClient.post('/api/v1/inbox/ticket');
    const ticket = res.data?.data?.ticket ?? res.data?.ticket;
    if (!ticket) throw new Error('Failed to obtain WebSocket ticket');
    return ticket;
  }

  getWsUrl(ticket: string): string {
    const apiBase =
      (apiClient.defaults.baseURL as string) ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:8000';
    const wsBase = apiBase.replace(/^http/i, 'ws').replace(/\/$/, '');
    return `${wsBase}/ws/v1/inbox?ticket=${encodeURIComponent(ticket)}`;
  }
}

export const inboxService = new InboxService();
