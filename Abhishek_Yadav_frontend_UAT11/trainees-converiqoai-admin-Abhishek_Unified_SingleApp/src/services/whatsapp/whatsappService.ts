import apiClient from "@/services/api/api-client";

export interface WhatsAppServiceWindow {
  isOpen: boolean;
  expiresAt: string | null;
  remainingSeconds: number;
  lastInboundAt: string | null;
}

export interface WhatsAppConversationItem {
  id: string;
  tenantId: string;
  phoneNumberId?: string | null;
  customerPhone: string;
  normalizedCustomerPhone?: string;
  customerName?: string | null;
  status: "OPEN" | "RESOLVED" | "ARCHIVED" | "BLOCKED";
  unreadCount: number;
  lastMessageText?: string | null;
  lastMessageTime?: string | null;
  lastInboundAt?: string | null;
  serviceWindowExpiresAt?: string | null;
  serviceWindow: WhatsAppServiceWindow;
  assignedUserId?: string | null;
  assignedUser?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  } | null;
  contact?: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    accountName?: string | null;
    role?: string | null;
    status?: string | null;
  } | null;
  lead?: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    companyName?: string | null;
    status?: string | null;
    subStatus?: string | null;
    leadScore?: number;
  } | null;
  persona?: {
    displayName?: string;
    subtitle?: string;
    leadScore?: number;
    statusBadge?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface WhatsAppMessageItem {
  id: string;
  conversationId: string;
  tenantId: string;
  direction: "INBOUND" | "OUTBOUND";
  type: "TEXT" | "TEMPLATE" | "IMAGE" | "DOCUMENT" | "VIDEO" | "AUDIO" | "INTERACTIVE";
  textBody?: string | null;
  mediaUrl?: string | null;
  templateName?: string | null;
  status: "QUEUED" | "SENT" | "DELIVERED" | "READ" | "FAILED";
  providerMessageId?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

export interface WhatsAppDashboardMetrics {
  accountsCount: number;
  phoneNumbersCount: number;
  totalConversations: number;
  openConversations: number;
  resolvedConversations: number;
  totalInboundMessages: number;
  totalOutboundMessages: number;
  deliveredMessages?: number;
  readMessages?: number;
  consumedToday?: number;
  dailyLimit?: number;
  messagingLimitTier?: string;
  accountStatus?: string;
  businessName?: string | null;
  walletBalanceInr?: number;
  assignedChatsByAgent?: Array<{
    userId: string;
    name: string;
    role: string;
    assignedCount: number;
  }>;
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

export interface WhatsAppTemplateItem {
  id: string;
  tenantId: string;
  name: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  language: string;
  status: string;
  headerType?: string;
  headerText?: string | null;
  bodyText: string;
  footerText?: string | null;
  buttons?: Array<{ type: string; text: string; url?: string; phoneNumber?: string; flowId?: string }> | null;
  variableSamples?: Record<string, string> | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppCampaignItem {
  id: string;
  tenantId: string;
  name: string;
  templateId: string;
  template?: WhatsAppTemplateItem;
  status: string;
  totalRecipients: number;
  validRecipients: number;
  duplicateRecipients?: number;
  invalidRecipients?: number;
  suppressedRecipients?: number;
  sentCount?: number;
  deliveredCount?: number;
  readCount?: number;
  failedCount?: number;
  estimatedCostInr?: number;
  scheduledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppFlowItem {
  id: string;
  tenantId: string;
  name: string;
  categories?: string[];
  status: string;
  metaFlowId?: string | null;
  flowJson?: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppSuppressionItem {
  id: string;
  phone: string;
  normalizedPhone?: string;
  reason?: string | null;
  source?: string | null;
  createdAt: string;
}

export interface WhatsAppInboxWsEvent<T = unknown> {
  type:
    | "inbox:connected"
    | "inbox:new_message"
    | "inbox:message_status_updated"
    | "inbox:conversation_updated";
  tenantId: string;
  userId?: string;
  timestamp: string;
  data?: T;
}

export function getWhatsAppInboxWebSocketUrl(): string | null {
  if (typeof window === "undefined") return null;
  const token =
    localStorage.getItem("access_token") ||
    localStorage.getItem("jwtToken") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("token");
  if (!token) return null;

  const baseHttp = (apiClient.defaults.baseURL || "http://localhost:8000").replace(/\/+$/, "");
  const wsBase = baseHttp.startsWith("https://")
    ? baseHttp.replace(/^https:\/\//, "wss://")
    : baseHttp.replace(/^http:\/\//, "ws://");

  return `${wsBase}/ws/v1/whatsapp/inbox?token=${encodeURIComponent(token)}`;
}

export const whatsappService = {
  // Dashboard
  async getDashboard(): Promise<{ success: boolean; metrics: WhatsAppDashboardMetrics }> {
    const { data } = await apiClient.get<{ success: boolean; metrics: WhatsAppDashboardMetrics }>(
      "/api/v1/whatsapp/dashboard"
    );
    return data;
  },

  // Conversations & Inbox
  async listConversations(params?: {
    page?: number;
    limit?: number;
    status?: "OPEN" | "RESOLVED" | "ARCHIVED" | "BLOCKED" | "ALL";
    search?: string;
  }): Promise<{
    success: boolean;
    items: WhatsAppConversationItem[];
    pagination: { page: number; limit: number; totalCount: number; totalPages: number };
  }> {
    const { data } = await apiClient.get("/api/v1/whatsapp/conversations", { params });
    return data;
  },

  async getConversation(id: string): Promise<{
    success: boolean;
    conversation: WhatsAppConversationItem;
    messages: WhatsAppMessageItem[];
  }> {
    const { data } = await apiClient.get(`/api/v1/whatsapp/conversations/${encodeURIComponent(id)}`);
    return data;
  },

  async startConversation(payload: {
    customerPhone: string;
    customerName?: string;
    contactId?: string;
    leadId?: string;
  }): Promise<{ conversation: WhatsAppConversationItem }> {
    const { data } = await apiClient.post("/api/v1/whatsapp/conversations", payload);
    return data;
  },

  async updateConversation(
    id: string,
    payload: { status?: "OPEN" | "RESOLVED" | "ARCHIVED" | "BLOCKED"; assignedUserId?: string | null }
  ) {
    const { data } = await apiClient.patch(
      `/api/v1/whatsapp/conversations/${encodeURIComponent(id)}`,
      payload
    );
    return data;
  },

  async sendMessage(
    conversationId: string,
    payload: {
      type: "TEXT" | "TEMPLATE" | "IMAGE" | "DOCUMENT" | "VIDEO" | "AUDIO";
      text?: string;
      templateName?: string;
      templateLanguage?: string;
      templateComponents?: unknown;
      mediaUrl?: string;
    }
  ): Promise<{ success: boolean; message: WhatsAppMessageItem }> {
    const { data } = await apiClient.post(
      `/api/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}/messages`,
      payload
    );
    return data;
  },

  async executeQuickAction(
    conversationId: string,
    payload: { action: "RESOLVE" | "REOPEN" | "ARCHIVE" | "ASSIGN" | "BLOCK"; assignedUserId?: string }
  ) {
    const { data } = await apiClient.post(
      `/api/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}/quick-action`,
      payload
    );
    return data;
  },

  // Templates
  async listTemplates(params?: {
    page?: number;
    limit?: number;
    category?: "MARKETING" | "UTILITY" | "AUTHENTICATION" | "ALL";
    status?: string;
    search?: string;
  }): Promise<{ success: boolean; items: WhatsAppTemplateItem[]; pagination?: unknown }> {
    const { data } = await apiClient.get("/api/v1/whatsapp/templates", { params });
    return data;
  },

  async createTemplateDraft(payload: {
    name: string;
    category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
    language: string;
    headerType?: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "LOCATION";
    headerText?: string;
    bodyText: string;
    footerText?: string;
  }) {
    const { data } = await apiClient.post("/api/v1/whatsapp/templates", payload);
    return data;
  },

  async deleteTemplate(id: string) {
    const { data } = await apiClient.delete(`/api/v1/whatsapp/templates/${encodeURIComponent(id)}`);
    return data;
  },

  async submitTemplateToMeta(id: string) {
    const { data } = await apiClient.post(`/api/v1/whatsapp/templates/${encodeURIComponent(id)}/submit`);
    return data;
  },

  async syncTemplatesFromMeta() {
    const { data } = await apiClient.post("/api/v1/whatsapp/templates/sync");
    return data;
  },

  // Campaigns & Audience Validation
  async listCampaigns(params?: { page?: number; limit?: number; status?: string; search?: string }): Promise<{
    success: boolean;
    items: WhatsAppCampaignItem[];
    pagination?: unknown;
  }> {
    const { data } = await apiClient.get("/api/v1/whatsapp/campaigns", { params });
    return data;
  },

  async getCampaign(id: string): Promise<{ success: boolean; campaign: WhatsAppCampaignItem }> {
    const { data } = await apiClient.get(`/api/v1/whatsapp/campaigns/${encodeURIComponent(id)}`);
    return data;
  },

  async createCampaignDraft(payload: { name: string; templateId: string; scheduledAt?: string }) {
    const { data } = await apiClient.post("/api/v1/whatsapp/campaigns", payload);
    return data;
  },

  async validateAudienceCsv(campaignId: string, csvContent: string) {
    const { data } = await apiClient.post(
      `/api/v1/whatsapp/campaigns/${encodeURIComponent(campaignId)}/validate-audience-csv`,
      { csvContent }
    );
    return data;
  },

  async dispatchCampaign(campaignId: string) {
    const { data } = await apiClient.post(
      `/api/v1/whatsapp/campaigns/${encodeURIComponent(campaignId)}/dispatch`
    );
    return data;
  },

  // Suppressions
  async listSuppressions(): Promise<{ success: boolean; items: WhatsAppSuppressionItem[] }> {
    const { data } = await apiClient.get("/api/v1/whatsapp/suppressions");
    return data;
  },

  async addSuppression(phone: string, reason?: string) {
    const { data } = await apiClient.post("/api/v1/whatsapp/suppressions", { phone, reason });
    return data;
  },

  async removeSuppression(phone: string) {
    const { data } = await apiClient.delete(`/api/v1/whatsapp/suppressions/${encodeURIComponent(phone)}`);
    return data;
  },

  // Flows
  async listFlows(): Promise<{ success: boolean; items: WhatsAppFlowItem[] }> {
    const { data } = await apiClient.get("/api/v1/whatsapp/flows");
    return data;
  },

  async createFlowDraft(payload: { name: string; categories: string[]; flowJson: unknown }) {
    const { data } = await apiClient.post("/api/v1/whatsapp/flows", payload);
    return data;
  },

  async publishFlowToMeta(id: string) {
    const { data } = await apiClient.post(`/api/v1/whatsapp/flows/${encodeURIComponent(id)}/publish`);
    return data;
  },

  async syncFlowsFromMeta() {
    const { data } = await apiClient.post("/api/v1/whatsapp/flows/sync");
    return data;
  },
};
