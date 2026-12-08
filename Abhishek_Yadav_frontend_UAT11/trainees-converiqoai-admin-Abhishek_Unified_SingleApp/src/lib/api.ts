import { getAuthHeaders } from '@/utils/api';
import { getBackendUrl } from '@/config/urls';

export const API_BASE_URL = getBackendUrl();

export function apiFetch(path: string, options?: RequestInit) {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const authHeaders = getAuthHeaders();
  return fetch(url, {
    ...options,
    headers: {
      ...authHeaders,
      ...options?.headers,
    },
    credentials: 'include',
  });
}
