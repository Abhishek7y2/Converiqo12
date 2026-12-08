export interface RerankCandidate {
  chunkId: string;
  content: string;
  heading?: string | null;
  [key: string]: any;
}

export interface RerankResultItem {
  chunkId: string;
  rerankScore: number; // Raw model relevance score (not calibrated probability)
  rerankRank: number; // 1-based rank after reranking
}

export interface RerankerAdapter {
  getProviderName(): string;
  /**
   * Scores and re-ranks candidates for a query.
   * Throws an error on provider failure, timeout, or rate limiting
   * so the caller can trigger explicit fallback to RRF order and record it in metadata.
   */
  rerank(query: string, candidates: RerankCandidate[]): Promise<RerankResultItem[]>;
}
