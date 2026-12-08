import { EvidenceCandidateInput } from './evidence-registry';

interface SemanticCacheEntry {
  scopeKey: string;
  query: string;
  vector: Map<string, number>;
  norm: number;
  candidates: EvidenceCandidateInput[];
  expiresAt: number;
}

/**
 * Bounded, tenant- and KB-version-scoped semantic lookaside cache for static RAG results.
 * Uses fast local token + character-trigram cosine similarity (<1ms) to avoid external embedding latency.
 */
export class SemanticRagCache {
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly similarityThreshold: number;
  private entries = new Map<string, SemanticCacheEntry>();

  constructor(opts?: { maxEntries?: number; ttlMs?: number; similarityThreshold?: number }) {
    this.maxEntries = opts?.maxEntries ?? 500;
    this.ttlMs = opts?.ttlMs ?? 10 * 60 * 1000;
    this.similarityThreshold = opts?.similarityThreshold ?? 0.88;
  }

  private vectorize(text: string): { vector: Map<string, number>; norm: number } {
    const normalized = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const vector = new Map<string, number>();
    if (!normalized) return { vector, norm: 0 };

    const tokens = normalized.split(' ').filter((t) => t.length >= 2);
    for (const tok of tokens) {
      vector.set(`w:${tok}`, (vector.get(`w:${tok}`) || 0) + 2);
      if (tok.length >= 3) {
        for (let i = 0; i <= tok.length - 3; i++) {
          const tri = `c:${tok.slice(i, i + 3)}`;
          vector.set(tri, (vector.get(tri) || 0) + 1);
        }
      }
    }

    let sumSq = 0;
    for (const weight of vector.values()) {
      sumSq += weight * weight;
    }
    return { vector, norm: Math.sqrt(sumSq) };
  }

  private cosine(
    a: Map<string, number>,
    normA: number,
    b: Map<string, number>,
    normB: number
  ): number {
    if (normA === 0 || normB === 0) return 0;
    let dot = 0;
    const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
    for (const [k, v] of smaller.entries()) {
      const other = larger.get(k);
      if (other !== undefined) {
        dot += v * other;
      }
    }
    return dot / (normA * normB);
  }

  public get(scopeKey: string, query: string, now = Date.now()): EvidenceCandidateInput[] | null {
    const { vector, norm } = this.vectorize(query);
    if (norm === 0) return null;

    let bestScore = 0;
    let bestKey: string | null = null;
    let bestEntry: SemanticCacheEntry | null = null;

    for (const [key, entry] of this.entries.entries()) {
      if (entry.expiresAt <= now) {
        this.entries.delete(key);
        continue;
      }
      if (entry.scopeKey !== scopeKey) continue;
      const score = this.cosine(vector, norm, entry.vector, entry.norm);
      if (score >= this.similarityThreshold && score > bestScore) {
        bestScore = score;
        bestKey = key;
        bestEntry = entry;
      }
    }

    if (!bestEntry || !bestKey) return null;

    // Refresh LRU order
    this.entries.delete(bestKey);
    this.entries.set(bestKey, bestEntry);
    return bestEntry.candidates;
  }

  public set(
    scopeKey: string,
    query: string,
    candidates: EvidenceCandidateInput[],
    now = Date.now()
  ): void {
    if (!candidates || candidates.length === 0) return;
    const { vector, norm } = this.vectorize(query);
    if (norm === 0) return;

    const key = `${scopeKey}|${query.toLowerCase().trim()}`;
    if (this.entries.has(key)) {
      this.entries.delete(key);
    }
    while (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey) this.entries.delete(oldestKey);
      else break;
    }

    this.entries.set(key, {
      scopeKey,
      query,
      vector,
      norm,
      candidates,
      expiresAt: now + this.ttlMs,
    });
  }

  public clear(): void {
    this.entries.clear();
  }

  public size(): number {
    return this.entries.size;
  }
}

export const semanticRagCache = new SemanticRagCache();
