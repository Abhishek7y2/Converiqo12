import { DocumentFormat } from '@prisma/client';

export interface ChunkOptions {
  maxTokensPerChunk?: number; // Target max tokens (default ~500 tokens / 2000 chars)
  chunkOverlap?: number;      // Overlap tokens (default ~50 tokens / 200 chars)
  minChunkSize?: number;      // Minimum chars to form a chunk (default 50 chars)
}

export interface GeneratedChunk {
  chunkIndex: number;
  content: string;
  tokenCount: number;
  charCount: number;
  heading?: string | null;
  pageNumber?: number | null;
  metadata: {
    format: DocumentFormat;
    sourceFileName: string;
    strategy: 'PROSE' | 'TABLE' | 'CODE';
    sectionIndex?: number;
    startRow?: number;
    endRow?: number;
    totalRows?: number;
    headers?: string[];
    [key: string]: any;
  };
}

export interface Chunker {
  chunk(
    text: string,
    extractedMetadata: any,
    fileName: string,
    options?: ChunkOptions
  ): GeneratedChunk[];
}
