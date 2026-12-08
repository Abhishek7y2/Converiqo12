/**
 * AI Analytics Service (Module 6)
 *
 * Wraps /api/v1/analytics/ backend endpoints.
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
// Types — shaped to match backend schemas
// ---------------------------------------------------------------------------

export interface AnalyticsFilterParams {
  date_from?: string;
  date_to?: string;
}

export interface AnalyticsOverview {
  calls_handled: number;
  avg_duration: number;
  success_rate: number;
  bookings: number;
}

export interface SuccessRateStats {
  completed_calls: number;
  total_calls: number;
  success_rate: number;
}

export interface BookingDoc {
  lead_id?: string;
  start_time?: string;
  [key: string]: unknown;
}

export interface BookingsData {
  total_bookings: number;
  bookings: BookingDoc[];
}

export interface AgentPerformanceItem {
  worker_id: string;
  calls_handled: number;
  avg_duration: number;
  success_rate: number;
}

export interface AgentsResponse {
  agents: AgentPerformanceItem[];
}

export interface SuccessChartItem {
  date: string;
  total_calls: number;
  completed_calls: number;
  success_rate: number;
}

export interface SuccessChartResponse {
  chart_data: SuccessChartItem[];
}

export interface BookingsChartItem {
  date: string;
  bookings_count: number;
}

export interface BookingsChartResponse {
  chart_data: BookingsChartItem[];
}

export interface TransferEvent {
  call_sid: string;
  timestamp?: string;
  [key: string]: unknown;
}

export interface TransfersResponse {
  total_transfers: number;
  transfers: TransferEvent[];
}

export interface SentimentResponse {
  supported: boolean;
  message?: string;
}

export interface FcrResponse {
  supported: boolean;
  reason?: string;
}

// ---------------------------------------------------------------------------
// Service Implementation
// ---------------------------------------------------------------------------

const analyticsService = {
  async getAnalyticsOverview(params?: AnalyticsFilterParams): Promise<AnalyticsOverview> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<AnalyticsOverview>(`/api/v1/analytics/overview${qs}`);
  },

  async getSuccessRate(params?: AnalyticsFilterParams): Promise<SuccessRateStats> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<SuccessRateStats>(`/api/v1/analytics/success-rate${qs}`);
  },

  async getBookings(params?: AnalyticsFilterParams): Promise<BookingsData> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<BookingsData>(`/api/v1/analytics/bookings${qs}`);
  },

  async getAgentPerformance(params?: AnalyticsFilterParams): Promise<AgentsResponse> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<AgentsResponse>(`/api/v1/analytics/agents${qs}`);
  },

  async getSuccessChart(params?: AnalyticsFilterParams): Promise<SuccessChartResponse> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<SuccessChartResponse>(`/api/v1/analytics/charts/success${qs}`);
  },

  async getBookingChart(params?: AnalyticsFilterParams): Promise<BookingsChartResponse> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<BookingsChartResponse>(`/api/v1/analytics/charts/bookings${qs}`);
  },

  async getTransfers(params?: AnalyticsFilterParams): Promise<TransfersResponse> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<TransfersResponse>(`/api/v1/analytics/transfers${qs}`);
  },

  async getSentiment(): Promise<SentimentResponse> {
    try {
      return await apiFetch<SentimentResponse>('/api/v1/analytics/sentiment');
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      // If HTTP status is 501 or similar, handle gracefully as unsupported
      if (errorMsg.includes('501') || errorMsg.includes('not implemented')) {
        return { supported: false, message: 'Sentiment Analytics Not Available' };
      }
      throw err;
    }
  },

  async getFCR(): Promise<FcrResponse> {
    // The backend returns { "supported": false } with 200 OK
    return apiFetch<FcrResponse>('/api/v1/analytics/fcr');
  },
};

export default analyticsService;
