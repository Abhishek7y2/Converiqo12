import { DenseCandidate, LexicalCandidate, FusedCandidate } from './retrieval.types';

export interface RrfFusionOptions {
  k?: number; // Standard RRF smoothing constant (default: 60)
  limit?: number; // Max candidates to return after fusion
}

/**
 * Combines dense vector candidates and lexical full-text candidates using Reciprocal Rank Fusion (RRF).
 *
 * Formula:
 *   RRF Score(d) = sum( 1 / (k + rank_i(d)) )
 * where rank_i(d) is the 1-based rank in retrieval list i.
 *
 * Requirements:
 * - Stable deduplication by chunkId
 * - Preserves original denseRank, denseSimilarity, lexicalRank, and lexicalScore
 * - Deterministic tie-breaking
 * - Does not normalize or present RRF scores as probabilities/confidence
 */
export function reciprocalRankFusion(
  denseCandidates: DenseCandidate[],
  lexicalCandidates: LexicalCandidate[],
  options: RrfFusionOptions = {}
): FusedCandidate[] {
  const k = options.k ?? 60;
  const limit = options.limit ?? 25;

  const candidateMap = new Map<string, FusedCandidate>();

  // 1. Process dense candidates
  for (const dense of denseCandidates) {
    const rrfContribution = 1 / (k + dense.denseRank);
    candidateMap.set(dense.chunkId, {
      chunkId: dense.chunkId,
      documentId: dense.documentId,
      fileName: dense.fileName,
      fileFormat: dense.fileFormat,
      category: dense.category,
      chunkIndex: dense.chunkIndex,
      content: dense.content,
      heading: dense.heading,
      pageNumber: dense.pageNumber,
      tokenCount: dense.tokenCount,
      metadata: dense.metadata,
      denseRank: dense.denseRank,
      denseSimilarity: dense.denseSimilarity,
      lexicalRank: null,
      lexicalScore: null,
      rrfScore: rrfContribution,
    });
  }

  // 2. Process lexical candidates
  for (const lexical of lexicalCandidates) {
    const rrfContribution = 1 / (k + lexical.lexicalRank);
    const existing = candidateMap.get(lexical.chunkId);

    if (existing) {
      existing.lexicalRank = lexical.lexicalRank;
      existing.lexicalScore = lexical.lexicalScore;
      existing.rrfScore += rrfContribution;
    } else {
      candidateMap.set(lexical.chunkId, {
        chunkId: lexical.chunkId,
        documentId: lexical.documentId,
        fileName: lexical.fileName,
        fileFormat: lexical.fileFormat,
        category: lexical.category,
        chunkIndex: lexical.chunkIndex,
        content: lexical.content,
        heading: lexical.heading,
        pageNumber: lexical.pageNumber,
        tokenCount: lexical.tokenCount,
        metadata: lexical.metadata,
        denseRank: null,
        denseSimilarity: null,
        lexicalRank: lexical.lexicalRank,
        lexicalScore: lexical.lexicalScore,
        rrfScore: rrfContribution,
      });
    }
  }

  // 3. Sort candidates:
  // Primary: rrfScore descending
  // Tie-breaker 1: denseRank ascending (null treated as 999999)
  // Tie-breaker 2: lexicalRank ascending (null treated as 999999)
  // Tie-breaker 3: chunkId ascending
  const fusedList = Array.from(candidateMap.values()).sort((a, b) => {
    if (Math.abs(b.rrfScore - a.rrfScore) > 1e-9) {
      return b.rrfScore - a.rrfScore;
    }
    const aDense = a.denseRank ?? 999999;
    const bDense = b.denseRank ?? 999999;
    if (aDense !== bDense) return aDense - bDense;

    const aLexical = a.lexicalRank ?? 999999;
    const bLexical = b.lexicalRank ?? 999999;
    if (aLexical !== bLexical) return aLexical - bLexical;

    return a.chunkId.localeCompare(b.chunkId);
  });

  return fusedList.slice(0, limit);
}
