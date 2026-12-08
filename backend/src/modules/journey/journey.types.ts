export type JourneySourceChannel =
  | 'CRM'
  | 'WHATSAPP'
  | 'SMS'
  | 'CALL'
  | 'EMAIL'
  | 'WEBCHAT'
  | 'FINANCE'
  | 'WORKFLOW'
  | 'MILESTONE';

export type JourneyDirection = 'INBOUND' | 'OUTBOUND' | 'INTERNAL';

export interface JourneyTimelineActor {
  id?: string | null;
  name?: string | null;
  type: 'USER' | 'CUSTOMER' | 'SYSTEM' | 'BOT';
}

export interface CustomerJourneyTimelineEvent {
  id: string;
  sourceType: string;
  sourceId: string;
  channel: JourneySourceChannel;
  eventType: string;
  timestamp: string;
  direction: JourneyDirection | null;
  title: string;
  summary: string;
  actor: JourneyTimelineActor;
  metadata?: Record<string, any> | null;
  sourceRef: {
    entityType: 'lead' | 'contact' | 'inbox_conversation' | 'deal' | 'order' | 'invoice' | 'workflow';
    entityId: string;
  };
  sessionId?: string | null;
}

export interface GetTimelineQuery {
  leadId?: string;
  contactId?: string;
  sessionId?: string;
  channel?: JourneySourceChannel;
  eventType?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  order?: 'asc' | 'desc';
}

export interface CustomerSummary {
  type: 'lead' | 'contact';
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  status?: string | null;
}

export interface SessionSummary {
  id: string;
  channel: string;
  participantPhone?: string | null;
  participantEmail?: string | null;
  participantName?: string | null;
  status?: string | null;
}

export interface CustomerJourneyTimelineResponse {
  success: boolean;
  customer?: CustomerSummary | null;
  session?: SessionSummary | null;
  data: CustomerJourneyTimelineEvent[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
