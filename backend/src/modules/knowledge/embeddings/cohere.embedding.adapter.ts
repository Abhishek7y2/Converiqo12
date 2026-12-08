import { env } from '../../../config/env';
import { EmbeddingAdapter, EmbeddingOptions } from './embedding.types';

export class CohereEmbeddingAdapter implements EmbeddingAdapter {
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
    this.apiKey = options?.apiKey ?? env.COHERE_API_KEY ?? '';
    this.model = options?.model ?? 'embed-multilingual-v3.0';
    this.dimension = options?.dimension ?? env.EMBEDDING_DIMENSION ?? 768;
    this.timeoutMs = Math.min(120_000, Math.max(1_000, options?.timeoutMs ?? env.EMBEDDING_TIMEOUT_MS ?? 10_000));
    this.batchSize = Math.min(96, Math.max(1, options?.batchSize ?? env.EMBEDDING_BATCH_SIZE ?? 16));
  }

  public getDimension(): number {
    return this.dimension;
  }

  public getProviderName(): string {
    return 'cohere';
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
      throw new Error('COHERE_API_KEY is not configured on the server. Configure COHERE_API_KEY to use embed-multilingual-v3.0.');
    }

    if (texts.length === 0) {
      return [];
    }

    const allEmbeddings: number[][] = [];

    // Cohere accepts up to 96 texts per request
    for (let i = 0; i < texts.length; i += this.batchSize) {
      const batch = texts.slice(i, i + this.batchSize);
      const batchResults = await this.executeBatchWithRetry(batch, options?.inputType);
      allEmbeddings.push(...batchResults);
    }

    return allEmbeddings;
  }

  private async executeBatchWithRetry(
    batch: string[],
    inputType?: 'document' | 'query',
    maxRetries: number = 2
  ): Promise<number[][]> {
    const url = 'https://api.cohere.com/v1/embed';

    // Map LangChain / Converiqo input type to Cohere specification
    const cohereInputType = inputType === 'query' ? 'search_query' : 'search_document';

    const payload = {
      model: this.model,
      texts: batch,
      input_type: cohereInputType,
      embedding_types: ['float'],
    };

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
          throw new Error(`Cohere API returned status ${response.status}: ${errorBody.slice(0, 300)}`);
        }

        const data = (await response.json()) as {
          embeddings: { float: number[][] } | number[][];
        };

        let rawVectors: number[][];
        if (Array.isArray(data.embeddings)) {
          rawVectors = data.embeddings;
        } else if (data.embeddings && Array.isArray(data.embeddings.float)) {
          rawVectors = data.embeddings.float;
        } else {
          throw new Error('Invalid response structure returned by Cohere embedding API');
        }

        // If dimension adjustment is needed (e.g. 1024 down to 768)
        if (rawVectors.length > 0 && rawVectors[0].length !== this.dimension) {
          return rawVectors.map((v) => this.projectVector(v, this.dimension));
        }

        return rawVectors;
      } catch (err: any) {
        lastError = err;
        if (err.name === 'AbortError') {
          throw new Error(`Cohere embedding request timed out after ${this.timeoutMs}ms`);
        }
        if (attempt === maxRetries) {
          break;
        }
      }
    }

    throw lastError || new Error('Failed to generate embeddings from Cohere API');
  }

  /**
   * Linear projection and unit normalization if model native dimension differs from storage column
   */
  private projectVector(vector: number[], targetDim: number): number[] {
    const projected = vector.slice(0, targetDim);
    while (projected.length < targetDim) {
      projected.push(0);
    }
    // Unit normalize
    const norm = Math.sqrt(projected.reduce((sum, val) => sum + val * val, 0));
    if (norm > 0) {
      return projected.map((val) => val / norm);
    }
    return projected;
  }
}
