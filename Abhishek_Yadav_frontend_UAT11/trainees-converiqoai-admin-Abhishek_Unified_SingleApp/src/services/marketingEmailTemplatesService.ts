import { BACKEND_URL, getAuthHeaders } from '@/utils/api';
import type { VisualBuilderConfig } from '@/lib/email-starters/compileVisualEmail';

const API = `${BACKEND_URL}/api/v1/marketing-email-templates`;

export type MarketingEmailBodyFormat = 'rich_text' | 'html';

export type MarketingEmailTemplate = {
  id: string;
  name: string;
  subject: string;
  body: string;
  body_format?: MarketingEmailBodyFormat;
  preheader?: string;
  builder_config?: VisualBuilderConfig | null;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
  updated_by?: string;
};

export type MarketingEmailTemplatePayload = {
  name: string;
  subject: string;
  body: string;
  body_format?: MarketingEmailBodyFormat;
  preheader?: string;
  builder_config?: VisualBuilderConfig | null;
};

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

export const marketingEmailTemplatesService = {
  list: (search?: string) => {
    const q = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return apiFetch<MarketingEmailTemplate[]>(q);
  },
  get: (id: string) => apiFetch<MarketingEmailTemplate>(`/${id}`),
  create: (payload: MarketingEmailTemplatePayload) =>
    apiFetch<MarketingEmailTemplate>('', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<MarketingEmailTemplatePayload>) =>
    apiFetch<MarketingEmailTemplate>(`/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  delete: (id: string) =>
    apiFetch<void>(`/${id}`, {
      method: 'DELETE',
    }),
};
