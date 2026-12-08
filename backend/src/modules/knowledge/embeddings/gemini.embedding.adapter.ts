import { env } from '../../../config/env';
import { EmbeddingAdapter } from './embedding.types';

export class GeminiEmbeddingAdapter implements EmbeddingAdapter {
  private apiKey: string;
  private model: string;
  private dimension: number;
  private timeoutMs: number;
  private batchSize: number;

  constructor(options?: {
    apiKey?: string;
    model?: string;
    dimension?: number;
    timeoutMs?: number;
    batchSize?: number;
  }) {
    this.apiKey = options?.apiKey ?? env.GEMINI_API_KEY ?? '';
    this.model = options?.model ?? 'gemini-embedding-001';
    this.dimension = options?.dimension ?? env.EMBEDDING_DIMENSION ?? 768;
    this.timeoutMs = Math.min(120_000, Math.max(1_000, options?.timeoutMs ?? env.EMBEDDING_TIMEOUT_MS ?? 10_000));
    this.batchSize = Math.min(32, Math.max(1, options?.batchSize ?? env.EMBEDDING_BATCH_SIZE ?? 16));
  }

  public getDimension(): number {
    return this.dimension;
  }

  public getProviderName(): string {
    return 'gemini';
  }

  public getModelName(): string {
    return this.model;
  }

  public async generateEmbedding(text: string): Promise<number[]> {
    const results = await this.generateBatchEmbeddings([text]);
    return results[0];
  }

  public async generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured on the server');
    }

    if (texts.length === 0) {
      return [];
    }

    const allEmbeddings: number[][] = [];

    // Process in bounded batches
    for (let i = 0; i < texts.length; i += this.batchSize) {
      const batch = texts.slice(i, i + this.batchSize);
      const batchResults = await this.executeBatchWithRetry(batch);
      allEmbeddings.push(...batchResults);
    }

    return allEmbeddings;
  }

  private async executeBatchWithRetry(
    batch: string[],
    maxRetries: number = 2
  ): Promise<number[][]> {
    if (batch.some((text) => text.length > 8000)) {
      throw new Error('Embedding input exceeds the configured per-item character limit');
    }

    // gemini-embedding-001 only exposes :embedContent on v1beta; skip :batchEmbedContents 404 roundtrip
    if (/gemini-embedding-001/i.test(this.model)) {
      return await this.embedIndividually(batch, Math.max(maxRetries, 4));
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:batchEmbedContents?key=${encodeURIComponent(
      this.apiKey
    )}`;

    const requests = batch.map((text) => ({
      model: `models/${this.model}`,
      content: {
        parts: [{ text }],
      },
      outputDimensionality: this.dimension,
    }));

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);

        let response: Response;
        try {
          response = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ requests }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        if (!response.ok) {
          if (response.status === 404) {
            // Some Gemini models (e.g. gemini-embedding-001) expose :embedContent instead of :batchEmbedContents
            return await this.embedIndividually(batch);
          }
          if (response.status === 429 && attempt < maxRetries) {
            // Rate limited: exponential backoff
            await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
            continue;
          }
          // Do not include provider response bodies: they may contain sensitive request metadata.
          throw new Error(`Gemini embedding API failed with HTTP ${response.status}`);
        }

        const data: any = await response.json();
        const rawEmbeddings = data?.embeddings;

        if (!Array.isArray(rawEmbeddings) || rawEmbeddings.length !== batch.length) {
          throw new Error('Malformed embedding response structure from Gemini API');
        }

        const vectors = rawEmbeddings.map((item: any) => item?.values);
        if (vectors.some((vector: unknown) => !Array.isArray(vector) || vector.length !== this.dimension || vector.some((v: unknown) => typeof v !== 'number' || !Number.isFinite(v)))) {
          throw new Error('Gemini embedding response had invalid vector values or dimensions');
        }
        return vectors;
      } catch (err: any) {
        lastError = err;
        if (err.name === 'AbortError') {
          lastError = new Error(`Gemini embedding request timed out after ${this.timeoutMs}ms`);
        }
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
        }
      }
    }

    throw lastError || new Error('Failed to generate embeddings from Gemini API');
  }

  private async embedIndividually(batch: string[], maxRetries: number = 4): Promise<number[][]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:embedContent?key=${encodeURIComponent(
      this.apiKey
    )}`;
    const results: number[][] = new Array(batch.length);
    let nextIndex = 0;
    const concurrency = Math.min(6, batch.length);

    const worker = async () => {
      while (nextIndex < batch.length) {
        const index = nextIndex++;
        results[index] = await this.embedSingleWithRetry(url, batch[index], maxRetries);
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    return results;
  }

  private async embedSingleWithRetry(
    url: string,
    text: string,
    maxRetries: number
  ): Promise<number[]> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: { parts: [{ text }] },
            outputDimensionality: this.dimension,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
            const retryAfterSec = Number.parseFloat(response.headers.get('retry-after') || '');
            const baseDelayMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? retryAfterSec * 1000
              : Math.min(15_000, 1000 * Math.pow(2, attempt));
            await new Promise((r) => setTimeout(r, baseDelayMs + Math.floor(Math.random() * 250)));
            continue;
          }
          throw new Error(`Gemini embedContent failed with HTTP ${response.status}`);
        }

        const data: any = await response.json();
        const values = data?.embedding?.values;
        if (
          !Array.isArray(values) ||
          values.length !== this.dimension ||
          values.some((v: unknown) => typeof v !== 'number' || !Number.isFinite(v))
        ) {
          throw new Error('Gemini embedContent response had invalid vector values or dimensions');
        }
        return values;
      } catch (err: any) {
        lastError = err?.name === 'AbortError'
          ? new Error(`Gemini embedContent request timed out after ${this.timeoutMs}ms`)
          : err;
        if (
          attempt < maxRetries &&
          !/HTTP 4\d\d/.test(lastError?.message || '') &&
          !/invalid vector/i.test(lastError?.message || '')
        ) {
          await new Promise((r) => setTimeout(r, Math.min(10_000, 500 * Math.pow(2, attempt))));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
      }
    }

    throw lastError || new Error('Gemini embedContent failed after exhausting retries');
  }
}
