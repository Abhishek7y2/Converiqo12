/**
 * Knowledge Hub — Website Sources API client.
 * Backend: /api/knowledge/sources*
 */

import { getBackendUrl } from '@/config/urls';
import { getAuthHeaders } from '@/utils/api';
import { isNetworkError, isOfflineDevMode, isReadOnlyMethod } from '@/services/api/offlineHandler';

function baseUrl(): string {
  return (getBackendUrl() || '').replace(/\/+$/, '');
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // Same-origin rewrite for /api/knowledge/* + credentials so httpOnly auth cookie is sent
  const url = path.startsWith('/api/knowledge/')
    ? path
    : `${baseUrl()}${path}`;
  try {
    const res = await fetch(url, {
      ...init,
      credentials: 'include',
      headers: {
        ...getAuthHeaders(),
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        detail = body?.detail || body?.message || detail;
        if (Array.isArray(detail)) {
          detail = detail.map((d: { msg?: string }) => d?.msg || JSON.stringify(d)).join('; ');
        }
      } catch {
        /* ignore */
      }
      throw new Error(typeof detail === 'string' ? detail : 'Request failed');
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  } catch (err) {
    if (isNetworkError(err) && isOfflineDevMode() && isReadOnlyMethod(init?.method)) {
      if (path.includes('sources')) {
        return [] as unknown as T;
      }
    }
    throw err;
  }
}

export type KnowledgeSource = {
  source_id: string;
  tenant_id?: string;
  name: string;
  url: string;
  source_type?: string;
  schedule_cron?: string;
  status: string;
  pages_count?: number;
  last_sync_at?: string | null;
  next_sync_at?: string | null;
  used_by_bots?: string[];
  created_at?: string;
  updated_at?: string;
  error_message?: string | null;
  latest_job_id?: string | null;
};

export type CrawlJobLatest = {
  source_id: string;
  job_id: string | null;
  status: string;
  display_status?: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'none';
  stage?: string | null;
  progress?: {
    pages_crawled?: number;
    pages_total?: number;
    chunks_created?: number;
    chunks_embedded?: number;
    percentage?: number;
  };
  pages_crawled?: number;
  pages_total?: number;
  chunks_created?: number;
  percentage?: number;
  created_at?: string | null;
  updated_at?: string | null;
  error?: string | null;
  url?: string;
  source_name?: string;
  message?: string;
};

export type CrawledPage = {
  page_url: string;
  name?: string | null;
  title?: string | null;
  chunks_count: number;
  token_count?: number;
  last_updated?: string | null;
  sample_text?: string | null;
};

export type PagesResponse = {
  source_id: string;
  total_pages: number;
  total_chunks: number;
  total_tokens?: number;
  pages: CrawledPage[];
};

export async function listKnowledgeSources(): Promise<KnowledgeSource[]> {
  const data = await request<{ sources?: KnowledgeSource[] } | KnowledgeSource[]>(
    '/api/knowledge/sources'
  );
  if (Array.isArray(data)) return data;
  return data.sources || [];
}

export async function createWebsiteSource(payload: {
  name: string;
  url: string;
  schedule_cron?: string;
}): Promise<KnowledgeSource> {
  return request<KnowledgeSource>('/api/knowledge/sources/website', {
    method: 'POST',
    body: JSON.stringify({
      name: payload.name,
      url: payload.url,
      schedule_cron: payload.schedule_cron || '0 0 * * *',
      scope_type: 'exact_host',
    }),
  });
}

export async function getLatestCrawlJob(sourceId: string): Promise<CrawlJobLatest> {
  return request<CrawlJobLatest>(`/api/knowledge/sources/${sourceId}/jobs/latest`);
}

export async function getCrawledPages(
  sourceId: string,
  search?: string
): Promise<PagesResponse> {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  return request<PagesResponse>(`/api/knowledge/sources/${sourceId}/pages${qs}`);
}

export type PageChunkItem = {
  chunk_id: string;
  chunk_index: number;
  text: string;
  token_count: number;
  created_at: string;
  source_url: string;
};

export type PageChunksResponse = {
  source_id: string;
  page_url: string;
  total_chunks: number;
  total_tokens: number;
  extracted_text?: string;
  chunks: PageChunkItem[];
};

export async function getPageChunks(
  sourceId: string,
  pageUrl: string
): Promise<PageChunksResponse> {
  const qs = `?page_url=${encodeURIComponent(pageUrl)}`;
  return request<PageChunksResponse>(`/api/knowledge/sources/${sourceId}/pages/chunks${qs}`);
}

export async function triggerSourceSync(sourceId: string): Promise<{ job_id: string }> {
  return request(`/api/knowledge/sources/${sourceId}/sync`, { method: 'POST' });
}

export async function deleteKnowledgeSource(sourceId: string): Promise<{ source_id: string; status: string }> {
  return request(`/api/knowledge/sources/${sourceId}`, { method: 'DELETE' });
}

export type PageDeleteResult = {
  deleted: number;
  qdrant_deleted?: number;
  skipped?: number;
  failed?: string[];
  operation_id?: string;
  mode?: string;
};

/** Permanently delete one crawled page (Mongo chunks + Qdrant vectors). */
export async function deleteCrawledPage(
  sourceId: string,
  pageUrl: string,
  options: { hard?: boolean } = { hard: true }
): Promise<PageDeleteResult> {
  const hard = options.hard !== false;
  const qs = `?page_url=${encodeURIComponent(pageUrl)}&hard=${hard ? 'true' : 'false'}`;
  return request<PageDeleteResult>(`/api/knowledge/sources/${sourceId}/pages${qs}`, {
    method: 'DELETE',
  });
}

/** Permanently delete multiple crawled pages for a source. */
export async function bulkDeleteCrawledPages(
  sourceId: string,
  pageUrls: string[],
  mode: 'soft' | 'hard' = 'hard'
): Promise<PageDeleteResult> {
  return request<PageDeleteResult>(`/api/knowledge/sources/${sourceId}/pages/bulk-delete`, {
    method: 'POST',
    body: JSON.stringify({ page_urls: pageUrls, mode }),
  });
}

/** True while crawl is waiting or processing (banner / poll). */
export function isJobActive(status?: string | null, displayStatus?: string | null): boolean {
  if (displayStatus === 'running' || displayStatus === 'queued') return true;
  const s = (status || '').toUpperCase();
  return ['QUEUED', 'CRAWLING', 'CLEANING', 'CHUNKING', 'EMBEDDING', 'INDEXING'].includes(s);
}

/** True only while worker is actively processing (disable Sync). Queued can be re-synced. */
export function isJobRunning(status?: string | null, displayStatus?: string | null): boolean {
  if (displayStatus === 'running') return true;
  const s = (status || '').toUpperCase();
  return ['CRAWLING', 'CLEANING', 'CHUNKING', 'EMBEDDING', 'INDEXING'].includes(s);
}

export function stageLabel(
  status?: string | null,
  displayStatus?: string | null
): string {
  if (displayStatus === 'running') return 'Running';
  if (displayStatus === 'queued') return 'Queued';
  if (displayStatus === 'completed') return 'Completed';
  if (displayStatus === 'failed') return 'Failed';
  const s = (status || '').toUpperCase();
  if (s === 'QUEUED') return 'Queued';
  if (['CRAWLING', 'CLEANING', 'CHUNKING', 'EMBEDDING', 'INDEXING'].includes(s)) {
    return 'Running';
  }
  if (s === 'COMPLETED') return 'Completed';
  if (s === 'FAILED') return 'Failed';
  return status || 'Idle';
}
