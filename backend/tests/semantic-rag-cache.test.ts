import { describe, it, expect } from 'vitest';
import { SemanticRagCache } from '../src/modules/ai-orchestrator/semantic-rag-cache';

const sampleCandidates = [
  {
    chunkId: 'c1',
    documentId: 'd1',
    fileName: 'menu.txt',
    heading: 'Cakes',
    pageNumber: 1,
    content: 'We offer Chocolate Truffle, Red Velvet, and Black Forest cakes.',
    denseSimilarity: 0.91,
    lexicalScore: 0.8,
    rrfScore: 0.9,
    rerankScore: null,
  },
];

describe('Phase 2 — SemanticRagCache', () => {
  it('matches phrased variants within the same tenant & KB version', () => {
    const cache = new SemanticRagCache({ similarityThreshold: 0.82 });
    cache.set('tenant-a|v1|default|all', 'what cake options are available', sampleCandidates, 1000);

    const hit = cache.get('tenant-a|v1|default|all', 'what cake options are available please', 1100);
    expect(hit).toEqual(sampleCandidates);
  });

  it('strictly isolates tenants and invalidates when kbVersion changes', () => {
    const cache = new SemanticRagCache({ similarityThreshold: 0.82 });
    cache.set('tenant-a|v1|default|all', 'what cake options are available', sampleCandidates, 1000);

    expect(cache.get('tenant-b|v1|default|all', 'what cake options are available', 1100)).toBeNull();
    expect(cache.get('tenant-a|v2|default|all', 'what cake options are available', 1100)).toBeNull();
  });

  it('enforces bounded LRU capacity and TTL expiration', () => {
    const cache = new SemanticRagCache({ maxEntries: 2, ttlMs: 500 });
    cache.set('t|v1|a|all', 'first query alpha', sampleCandidates, 1000);
    cache.set('t|v1|a|all', 'second query beta', sampleCandidates, 1000);
    cache.set('t|v1|a|all', 'third query gamma', sampleCandidates, 1000);

    expect(cache.size()).toBe(2);
    expect(cache.get('t|v1|a|all', 'first query alpha', 1100)).toBeNull();
    expect(cache.get('t|v1|a|all', 'third query gamma', 1600)).toBeNull(); // expired
  });
});
