import { DocumentFormat } from '@prisma/client';

export interface BaseRetrievedChunk {
  chunkId: string;
  documentId: string;
  fileName: string;
  fileFormat: DocumentFormat;
  category: string;
  chunkIndex: number;
  content: string;
  heading: string | null;
  pageNumber: number | null;
  tokenCount: number;
  metadata?: Record<string, unknown> | null;
}

export interface DenseCandidate extends BaseRetrievedChunk {
  denseRank: number; // 1-based
  denseSimilarity: number; // Cosine similarity in range [-1, 1]
}

export interface LexicalCandidate extends BaseRetrievedChunk {
  lexicalRank: number; // 1-based
  lexicalScore: number; // ts_rank_cd + exact identifier boost
}

export interface FusedCandidate extends BaseRetrievedChunk {
  denseRank: number | null; // 1-based or null if not in dense top-K
  denseSimilarity: number | null;
  lexicalRank: number | null; // 1-based or null if not in lexical top-K
  lexicalScore: number | null;
  rrfScore: number; // sum(1 / (60 + rank))
  rerankRank?: number | null;
  rerankScore?: number | null;
  parentContext?: AssembledParentChunkContext | null;
}

export interface AssembledParentChunkContext {
  parentHeading: string | null;
  parentContent: string;
  estimatedTokens: number;
  adjacentChunkIndices: number[];
}

export interface AssembledContextSection {
  documentId: string;
  fileName: string;
  heading: string | null;
  content: string;
  estimatedTokens: number;
  sourceChunkIndices: number[];
}

export interface AssembledParentContext {
  sections: AssembledContextSection[];
  totalEstimatedTokens: number;
  tokenBudget: number;
  budgetExceeded: boolean;
  tokenEstimationMethod: 'heuristic-char-div-4'; // Documented limitation: no native BPE tokenizer
}

export interface RetrievalStagesMetadata {
  denseResultsCount: number;
  lexicalResultsCount: number;
  fusedResultsCount: number;
  rerankingApplied: boolean;
  rerankerProvider: string;
  fallbackReason?: string;
  contextAssemblyApplied: boolean;
  totalEstimatedContextTokens?: number;
}
