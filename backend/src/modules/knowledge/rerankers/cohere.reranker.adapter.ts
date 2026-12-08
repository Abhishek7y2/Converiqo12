import { RerankCandidate, RerankResultItem, RerankerAdapter } from './reranker.types';

export interface RerankerAdapterConfig {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  maxCandidates?: number;
}

export class CohereRerankerAdapter implements RerankerAdapter {
  private apiKey?: string;
  private model: string;
  private timeoutMs: number;
  private maxCandidates: number;

  constructor(config: RerankerAdapterConfig = {}) {
    this.apiKey = config.apiKey || process.env.COHERE_API_KEY;
    this.model = config.model || process.env.RERANKER_MODEL || 'rerank-english-v3.0';
    this.timeoutMs = config.timeoutMs || Number(process.env.RERANKER_TIMEOUT_MS) || 5000;
    this.maxCandidates = config.maxCandidates || 25;
  }

  public getProviderName(): string {
    return 'cohere';
  }

  public async rerank(query: string, candidates: RerankCandidate[]): Promise<RerankResultItem[]> {
    if (!this.apiKey) {
      throw new Error('Reranker API key is not configured. Please configure COHERE_API_KEY or use mock provider.');
    }

    if (candidates.length === 0) return [];

    // Bound candidate input size
    const boundedCandidates = candidates.slice(0, this.maxCandidates);
    const documents = boundedCandidates.map((c) => c.content);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch('https://api.cohere.com/v1/rerank', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          query,
          documents,
          top_n: boundedCandidates.length,
          return_documents: false,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`Cohere reranker HTTP ${response.status}: ${errorText}`);
      }

      const data: any = await response.json();
      if (!Array.isArray(data.results)) {
        throw new Error('Malformed response from Cohere reranker API');
      }

      return data.results.map((res: any, rankIdx: number) => {
        const candidate = boundedCandidates[res.index];
        return {
          chunkId: candidate.chunkId,
          rerankScore: Number(Number(res.relevance_score).toFixed(4)),
          rerankRank: rankIdx + 1,
        };
      });
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error(`Reranker provider timed out after ${this.timeoutMs}ms`);
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
}
