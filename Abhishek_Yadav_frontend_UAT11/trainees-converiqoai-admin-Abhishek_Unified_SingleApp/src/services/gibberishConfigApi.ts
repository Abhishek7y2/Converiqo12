/**
 * Knowledge Hub — Gibberish & Input Noise Protection API client.
 * Backend: /api/knowledge/gibberish*
 */

import { getBackendUrl } from '@/config/urls';
import { getAuthHeaders } from '@/utils/api';

export type GibberishConfig = {
  is_enabled: boolean;
  max_gibberish_per_session: number;
  same_message_for_all: boolean;
  single_message: string;
  sequential_messages: string[];
  exhaustion_action: 'human_handoff' | 'show_menu' | string;
  shadow_mode?: boolean;
};

function baseUrl(): string {
  return (getBackendUrl() || '').replace(/\/+$/, '');
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Prefer same-origin /api/knowledge rewrite (next.config) so httpOnly `token`
  // cookie is sent; still attach Bearer via getAuthHeaders when present.
  const url = path.startsWith('/api/knowledge/')
    ? path
    : `${baseUrl()}${path}`;
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      ...getAuthHeaders(),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let detail: unknown = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      detail = body?.detail || body?.message || detail;
      if (Array.isArray(detail)) {
        detail = detail
          .map((d: { msg?: string }) => d?.msg || JSON.stringify(d))
          .join('; ');
      }
    } catch {
      /* ignore */
    }
    throw new Error(typeof detail === 'string' ? detail : 'Request failed');
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function fetchGibberishConfig(widgetId = 'default') {
  return request<GibberishConfig>(
    `/api/knowledge/gibberish/config?widget_id=${encodeURIComponent(widgetId)}`
  );
}

export function saveGibberishConfig(config: GibberishConfig, widgetId = 'default') {
  return request<{ status: string; message: string }>(
    `/api/knowledge/gibberish/config?widget_id=${encodeURIComponent(widgetId)}`,
    { method: 'PUT', body: JSON.stringify(config) }
  );
}
