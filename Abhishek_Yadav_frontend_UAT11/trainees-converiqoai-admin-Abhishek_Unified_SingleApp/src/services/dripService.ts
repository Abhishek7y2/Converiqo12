/**
 * converiqoai-admin/src/services/dripService.ts
 *
 * Frontend Typed API Service for ORBIT.AI Drip Marketing Engine.
 * Interacts with /api/v1/drip endpoints.
 */
import { BACKEND_URL, getAuthHeaders } from '@/utils/api';

const API = `${BACKEND_URL}/api/v1/drip`;

export type DripStepChannel = 'email' | 'whatsapp' | 'voice';
export type DripSequenceStatus = 'draft' | 'active' | 'paused' | 'archived';
export type DripEnrollmentStatus = 'enrolled' | 'active' | 'waiting' | 'paused' | 'completed' | 'stopped' | 'failed';

export interface DripEnrollment {
  id: string;
  tenant_id: string;
  lead_id: string;
  sequence_id: string;
  sequence_version: number;
  status: DripEnrollmentStatus;
  current_step_order: number;
  next_step_due_at?: string;
  enrolled_at: string;
  updated_at: string;
  completed_at?: string;
  stopped_at?: string;
  stop_reason?: string;
  stopped_by?: string;
}

export interface DripStep {
  id?: string;
  step_order: number;
  day_offset: number;
  send_window: string;
  channel: DripStepChannel;
  template_ref: string;
  step_condition: {
    type: 'always' | 'if_unopened' | 'if_unanswered' | 'if_visited_link' | 'custom';
    params?: Record<string, unknown>;
  };
  fallback_channel?: DripStepChannel;
  ai_suggest_mode?: 'off' | 'suggest_only' | 'auto_guardrailed';
  schedule_type?: 'relative' | 'calendar';
  scheduled_date?: string; // YYYY-MM-DD
  scheduled_time?: string; // HH:MM
}

export interface DripSequence {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  start_date?: string; // YYYY-MM-DD
  version: number;
  status: DripSequenceStatus;
  auto_enroll_enabled: boolean;
  qualification_criteria: {
    min_score?: number;
    intents?: string[];
    [key: string]: unknown;
  };
  steps: DripStep[];
  created_by?: string;
  created_at: string;
  updated_at: string;
  enrollment_stats?: {
    total: number;
    active: number;
    completed: number;
    stopped: number;
  };
}

export interface DripSequencePayload {
  name: string;
  description?: string;
  start_date?: string; // YYYY-MM-DD
  auto_enroll_enabled?: boolean;
  qualification_criteria?: {
    min_score?: number;
    intents?: string[];
    [key: string]: unknown;
  };
  steps: DripStep[];
}

export interface DripSettings {
  tenant_id: string;
  default_timezone: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  max_channel_frequency_per_day: number;
  lead_score_threshold: number;
  notify_owner_on_reply: boolean;
  default_dry_run: boolean;
  updated_at: string;
}

export interface DripKpis {
  active_enrollments: number;
  total_enrolled: number;
  completed: number;
  stopped: number;
  paused: number;
  steps_sent: number;
  steps_scheduled: number;
  steps_failed: number;
  reply_rate_percent: number;
  channel_breakdown: {
    email: number;
    whatsapp: number;
    voice: number;
  };
  is_dry_run: boolean;
}

export interface DripStatus {
  enabled: boolean;
  dry_run: boolean;
  environment: string;
  quiet_hours_ist: string;
  timezone: string;
}

export interface DripAiSuggestion {
  id: string;
  tenant_id: string;
  execution_id: string;
  enrollment_id: string;
  lead_id: string;
  suggested_channel: DripStepChannel;
  suggested_time?: string;
  suggested_content: string;
  reasoning: string;
  guardrail_checks: Record<string, boolean>;
  status: 'pending' | 'approved' | 'edited' | 'rejected';
  approved_by?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface FunnelAnalyticsResponse {
  tenant_id: string;
  overview: {
    total_enrolled: number;
    active_in_flight: number;
    completed: number;
    stopped: number;
    paused: number;
    positive_conversions: number;
    conversion_rate_pct: number;
  };
  step_funnel: Array<{
    step_order: number;
    leads_reached: number;
    dispatched: number;
    failed: number;
    funnel_retention_pct: number;
  }>;
  channel_performance: Record<
    string,
    {
      total_attempts: number;
      delivered: number;
      failed: number;
      replied: number;
      delivery_rate_pct: number;
    }
  >;
  exit_reason_breakdown: {
    lead_replied: number;
    demo_booked: number;
    agent_handoff: number;
    dnc_opt_out: number;
    manual_rep_action: number;
    other: number;
  };
}

export interface AvailableTemplate {
  id: string;
  name: string;
  subject?: string;
  body: string;
  channel: DripStepChannel;
  template_name?: string;
  category?: string;
  status?: string;
  language?: string;
  body_format?: string;
  preheader?: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  start: string;
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  extendedProps: {
    execution_id: string;
    lead_id: string;
    lead_name: string;
    channel: DripStepChannel;
    step_order: number;
    status: string;
    dry_run: boolean;
    error_code?: string;
    error_message?: string;
  };
}

export interface TemplatePreviewResponse {
  rendered_subject?: string;
  rendered_body: string;
  variables_detected: string[];
  variables_replaced: string[];
  missing_variables: string[];
}

export interface DripStepExecutionItem {
  id: string;
  tenant_id: string;
  enrollment_id: string;
  step_id: string;
  step_order: number;
  channel: DripStepChannel;
  attempt: number;
  status: 'scheduled' | 'preflight_passed' | 'sent' | 'delivered' | 'failed' | 'skipped' | 'cancelled';
  dry_run: boolean;
  scheduled_at: string;
  executed_at?: string;
  provider_message_id?: string;
  error_code?: string;
  error_message?: string;
}

export interface DripEventLogItem {
  id: string;
  tenant_id: string;
  enrollment_id: string;
  lead_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  recorded_at: string;
}

export interface LeadJourneyResponse {
  lead_id: string;
  is_enrolled: boolean;
  enrollment: DripEnrollment | null;
  sequence: DripSequence | null;
  executions: DripStepExecutionItem[];
  events: DripEventLogItem[];
  available_sequences: Array<{ id: string; name: string; steps_count: number }>;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const defaultTenant =
    typeof window !== 'undefined'
      ? localStorage.getItem('tenant_id') || localStorage.getItem('business_id') || 'default'
      : 'default';

  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Tenant-Id': defaultTenant,
      'X-Business-Id': defaultTenant,
      ...getAuthHeaders(),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let detail = await res.text();
    try {
      const parsed = JSON.parse(detail);
      detail = parsed.detail || parsed.message || detail;
      if (Array.isArray(parsed.detail)) {
        detail = parsed.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join(', ');
      }
    } catch {
      /* keep text */
    }
    if (res.status === 401) {
      throw new Error(
        typeof detail === 'string' && detail.trim()
          ? detail
          : 'Not authenticated. Please sign in again and retry.'
      );
    }
    throw new Error(detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const dripService = {
  getStatus: () => apiFetch<DripStatus>('/status'),

  listSequences: (status?: string, search?: string) => {
    const params = new URLSearchParams();
    if (status && status !== 'all') params.append('status', status);
    if (search && search.trim()) params.append('search', search.trim());
    const query = params.toString() ? `?${params.toString()}` : '';
    return apiFetch<{ sequences: DripSequence[]; total: number }>(`/sequences${query}`);
  },

  getSequence: (id: string) => apiFetch<DripSequence>(`/sequences/${id}`),

  createSequence: (payload: DripSequencePayload) =>
    apiFetch<DripSequence>('/sequences', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSequence: (id: string, payload: Partial<DripSequencePayload>) =>
    apiFetch<DripSequence>(`/sequences/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  activateSequence: (id: string) =>
    apiFetch<{ message: string; sequence: DripSequence }>(`/sequences/${id}/activate`, {
      method: 'POST',
    }),

  pauseSequence: (id: string) =>
    apiFetch<{ message: string; sequence: DripSequence }>(`/sequences/${id}/pause`, {
      method: 'POST',
    }),

  archiveSequence: (id: string) =>
    apiFetch<{ message: string }>(`/sequences/${id}/archive`, {
      method: 'POST',
    }),

  cloneSequence: (id: string, newName?: string) =>
    apiFetch<{ message: string; sequence: DripSequence }>(`/sequences/${id}/clone`, {
      method: 'POST',
      body: JSON.stringify({ new_name: newName }),
    }),

  getAvailableTemplates: (channel?: DripStepChannel) => {
    const query = channel ? `?channel=${channel}` : '';
    return apiFetch<{ email: AvailableTemplate[]; whatsapp: AvailableTemplate[]; voice: AvailableTemplate[] }>(
      `/templates/available${query}`
    );
  },

  previewTemplate: (payload: {
    channel: DripStepChannel;
    template_id?: string;
    subject?: string;
    body: string;
    sample_lead?: Record<string, unknown>;
  }) =>
    apiFetch<TemplatePreviewResponse>('/templates/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCalendarEvents: (startDate: string, endDate: string, channel?: string, status?: string) => {
    const params = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
    });
    if (channel && channel !== 'all') params.append('channel', channel);
    if (status && status !== 'all') params.append('status', status);
    return apiFetch<{ events: CalendarEventItem[]; count: number }>(`/calendar?${params.toString()}`);
  },

  previewSequenceSchedule: (payload: { start_date?: string; steps: DripStep[] }) =>
    apiFetch<{
      schedule: Array<{
        step_order: number;
        channel: DripStepChannel;
        day_offset: number;
        scheduled_date: string;
        send_window: string;
        template_ref: string;
        is_compliant: boolean;
      }>;
      baseline_date: string;
    }>('/sequences/preview-schedule', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSettings: () => apiFetch<DripSettings>('/settings'),

  updateSettings: (payload: Partial<DripSettings>) =>
    apiFetch<DripSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getKpis: () => apiFetch<DripKpis>('/analytics/kpis'),

  enrollLeadsManually: (leadIds: string[], sequenceId: string) =>
    apiFetch<{
      enrolled_count: number;
      skipped_count: number;
      errors: string[];
      enrollment_ids: string[];
    }>('/enrollments/manual', {
      method: 'POST',
      body: JSON.stringify({ lead_ids: leadIds, sequence_id: sequenceId }),
    }),

  getLeadJourney: (leadId: string) =>
    apiFetch<LeadJourneyResponse>(`/leads/${leadId}/journey`),

  enrollLead: (leadId: string, sequenceId: string) =>
    apiFetch<{ ok: boolean; enrollment: DripEnrollment }>(`/leads/${leadId}/enroll`, {
      method: 'POST',
      body: JSON.stringify({ sequence_id: sequenceId }),
    }),

  pauseEnrollment: (enrollmentId: string, reason?: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/enrollments/${enrollmentId}/pause`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  resumeEnrollment: (enrollmentId: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/enrollments/${enrollmentId}/resume`, {
      method: 'POST',
    }),

  stopEnrollment: (enrollmentId: string, reason: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/enrollments/${enrollmentId}/stop`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  skipStep: (enrollmentId: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/enrollments/${enrollmentId}/skip-step`, {
      method: 'POST',
    }),

  dispatchNow: (enrollmentId: string) =>
    apiFetch<{ ok: boolean; message: string; stats?: Record<string, unknown> }>(`/enrollments/${enrollmentId}/dispatch-now`, {
      method: 'POST',
    }),

  getExecutionSuggestion: (executionId: string) =>
    apiFetch<DripAiSuggestion>(`/executions/${executionId}/suggestion`),

  approveSuggestion: (suggestionId: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/suggestions/${suggestionId}/approve`, {
      method: 'POST',
    }),

  rejectSuggestion: (suggestionId: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/suggestions/${suggestionId}/reject`, {
      method: 'POST',
    }),

  editSuggestion: (suggestionId: string, editedContent: string, channel?: DripStepChannel) =>
    apiFetch<{ ok: boolean; message: string }>(`/suggestions/${suggestionId}/edit`, {
      method: 'PUT',
      body: JSON.stringify({ edited_content: editedContent, channel }),
    }),

  getFunnelAnalytics: () =>
    apiFetch<FunnelAnalyticsResponse>('/analytics/funnel'),

  downloadAuditCsv: async () => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API}/analytics/export`, {
      method: 'GET',
      headers,
    });
    if (!res.ok) throw new Error('Failed to download audit CSV');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `drip_compliance_audit_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  },
};
