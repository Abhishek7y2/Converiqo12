import { BACKEND_URL, getAuthHeaders, getAuthToken } from '@/utils/api';

const API = `${BACKEND_URL}/api/v1/campaigns`;

export class ApiError extends Error {
  status?: number;
  rawDetail?: string;

  constructor(message: string, status?: number, rawDetail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.rawDetail = rawDetail;
  }
}

type ApiValidationErrorItem = {
  loc?: unknown[];
  msg?: string;
  type?: string;
};

export function formatApiErrorMessage(err: unknown, fallback = 'An unexpected error occurred'): string {
  if (!err) return fallback;
  if (typeof err === 'string') {
    try {
      const parsed: unknown = JSON.parse(err);
      return formatApiErrorMessage(parsed, fallback);
    } catch {
      return err;
    }
  }
  if (typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    if (Array.isArray(obj.details) && obj.details.length > 0) {
      const parts = (obj.details as ApiValidationErrorItem[]).map((d) => {
        const field = Array.isArray(d.loc)
          ? d.loc.filter((x) => x !== 'body' && x !== 'query').map(String).join(' ')
          : '';
        return field ? `${field}: ${d.msg || ''}` : (d.msg || 'Validation error');
      });
      return parts.join(', ');
    }
    if (obj.detail) {
      if (typeof obj.detail === 'string') return obj.detail;
      if (Array.isArray(obj.detail) && obj.detail.length > 0) {
        const parts = (obj.detail as ApiValidationErrorItem[]).map((d) => {
          const field = Array.isArray(d.loc)
            ? d.loc.filter((x) => x !== 'body' && x !== 'query').map(String).join(' ')
            : '';
          return field ? `${field}: ${d.msg || ''}` : (d.msg || 'Validation error');
        });
        return parts.join(', ');
      }
    }
    if (typeof obj.message === 'string') {
      try {
        const nested: unknown = JSON.parse(obj.message);
        return formatApiErrorMessage(nested, obj.message);
      } catch {
        return obj.message;
      }
    }
    if (typeof obj.error === 'string') return obj.error;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

const delayMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function apiFetch<T>(
  path: string,
  init?: RequestInit,
  options?: { retries?: number; retryDelay?: number }
): Promise<T> {
  const method = (init?.method || 'GET').toUpperCase();
  const maxRetries = options?.retries ?? (method === 'GET' ? 2 : 0);
  const baseDelay = options?.retryDelay ?? 350;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(`${API}${path}`, {
        ...init,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
          ...(init?.headers || {}),
        },
      });
      if (!res.ok) {
        // Retry transient gateway or server errors on GET requests
        if (method === 'GET' && [502, 503, 504].includes(res.status) && attempt < maxRetries) {
          await delayMs(baseDelay * Math.pow(2, attempt));
          continue;
        }
        const detail = await res.text();
        const formatted = formatApiErrorMessage(detail, `Request failed with status ${res.status}`);
        throw new ApiError(formatted, res.status, detail);
      }
      if (res.status === 204) return undefined as T;
      return res.json();
    } catch (err: unknown) {
      lastError = err;
      const isNetworkError =
        err instanceof TypeError ||
        (err instanceof Error && /failed to fetch|network|timeout|econnrefused/i.test(err.message));
      if (method === 'GET' && isNetworkError && attempt < maxRetries) {
        await delayMs(baseDelay * Math.pow(2, attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export type Campaign = {
  id: string;
  name: string;
  description?: string;
  channel?: string;
  campaign_type?: string;
  status?: string;
  pause_message?: string;
  segmentId?: string;
  segmentName?: string;
  voice_script?: string;
  templateName?: string;
  templateLanguage?: string;
  bodyParameters?: string[];
  subject?: string;
  htmlBody?: string;
  websiteLink?: string;
  website_link?: string;
  link?: string;
  emailTemplateId?: string;
  email_template_id?: string;
  fromEmail?: string;
  fromName?: string;
  replyTo?: string;
  targetedCount?: number;
  stats?: Record<string, number> & {
    targeted?: number;
    dialed?: number;
    answered?: number;
    completed?: number;
    failed?: number;
    processed?: number;
    sent?: number;
    delivered?: number;
    read?: number;
    opened?: number;
    clicked?: number;
    bounced?: number;
    skipped?: number;
  };
  created_at?: string;
  updated_at?: string;
  recovery?: Record<string, unknown>;
  targeted_leads?: Array<Record<string, unknown>>;
  retryAttempts?: number;
  maxConcurrentDials?: number;
  callingWindowStart?: string;
  callingWindowEnd?: string;
  launchType?: string;
  dialStaggerSecs?: number;
  targetScope?: string;
  createdBy?: string;
  owner_email?: string;
  agent_email?: string;
  notify_on_qualified?: boolean;
  delivery_health?: {
    ok?: boolean;
    ready_to_send?: boolean;
    ready_for_bulk?: boolean;
    transport?: string;
    transport_label?: string;
    smtp_host?: string;
    from_email?: string;
    ses_configuration_set?: string | null;
    ses_configuration_set_required_to_send?: boolean;
    delivery_confirmation?: string;
    dry_run?: boolean;
    summary?: string;
    warnings?: Array<{ code?: string; severity?: string; title?: string; message?: string }>;
    errors?: Array<{ code?: string; severity?: string; title?: string; message?: string }>;
    info?: Array<{ code?: string; severity?: string; title?: string; message?: string }>;
    issues?: Array<{ code?: string; severity?: string; title?: string; message?: string }>;
  };
  delivery_warnings?: Array<{ code?: string; severity?: string; title?: string; message?: string }>;
  /* AI Intelligence summaries (returned by backend _to_response) */
  aiIntentSummary?: Record<string, number>;
  ai_intent_summary?: Record<string, number>;
  sentimentSummary?: Record<string, number>;
  sentiment_summary?: Record<string, number>;
  progress?: {
    targeted: number;
    completed: number;
    failed: number;
    processed: number;
    pct: number;
    sent?: number;
    delivered?: number;
    read?: number;
    clicked?: number;
  };
};

export type CampaignRecipient = {
  id: string;
  lead_id?: string;
  name: string;
  phone: string;
  email?: string;
  interest?: string;
  dnc?: boolean;
  call_status?: string;
  callStatus?: string;
  dial_status?: string;
  wa_status?: string;
  message_status?: string;
  email_status?: string;
  provider_message_id?: string;
  error_code?: string | number;
  errorCode?: string | number;
  error_message?: string;
  errorMessage?: string;
  is_unsubscribed?: boolean;
  is_suppressed?: boolean;
  opened_at?: string;
  clicked_at?: string;
  crm_lead_id?: string;
  crm_sync_status?: string;
  qualification_status?: string;
  latest_lead_score?: number;
  reply_status?: string;
  reply_count?: number;
  reason?: string;
  delivery_note?: string;
  delivery_confirmed?: boolean;
  transport?: string;
  sent_at?: string;
  delivered_at?: string;
  read_at?: string;
  call_attempt?: number;
  call_sid?: string;
  conversation_id?: string;
  transcript?: string;
  transcript_segments?: Array<{
    speaker: string;
    text: string;
    role?: string;
    time_in_call_secs?: number;
    tool_calls?: Array<Record<string, unknown>>;
  }>;
  ai_summary?: string;
  ai_intent?: string;
  sentiment_status?: string;
  sentiment?: string;
  last_ai_call?: string;
  duration_seconds?: number;
  agent_transfer_requested?: boolean;
  agent_transfer_status?: string;
  agent_transfer_number?: string;
  agent_transfer_reason?: string;
  follow_up_time?: string;
  follow_up_display?: string;
  follow_up_raw?: string;
  recording_url?: string;
};

export type RecipientsPayload = {
  total: number;
  total_filtered?: number;
  channel?: string;
  recipients: CampaignRecipient[];
  all_recipients?: CampaignRecipient[];
  page?: number;
  limit?: number;
  status_filter?: string | null;
  chip_counts?: Record<string, number>;
  live?: {
    connected_now: number;
    completed: number;
    in_queue: number;
    failed: number;
    skipped?: number;
    sent?: number;
    delivered?: number;
    read?: number;
    progress_done: number;
    progress_total: number;
    progress_pct: number;
    last_ai_call?: string | null;
  };
  status_breakdown?: Record<string, number>;
  intent_distribution?: Record<string, number>;
  sentiment_distribution?: Record<string, number>;
  metrics?: {
    total: number;
    completed: number;
    answerRate: number;
    interestSelected: number;
    dnc: number;
    escalations: number;
    sent?: number;
    delivered?: number;
    read?: number;
    skipped?: number;
    failed?: number;
    deliveryRate?: number;
    audienceDeliveryRate?: number;
    sendSuccessRate?: number;
  };
};

export type CampaignAuditLog = {
  id?: string;
  campaign_id?: string;
  event?: string;
  category?: string;
  severity?: string;
  actor?: string;
  details?: string;
  source?: string;
  created_at?: string;
  meta?: Record<string, unknown>;
};

export type CampaignEmailReply = {
  id: string;
  campaign_id: string;
  lead_id: string;
  customer_name?: string;
  from_email: string;
  phone?: string;
  channel?: string;
  to_email?: string;
  subject: string;
  clean_text: string;
  raw_html?: string;
  reply_type: string;
  processing_status: string;
  qualification_status: string;
  ai_intent?: string;
  ai_sentiment?: string;
  ai_summary?: string;
  ai_confidence?: number;
  lead_score?: number;
  recommended_action?: string;
  crm_sync_status?: string;
  crm_lead_id?: string;
  recording_url?: string;
  call_sid?: string;
  duration_seconds?: number;
  transcript_segments?: Array<{ role?: string; speaker?: string; text: string; start?: number; end?: number }>;
  thread_messages?: Array<{ role: 'user' | 'bot'; text: string; timestamp?: number }>;
  received_at: string;
  created_at: string;
};

export const campaignsService = {
  list: (search?: string) =>
    apiFetch<Campaign[]>(`?${search ? `search=${encodeURIComponent(search)}` : ''}`),
  get: (id: string) => apiFetch<Campaign>(`/${id}`),
  kpis: () =>
    apiFetch<{
      total?: number;
      voice?: number;
      whatsapp?: number;
      email?: number;
      running?: number;
      draft?: number;
      active?: number;
      paused?: number;
      scheduled?: number;
      failed?: number;
      users_total?: number;
      users_raw?: number;
      users_promoted?: number;
      users_high_priority?: number;
      segments_total?: number;
      segments_reachable?: number;
      largest_segment?: number;
      templates_total?: number;
      templates_with_subject?: number;
      templates_used_in_campaigns?: number;
      audience_targeted?: number;
      outreach_sent?: number;
      outreach_delivered?: number;
      responded?: number;
      qualified?: number;
      response_rate?: number;
    }>('/kpis'),
  platformLimits: () => apiFetch<Record<string, unknown>>('/voice/platform-limits'),
  emailDomainHealth: async () => {
    const res = await fetch(`${BACKEND_URL}/api/v1/email-campaigns/domain-health`, {
      headers: { ...getAuthHeaders() },
    });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error(detail || `HTTP ${res.status}`);
    }
    return res.json() as Promise<{
      preflight?: Campaign['delivery_health'];
      identity?: Record<string, unknown>;
      quota?: Record<string, unknown>;
    }>;
  },
  create: (body: Record<string, unknown>, idempotencyKey?: string) => {
    const headers: Record<string, string> = {};
    const key = idempotencyKey || (body.idempotency_key as string) || (body.idempotencyKey as string);
    if (key) {
      headers['X-Idempotency-Key'] = key;
    }
    return apiFetch<Campaign>('', { method: 'POST', body: JSON.stringify(body), headers });
  },
  createWithFiles: async (
    body: Record<string, unknown>,
    files: File[],
    idempotencyKey?: string
  ): Promise<Campaign> => {
    const key = idempotencyKey || (body.idempotency_key as string) || (body.idempotencyKey as string);
    if (!files.length) {
      const headers: Record<string, string> = {};
      if (key) headers['X-Idempotency-Key'] = key;
      return apiFetch<Campaign>('', { method: 'POST', body: JSON.stringify(body), headers });
    }
    const form = new FormData();
    form.append('campaign_data', JSON.stringify(body));
    files.forEach((file) => form.append('files', file));
    const headers: Record<string, string> = { ...(getAuthHeaders() as Record<string, string>) };
    if (key) headers['X-Idempotency-Key'] = key;
    // Browser must set multipart boundary — do not force JSON content-type
    delete headers['Content-Type'];
    delete headers['content-type'];
    const res = await fetch(`${API}`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: form,
    });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error(detail || `HTTP ${res.status}`);
    }
    return res.json();
  },
  update: (id: string, body: Record<string, unknown>) =>
    apiFetch<Campaign>(`/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id: string) => apiFetch<void>(`/${id}`, { method: 'DELETE' }),
  send: (id: string, idempotencyKey?: string) => {
    const headers: Record<string, string> = {};
    if (idempotencyKey) {
      headers['X-Idempotency-Key'] = idempotencyKey;
    }
    return apiFetch<Record<string, unknown>>(`/${id}/send`, { method: 'POST', headers });
  },
  pause: (id: string) => apiFetch<Campaign>(`/${id}/pause`, { method: 'POST' }),
  resume: (id: string) => apiFetch<Campaign>(`/${id}/resume`, { method: 'POST' }),
  recipients: (id: string, page = 1, limit = 500, status?: string) => {
    const q = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status && status !== 'all') q.set('status', status);
    return apiFetch<RecipientsPayload>(`/${id}/recipients?${q.toString()}`);
  },
  auditLogs: (id: string) => apiFetch<CampaignAuditLog[]>(`/${id}/audit-logs`),
  sync: (id: string) => apiFetch<Record<string, unknown>>(`/${id}/sync`, { method: 'POST' }),
  retryRecipient: (campaignId: string, recipientId: string) =>
    apiFetch<Record<string, unknown>>(`/${campaignId}/recipients/${encodeURIComponent(recipientId)}/retry`, {
      method: 'POST',
    }),
  convertRecipientToLead: (campaignId: string, leadId: string) =>
    apiFetch<{ ok: boolean; action: string; crm_lead_id: string }>(
      `/${encodeURIComponent(campaignId)}/leads/${encodeURIComponent(leadId)}/convert`,
      { method: 'POST' }
    ),
  triggerCall: (body: { lead_id: string; campaign_id?: string; phone?: string }) =>
    apiFetch<Record<string, unknown>>('/trigger-call', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  /** Build the authenticated proxy URL for streaming/downloading a call recording. */
  getRecordingUrl: (campaignId: string, callSid: string, download?: boolean): string => {
    const token = getAuthToken();
    const params = new URLSearchParams();
    if (download) params.set('download', 'true');
    if (token) params.set('token', token);
    const qs = params.toString();
    const base = `${API}/${encodeURIComponent(campaignId)}/recordings/${encodeURIComponent(callSid)}`;
    return qs ? `${base}?${qs}` : base;
  },
  replies: (campaignId: string, page = 1, limit = 50) =>
    apiFetch<{ items: CampaignEmailReply[]; total: number; page: number; pages: number }>(`/${campaignId}/replies?page=${page}&limit=${limit}`),
  syncReplies: (campaignId: string) =>
    apiFetch<{ ok: boolean; new_replies?: number; message?: string }>(`/${campaignId}/replies/sync`, { method: 'POST' }),
  replyDetail: (campaignId: string, replyId: string) =>
    apiFetch<CampaignEmailReply>(`/${campaignId}/replies/${replyId}`),
  replySummary: (campaignId: string) =>
    apiFetch<Record<string, number>>(`/${campaignId}/reply-summary`),
  requalifyReply: (campaignId: string, replyId: string) =>
    apiFetch<{ ok: boolean; result: Record<string, unknown> }>(`/${campaignId}/replies/${replyId}/requalify`, { method: 'POST' }),
  convertReplyToLead: (campaignId: string, replyId: string) =>
    apiFetch<{ ok: boolean; action: string; crm_lead_id: string }>(`/${campaignId}/replies/${replyId}/convert`, { method: 'POST' }),
  autoImportQualifiedLeads: (campaignId: string) =>
    apiFetch<{ ok: boolean; imported_count: number; results: Array<{ reply_id: string; crm_lead_id: string; action: string }> }>(
      `/${campaignId}/auto-import-qualified`,
      { method: 'POST' }
    ),
  updateCampaignOwner: (campaignId: string, payload: { owner_email: string; notify_on_qualified?: boolean }) =>
    apiFetch<{ ok: boolean; message: string; campaign_id: string; owner_email: string; notify_on_qualified: boolean }>(
      `/${campaignId}/owner`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),
  getBillingPreflight: (channel: string, audienceCount: number = 1, businessId?: string) => {
    let url = `/billing/preflight?channel=${encodeURIComponent(channel)}&audience_count=${audienceCount}`;
    if (businessId && businessId.trim()) {
      url += `&business_id=${encodeURIComponent(businessId.trim())}`;
    }
    return apiFetch<{
      channel: string;
      service_id: string;
      rate_per_unit: number;
      billing_unit: string;
      audience_count: number;
      estimated_max_cost: number;
      available_balance: number;
      can_launch: boolean;
      can_cover_full_audience?: boolean;
      warning?: string | null;
      currency: string;
      reason: string | null;
    }>(url);
  },
};
