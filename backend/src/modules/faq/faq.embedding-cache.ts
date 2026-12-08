/**
 * Model-version-aware LRU Cache for FAQ query embeddings with
 * concurrent in-flight request deduplication (singleflight).
 */
export class QueryEmbeddingLruCache {
  private cache = new Map<string, number[]>();
  private inFlight = new Map<string, Promise<number[]>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 2000) {
    this.maxEntries = maxEntries;
  }

  private buildKey(modelVersion: string, normalizedQuery: string): string {
    return `${modelVersion}::${normalizedQuery}`;
  }

  public get(modelVersion: string, normalizedQuery: string): number[] | null {
    const key = this.buildKey(modelVersion, normalizedQuery);
    const hit = this.cache.get(key);
    if (!hit) return null;
    // Refresh LRU order
    this.cache.delete(key);
    this.cache.set(key, hit);
    return hit;
  }

  public set(modelVersion: string, normalizedQuery: string, embedding: number[]): void {
    const key = this.buildKey(modelVersion, normalizedQuery);
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, embedding);
  }

  /**
   * Deduplicates concurrent embedding requests for the same (modelVersion, normalizedQuery).
   */
  public async getOrCompute(
    modelVersion: string,
    normalizedQuery: string,
    computeFn: () => Promise<number[]>
  ): Promise<{ embedding: number[]; cacheHit: boolean }> {
    const cached = this.get(modelVersion, normalizedQuery);
    if (cached) {
      return { embedding: cached, cacheHit: true };
    }

    const key = this.buildKey(modelVersion, normalizedQuery);
    const existingFlight = this.inFlight.get(key);
    if (existingFlight) {
      const embedding = await existingFlight;
      return { embedding, cacheHit: true };
    }

    const promise = computeFn()
      .then((vec) => {
        if (vec?.length) {
          this.set(modelVersion, normalizedQuery, vec);
        }
        return vec;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    const embedding = await promise;
    return { embedding, cacheHit: false };
  }

  public size(): number {
    return this.cache.size;
  }

  public clear(): void {
    this.cache.clear();
    this.inFlight.clear();
  }
}

export const queryEmbeddingLruCache = new QueryEmbeddingLruCache(2000);
