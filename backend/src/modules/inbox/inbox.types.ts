export type InboxChannel = 'WHATSAPP' | 'SMS' | 'CALL' | 'EMAIL' | 'WEBCHAT';
export type InboxActivityType = 'MESSAGE' | 'CALL' | 'NOTE' | 'SYSTEM';
export type InboxDirection = 'INBOUND' | 'OUTBOUND' | 'MISSED';
export type InboxSenderType = 'CUSTOMER' | 'AGENT' | 'SYSTEM' | 'BOT';
export type InboxConversationStatus = 'OPEN' | 'RESOLVED' | 'ARCHIVED' | 'CLOSED';
export type InboxActivityStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | 'COMPLETED';

export interface NormalizedInboxEvent {
  channel: InboxChannel;
  activityType: InboxActivityType;
  direction?: InboxDirection;
  senderType: InboxSenderType;
  senderId?: string;
  senderName?: string;
  recipientPhone?: string;
  participantPhone?: string;
  participantEmail?: string;
  participantName?: string;
  contactId?: string;
  leadId?: string;
  channelConversationId?: string;
  body?: string;
  metadata?: Record<string, any>;
  providerMessageId?: string;
  idempotencyKey?: string;
  timestamp?: Date | string;
  status?: InboxActivityStatus;
}

export interface WebSocketInboxEvent<T = any> {
  type:
    | 'inbox:connected'
    | 'inbox:activity_created'
    | 'inbox:conversation_updated'
    | 'inbox:assignment_changed'
    | 'inbox:read_status_changed'
    | 'crm:event';
  tenantId: string;
  timestamp: string;
  data?: T;
}

export interface ListConversationsQuery {
  page?: number;
  limit?: number;
  channel?: InboxChannel;
  status?: InboxConversationStatus;
  assignedUserId?: string;
  isRead?: boolean;
  search?: string;
}

export interface ListActivitiesQuery {
  page?: number;
  limit?: number;
  direction?: InboxDirection;
  activityType?: InboxActivityType;
}
