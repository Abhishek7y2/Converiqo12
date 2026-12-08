import { z } from 'zod';
import { DocumentFormat, DocumentStatus } from '@prisma/client';

export const ListDocumentsQuerySchema = z.object({
  search: z.string().optional(),
  format: z.nativeEnum(DocumentFormat).optional(),
  status: z.nativeEnum(DocumentStatus).optional(),
  category: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListDocumentsQuery = z.infer<typeof ListDocumentsQuerySchema>;

export const DocumentIdParamSchema = z.object({
  documentId: z.string().min(1, 'Document ID is required'),
});

export type DocumentIdParam = z.infer<typeof DocumentIdParamSchema>;

export const SearchKnowledgeSchema = z.object({
  query: z.string().min(1, 'Search query cannot be empty').max(2000),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  denseTopK: z.coerce.number().int().min(1).max(100).default(25),
  lexicalTopK: z.coerce.number().int().min(1).max(100).default(25),
  minSimilarity: z.coerce.number().min(-1).max(1).optional(),
  enableReranking: z.coerce.boolean().default(true),
  enableLexical: z.coerce.boolean().optional(),
  minRerankScore: z.coerce.number().min(0).max(1).optional(),
  assembleParentContext: z.coerce.boolean().default(false),
  maxContextTokens: z.coerce.number().int().min(50).max(10000).default(2000),
  category: z.string().optional(),
  fileFormat: z.nativeEnum(DocumentFormat).optional(),
  documentIds: z.array(z.string()).optional(),
});

export type SearchKnowledgeQuery = z.infer<typeof SearchKnowledgeSchema>;

export const ListChunksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListChunksQuery = z.infer<typeof ListChunksQuerySchema>;

export const ChunkOptionsSchema = z.object({
  maxTokensPerChunk: z.coerce.number().int().min(32).max(2000).optional(),
  chunkOverlap: z.coerce.number().int().min(0).max(200).optional(),
  minChunkSize: z.coerce.number().int().min(1).max(1000).optional(),
}).default({});

export const CrawlUrlSchema = z.object({
  url: z.string().min(1, 'Website URL is required').max(1024),
  depth: z.coerce.number().int().min(1).max(3).optional(),
  maxDepth: z.coerce.number().int().min(1).max(3).optional(),
  category: z.string().max(100).optional(),
  name: z.string().max(100).optional(),
}).transform((val) => ({
  url: val.url,
  depth: val.depth ?? val.maxDepth ?? 1,
  category: val.category ?? val.name ?? 'Web Knowledge',
}));

export type CrawlUrlInput = z.infer<typeof CrawlUrlSchema>;

export const SourceIdParamSchema = z.object({
  id: z.string().min(1, 'Source ID is required'),
});

export type SourceIdParam = z.infer<typeof SourceIdParamSchema>;
