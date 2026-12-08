import { env } from '../../../config/env';
import { EmbeddingAdapter, EmbeddingOptions } from './embedding.types';

export class OpenAIEmbeddingAdapter implements EmbeddingAdapter {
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
    this.apiKey = options?.apiKey ?? env.OPENAI_API_KEY ?? '';
    this.model = options?.model ?? env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-large';
    this.dimension = options?.dimension ?? env.EMBEDDING_DIMENSION ?? 768;
    this.timeoutMs = Math.min(120_000, Math.max(1_000, options?.timeoutMs ?? env.EMBEDDING_TIMEOUT_MS ?? 10_000));
    this.batchSize = Math.min(100, Math.max(1, options?.batchSize ?? env.EMBEDDING_BATCH_SIZE ?? 16));
  }

  public getDimension(): number {
    return this.dimension;
  }

  public getProviderName(): string {
    return 'openai';
  }

  public getModelName(): string {
    return this.model;
  }

  public async generateEmbedding(text: string, options?: EmbeddingOptions): Promise<number[]> {
    const results = await this.generateBatchEmbeddings([text], options);
    return results[0];
  }

  public async generateBatchEmbeddings(texts: string[], options?: EmbeddingOptions): Promise<number[][]> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY is not configured on the server. Configure OPENAI_API_KEY to use text-embedding-3-large.');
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
    const url = 'https://api.openai.com/v1/embeddings';

    if (batch.some((text) => text.length > 32_000)) {
      throw new Error('Embedding input exceeds the configured per-item character limit (32,000 chars)');
    }

    // Body payload adhering to OpenAI / LangChain embedding specification
    // text-embedding-3-* models natively support Matryoshka dimension reduction
    const payload: Record<string, any> = {
      model: this.model,
      input: batch,
    };

    // If model is text-embedding-3-*, pass Matryoshka dimension constraint
    if (this.model.startsWith('text-embedding-3')) {
      payload.dimensions = this.dimension;
    }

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
              Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        if (response.status === 429 || response.status >= 500) {
          const backoffMs = Math.min(2000 * Math.pow(2, attempt), 8000);
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }

        if (!response.ok) {
          const errorBody = await response.text().catch(() => '');
          throw new Error(`OpenAI API returned status ${response.status}: ${errorBody.slice(0, 300)}`);
        }

        const data = (await response.json()) as {
          data: Array<{ embedding: number[]; index: number }>;
        };

        if (!data || !Array.isArray(data.data)) {
          throw new Error('Invalid response structure returned by OpenAI embedding API');
        }

        // Sort embeddings by original index
        const sorted = data.data.sort((a, b) => a.index - b.index);
        return sorted.map((item) => item.embedding);
      } catch (err: any) {
        lastError = err;
        if (err.name === 'AbortError') {
          throw new Error(`OpenAI embedding request timed out after ${this.timeoutMs}ms`);
        }
        if (attempt === maxRetries) {
          break;
        }
      }
    }

    throw lastError || new Error('Failed to generate embeddings from OpenAI API');
  }
}
