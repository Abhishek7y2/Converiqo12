import { BACKEND_URL, getAuthHeaders } from '@/utils/api';

const API = `${BACKEND_URL}/api/v1/segments`;

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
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
    const detail = await res.text();
    throw new Error(detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export type SegmentCondition = {
  field: string;
  operator: string;
  value?: string | number | boolean | Array<string | number> | null;
  value2?: string | number | null;
};

export type SegmentGroup = {
  logic: 'AND' | 'OR';
  conditions: SegmentCondition[];
};

export type Segment = {
  id: string;
  name: string;
  description?: string;
  tags?: string[];
  groups: SegmentGroup[];
  is_all_leads?: boolean;
  lead_count?: number;
  created_at?: string;
  updated_at?: string;
};

export const segmentsService = {
  list: (search?: string) =>
    apiFetch<Segment[]>(`?${search ? `search=${encodeURIComponent(search)}` : ''}`),
  get: (id: string) => apiFetch<Segment>(`/${id}`),
  create: (body: Partial<Segment>) =>
    apiFetch<Segment>('', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<Segment>) =>
    apiFetch<Segment>(`/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (id: string) => apiFetch<void>(`/${id}`, { method: 'DELETE' }),
  preview: (body: { groups: SegmentGroup[]; is_all_leads?: boolean }) =>
    apiFetch<{ total: number; leads: Record<string, unknown>[] }>('/preview', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  leadCounts: (segment_ids: string[]) =>
    apiFetch<{ counts: Record<string, number> }>('/lead-counts', {
      method: 'POST',
      body: JSON.stringify({ segment_ids }),
    }),
  leads: (id: string, opts: { page?: number; limit?: number } | number = {}) => {
    const page = typeof opts === 'number' ? 1 : opts.page ?? 1;
    const limit = typeof opts === 'number' ? opts : opts.limit ?? 25;
    return apiFetch<{ total: number; lead_count?: number; leads: Record<string, unknown>[] }>(
      `/${id}/leads?page=${page}&limit=${limit}`
    );
  },
};
