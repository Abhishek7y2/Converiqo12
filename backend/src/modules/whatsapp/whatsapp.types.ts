/**
 * Sprint 10: WhatsApp Business Cloud API & Shared Inbox Types
 */

export interface MetaWebhookContact {
  profile?: {
    name?: string;
  };
  wa_id: string;
}

export interface MetaWebhookMessageMedia {
  id?: string;
  mime_type?: string;
  sha256?: string;
  caption?: string;
  filename?: string;
  link?: string;
}

export interface MetaWebhookMessageInteractive {
  type: 'button_reply' | 'list_reply';
  button_reply?: {
    id: string;
    title: string;
  };
  list_reply?: {
    id: string;
    title: string;
    description?: string;
  };
}

export interface MetaWebhookMessageError {
  code: number;
  title: string;
  message?: string;
  error_data?: {
    details?: string;
  };
}

export interface MetaWebhookMessage {
  from: string;
  id: string; // providerMessageId (wamid.xxx)
  timestamp: string; // epoch seconds string
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'interactive' | 'location' | 'contacts' | 'button';
  text?: {
    body: string;
  };
  image?: MetaWebhookMessageMedia;
  video?: MetaWebhookMessageMedia;
  audio?: MetaWebhookMessageMedia;
  document?: MetaWebhookMessageMedia;
  interactive?: MetaWebhookMessageInteractive;
  errors?: MetaWebhookMessageError[];
}

export interface MetaWebhookStatus {
  id: string; // providerMessageId (wamid.xxx)
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: string;
  recipient_id: string;
  conversation?: {
    id: string;
    origin?: {
      type: string;
    };
    expiration_timestamp?: string;
  };
  pricing?: {
    billable: boolean;
    pricing_model: string;
    category: string;
  };
  errors?: MetaWebhookMessageError[];
}

export interface MetaWebhookValue {
  messaging_product: string;
  metadata?: {
    display_phone_number?: string;
    phone_number_id?: string;
  };
  contacts?: MetaWebhookContact[];
  messages?: MetaWebhookMessage[];
  statuses?: MetaWebhookStatus[];
}

export interface MetaWebhookChange {
  value?: MetaWebhookValue;
  field: string;
}

export interface MetaWebhookEntry {
  id: string; // WABA ID
  changes?: MetaWebhookChange[];
}

export interface MetaWebhookPayload {
  object: string;
  entry?: MetaWebhookEntry[];
}

export interface ServiceWindowStatus {
  isOpen: boolean;
  expiresAt: string | null;
  remainingSeconds: number;
  lastInboundAt: string | null;
}

export interface SendMessageInput {
  type: 'TEXT' | 'TEMPLATE' | 'IMAGE' | 'DOCUMENT' | 'VIDEO' | 'AUDIO';
  text?: string;
  templateName?: string;
  templateLanguage?: string;
  templateComponents?: any;
  mediaUrl?: string;
  mediaType?: string;
}

export type QuickActionType = 'RESOLVE' | 'REOPEN' | 'ARCHIVE' | 'ASSIGN' | 'BLOCK';

export interface QuickActionInput {
  action: QuickActionType;
  assignedUserId?: string;
}

export interface ConversationFilterQuery {
  page?: number;
  limit?: number;
  status?: 'OPEN' | 'RESOLVED' | 'ARCHIVED' | 'BLOCKED' | 'ALL';
  assignedUserId?: string;
  phoneNumberId?: string;
  search?: string;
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

export interface WebSocketInboxEvent<T = any> {
  type: 'inbox:new_message' | 'inbox:message_status_updated' | 'inbox:conversation_updated';
  tenantId: string;
  timestamp: string;
  data: T;
}

// =========================================================================
// Sprint 11: Templates, Campaigns, Recipients & Flows Types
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

export interface CreateTemplateInput {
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

export interface ConsentEvidence {
  purpose: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION' | 'ALL';
  source: string; // e.g. 'WEB_FORM', 'CHECKOUT', 'CONTRACT', 'CRM_OPT_IN'
  optInAt: string | Date;
  isWithdrawn?: boolean;
  withdrawnAt?: string | Date | null;
  proofUrl?: string;
  ipAddress?: string;
}

export interface RecipientInput {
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

export interface FlowScreenChild {
  type: string;
  text?: string;
  name?: string;
  label?: string;
  required?: boolean;
  [key: string]: any;
}

export interface FlowScreen {
  id: string;
  title: string;
  data?: Record<string, any>;
  layout: {
    type: 'SingleColumnLayout';
    children: FlowScreenChild[];
  };
}

export interface FlowJsonStructure {
  version: string;
  screens: FlowScreen[];
  routing_model?: Record<string, string[]>;
}

