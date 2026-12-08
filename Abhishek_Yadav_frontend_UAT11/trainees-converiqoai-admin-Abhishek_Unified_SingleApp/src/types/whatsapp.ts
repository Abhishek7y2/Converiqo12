export interface WhatsAppMetrics {
  balance: number;
  currency: string;
  connectedPhone: string;
  wabaName: string;
  dailyLimit: number;
  consumedLimit: number;
  limitLeft: number;
  totalMessages: number;
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  campaignReplied: number;
  chatReplied: number;
  newIncoming: number;
  activeCampaignDates: number[];
  timeline: {
    day: number;
    title: string;
    time: string;
  }[];
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  status: "APPROVED" | "REJECTED" | "PENDING";
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  subCategory?: string;
  language: string;
  createdBy: string;
  updatedBy: string;
  updatedAt: string;
  createdAt: string;
  metaSyncedOn: string;
  inboxVisibility: boolean;
  headerType: "None" | "Text" | "Image" | "Video" | "Document";
  headerContent?: string;
  bodyContent: string;
  footerContent?: string;
  buttons?: {
    type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER" | "FLOW";
    text: string;
    payload?: string;
    url?: string;
    phoneNumber?: string;
  }[];
}

export interface WhatsAppContact {
  id: string;
  name: string;
  phoneNumber: string;
  email: string;
  chatInitiated: boolean;
  assignee: string;
  source: string;
  updatedAt: string;
  audiences: string[];
  remarks?: string;
  history?: {
    field: string;
    previous: string;
    current: string;
    updatedBy: string;
    timestamp: string;
  }[];
}

export interface WhatsAppAudience {
  id: string;
  name: string;
  contactCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  parentAudience?: string;
}

export interface WhatsAppCampaign {
  id: string;
  name: string;
  status: "COMPLETED" | "CANCELLED" | "RUNNING" | "SCHEDULED" | "DRAFT";
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  template: string;
  audience: string;
  sender: string;
  attempted: number;
  sent?: number;
  assignee: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  failureReason?: string;
  isRetryDone?: boolean;
  retryStatus?: string;
  scheduledAt?: string;
  estimatedCost?: string;
}

export interface WhatsAppTransaction {
  id: string;
  date: string;
  time: string;
  botName: string;
  transactionDetails: string;
  phoneNumber: string;
  amount: number;
  isCredit: boolean;
  status: "SUCCESS" | "FAILED" | "PENDING";
  balanceAfter: number;
}

export interface WhatsAppChatbot {
  id: string;
  name: string;
  phoneNumber: string;
  isActive: boolean;
  triggeredCount: number;
  finishedCount: number;
  triggered?: number;
  finished?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface WhatsAppFlow {
  id: string;
  name: string;
  flowId: string;
  attachedTemplates: number;
  flowSent: number;
  responses: number;
  status: "PUBLISHED" | "DRAFT" | "DEPRECATED";
  category: string;
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt?: string;
  metaSyncedAt?: string;
  metaSyncedBy?: string;
}

export interface WhatsAppUser {
  id: string;
  userId: string;
  name: string;
  email: string;
  designation: string;
  phoneNumber: string;
  role: "Admin" | "Agent" | "Manager" | "Maintainer";
  mappedNumbers: number;
  mappedAudiences: number;
  active: boolean;
}

export interface WhatsAppMessage {
  id: string;
  sender: "customer" | "business" | "bot";
  text: string;
  timestamp: string;
  status?: "sent" | "delivered" | "read";
  mediaType?: "image" | "document" | "audio" | "flow";
  mediaUrl?: string;
  fileName?: string;
  buttons?: string[];
}

export interface WhatsAppChat {
  id: string;
  contactId: string;
  contactName: string;
  phoneNumber: string;
  avatar?: string;
  unreadCount: number;
  lastMessage: string;
  lastMessageTime: string;
  category?: string;
  assignee: string;
  optIn: boolean;
  archived: boolean;
  messages: WhatsAppMessage[];
}

