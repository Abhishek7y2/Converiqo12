/**
 * Billing Service (Module 6b)
 *
 * Wraps /api/v1/billing/ backend endpoints.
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
// Types — shaped to match backend schemas exactly
// ---------------------------------------------------------------------------

export interface BillingFilterParams {
  date_from?: string;
  date_to?: string;
}

export interface BillingHistoryParams extends BillingFilterParams {
  page?: number;
  page_size?: number;
}

export interface BillingOverview {
  total_calls: number;
  total_minutes: number;
  total_cost: number;
  avg_cost_per_call: number;
  avg_duration: number;
  cost_today: number;
  cost_this_month: number;
  calls_with_cost_data: number;
  cost_data_coverage: number;
}

export interface DailyUsageItem {
  date: string;
  total_calls: number;
  total_minutes: number;
  inbound_calls: number;
  outbound_calls: number;
}

export interface BillingUsage {
  total_calls: number;
  total_minutes: number;
  daily_usage: DailyUsageItem[];
}

export interface DailyCostItem {
  date: string;
  total_cost: number;
  total_calls: number;
  avg_cost: number;
}

export interface BillingCosts {
  total_cost: number;
  total_calls_with_cost: number;
  avg_cost_per_call: number;
  daily_costs: DailyCostItem[];
}

export interface CallHistoryItem {
  call_sid: string;
  phone: string;
  direction: string;
  status: string;
  duration: number; // in seconds
  price: number; // in INR
  created_at: string;
}

export interface BillingHistory {
  items: CallHistoryItem[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface BillingProjections {
  current_month_cost: number;
  current_month_minutes: number;
  projected_month_end_cost: number;
  projected_month_end_minutes: number;
  daily_avg_cost: number;
  daily_avg_minutes: number;
  days_elapsed: number;
  days_remaining: number;
  confidence: 'low' | 'medium' | 'high';
}

// ---------------------------------------------------------------------------
// Service Implementation
// ---------------------------------------------------------------------------

const billingService = {
  async getOverview(params?: BillingFilterParams): Promise<BillingOverview> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<BillingOverview>(`/api/v1/billing/overview${qs}`);
  },

  async getUsage(params?: BillingFilterParams): Promise<BillingUsage> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<BillingUsage>(`/api/v1/billing/usage${qs}`);
  },

  async getCosts(params?: BillingFilterParams): Promise<BillingCosts> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<BillingCosts>(`/api/v1/billing/costs${qs}`);
  },

  async getHistory(params?: BillingHistoryParams): Promise<BillingHistory> {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<BillingHistory>(`/api/v1/billing/history${qs}`);
  },

  async getProjections(): Promise<BillingProjections> {
    return apiFetch<BillingProjections>('/api/v1/billing/projections');
  },

  getExportUrl(params?: BillingFilterParams & { max_records?: number }): string {
    const qs = params ? buildQueryString(params as Record<string, string | number | boolean | undefined | null>) : '';
    return `${BACKEND_URL}/api/v1/billing/export${qs}`;
  },
};

export default billingService;
