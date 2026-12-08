export type FollowUpIntentType =
  | 'PURCHASE_INTEREST'
  | 'INTERNAL_SALES_FOLLOWUP'
  | 'CUSTOMER_CALLBACK'
  | 'PRICE_FOLLOWUP'
  | 'APPOINTMENT_BOOKING'
  | 'DEMO_BOOKING'
  | 'NO_FOLLOWUP';

export type FollowUpClarificationReason =
  | 'NONE'
  | 'TIME_NOT_SPECIFIED'
  | 'DATE_UNCERTAIN'
  | 'AM_PM_AMBIGUOUS'
  | 'PAST_TIME'
  | 'UNCERTAIN_EXPRESSION'
  | 'MISSING_CONTACT_IDENTITY';

export interface IntentDetectionContext {
  callId?: string;
  sessionId?: string;
  turnId?: string;
  localeHint?: 'en' | 'hi' | 'hinglish' | 'auto';
}

export interface IntentDetectionResult {
  intentType: FollowUpIntentType;
  confidence: number;
  isNegated: boolean;
  isHypothetical: boolean;
  isQuoted: boolean;
  isConditional: boolean;
  requiresCustomerCallback: boolean;
  requiresInternalTask: boolean;
  matchedSignals: string[];
  rawUtterance: string;
}

export interface TimeParseOptions {
  referenceTime?: Date | string;
  timezone?: string;
  defaultDaytimeHourThreshold?: number;
}

export interface TimeParseResult {
  intentType: FollowUpIntentType;
  scheduledAt: string | null;
  normalizedSlot: string | null;
  timezone: string;
  timeUncertain: boolean;
  clarificationRequired: boolean;
  clarificationReason: FollowUpClarificationReason;
  parsedComponents?: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
  };
}

export interface BookingCustomerIdentity {
  leadId?: string;
  name?: string | null;
  phone?: string | null;
  whatsappNumber?: string | null;
  email?: string | null;
  contactVerified?: boolean;
}

export interface BookingScheduleRequest {
  tenantId: string;
  callId: string;
  sessionId?: string;
  actorId?: string;
  utterance?: string;
  intentType?: FollowUpIntentType;
  scheduledAt?: string;
  timezone?: string;
  referenceTime?: string;
  customer: BookingCustomerIdentity;
  productSummary?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export interface SpokenConfirmation {
  text: string;
  language: 'en' | 'hi' | 'hinglish';
  scheduledAtDisplay: string | null;
}

export interface BookingScheduleResult {
  success: boolean;
  scheduled: boolean;
  idempotentReplay: boolean;
  intentType: FollowUpIntentType;
  recordType: 'FOLLOW_UP' | 'TASK' | 'APPOINTMENT' | 'NONE';
  followupId?: string;
  taskId?: string;
  appointmentId?: string;
  leadId?: string;
  journeyEventId?: string;
  idempotencyKey?: string;
  scheduledAt: string | null;
  timezone: string;
  status:
    | 'SCHEDULED'
    | 'TASK_CREATED'
    | 'CLARIFICATION_REQUIRED'
    | 'REJECTED_NO_FOLLOWUP'
    | 'FAILED';
  clarificationRequired?: boolean;
  clarificationReason?: FollowUpClarificationReason;
  errorCode?: string;
  errorMessage?: string;
  spokenConfirmation?: SpokenConfirmation;
}

export type FollowUpJobStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'SKIPPED' | 'FAILED';

export interface ScheduledFollowUpJobPayload {
  jobId: string;
  tenantId: string;
  leadId: string;
  followupId?: string;
  appointmentId?: string;
  taskId?: string;
  intentType: FollowUpIntentType;
  scheduledAt: string;
  timezone: string;
  targetPhone: string;
  idempotencyKey: string;
  attempt?: number;
  maxAttempts?: number;
}

export interface FollowUpExecutionOutcome {
  executed: boolean;
  skipped: boolean;
  skipReason?:
    | 'ALREADY_COMPLETED'
    | 'CANCELLED'
    | 'OUTSIDE_BUSINESS_HOURS'
    | 'MISSING_CONTACT'
    | 'TEST_SAFE_MODE'
    | 'CONCURRENCY_LIMIT';
  providerCallSid?: string;
  rescheduledTo?: string;
  executedAt: string;
  error?: string;
}

export interface ReconciliationSummary {
  scannedEvents: number;
  reconciledTasks: number;
  skippedDuplicates: number;
  failedEvents: number;
}
