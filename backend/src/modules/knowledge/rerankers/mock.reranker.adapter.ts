import { RerankCandidate, RerankResultItem, RerankerAdapter } from './reranker.types';

export class MockRerankerAdapter implements RerankerAdapter {
  private shouldFail = false;
  private failureReason = 'Simulated reranker provider timeout';

  public getProviderName(): string {
    return 'mock';
  }

  public setSimulatedFailure(shouldFail: boolean, reason?: string) {
    this.shouldFail = shouldFail;
    if (reason) this.failureReason = reason;
  }

  /**
   * Deterministic mock cross-encoder scoring.
   * Computes relevance using exact token matching, code identifier detection, and heading bonus.
   */
  public async rerank(query: string, candidates: RerankCandidate[]): Promise<RerankResultItem[]> {
    if (this.shouldFail) {
      throw new Error(this.failureReason);
    }

    if (query.includes('__SIMULATE_RERANK_TIMEOUT__')) {
      throw new Error('Reranker provider timeout after 5000ms');
    }

    if (query.includes('__SIMULATE_RERANK_ERROR__')) {
      throw new Error('Reranker provider 429 Rate limit exceeded');
    }

    const queryTokens = query
      .toLowerCase()
      .split(/[^a-z0-9_-]+/)
      .filter((t) => t.length > 1);
    const queryLower = query.toLowerCase();

    const scored = candidates.map((candidate) => {
      const contentLower = candidate.content.toLowerCase();
      const headingLower = (candidate.heading || '').toLowerCase();

      let matchedTokens = 0;
      for (const token of queryTokens) {
        if (contentLower.includes(token)) matchedTokens++;
        if (headingLower.includes(token)) matchedTokens += 0.5;
      }

      const tokenScore = queryTokens.length > 0 ? matchedTokens / (queryTokens.length * 1.5) : 0;
      const exactMatchBonus = contentLower.includes(queryLower) ? 0.35 : 0;
      const headingMatchBonus = headingLower.includes(queryLower) ? 0.2 : 0;

      // Base score bounded in [0.05, 0.99]
      const rawScore = Math.min(0.99, Math.max(0.05, tokenScore + exactMatchBonus + headingMatchBonus));

      return {
        chunkId: candidate.chunkId,
        score: Number(rawScore.toFixed(4)),
      };
    });

    // Sort by score descending, tie break by chunkId
    scored.sort((a, b) => b.score - a.score || a.chunkId.localeCompare(b.chunkId));

    return scored.map((item, index) => ({
      chunkId: item.chunkId,
      rerankScore: item.score,
      rerankRank: index + 1,
    }));
  }
}
