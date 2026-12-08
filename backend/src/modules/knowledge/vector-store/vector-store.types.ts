import { DocumentFormat } from '@prisma/client';
import { GeneratedChunk } from '../chunking';

export interface PersistedChunk extends GeneratedChunk {
  embedding: number[];
}

export interface PersistDocumentIndexInput {
  tenantId: string;
  documentId: string;
  jobId: string;
  leaseToken: string;
  chunks: PersistedChunk[];
  embeddingProvider: string;
  embeddingModel: string;
  embeddingDimension: number;
}

export interface VectorSearchInput {
  tenantId: string;
  queryVector: number[];
  embeddingProvider: string;
  embeddingModel: string;
  limit: number;
  minSimilarity?: number;
  category?: string;
  fileFormat?: DocumentFormat;
  documentIds?: string[];
}

export interface VectorSearchResult {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  heading: string | null;
  pageNumber: number | null;
  metadata: Record<string, unknown> | null;
  tokenCount: number;
  fileName: string;
  fileFormat: DocumentFormat;
  category: string;
  similarity: number;
}

export interface VectorStoreAdapter {
  persistDocumentIndex(input: PersistDocumentIndexInput): Promise<void>;
  search(input: VectorSearchInput): Promise<VectorSearchResult[]>;
  deleteDocumentIndex?(tenantId: string, documentId: string): Promise<void>;
}
