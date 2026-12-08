/**
 * Knowledge Hub — Abuse Word Protection API client.
 * Backend: /api/knowledge/abuse*
 */

import { getBackendUrl } from '@/config/urls';
import { getAuthHeaders } from '@/utils/api';

export type AbuseConfig = {
  is_enabled: boolean;
  max_abuse_per_session: number;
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

export function fetchAbuseConfig(widgetId = 'default') {
  return request<AbuseConfig>(
    `/api/knowledge/abuse/config?widget_id=${encodeURIComponent(widgetId)}`
  );
}

export function saveAbuseConfig(config: AbuseConfig, widgetId = 'default') {
  return request<{ status: string; message: string }>(
    `/api/knowledge/abuse/config?widget_id=${encodeURIComponent(widgetId)}`,
    { method: 'PUT', body: JSON.stringify(config) }
  );
}
