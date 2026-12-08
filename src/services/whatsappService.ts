import apiClient from '@/services/api/api-client';

export type WhatsAppChatStatus = 'OPEN' | 'RESOLVED' | 'ARCHIVED' | 'BLOCKED';
export type MessageDirection = 'INBOUND' | 'OUTBOUND';
export type WhatsAppMessageType =
  | 'TEXT'
  | 'IMAGE'
  | 'VIDEO'
  | 'DOCUMENT'
  | 'AUDIO'
  | 'INTERACTIVE'
  | 'TEMPLATE'
  | 'LOCATION'
  | 'CONTACTS';
export type WhatsAppDeliveryStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export interface ServiceWindowStatus {
  isOpen: boolean;
  expiresAt: string | null;
  remainingSeconds: number;
  lastInboundAt: string | null;
}

export interface ContactPersona {
  type: 'CONTACT' | 'LEAD' | 'ANONYMOUS';
  id: string | null;
  name: string;
  email: string | null;
  phone: string;
  company?: string | null;
  role?: string | null;
  subStatus?: string | null;
  score?: number | null;
  status: string;
}

export interface WhatsAppMessageItem {
  id: string;
  tenantId: string;
  conversationId: string;
  providerMessageId?: string | null;
  direction: MessageDirection;
  type: WhatsAppMessageType;
  body?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  templateName?: string | null;
  status: WhatsAppDeliveryStatus;
  errorMessage?: string | null;
  errorCode?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppConversationItem {
  id: string;
  tenantId: string;
  accountId: string;
  phoneNumberId: string;
  customerPhone: string;
  normalizedCustomerPhone: string;
  customerName?: string | null;
  contactId?: string | null;
  leadId?: string | null;
  assignedUserId?: string | null;
  unreadCount: number;
  status: WhatsAppChatStatus;
  lastInboundAt?: string | null;
  serviceWindowExpiresAt?: string | null;
  lastMessageText?: string | null;
  lastMessageTime?: string | null;
  lastMessageDirection?: MessageDirection | null;
  createdAt: string;
  updatedAt: string;
  serviceWindow: ServiceWindowStatus;
  persona: ContactPersona;
  assignedUser?: {
    id: string;
    firstName: string;
    lastName?: string;
    email: string;
  } | null;
  phoneNumber?: {
    phoneNumberId: string;
    displayPhoneNumber: string;
    verifiedName?: string | null;
  } | null;
}

export interface WhatsAppDashboardMetrics {
  accountsCount: number;
  phoneNumbersCount: number;
  totalConversations: number;
  openConversations: number;
  resolvedConversations: number;
  totalInboundMessages: number;
  totalOutboundMessages: number;
  serviceWindowsOpen: number;
  serviceWindowsExpired: number;
  phoneNumbers: Array<{
    phoneNumberId: string;
    displayPhoneNumber: string;
    verifiedName: string | null;
    qualityRating: string;
    status: string;
  }>;
}

export interface ListConversationsParams {
  page?: number;
  limit?: number;
  status?: WhatsAppChatStatus | 'ALL';
  assignedUserId?: string;
  phoneNumberId?: string;
  search?: string;
}

export interface ListConversationsResponse {
  success: boolean;
  items: WhatsAppConversationItem[];
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface SendMessagePayload {
  type: 'TEXT' | 'TEMPLATE' | 'IMAGE' | 'DOCUMENT' | 'VIDEO' | 'AUDIO';
  text?: string;
  templateName?: string;
  templateLanguage?: string;
  templateComponents?: any;
  mediaUrl?: string;
  mediaType?: string;
}

export type QuickActionType = 'RESOLVE' | 'REOPEN' | 'ARCHIVE' | 'ASSIGN' | 'BLOCK';

// =========================================================================
// Sprint 11: Templates, Campaigns & Flows Frontend Types
// =========================================================================

export type WhatsAppTemplateCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
export type WhatsAppTemplateStatus =
  | 'DRAFT'
  | 'PENDING_SUBMISSION'
  | 'META_PENDING'
  | 'META_APPROVED'
  | 'META_REJECTED'
  | 'PAUSED'
  | 'DISABLED';

export interface TemplateButton {
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'FLOW';
  text: string;
  url?: string;
  phoneNumber?: string;
  flowId?: string;
}

export interface WhatsAppTemplateItem {
  id: string;
  tenantId: string;
  name: string;
  category: WhatsAppTemplateCategory;
  language: string;
  status: WhatsAppTemplateStatus;
  metaTemplateId?: string | null;
  headerType?: string | null;
  headerText?: string | null;
  bodyText: string;
  footerText?: string | null;
  buttons?: TemplateButton[];
  variableSamples?: Record<string, string>;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTemplatePayload {
  name: string;
  category?: WhatsAppTemplateCategory;
  language?: string;
  headerType?: 'NONE' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION';
  headerText?: string;
  bodyText: string;
  footerText?: string;
  buttons?: TemplateButton[];
  variableSamples?: Record<string, string>;
}

export interface ListTemplatesParams {
  page?: number;
  limit?: number;
  category?: WhatsAppTemplateCategory | 'ALL';
  status?: string;
  search?: string;
}

export interface WhatsAppCampaignItem {
  id: string;
  tenantId: string;
  name: string;
  templateId: string;
  status: string;
  scheduledAt?: string | null;
  totalRecipients: number;
  validRecipients: number;
  duplicateRecipients: number;
  invalidRecipients: number;
  suppressedRecipients: number;
  estimatedCostInr: number;
  createdAt: string;
  updatedAt: string;
  template?: {
    id: string;
    name: string;
    category: WhatsAppTemplateCategory;
    language: string;
    status: WhatsAppTemplateStatus;
  };
}

export interface CreateCampaignPayload {
  name: string;
  templateId: string;
  scheduledAt?: string;
}

export interface ConsentEvidence {
  purpose: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION' | 'ALL';
  source: string;
  optInAt: string;
  isWithdrawn?: boolean;
  withdrawnAt?: string | null;
  proofUrl?: string;
}

export interface RecipientPayload {
  rawPhone: string;
  customerName?: string;
  hasMarketingConsent?: boolean;
  consentEvidence?: ConsentEvidence;
  variables?: Record<string, string>;
}

export interface AudienceValidationResult {
  campaignId: string;
  status: string;
  totalRecipients: number;
  validRecipients: number;
  duplicateRecipients: number;
  invalidRecipients: number;
  suppressedRecipients: number;
  estimatedCostInr: number;
  ratePerRecipientInr: number;
  isEstimated: boolean;
  rateSource: string;
  pricingDisclaimer: string;
}

export interface WhatsAppFlowItem {
  id: string;
  tenantId: string;
  name: string;
  status: string;
  metaFlowId?: string | null;
  categories: string;
  flowJson: any;
  screens?: any[];
  dataApiVersion: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFlowPayload {
  name: string;
  categories?: string;
  flowJson: any;
  dataApiVersion?: string;
}


class WhatsAppService {
  /**
   * Retrieves high-level metrics for the WhatsApp dashboard (TSK-WA-01)
   */
  public async getDashboard(): Promise<WhatsAppDashboardMetrics> {
    const res = await apiClient.get<{ success: boolean; metrics: WhatsAppDashboardMetrics }>(
      '/api/v1/whatsapp/dashboard'
    );
    return res.data.metrics;
  }

  /**
   * Lists conversations for the shared team inbox (TSK-WA-10)
   */
  public async getConversations(params?: ListConversationsParams): Promise<ListConversationsResponse> {
    const res = await apiClient.get<ListConversationsResponse>('/api/v1/whatsapp/conversations', {
      params,
    });
    return res.data;
  }

  /**
   * Retrieves single conversation details, message timeline, and contact persona (TSK-WA-10, TSK-WA-19)
   */
  public async getConversation(conversationId: string): Promise<{
    conversation: WhatsAppConversationItem;
    messages: WhatsAppMessageItem[];
  }> {
    const res = await apiClient.get<{
      success: boolean;
      conversation: WhatsAppConversationItem;
      messages: WhatsAppMessageItem[];
    }>(`/api/v1/whatsapp/conversations/${conversationId}`);
    return {
      conversation: res.data.conversation,
      messages: res.data.messages,
    };
  }

  /**
   * Updates conversation metadata such as status or assignee (TSK-WA-10)
   */
  public async updateConversation(
    conversationId: string,
    data: { status?: WhatsAppChatStatus; assignedUserId?: string | null }
  ): Promise<WhatsAppConversationItem> {
    const res = await apiClient.patch<{ success: boolean; conversation: WhatsAppConversationItem }>(
      `/api/v1/whatsapp/conversations/${conversationId}`,
      data
    );
    return res.data.conversation;
  }

  /**
   * Sends an outbound WhatsApp message. Server enforces 24h service window (TSK-WA-11)
   */
  public async sendMessage(
    conversationId: string,
    payload: SendMessagePayload
  ): Promise<{ message: WhatsAppMessageItem; serviceWindow: ServiceWindowStatus }> {
    const res = await apiClient.post<{
      success: boolean;
      message: WhatsAppMessageItem;
      serviceWindow: ServiceWindowStatus;
    }>(`/api/v1/whatsapp/conversations/${conversationId}/messages`, payload);
    return {
      message: res.data.message,
      serviceWindow: res.data.serviceWindow,
    };
  }

  /**
   * Executes inbox quick action: RESOLVE, REOPEN, ARCHIVE, BLOCK, ASSIGN (TSK-WA-12)
   */
  public async executeQuickAction(
    conversationId: string,
    action: QuickActionType,
    assignedUserId?: string
  ): Promise<WhatsAppConversationItem> {
    const res = await apiClient.post<{ success: boolean; conversation: WhatsAppConversationItem }>(
      `/api/v1/whatsapp/conversations/${conversationId}/quick-action`,
      { action, assignedUserId }
    );
    return res.data.conversation;
  }

  /**
   * Generates WebSocket connection URL for real-time inbox synchronization
   */
  public getWebSocketUrl(token: string, tenantId: string): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    return `${protocol}//${host}/ws/v1/whatsapp/inbox?token=${encodeURIComponent(token)}&tenantId=${encodeURIComponent(tenantId)}`;
  }

  // =========================================================================
  // Sprint 11: Templates API Methods (TSK-WA-03)
  // =========================================================================

  public async createTemplate(payload: CreateTemplatePayload): Promise<WhatsAppTemplateItem> {
    const res = await apiClient.post<WhatsAppTemplateItem>('/api/v1/whatsapp/templates', payload);
    return res.data;
  }

  public async getTemplates(params?: ListTemplatesParams): Promise<{
    templates: WhatsAppTemplateItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const res = await apiClient.get<{
      templates: WhatsAppTemplateItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>('/api/v1/whatsapp/templates', { params });
    return res.data;
  }

  public async getTemplate(id: string): Promise<WhatsAppTemplateItem> {
    const res = await apiClient.get<WhatsAppTemplateItem>(`/api/v1/whatsapp/templates/${id}`);
    return res.data;
  }

  public async updateTemplate(
    id: string,
    payload: Partial<CreateTemplatePayload>
  ): Promise<WhatsAppTemplateItem> {
    const res = await apiClient.patch<WhatsAppTemplateItem>(
      `/api/v1/whatsapp/templates/${id}`,
      payload
    );
    return res.data;
  }

  public async deleteTemplate(id: string): Promise<{ success: boolean; id: string }> {
    const res = await apiClient.delete<{ success: boolean; id: string }>(
      `/api/v1/whatsapp/templates/${id}`
    );
    return res.data;
  }

  public async submitTemplate(id: string): Promise<any> {
    const res = await apiClient.post(`/api/v1/whatsapp/templates/${id}/submit`);
    return res.data;
  }

  public async syncTemplates(): Promise<any> {
    const res = await apiClient.post('/api/v1/whatsapp/templates/sync');
    return res.data;
  }

  // =========================================================================
  // Sprint 11: Campaigns & Audience API Methods (TSK-WA-04, TSK-WA-05)
  // =========================================================================

  public async createCampaign(payload: CreateCampaignPayload): Promise<WhatsAppCampaignItem> {
    const res = await apiClient.post<WhatsAppCampaignItem>('/api/v1/whatsapp/campaigns', payload);
    return res.data;
  }

  public async getCampaigns(params?: any): Promise<{
    campaigns: WhatsAppCampaignItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const res = await apiClient.get<{
      campaigns: WhatsAppCampaignItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>('/api/v1/whatsapp/campaigns', { params });
    return res.data;
  }

  public async getCampaign(id: string): Promise<WhatsAppCampaignItem> {
    const res = await apiClient.get<WhatsAppCampaignItem>(`/api/v1/whatsapp/campaigns/${id}`);
    return res.data;
  }

  public async validateAudience(
    campaignId: string,
    recipients: RecipientPayload[]
  ): Promise<AudienceValidationResult> {
    const res = await apiClient.post<AudienceValidationResult>(
      `/api/v1/whatsapp/campaigns/${campaignId}/validate-audience`,
      { recipients }
    );
    return res.data;
  }

  public async validateAudienceCsv(
    campaignId: string,
    csvContent: string,
    maxRows?: number
  ): Promise<AudienceValidationResult> {
    const res = await apiClient.post<AudienceValidationResult>(
      `/api/v1/whatsapp/campaigns/${campaignId}/validate-audience-csv`,
      { csvContent, maxRows }
    );
    return res.data;
  }

  public async exportRejectedRecipients(campaignId: string): Promise<string> {
    const res = await apiClient.get<string>(
      `/api/v1/whatsapp/campaigns/${campaignId}/rejected-recipients/export`,
      { responseType: 'text' as any }
    );
    return res.data;
  }

  public async dispatchCampaign(id: string): Promise<any> {
    const res = await apiClient.post(`/api/v1/whatsapp/campaigns/${id}/dispatch`);
    return res.data;
  }

  // Suppressions
  public async addSuppression(phone: string, reason: string = 'OPT_OUT'): Promise<any> {
    const res = await apiClient.post('/api/v1/whatsapp/suppressions', { phone, reason });
    return res.data;
  }

  public async removeSuppression(phone: string): Promise<any> {
    const res = await apiClient.delete(`/api/v1/whatsapp/suppressions/${encodeURIComponent(phone)}`);
    return res.data;
  }

  public async getSuppressions(page: number = 1, limit: number = 50): Promise<any> {
    const res = await apiClient.get('/api/v1/whatsapp/suppressions', { params: { page, limit } });
    return res.data;
  }

  // =========================================================================
  // Sprint 11: Flows API Methods (TSK-WA-06)
  // =========================================================================

  public async createFlow(payload: CreateFlowPayload): Promise<WhatsAppFlowItem> {
    const res = await apiClient.post<WhatsAppFlowItem>('/api/v1/whatsapp/flows', payload);
    return res.data;
  }

  public async getFlows(params?: any): Promise<{
    flows: WhatsAppFlowItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const res = await apiClient.get<{
      flows: WhatsAppFlowItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>('/api/v1/whatsapp/flows', { params });
    return res.data;
  }

  public async getFlow(id: string): Promise<WhatsAppFlowItem> {
    const res = await apiClient.get<WhatsAppFlowItem>(`/api/v1/whatsapp/flows/${id}`);
    return res.data;
  }

  public async publishFlow(id: string): Promise<any> {
    const res = await apiClient.post(`/api/v1/whatsapp/flows/${id}/publish`);
    return res.data;
  }

  public async syncFlows(): Promise<any> {
    const res = await apiClient.post('/api/v1/whatsapp/flows/sync');
    return res.data;
  }
}

export const whatsappService = new WhatsAppService();
