import crypto from 'crypto';
import { EmbeddingAdapter } from './embedding.types';

export class MockEmbeddingAdapter implements EmbeddingAdapter {
  private dimension: number;

  constructor(dimension: number = 768) {
    this.dimension = dimension;
  }

  public getDimension(): number {
    return this.dimension;
  }

  public getProviderName(): string {
    return 'mock';
  }

  public getModelName(): string {
    return 'deterministic-hash-v1';
  }

  public async generateEmbedding(text: string): Promise<number[]> {
    return this.computeDeterministicVector(text);
  }

  public async generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
    return texts.map((t) => this.computeDeterministicVector(t));
  }

  /**
   * Generates a deterministic unit-normalized vector from text.
   * Identical input text produces identical vectors.
   * Vector norm ||v|| is guaranteed to be 1.0 (unit vector).
   */
  public computeDeterministicVector(text: string): number[] {
    const cleanText = text.trim().toLowerCase();
    if (!cleanText) {
      // Return zero unit vector on axis 0
      const vec = new Array(this.dimension).fill(0);
      vec[0] = 1.0;
      return vec;
    }

    // Tokenize text into terms for deterministic random-projection semantic simulation
    const words = cleanText.split(/[^a-z0-9_]+/).filter((w) => w.length > 1);

    if (words.length === 0) {
      const vec = new Array(this.dimension).fill(0);
      vec[0] = 1.0;
      return vec;
    }

    const accumulator = new Float64Array(this.dimension);

    // Random projection / term vector summation
    for (const word of words) {
      const wordHash = crypto.createHash('sha256').update(word).digest();
      let seed = wordHash.readUInt32BE(0);

      for (let i = 0; i < this.dimension; i++) {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        const val = ((t >>> 0) / 4294967296) * 2 - 1;
        accumulator[i] += val;
      }
    }

    // Normalize accumulator to exact unit length (||v|| = 1.0)
    let sumSq = 0;
    for (let i = 0; i < this.dimension; i++) {
      sumSq += accumulator[i] * accumulator[i];
    }

    const norm = Math.sqrt(sumSq) || 1.0;
    const normalized: number[] = new Array(this.dimension);
    for (let i = 0; i < this.dimension; i++) {
      normalized[i] = Number((accumulator[i] / norm).toFixed(6));
    }

    return normalized;
  }
}
