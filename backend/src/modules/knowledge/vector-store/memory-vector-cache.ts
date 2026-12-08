import { DocumentFormat } from '@prisma/client';
import { prisma } from '../../../config/database';
import { env } from '../../../config/env';
import { VectorSearchInput, VectorSearchResult } from './vector-store.types';

export const MAX_IN_MEMORY_CHUNKS_PER_TENANT = 50_000;
export const MAX_IN_MEMORY_CACHE_BYTES = 512 * 1024 * 1024; // 512 MB
export const MAX_CACHED_TENANTS = 20;

export interface CachedChunkRecord {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  heading: string | null;
  pageNumber: number | null;
  metadata: Record<string, unknown> | null;
  tokenCount: number;
  fileName: string;
  fileFormat: DocumentFormat;
  category: string;
  embeddingProvider: string;
  embeddingModel: string;
  normalizedVector: Float32Array;
}

interface TenantCacheEntry {
  tenantId: string;
  chunks: CachedChunkRecord[];
  byDocAndIndex: Map<string, Map<number, CachedChunkRecord>>;
  estimatedBytes: number;
  loadedAt: number;
  lastAccessedAt: number;
}

function normalizeToFloat32(vec: number[]): Float32Array {
  const arr = new Float32Array(vec.length);
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) {
    const v = vec[i];
    normSq += v * v;
    arr[i] = v;
  }
  const invNorm = normSq > 0 ? 1 / Math.sqrt(normSq) : 0;
  if (invNorm > 0) {
    for (let i = 0; i < arr.length; i++) {
      arr[i] *= invNorm;
    }
  }
  return arr;
}

function dotFloat32(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

function parsePgVectorText(raw: string): number[] | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return null;
  const parts = trimmed.slice(1, -1).split(',');
  const out = new Array<number>(parts.length);
  for (let i = 0; i < parts.length; i++) {
    const num = Number.parseFloat(parts[i]);
    if (!Number.isFinite(num)) return null;
    out[i] = num;
  }
  return out;
}

export class MemoryVectorCache {
  private readonly tenants = new Map<string, TenantCacheEntry>();
  private readonly inflightLoads = new Map<string, Promise<TenantCacheEntry | null>>();
  private totalBytes = 0;

  public invalidateTenant(tenantId: string): void {
    const existing = this.tenants.get(tenantId);
    if (existing) {
      this.totalBytes = Math.max(0, this.totalBytes - existing.estimatedBytes);
      this.tenants.delete(tenantId);
    }
    this.inflightLoads.delete(tenantId);
  }

  public clearAll(): void {
    this.tenants.clear();
    this.inflightLoads.clear();
    this.totalBytes = 0;
  }

  public getStats(): { tenantCount: number; totalBytes: number; maxBytes: number } {
    return {
      tenantCount: this.tenants.size,
      totalBytes: this.totalBytes,
      maxBytes: MAX_IN_MEMORY_CACHE_BYTES,
    };
  }

  public setTenantRecords(tenantId: string, records: CachedChunkRecord[]): void {
    this.invalidateTenant(tenantId);
    if (records.length > MAX_IN_MEMORY_CHUNKS_PER_TENANT) return;

    let estimatedBytes = 0;
    const byDocAndIndex = new Map<string, Map<number, CachedChunkRecord>>();
    for (const rec of records) {
      estimatedBytes += rec.normalizedVector.byteLength + rec.content.length * 2 + 256;
      let docMap = byDocAndIndex.get(rec.documentId);
      if (!docMap) {
        docMap = new Map();
        byDocAndIndex.set(rec.documentId, docMap);
      }
      docMap.set(rec.chunkIndex, rec);
    }

    if (estimatedBytes > MAX_IN_MEMORY_CACHE_BYTES) return;

    // Evict LRU tenants if adding this entry exceeds global RAM or tenant count caps
    while (
      (this.totalBytes + estimatedBytes > MAX_IN_MEMORY_CACHE_BYTES ||
        this.tenants.size >= MAX_CACHED_TENANTS) &&
      this.tenants.size > 0
    ) {
      let oldestId: string | null = null;
      let oldestTime = Infinity;
      for (const [id, entry] of this.tenants.entries()) {
        if (entry.lastAccessedAt < oldestTime) {
          oldestTime = entry.lastAccessedAt;
          oldestId = id;
        }
      }
      if (!oldestId) break;
      this.invalidateTenant(oldestId);
    }

    const now = Date.now();
    this.tenants.set(tenantId, {
      tenantId,
      chunks: records,
      byDocAndIndex,
      estimatedBytes,
      loadedAt: now,
      lastAccessedAt: now,
    });
    this.totalBytes += estimatedBytes;
  }

  private async getOrLoadTenant(tenantId: string): Promise<TenantCacheEntry | null> {
    const existing = this.tenants.get(tenantId);
    if (existing) {
      existing.lastAccessedAt = Date.now();
      return existing;
    }

    // Do not auto-query Prisma in unit tests unless explicitly populated via setTenantRecords
    if (process.env.VITEST || env.NODE_ENV === 'test') {
      return null;
    }

    const inflight = this.inflightLoads.get(tenantId);
    if (inflight) return inflight;

    const loadPromise = this.loadTenantFromPostgres(tenantId).finally(() => {
      this.inflightLoads.delete(tenantId);
    });
    this.inflightLoads.set(tenantId, loadPromise);
    return loadPromise;
  }

  private async loadTenantFromPostgres(tenantId: string): Promise<TenantCacheEntry | null> {
    try {
      const countRows = await prisma.$queryRawUnsafe<Array<{ cnt: string | number }>>(
        `SELECT COUNT(*)::int AS cnt
         FROM "knowledge_chunks" c
         JOIN "knowledge_documents" d ON d."id" = c."documentId" AND d."tenantId" = c."tenantId"
         WHERE c."tenantId" = $1 AND d."tenantId" = $1 AND d."status" = 'INDEXED'`,
        tenantId
      );
      const count = Number(countRows[0]?.cnt ?? 0);
      if (count > MAX_IN_MEMORY_CHUNKS_PER_TENANT) {
        return null;
      }

      const rows = await prisma.$queryRawUnsafe<Array<any>>(
        `SELECT c."id", c."documentId", c."chunkIndex", c."content", c."heading", c."pageNumber",
                c."metadata", c."tokenCount", c."embedding"::text AS "embeddingText",
                d."fileName", d."fileFormat", d."category"
         FROM "knowledge_chunks" c
         JOIN "knowledge_documents" d ON d."id" = c."documentId" AND d."tenantId" = c."tenantId"
         WHERE c."tenantId" = $1
           AND d."tenantId" = $1
           AND d."status" = 'INDEXED'
         ORDER BY c."documentId" ASC, c."chunkIndex" ASC`,
        tenantId
      );

      const records: CachedChunkRecord[] = [];
      for (const row of rows) {
        const meta = row.metadata || {};
        const vec =
          typeof row.embeddingText === 'string'
            ? parsePgVectorText(row.embeddingText)
            : Array.isArray(meta.embedding)
            ? (meta.embedding as number[])
            : null;
        if (!vec || vec.length === 0) continue;

        const { embedding: _omit, ...cleanMeta } = meta;
        records.push({
          id: row.id,
          documentId: row.documentId,
          chunkIndex: Number(row.chunkIndex),
          content: row.content,
          heading: row.heading || null,
          pageNumber: row.pageNumber ? Number(row.pageNumber) : null,
          metadata: cleanMeta,
          tokenCount: Number(row.tokenCount || 0),
          fileName: row.fileName,
          fileFormat: row.fileFormat,
          category: row.category,
          embeddingProvider: String(meta.embeddingProvider || 'gemini'),
          embeddingModel: String(meta.embeddingModel || 'gemini-embedding-001'),
          normalizedVector: normalizeToFloat32(vec),
        });
      }

      this.setTenantRecords(tenantId, records);
      return this.tenants.get(tenantId) || null;
    } catch {
      return null;
    }
  }

  public async search(input: VectorSearchInput): Promise<VectorSearchResult[] | null> {
    if (input.documentIds !== undefined && input.documentIds.length === 0) {
      return [];
    }

    const entry = await this.getOrLoadTenant(input.tenantId);
    if (!entry) return null;

    const queryNorm = normalizeToFloat32(input.queryVector);
    const allowedDocs = input.documentIds ? new Set(input.documentIds) : null;
    const scored: VectorSearchResult[] = [];

    for (const chunk of entry.chunks) {
      if (chunk.embeddingProvider !== input.embeddingProvider) continue;
      if (chunk.embeddingModel !== input.embeddingModel) continue;
      if (input.category && chunk.category !== input.category) continue;
      if (input.fileFormat && chunk.fileFormat !== input.fileFormat) continue;
      if (allowedDocs && !allowedDocs.has(chunk.documentId)) continue;

      const similarity = dotFloat32(queryNorm, chunk.normalizedVector);
      if (input.minSimilarity !== undefined && similarity < input.minSimilarity) continue;

      scored.push({
        id: chunk.id,
        documentId: chunk.documentId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        heading: chunk.heading,
        pageNumber: chunk.pageNumber,
        metadata: chunk.metadata,
        tokenCount: chunk.tokenCount,
        fileName: chunk.fileName,
        fileFormat: chunk.fileFormat,
        category: chunk.category,
        similarity,
      });
    }

    scored.sort((a, b) => b.similarity - a.similarity);
    return scored.slice(0, input.limit);
  }

  public getSiblingChunksFromMemory(
    tenantId: string,
    documentIds: string[]
  ): Array<{
    id: string;
    documentId: string;
    chunkIndex: number;
    content: string;
    heading: string | null;
    metadata: any;
  }> | null {
    const entry = this.tenants.get(tenantId);
    if (!entry) return null;
    entry.lastAccessedAt = Date.now();

    const out: Array<{
      id: string;
      documentId: string;
      chunkIndex: number;
      content: string;
      heading: string | null;
      metadata: any;
    }> = [];

    for (const docId of documentIds) {
      const docMap = entry.byDocAndIndex.get(docId);
      if (!docMap) continue;
      for (const chunk of docMap.values()) {
        out.push({
          id: chunk.id,
          documentId: chunk.documentId,
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          heading: chunk.heading,
          metadata: chunk.metadata,
        });
      }
    }
    return out;
  }

  /**
   * Small-KB CAG ("Don't Do RAG") check: if the tenant/agent's allowed documents
   * fit completely under maxTokens in RAM, return all chunks directly without embedding/search.
   */
  public async getSmallKbForCag(
    tenantId: string,
    documentIds: string[] | undefined,
    maxTokens: number
  ): Promise<
    Array<{
      chunkId: string;
      documentId: string;
      fileName: string;
      heading: string | null;
      pageNumber: number | null;
      content: string;
    }> | null
  > {
    if (documentIds !== undefined && documentIds.length === 0) return [];
    const entry = await this.getOrLoadTenant(tenantId);
    if (!entry || entry.chunks.length === 0) return null;

    const allowed = documentIds ? new Set(documentIds) : null;
    const matched: CachedChunkRecord[] = [];
    let totalTokens = 0;

    for (const chunk of entry.chunks) {
      if (allowed && !allowed.has(chunk.documentId)) continue;
      totalTokens += chunk.tokenCount || Math.ceil(chunk.content.length / 4);
      if (totalTokens > maxTokens) {
        return null;
      }
      matched.push(chunk);
    }

    if (matched.length === 0) return null;
    return matched.map((c) => ({
      chunkId: c.id,
      documentId: c.documentId,
      fileName: c.fileName,
      heading: c.heading,
      pageNumber: c.pageNumber,
      content: c.content,
    }));
  }
}

export const memoryVectorCache = new MemoryVectorCache();
