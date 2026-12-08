export interface CachedFaqEntry {
  faqId: string;
  tenantId: string;
  agentId: string | null;
  question: string;
  answer: string;
  category: string;
  language: string;
  confidenceThreshold: number;
  version: number;
}

export interface CachedFaqVector {
  faqId: string;
  tenantId: string;
  agentId: string | null;
  embedding: Float32Array;
  entry: CachedFaqEntry;
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Multi-layer in-memory FAQ cache:
 * - L1 Exact normalized Map (< 0.1 ms)
 * - In-RAM Float32Array semantic vector index (~1 ms)
 * - Pre-warmed TTS audio buffer cache (< 5 ms voice start)
 */
export class FaqMemoryCache {
  private exactByTenant = new Map<string, Map<string, CachedFaqEntry>>();
  private vectorsByTenant = new Map<string, CachedFaqVector[]>();
  private audioByFaqVersion = new Map<string, Buffer>();
  private loadedTenants = new Set<string>();

  public isTenantLoaded(tenantId: string): boolean {
    return this.loadedTenants.has(tenantId);
  }

  public setTenantData(
    tenantId: string,
    exactEntries: Array<{ normalizedKey: string; entry: CachedFaqEntry }>,
    vectors: CachedFaqVector[]
  ): void {
    if (!this.loadedTenants.has(tenantId) && this.loadedTenants.size >= 100) {
      const oldestTenant = this.loadedTenants.values().next().value;
      if (oldestTenant) this.invalidateTenant(oldestTenant);
    }
    const exactMap = new Map<string, CachedFaqEntry>();
    for (const item of exactEntries) {
      exactMap.set(item.normalizedKey, item.entry);
    }
    this.exactByTenant.set(tenantId, exactMap);
    this.vectorsByTenant.set(tenantId, vectors);
    this.loadedTenants.add(tenantId);
  }

  public invalidateTenant(tenantId: string): void {
    this.exactByTenant.delete(tenantId);
    this.vectorsByTenant.delete(tenantId);
    this.loadedTenants.delete(tenantId);
  }

  public lookupExact(
    tenantId: string,
    normalizedQuery: string,
    agentId?: string | null
  ): CachedFaqEntry | null {
    const map = this.exactByTenant.get(tenantId);
    if (!map) return null;

    if (agentId) {
      const agentScoped = map.get(`${agentId}::${normalizedQuery}`);
      if (agentScoped) return agentScoped;
    }
    return map.get(`*:${normalizedQuery}`) ?? null;
  }

  public lookupSemantic(
    tenantId: string,
    queryEmbedding: number[],
    agentId?: string | null
  ): { entry: CachedFaqEntry; score: number } | null {
    const vectors = this.vectorsByTenant.get(tenantId);
    if (!vectors || vectors.length === 0) return null;

    const qVec = new Float32Array(queryEmbedding);
    let best: { entry: CachedFaqEntry; score: number } | null = null;

    for (const item of vectors) {
      if (agentId && item.agentId && item.agentId !== agentId) continue;
      const score = cosineSimilarity(qVec, item.embedding);
      if (score >= item.entry.confidenceThreshold && (!best || score > best.score)) {
        best = { entry: item.entry, score };
      }
    }
    return best;
  }

  public getAudio(faqId: string, version: number, format: 'ulaw_8000' | 'mp3'): Buffer | null {
    return this.audioByFaqVersion.get(`${faqId}:${version}:${format}`) ?? null;
  }

  public setAudio(faqId: string, version: number, format: 'ulaw_8000' | 'mp3', audio: Buffer): void {
    const key = `${faqId}:${version}:${format}`;
    if (!this.audioByFaqVersion.has(key) && this.audioByFaqVersion.size >= 200) {
      const oldest = this.audioByFaqVersion.keys().next().value;
      if (oldest) this.audioByFaqVersion.delete(oldest);
    }
    this.audioByFaqVersion.set(key, audio);
  }
}

export const faqMemoryCache = new FaqMemoryCache();
