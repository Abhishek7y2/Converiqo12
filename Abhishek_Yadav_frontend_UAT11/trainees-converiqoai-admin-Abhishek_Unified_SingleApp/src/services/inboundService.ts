/**
 * Inbound Dashboard Service (Module 8)
 *
 * Wraps /api/v1/inbound/ backend endpoints.
 * Reuses the BACKEND_URL constant and getAuthHeaders() pattern.
 */

import { BACKEND_URL } from '@/utils/api';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (typeof window !== 'undefined') {
    const token =
      localStorage.getItem('jwtToken') ||
      localStorage.getItem('access_token') ||
      localStorage.getItem('accessToken') ||
      localStorage.getItem('token') ||
      localStorage.getItem('authToken');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${BACKEND_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = body?.detail ?? body?.message ?? message;
    } catch {
      // ignore parse error
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      qs.append(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

// ---------------------------------------------------------------------------
// Types — shaped to match backend Pydantic schemas (inbound.py)
// ---------------------------------------------------------------------------

export interface InboundFilterParams {
  date_from?: string;
  date_to?: string;
}

export interface InboundQueueData {
  calls_waiting_in_ivr: number;
  calls_connecting_to_ai: number;
  active_sessions: number;
}

export interface InboundMetricsData {
  total_inbound_calls: number;
  answered_calls: number;
  avg_duration: number;
  active_sessions: number;
}

export interface InboundSLAData {
  average_wait_time: number;
  longest_wait_time: number;
  sla_percentage: number;
}

export interface InboundLiveCall {
  call_sid: string;
  from_number?: string;
  to_number?: string;
  status?: string;
  direction?: string;
  started_at?: string;
  language_selected?: string | null;
  duration?: number;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface InboundLiveData {
  active_calls: InboundLiveCall[];
  count: number;
}

export interface InboundAbandonedItem {
  call_sid?: string | null;
  phone?: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  duration?: number;
}

export interface InboundAbandonedData {
  items: InboundAbandonedItem[];
  total: number;
}

export interface QueueChartItem {
  date: string;
  waiting_calls: number;
  active_sessions: number;
}

export interface InboundQueueChartData {
  chart_data: QueueChartItem[];
}

export interface SLAChartItem {
  date: string;
  sla_percentage: number;
  avg_wait_time: number;
}

export interface InboundSLAChartData {
  chart_data: SLAChartItem[];
}

export interface AbandonmentChartItem {
  date: string;
  abandoned_calls: number;
  abandonment_percentage: number;
}

export interface InboundAbandonmentChartData {
  chart_data: AbandonmentChartItem[];
}

// ---------------------------------------------------------------------------
// Service Implementation
// ---------------------------------------------------------------------------

const inboundService = {
  /** GET /api/v1/inbound/queue */
  async getQueue(): Promise<InboundQueueData> {
    return apiFetch<InboundQueueData>('/api/v1/inbound/queue');
  },

  /** GET /api/v1/inbound/metrics */
  async getMetrics(params?: InboundFilterParams): Promise<InboundMetricsData> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<InboundMetricsData>(`/api/v1/inbound/metrics${qs}`);
  },

  /** GET /api/v1/inbound/sla */
  async getSLA(params?: InboundFilterParams): Promise<InboundSLAData> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<InboundSLAData>(`/api/v1/inbound/sla${qs}`);
  },

  /** GET /api/v1/inbound/live */
  async getLive(): Promise<InboundLiveData> {
    return apiFetch<InboundLiveData>('/api/v1/inbound/live');
  },

  /** GET /api/v1/inbound/abandoned */
  async getAbandoned(params?: InboundFilterParams & { page?: number; page_size?: number }): Promise<InboundAbandonedData> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<InboundAbandonedData>(`/api/v1/inbound/abandoned${qs}`);
  },

  /** GET /api/v1/inbound/charts/queue */
  async getQueueChart(params?: InboundFilterParams): Promise<InboundQueueChartData> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<InboundQueueChartData>(`/api/v1/inbound/charts/queue${qs}`);
  },

  /** GET /api/v1/inbound/charts/sla */
  async getSLAChart(params?: InboundFilterParams): Promise<InboundSLAChartData> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<InboundSLAChartData>(`/api/v1/inbound/charts/sla${qs}`);
  },

  /** GET /api/v1/inbound/charts/abandonment */
  async getAbandonmentChart(params?: InboundFilterParams): Promise<InboundAbandonmentChartData> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<InboundAbandonmentChartData>(`/api/v1/inbound/charts/abandonment${qs}`);
  },
};

export default inboundService;
