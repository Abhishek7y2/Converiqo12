import { BACKEND_URL, getAuthHeaders } from '@/utils/api';

const API = `${BACKEND_URL}/api/v1/campaign-users`;

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const authHeaders = { ...getAuthHeaders() } as Record<string, string>;
  // Browser must set multipart boundary for FormData — never force JSON content-type
  if (isFormData) {
    delete authHeaders['Content-Type'];
    delete authHeaders['content-type'];
  }

  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...authHeaders,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let detail = await res.text();
    try {
      const parsed = JSON.parse(detail);
      detail =
        typeof parsed?.detail === 'string'
          ? parsed.detail
          : Array.isArray(parsed?.detail)
            ? parsed.detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join('; ')
            : detail;
    } catch {
      /* keep text */
    }
    throw new Error(typeof detail === 'string' ? detail : `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export type CampaignUser = {
  id: string;
  campaign_user_id?: string;
  name?: string;
  email?: string;
  phone?: string;
  company_name?: string;
  industry?: string;
  interest?: string;
  source?: string;
  channel?: string;
  owner?: string;
  priority?: string;
  message?: string;
  status?: string;
  promoted_lead_id?: string | null;
  promoted_at?: string | null;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
  metadata?: Record<string, unknown>;
};

export type CampaignUserPayload = {
  name: string;
  email: string;
  phone?: string;
  company_name?: string;
  industry?: string;
  interest?: string;
  source?: string;
  channel?: string;
  owner?: string;
  priority?: string;
  status?: string;
  message?: string;
};

export type CampaignUserListParams = {
  limit?: number;
  offset?: number;
};

export const campaignUsersService = {
  list: (params?: CampaignUserListParams) => {
    const qs = new URLSearchParams();
    if (params?.limit != null) qs.set('limit', String(params.limit));
    if (params?.offset != null) qs.set('offset', String(params.offset));
    const q = qs.toString();
    return apiFetch<CampaignUser[]>(q ? `/?${q}` : '/');
  },
  get: (id: string) => apiFetch<CampaignUser>(`/${encodeURIComponent(id)}`),
  create: (body: CampaignUserPayload) =>
    apiFetch<CampaignUser>('/', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<CampaignUserPayload>) =>
    apiFetch<CampaignUser>(`/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  remove: (id: string) =>
    apiFetch<void>(`/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bulkDelete: (ids: string[]) =>
    apiFetch<{ deleted: number; missing: string[] }>('/bulk', {
      method: 'DELETE',
      body: JSON.stringify({ ids }),
    }),
  updateStatus: (id: string, status: string) =>
    apiFetch<CampaignUser>(`/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  bulkUpdateStatus: (ids: string[], status: string) =>
    apiFetch<{
      updated_count: number;
      status: string;
      missing: string[];
      errors: Array<{ id: string; detail: string }>;
    }>('/bulk-status', {
      method: 'POST',
      body: JSON.stringify({ ids, status }),
    }),
  uploadExcel: async (file: File, skipDuplicates = true) => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<{
      inserted_users: number;
      duplicates_skipped: number;
      validation_errors: number;
      empty_skipped?: number;
      rows_read?: number;
      errors?: string[];
      detected_headers?: string[];
      created_ids?: string[];
    }>(`/upload-excel?skip_duplicates=${skipDuplicates}`, {
      method: 'POST',
      body: form,
    });
  },
  promote: (id: string) =>
    apiFetch<{
      campaign_user: CampaignUser;
      lead_id: string;
      already_promoted: boolean;
    }>(`/${encodeURIComponent(id)}/promote-to-lead`, { method: 'POST' }),
  bulkPromote: (ids: string[]) =>
    apiFetch<{
      promoted_count: number;
      promoted_lead_ids: string[];
      skipped: Array<{ id: string; reason: string; lead_id?: string }>;
      errors: Array<{ id: string; detail: string }>;
    }>('/bulk-promote', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  search: (q: string, limit = 50) =>
    apiFetch<CampaignUser[]>(`/search?q=${encodeURIComponent(q)}&limit=${limit}`),
};
