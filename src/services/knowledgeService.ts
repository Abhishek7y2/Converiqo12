import apiClient from '@/services/api/api-client';

export type DocumentFormatType = 'PDF' | 'DOCX' | 'CSV' | 'TXT' | 'MARKDOWN';
export type DocumentStatusType =
  | 'UPLOADING'
  | 'PROCESSING'
  | 'EXTRACTED'
  | 'CHUNKING'
  | 'EMBEDDING'
  | 'INDEXED'
  | 'FAILED';

export type WebSourceStatus = 'PENDING' | 'CRAWLING' | 'COMPLETED' | 'PARTIAL_FAILED' | 'FAILED' | 'ACTIVE' | 'PAUSED';
export type CrawlJobStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'PARTIAL_FAILED' | 'FAILED';
export type CrawledPageStatus = 'DISCOVERED' | 'FETCHED' | 'EXTRACTED' | 'INDEXED' | 'UNCHANGED' | 'FAILED';

export interface WebSourceItem {
  id: string;
  tenantId: string;
  url: string;
  normalizedUrl?: string;
  rootDomain: string;
  isSitemap?: boolean;
  crawlDepth?: number;
  category?: string;
  status: WebSourceStatus;
  pagesDiscovered?: number;
  pagesIndexed?: number;
  lastCrawledAt?: string | null;
  lastError?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
  name?: string;
  maxDepth?: number;
  rootUrl?: string;
  _count?: {
    crawledPages: number;
    crawlJobs: number;
  };
}

export interface CrawlJobItem {
  id: string;
  tenantId: string;
  sourceId: string;
  status: CrawlJobStatus;
  attemptCount: number;
  maxAttempts: number;
  pagesTotal: number;
  pagesProcessed: number;
  pagesFailed: number;
  lastError?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrawledPageItem {
  id: string;
  tenantId: string;
  sourceId: string;
  documentId?: string | null;
  url: string;
  canonicalUrl?: string | null;
  title?: string | null;
  depth: number;
  contentHash: string;
  status: CrawledPageStatus;
  httpStatusCode?: number | null;
  errorMessage?: string | null;
  lastFetchedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrawlUrlInput {
  url: string;
  maxDepth?: number;
  name?: string;
}

export interface CrawlUrlResponse {
  success: boolean;
  message: string;
  data: {
    source: WebSourceItem;
    job: CrawlJobItem;
  };
}

export interface KnowledgeChunkItem {
  id: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  charCount: number;
  heading?: string | null;
  pageNumber?: number | null;
  metadata?: any;
  createdAt: string;
}

export interface SemanticSearchResultItem {
  chunkId: string;
  documentId: string;
  fileName: string;
  fileFormat: DocumentFormatType;
  category: string;
  chunkIndex: number;
  content: string;
  heading?: string | null;
  pageNumber?: number | null;
  similarity: number;
  denseSimilarity?: number | null;
  denseRank?: number | null;
  lexicalScore?: number | null;
  lexicalRank?: number | null;
  rrfScore?: number | null;
  rerankScore?: number | null;
  rerankRank?: number | null;
  parentContext?: {
    parentHeading?: string | null;
    parentContent: string;
    estimatedTokens: number;
    adjacentChunkIndices: number[];
  } | null;
  tokenCount: number;
  metadata?: any;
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

export interface AssembledParentContext {
  sections: Array<{
    documentId: string;
    fileName: string;
    heading: string | null;
    content: string;
    estimatedTokens: number;
    sourceChunkIndices: number[];
  }>;
  totalEstimatedTokens: number;
  tokenBudget: number;
  budgetExceeded: boolean;
  tokenEstimationMethod: string;
}

export interface SemanticSearchResponse {
  query: string;
  totalResults: number;
  embeddingProvider: string;
  embeddingModel: string;
  retrievalStages?: RetrievalStagesMetadata;
  assembledContext?: AssembledParentContext;
  results: SemanticSearchResultItem[];
}

export interface KnowledgeDocument {
  id: string;
  tenantId: string;
  fileName: string;
  fileFormat: DocumentFormatType;
  fileSizeBytes: number;
  checksumSha256: string;
  storageKey: string;
  status: DocumentStatusType;
  stage: string;
  errorMessage?: string | null;
  wordCount: number;
  pageCount: number;
  category: string;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
  extractedMetadata?: {
    sections?: Array<{
      heading?: string;
      pageNumber?: number;
      content: string;
      tables?: Array<{ headers: string[]; rows: string[][] }>;
    }>;
    metadata?: Record<string, any>;
  };
}

export interface ListDocumentsParams {
  search?: string;
  format?: string;
  status?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}

export interface ListDocumentsResponse {
  data: KnowledgeDocument[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

class KnowledgeService {
  /**
   * List documents with optional search, filtering and pagination.
   */
  public async getDocuments(params?: ListDocumentsParams): Promise<ListDocumentsResponse> {
    const res = await apiClient.get<ListDocumentsResponse>('/api/v1/knowledge/documents', {
      params,
    });
    return res.data;
  }

  /**
   * Fetch a single document by ID, including extraction status and section preview.
   */
  public async getDocumentById(id: string): Promise<KnowledgeDocument> {
    const res = await apiClient.get<{ success: boolean; data: KnowledgeDocument }>(
      `/api/v1/knowledge/documents/${id}`
    );
    return res.data.data;
  }

  /**
   * Upload a document via multipart/form-data.
   * Performs real server-side validation and extraction.
   */
  public async uploadDocument(
    file: File,
    category?: string,
    onUploadProgress?: (progressEvent: any) => void
  ): Promise<KnowledgeDocument> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    if (category) {
      formData.append('category', category);
    }

    const res = await apiClient.post<{ success: boolean; data: KnowledgeDocument }>(
      '/api/v1/knowledge/documents/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress,
      }
    );
    return res.data.data;
  }

  /**
   * Delete a document from storage and database.
   */
  public async deleteDocument(id: string): Promise<{ success: boolean; message: string }> {
    const res = await apiClient.delete<{ success: boolean; message: string }>(
      `/api/v1/knowledge/documents/${id}`
    );
    return res.data;
  }

  /**
   * Retry failed document extraction.
   */
  public async retryDocument(id: string): Promise<KnowledgeDocument> {
    const res = await apiClient.post<{ success: boolean; data: KnowledgeDocument }>(
      `/api/v1/knowledge/documents/${id}/retry`
    );
    return res.data.data;
  }

  /**
   * Queue durable chunking and vector embedding generation (TSK-AI-08).
   */
  public async indexDocument(id: string, chunkOptions?: any): Promise<KnowledgeDocument> {
    const res = await apiClient.post<{ success: boolean; data: KnowledgeDocument }>(
      `/api/v1/knowledge/documents/${id}/index`,
      chunkOptions || {}
    );
    return res.data.data;
  }

  /**
   * Perform semantic vector search across tenant indexed documents (TSK-AI-08).
   */
  public async semanticSearch(
    query: string,
    options?: {
      limit?: number;
      denseTopK?: number;
      lexicalTopK?: number;
      minSimilarity?: number;
      enableReranking?: boolean;
      minRerankScore?: number;
      assembleParentContext?: boolean;
      maxContextTokens?: number;
      category?: string;
      fileFormat?: string;
    }
  ): Promise<SemanticSearchResponse> {
    const res = await apiClient.post<{ success: boolean; data: SemanticSearchResponse }>(
      '/api/v1/knowledge/documents/search',
      {
        query,
        limit: options?.limit || 10,
        denseTopK: options?.denseTopK,
        lexicalTopK: options?.lexicalTopK,
        minSimilarity: options?.minSimilarity,
        enableReranking: options?.enableReranking,
        minRerankScore: options?.minRerankScore,
        assembleParentContext: options?.assembleParentContext,
        maxContextTokens: options?.maxContextTokens,
        category: options?.category,
        fileFormat: options?.fileFormat,
      }
    );
    return res.data.data;
  }

  /**
   * Inspect document chunks generated for an indexed document (TSK-AI-08).
   */
  public async getDocumentChunks(
    id: string,
    params?: { page?: number; pageSize?: number }
  ): Promise<{ data: KnowledgeChunkItem[]; pagination: any }> {
    const res = await apiClient.get<{ data: KnowledgeChunkItem[]; pagination: any }>(
      `/api/v1/knowledge/documents/${id}/chunks`,
      { params }
    );
    return res.data;
  }

  /**
   * Submit a website URL or sitemap for tenant-scoped crawling and indexing (TSK-AI-09).
   */
  public async crawlUrl(input: CrawlUrlInput): Promise<CrawlUrlResponse> {
    const res = await apiClient.post<CrawlUrlResponse>('/api/v1/knowledge/crawl-url', input);
    return res.data;
  }

  /**
   * List all registered website sources for this tenant (TSK-AI-09).
   */
  public async getWebSources(): Promise<WebSourceItem[]> {
    const res = await apiClient.get<{ success: boolean; data: WebSourceItem[] }>(
      '/api/v1/knowledge/sources'
    );
    return res.data.data;
  }

  /**
   * Get single web source details with jobs and crawled pages (TSK-AI-09).
   */
  public async getWebSource(
    id: string
  ): Promise<WebSourceItem & { crawlJobs: CrawlJobItem[]; crawledPages: CrawledPageItem[] }> {
    const res = await apiClient.get<{
      success: boolean;
      data: WebSourceItem & { crawlJobs: CrawlJobItem[]; crawledPages: CrawledPageItem[] };
    }>(`/api/v1/knowledge/sources/${id}`);
    return res.data.data;
  }

  /**
   * Trigger a re-crawl job for an existing web source (TSK-AI-09).
   */
  public async reindexWebSource(
    id: string
  ): Promise<{ success: boolean; message: string; data: { source: WebSourceItem; job: CrawlJobItem } }> {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: { source: WebSourceItem; job: CrawlJobItem };
    }>(`/api/v1/knowledge/sources/${id}/reindex`, {});
    return res.data;
  }

  /**
   * Delete a web source and its crawl history (TSK-AI-09).
   */
  public async deleteWebSource(id: string): Promise<{ success: boolean; message: string }> {
    const res = await apiClient.delete<{ success: boolean; message: string }>(
      `/api/v1/knowledge/sources/${id}`
    );
    return res.data;
  }
}

export const knowledgeService = new KnowledgeService();
export default knowledgeService;
