/**
 * Transcript Service (Module 5)
 *
 * Exposes endpoints under /api/v1/transcripts.
 * Reuses the BACKEND_URL and getAuthHeaders() pattern.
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
// Types
// ---------------------------------------------------------------------------

export interface RawTranscriptEntry {
  role: string;
  speaker: string;
  text: string;
  timestamp: string;
  [key: string]: unknown;
}

export interface TranscriptResponse {
  call_sid: string;
  transcript: RawTranscriptEntry[];
  phone?: string | null;
  worker_id?: string | null;
  created_at?: string | null;
  status?: string | null;
  direction?: string | null;
  duration?: number | null;
  sentiment?: string | null;
}

export interface PaginatedTranscriptsResponse {
  items: TranscriptResponse[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface SearchTranscriptMatch {
  call_sid: string;
  role?: string | null;
  speaker?: string | null;
  text: string;
  timestamp?: string | null;
}

export interface TranscriptFilters {
  page?: number;
  page_size?: number;
  worker_id?: string;
  date_from?: string;
  date_to?: string;
  keyword?: string;
}

// ---------------------------------------------------------------------------
// Service Implementation
// ---------------------------------------------------------------------------

const transcriptService = {
  /**
   * GET /api/v1/transcripts
   */
  async getTranscripts(filters?: TranscriptFilters): Promise<PaginatedTranscriptsResponse> {
    const qs = filters ? buildQueryString(filters as Record<string, string | number | boolean | undefined | null>) : '';
    return apiFetch<PaginatedTranscriptsResponse>(`/api/v1/transcripts${qs}`);
  },

  /**
   * GET /api/v1/transcripts/{call_sid}
   */
  async getTranscript(callSid: string): Promise<TranscriptResponse> {
    return apiFetch<TranscriptResponse>(`/api/v1/transcripts/${encodeURIComponent(callSid)}`);
  },

  /**
   * GET /api/v1/transcripts/search?keyword={keyword}
   */
  async searchTranscript(keyword: string): Promise<SearchTranscriptMatch[]> {
    if (!keyword) return [];
    return apiFetch<SearchTranscriptMatch[]>(`/api/v1/transcripts/search?keyword=${encodeURIComponent(keyword)}`);
  },

  /**
   * GET /api/v1/transcripts/{call_sid}/export/txt
   */
  async exportTranscriptTxt(callSid: string): Promise<void> {
    const url = `${BACKEND_URL}/api/v1/transcripts/${encodeURIComponent(callSid)}/export/txt`;
    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to export transcript: ${response.statusText}`);
    }

    const contentDisposition = response.headers.get('content-disposition');
    let filename = `transcript_${callSid}.txt`;
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename="?(.+)"?/i);
      if (filenameMatch) {
        filename = filenameMatch[1];
      }
    }

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },

  /**
   * GET /api/v1/transcripts/{call_sid}/export/pdf
   */
  async exportTranscriptPdf(callSid: string): Promise<void> {
    const url = `${BACKEND_URL}/api/v1/transcripts/${encodeURIComponent(callSid)}/export/pdf`;
    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      throw new Error(`Failed to export transcript: ${response.statusText}`);
    }

    const contentDisposition = response.headers.get('content-disposition');
    let filename = `transcript_${callSid}.pdf`;
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename="?(.+)"?/i);
      if (filenameMatch) {
        filename = filenameMatch[1];
      }
    }

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },
};

export default transcriptService;
