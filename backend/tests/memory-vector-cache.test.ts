import { describe, it, expect, beforeEach } from 'vitest';
import { DocumentFormat } from '@prisma/client';
import {
  MemoryVectorCache,
  MAX_IN_MEMORY_CHUNKS_PER_TENANT,
  MAX_IN_MEMORY_CACHE_BYTES,
} from '../src/modules/knowledge/vector-store/memory-vector-cache';

function unitVec(idx: number, dim = 4): Float32Array {
  const arr = new Float32Array(dim);
  arr[idx] = 1;
  return arr;
}

describe('MemoryVectorCache & Small-KB CAG', () => {
  let cache: MemoryVectorCache;

  beforeEach(() => {
    cache = new MemoryVectorCache();
    cache.setTenantRecords('tenant-a', [
      {
        id: 'c1',
        documentId: 'doc-1',
        chunkIndex: 0,
        content: 'Annpurna opens at 9 AM.',
        heading: 'Timings',
        pageNumber: 1,
        metadata: {},
        tokenCount: 10,
        fileName: 'annpurna.pdf',
        fileFormat: DocumentFormat.PDF,
        category: 'General',
        embeddingProvider: 'gemini',
        embeddingModel: 'gemini-embedding-001',
        normalizedVector: unitVec(0),
      },
      {
        id: 'c2',
        documentId: 'doc-1',
        chunkIndex: 1,
        content: 'Delivery is free above 299.',
        heading: 'Delivery',
        pageNumber: 1,
        metadata: {},
        tokenCount: 12,
        fileName: 'annpurna.pdf',
        fileFormat: DocumentFormat.PDF,
        category: 'General',
        embeddingProvider: 'gemini',
        embeddingModel: 'gemini-embedding-001',
        normalizedVector: unitVec(1),
      },
      {
        id: 'c3',
        documentId: 'doc-2',
        chunkIndex: 0,
        content: 'Other document chunk.',
        heading: null,
        pageNumber: 1,
        metadata: {},
        tokenCount: 8,
        fileName: 'other.pdf',
        fileFormat: DocumentFormat.PDF,
        category: 'General',
        embeddingProvider: 'gemini',
        embeddingModel: 'gemini-embedding-001',
        normalizedVector: unitVec(2),
      },
    ]);
  });

  it('enforces high-capacity limits (50k chunks / 512MB) and tenant-scoped cosine search', async () => {
    expect(MAX_IN_MEMORY_CHUNKS_PER_TENANT).toBe(50_000);
    expect(MAX_IN_MEMORY_CACHE_BYTES).toBe(512 * 1024 * 1024);

    const hits = await cache.search({
      tenantId: 'tenant-a',
      queryVector: [0, 1, 0, 0],
      embeddingProvider: 'gemini',
      embeddingModel: 'gemini-embedding-001',
      limit: 2,
      documentIds: ['doc-1'],
    });
    expect(hits).toHaveLength(2);
    expect(hits![0].id).toBe('c2');
    expect(hits![0].similarity).toBeCloseTo(1.0, 4);

    // Fail closed on empty documentIds
    const emptyHits = await cache.search({
      tenantId: 'tenant-a',
      queryVector: [0, 1, 0, 0],
      embeddingProvider: 'gemini',
      embeddingModel: 'gemini-embedding-001',
      limit: 5,
      documentIds: [],
    });
    expect(emptyHits).toEqual([]);
  });

  it('invalidates tenant cache cleanly on document change', async () => {
    expect(cache.getStats().tenantCount).toBe(1);
    cache.invalidateTenant('tenant-a');
    expect(cache.getStats().tenantCount).toBe(0);
    expect(cache.getStats().totalBytes).toBe(0);
  });

  it('returns Small-KB CAG chunks when total tokens fit budget and null when exceeded', async () => {
    const cagOk = await cache.getSmallKbForCag('tenant-a', ['doc-1'], 100);
    expect(cagOk).toHaveLength(2);

    const cagTooLarge = await cache.getSmallKbForCag('tenant-a', ['doc-1'], 15);
    expect(cagTooLarge).toBeNull();
  });
});
