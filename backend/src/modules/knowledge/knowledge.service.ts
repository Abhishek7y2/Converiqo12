import crypto from 'crypto';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import {
  bumpTenantKbVersion,
  getRedisJson,
  getTenantKbVersion,
  setRedisJson,
} from '../../config/redis';
import { storageAdapter, StorageAdapter } from './storage/storage.adapter';
import { sniffAndValidateFormat, getExtractor } from './extractors';
import { generateChunks, ChunkOptions } from './chunking';
import { getEmbeddingAdapter, EmbeddingAdapter, MockEmbeddingAdapter } from './embeddings';
import { DocumentStatus, KnowledgeIndexJobStatus } from '@prisma/client';
import { ListDocumentsQuery, SearchKnowledgeQuery, ListChunksQuery } from './knowledge.schema';
import { ConflictError, NotFoundError, ValidationError } from '../../utils/errors';
import { metricsService } from '../observability/metrics.service';
import { vectorStore } from './vector-store/pgvector.store';
import { memoryVectorCache } from './vector-store/memory-vector-cache';
import { QdrantVectorStore } from './vector-store/qdrant.store';
import { VectorStoreAdapter } from './vector-store/vector-store.types';
import { LexicalSearchService, lexicalSearchService } from './retrieval/lexical.search';
import { reciprocalRankFusion } from './retrieval/rrf.fusion';
import { ContextAssemblyService, contextAssemblyService } from './retrieval/context.assembly';
import { RerankerAdapter, defaultRerankerAdapter } from './rerankers';
import {
  DenseCandidate,
  LexicalCandidate,
  RetrievalStagesMetadata,
  AssembledParentContext,
} from './retrieval/retrieval.types';

const VECTOR_DIMENSION = 768;
const MAX_INDEX_ATTEMPTS = 5;
const JOB_LEASE_MS = 5 * 60 * 1000;
const JOB_RETRY_BASE_MS = 1000;
const QUERY_EMBEDDING_CACHE_TTL_MS = 15 * 60 * 1000;
const QUERY_EMBEDDING_CACHE_MAX = 500;
const SEARCH_RESULT_CACHE_TTL_MS = 5 * 60 * 1000;
const SEARCH_RESULT_CACHE_MAX = 300;

function resolveDefaultEmbeddingAdapter(): EmbeddingAdapter {
  if (process.env.VITEST || env.NODE_ENV === 'test') {
    return new MockEmbeddingAdapter(VECTOR_DIMENSION);
  }
  return getEmbeddingAdapter();
}

function resolveDefaultVectorStore(): VectorStoreAdapter {
  if (
    !process.env.VITEST &&
    env.NODE_ENV !== 'test' &&
    env.VECTOR_STORE === 'qdrant' &&
    env.QDRANT_URL &&
    env.QDRANT_API_KEY
  ) {
    return new QdrantVectorStore();
  }
  return vectorStore;
}

interface ClaimedIndexJob {
  id: string;
  tenantId: string;
  documentId: string;
  attemptCount: number;
  maxAttempts: number;
  leaseToken: string;
  chunkOptions: ChunkOptions | null;
}

export class KnowledgeService {
  private storage: StorageAdapter;
  private embeddingAdapter: EmbeddingAdapter;
  private vectors: VectorStoreAdapter;
  private lexicalSearch: LexicalSearchService;
  private reranker: RerankerAdapter;
  private contextAssembly: ContextAssemblyService;
  private queryEmbeddingCache = new Map<string, { vector: number[]; expiresAt: number }>();
  private searchResultCache = new Map<string, { payload: any; expiresAt: number }>();

  private invalidateTenantSearchCache(tenantId: string) {
    const prefix = `${tenantId}:`;
    for (const key of this.searchResultCache.keys()) {
      if (key.startsWith(prefix)) {
        this.searchResultCache.delete(key);
      }
    }
    memoryVectorCache.invalidateTenant(tenantId);
    void bumpTenantKbVersion(tenantId);
  }

  constructor(
    customStorage?: StorageAdapter,
    customEmbedding?: EmbeddingAdapter,
    customVectors?: VectorStoreAdapter,
    customLexical?: LexicalSearchService,
    customReranker?: RerankerAdapter,
    customAssembly?: ContextAssemblyService
  ) {
    this.storage = customStorage || storageAdapter;
    this.embeddingAdapter = customEmbedding || resolveDefaultEmbeddingAdapter();
    this.vectors = customVectors || resolveDefaultVectorStore();
    this.lexicalSearch = customLexical || lexicalSearchService;
    this.reranker = customReranker || defaultRerankerAdapter;
    this.contextAssembly = customAssembly || contextAssemblyService;
  }

  public setEmbeddingAdapter(adapter: EmbeddingAdapter) {
    this.embeddingAdapter = adapter;
  }

  public setVectorStoreAdapter(adapter: VectorStoreAdapter) {
    this.vectors = adapter;
  }

  public setRerankerAdapter(adapter: RerankerAdapter) {
    this.reranker = adapter;
  }

  public setLexicalSearchService(service: LexicalSearchService) {
    this.lexicalSearch = service;
  }

  public setContextAssemblyService(service: ContextAssemblyService) {
    this.contextAssembly = service;
  }

  public async uploadDocument(params: {
    tenantId: string;
    userId: string;
    fileName: string;
    buffer: Buffer;
    category?: string;
    tags?: string[];
  }) {
    const { tenantId, userId, fileName, buffer, category, tags } = params;

    // 1. File size check
    if (buffer.length > env.MAX_UPLOAD_SIZE_BYTES) {
      throw new ValidationError(
        `File size (${(buffer.length / (1024 * 1024)).toFixed(2)} MB) exceeds maximum allowed limit of ${(
          env.MAX_UPLOAD_SIZE_BYTES /
          (1024 * 1024)
        ).toFixed(0)} MB`
      );
    }

    if (buffer.length === 0) {
      throw new ValidationError('Uploaded file is empty (0 bytes)');
    }

    // 2. Format sniffing & magic bytes validation
    const { format, mimeType } = sniffAndValidateFormat(buffer, fileName);

    // 3. Checksum calculation (SHA-256)
    const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    // 4. Tenant-scoped deduplication check
    const existing = await prisma.knowledgeDocument.findUnique({
      where: {
        tenantId_checksumSha256: {
          tenantId,
          checksumSha256,
        },
      },
    });

    if (existing) {
      throw new ConflictError(
        `Duplicate document detected: A file with identical content already exists (ID: ${existing.id}, name: "${existing.fileName}", status: ${existing.status})`
      );
    }

    // 5. Generate unique document ID and persist file to private tenant storage
    const documentId = `doc-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const storageKey = await this.storage.save(tenantId, documentId, fileName, buffer, mimeType);

    // 6. Create initial database record with status PROCESSING
    let document = await prisma.knowledgeDocument.create({
      data: {
        id: documentId,
        tenantId,
        fileName,
        fileFormat: format,
        fileSizeBytes: buffer.length,
        checksumSha256,
        storageKey,
        status: DocumentStatus.PROCESSING,
        stage: 'EXTRACTING',
        category: category || 'General',
        createdById: userId,
      },
    });

    // 7. Execute extraction
    try {
      const extractor = getExtractor(format);
      const extracted = await extractor.extract(buffer, fileName);

      document = await prisma.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          status: DocumentStatus.EXTRACTED,
          stage: 'EXTRACTION_COMPLETE',
          extractedText: extracted.text,
          extractedMetadata: {
            sections: extracted.sections,
            metadata: extracted.metadata,
            ...(tags && tags.length > 0 ? { tags } : {}),
          } as any,
          wordCount: extracted.wordCount,
          pageCount: extracted.pageCount,
          errorMessage: null,
        },
      });

      // Automatically queue vector indexing server-side so documents never stay stranded at EXTRACTED
      try {
        document = await this.indexDocument(tenantId, documentId);
      } catch (indexErr: any) {
        console.warn(`[Knowledge] Auto-enqueue index failed for ${documentId}:`, indexErr?.message || indexErr);
      }
    } catch (err: any) {
      const safeMessage = err instanceof ValidationError ? err.message : `Extraction failed: ${err.message || 'Unknown parser error'}`;
      document = await prisma.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          status: DocumentStatus.FAILED,
          stage: 'EXTRACTION_FAILED',
          errorMessage: safeMessage,
        },
      });
    }

    return document;
  }

  public async listDocuments(tenantId: string, query: ListDocumentsQuery) {
    const { search, format, status, category, page, pageSize } = query;

    const where: any = {
      tenantId,
    };

    if (search && search.trim().length > 0) {
      where.fileName = {
        contains: search.trim(),
        mode: 'insensitive',
      };
    }

    if (format) {
      where.fileFormat = format;
    }

    if (status) {
      where.status = status;
    }

    if (category) {
      where.category = category;
    }

    const skip = (page - 1) * pageSize;
    const take = pageSize;

    const [totalCount, documents] = await Promise.all([
      prisma.knowledgeDocument.count({ where }),
      prisma.knowledgeDocument.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          tenantId: true,
          fileName: true,
          fileFormat: true,
          fileSizeBytes: true,
          checksumSha256: true,
          storageKey: true,
          status: true,
          stage: true,
          errorMessage: true,
          wordCount: true,
          pageCount: true,
          category: true,
          createdById: true,
          createdAt: true,
          updatedAt: true,
          // Omit large extractedText and full extractedMetadata from list view for performance
        },
      }),
    ]);

    const totalPages = Math.ceil(totalCount / pageSize) || 1;

    return {
      data: documents,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages,
      },
    };
  }

  public async getDocumentById(tenantId: string, documentId: string) {
    const document = await prisma.knowledgeDocument.findFirst({
      where: {
        id: documentId,
        tenantId,
      },
    });

    if (!document) {
      throw new NotFoundError(`Knowledge document "${documentId}" not found in current tenant`);
    }

    return document;
  }

  public async deleteDocument(tenantId: string, documentId: string) {
    const document = await this.getDocumentById(tenantId, documentId);

    // 1. Delete vectors from Qdrant / Vector Store first to prevent ghost retrieval
    if (this.vectors.deleteDocumentIndex) {
      await this.vectors.deleteDocumentIndex(tenantId, documentId).catch(() => {});
    }

    // 2. Delete file from storage (MongoDB GridFS / S3 / Local)
    if (document.storageKey) {
      await this.storage.delete(document.storageKey).catch(() => {});
    }

    // 3. Delete record from PostgreSQL
    await prisma.knowledgeDocument.delete({
      where: { id: documentId },
    });

    this.invalidateTenantSearchCache(tenantId);

    return {
      success: true,
      message: `Document "${document.fileName}" (${documentId}) deleted successfully`,
    };
  }

  public async retryDocument(tenantId: string, documentId: string) {
    const document = await this.getDocumentById(tenantId, documentId);

    const buffer = await this.storage.get(document.storageKey);
    if (!buffer) {
      throw new NotFoundError(`Underlying storage file for document "${documentId}" could not be retrieved`);
    }

    await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.PROCESSING,
        stage: 'RETRYING',
        errorMessage: null,
      },
    });

    try {
      const extractor = getExtractor(document.fileFormat);
      const extracted = await extractor.extract(buffer, document.fileName);

      const updated = await prisma.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          status: DocumentStatus.EXTRACTED,
          stage: 'EXTRACTION_COMPLETE',
          extractedText: extracted.text,
          extractedMetadata: {
            sections: extracted.sections,
            metadata: extracted.metadata,
            ...((document.extractedMetadata as any)?.tags
              ? { tags: (document.extractedMetadata as any).tags }
              : {}),
          } as any,
          wordCount: extracted.wordCount,
          pageCount: extracted.pageCount,
          errorMessage: null,
        },
      });

      // Automatically queue vector indexing server-side so documents never stay stranded at EXTRACTED
      try {
        return await this.indexDocument(tenantId, documentId);
      } catch (indexErr: any) {
        console.warn(`[Knowledge] Auto-enqueue index failed for ${documentId}:`, indexErr?.message || indexErr);
        return updated;
      }
    } catch (err: any) {
      const safeMessage = err instanceof ValidationError ? err.message : `Retry extraction failed: ${err.message || 'Unknown parser error'}`;
      return await prisma.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          status: DocumentStatus.FAILED,
          stage: 'EXTRACTION_FAILED',
          errorMessage: safeMessage,
        },
      });
    }
  }

  public async indexDocument(tenantId: string, documentId: string, chunkOptions?: ChunkOptions) {
    const document = await this.getDocumentById(tenantId, documentId);
    this.assertEmbeddingModeAllowed();

    if (document.status === DocumentStatus.UPLOADING || document.status === DocumentStatus.PROCESSING) {
      throw new ValidationError('Document is still being extracted. Wait for EXTRACTED before indexing.');
    }
    if (!document.extractedText?.trim()) {
      throw new ValidationError('Document has no extracted text to chunk and index.');
    }
    if (this.embeddingAdapter.getDimension() !== VECTOR_DIMENSION) {
      throw new ValidationError(`Configured embedding dimension must match the stored vector(${VECTOR_DIMENSION}) column.`);
    }

    const options = this.validateChunkOptions(chunkOptions);
    const now = new Date();

    try {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.knowledgeIndexJob.findUnique({ where: { documentId } });
        if (
          existing &&
          (existing.status === KnowledgeIndexJobStatus.PENDING || existing.status === KnowledgeIndexJobStatus.RUNNING)
        ) {
          await tx.knowledgeDocument.updateMany({
            where: {
              id: documentId,
              tenantId,
              status: { in: [DocumentStatus.INDEXED, DocumentStatus.EXTRACTED, DocumentStatus.FAILED] },
            },
            data: {
              status: DocumentStatus.CHUNKING,
              stage: 'QUEUED_FOR_INDEXING',
              errorMessage: null,
            },
          });
          return;
        }

        const jobData = {
          tenantId,
          status: KnowledgeIndexJobStatus.PENDING,
          attemptCount: 0,
          maxAttempts: MAX_INDEX_ATTEMPTS,
          availableAt: now,
          leaseToken: null,
          leaseExpiresAt: null,
          chunkOptions: options as any,
          lastError: null,
        };

        if (existing) {
          await tx.knowledgeIndexJob.update({ where: { id: existing.id }, data: jobData });
        } else {
          await tx.knowledgeIndexJob.create({ data: { documentId, ...jobData } });
        }

        await tx.knowledgeDocument.update({
          where: { id: documentId, tenantId },
          data: {
            status: DocumentStatus.CHUNKING,
            stage: 'QUEUED_FOR_INDEXING',
            errorMessage: null,
          },
        });
      });
    } catch (error: any) {
      // A concurrent idempotent request may win the unique(documentId) insert.
      if (error?.code !== 'P2002') throw error;
    }

    return this.getDocumentById(tenantId, documentId);
  }

  public async enqueueOrphanExtractedDocuments(): Promise<number> {
    const orphans = await prisma.$queryRawUnsafe<Array<{ id: string; tenantId: string }>>(
      `SELECT d."id", d."tenantId"
       FROM "knowledge_documents" d
       LEFT JOIN "knowledge_index_jobs" j ON j."documentId" = d."id"
       WHERE d."status" IN ('EXTRACTED', 'CHUNKING', 'EMBEDDING')
         AND d."extractedText" IS NOT NULL
         AND LENGTH(TRIM(d."extractedText")) > 0
         AND (j."id" IS NULL OR j."status" = 'FAILED')
       LIMIT 50`
    );

    let queued = 0;
    for (const doc of orphans) {
      try {
        await this.indexDocument(doc.tenantId, doc.id);
        queued += 1;
      } catch {
        // Ignore per-document errors so startup recovery continues for remaining docs
      }
    }
    return queued;
  }

  public async processNextIndexJob(): Promise<{ processed: boolean; succeeded?: boolean; documentId?: string; tenantId?: string }> {
    const leaseToken = crypto.randomUUID();
    const [job] = await prisma.$queryRawUnsafe<ClaimedIndexJob[]>(
      `WITH candidate AS (
         SELECT "id" FROM "knowledge_index_jobs"
         WHERE ("status" = 'PENDING' AND "availableAt" <= NOW())
            OR ("status" = 'RUNNING' AND "leaseExpiresAt" <= NOW())
         ORDER BY "availableAt" ASC, "createdAt" ASC
         FOR UPDATE SKIP LOCKED
         LIMIT 1
       )
       UPDATE "knowledge_index_jobs" AS job
       SET "status" = 'RUNNING', "attemptCount" = job."attemptCount" + 1,
           "leaseToken" = $1,
           "leaseExpiresAt" = NOW() + ($2 * INTERVAL '1 millisecond'),
           "updatedAt" = NOW()
       FROM candidate
       WHERE job."id" = candidate."id"
       RETURNING job."id", job."tenantId", job."documentId", job."attemptCount",
                 job."maxAttempts", job."leaseToken", job."chunkOptions"`,
      leaseToken,
      JOB_LEASE_MS
    );

    if (!job) return { processed: false };
    if (job.attemptCount > job.maxAttempts) {
      await this.failIndexJob(job, 'Indexing worker lease expired too many times.', true);
      return { processed: true, succeeded: false, documentId: job.documentId };
    }

    let leaseLost = false;
    const heartbeatState: { renewalInFlight: Promise<void> | null } = { renewalInFlight: null };
    const heartbeat = setInterval(() => {
      heartbeatState.renewalInFlight = this.renewIndexLease(job).then((renewed) => {
        if (!renewed) leaseLost = true;
      }).catch(() => {
        leaseLost = true;
      });
    }, Math.floor(JOB_LEASE_MS / 3));
    heartbeat.unref?.();

    try {
      const document = await prisma.knowledgeDocument.findFirst({
        where: { id: job.documentId, tenantId: job.tenantId },
      });
      if (!document?.extractedText?.trim()) throw new ValidationError('Document has no extracted text to index.');

      await prisma.knowledgeDocument.updateMany({
        where: { id: job.documentId, tenantId: job.tenantId },
        data: { status: DocumentStatus.CHUNKING, stage: 'GENERATING_CHUNKS' },
      });

      const chunks = generateChunks(
        document.fileFormat,
        document.extractedText,
        document.extractedMetadata,
        document.fileName,
        (job.chunkOptions || {}) as ChunkOptions
      );
      if (chunks.length === 0) throw new ValidationError('No valid chunks could be generated from the extracted document.');

      await prisma.knowledgeDocument.updateMany({
        where: { id: job.documentId, tenantId: job.tenantId },
        data: { status: DocumentStatus.EMBEDDING, stage: 'GENERATING_EMBEDDINGS' },
      });

      const vectors = await this.embeddingAdapter.generateBatchEmbeddings(chunks.map((chunk) => chunk.content));
      if (vectors.length !== chunks.length) throw new Error('Embedding count does not match generated chunk count.');
      if (vectors.some((vector) => vector.length !== VECTOR_DIMENSION || vector.some((value) => !Number.isFinite(value)))) {
        throw new Error('Embedding provider returned invalid or dimension-mismatched vectors.');
      }
      if (heartbeatState.renewalInFlight) await heartbeatState.renewalInFlight;
      if (leaseLost) throw new ConflictError('Indexing lease was lost before persistence.');

      const model = this.embeddingAdapter.getModelName?.() || this.embeddingAdapter.getProviderName();
      await this.vectors.persistDocumentIndex({
        tenantId: job.tenantId,
        documentId: job.documentId,
        jobId: job.id,
        leaseToken: job.leaseToken,
        chunks: chunks.map((chunk, index) => ({ ...chunk, embedding: vectors[index] })),
        embeddingProvider: this.embeddingAdapter.getProviderName(),
        embeddingModel: model,
        embeddingDimension: this.embeddingAdapter.getDimension(),
      });

      this.invalidateTenantSearchCache(job.tenantId);

      return { processed: true, succeeded: true, documentId: job.documentId, tenantId: job.tenantId };
    } catch (error: any) {
      await this.failIndexJob(job, error, false);
      return { processed: true, succeeded: false, documentId: job.documentId };
    } finally {
      clearInterval(heartbeat);
      if (heartbeatState.renewalInFlight) await heartbeatState.renewalInFlight.catch(() => undefined);
    }
  }

  private async renewIndexLease(job: ClaimedIndexJob): Promise<boolean> {
    const result = await prisma.knowledgeIndexJob.updateMany({
      where: {
        id: job.id,
        status: KnowledgeIndexJobStatus.RUNNING,
        leaseToken: job.leaseToken,
        leaseExpiresAt: { gt: new Date() },
      },
      data: { leaseExpiresAt: new Date(Date.now() + JOB_LEASE_MS) },
    });
    return result.count === 1;
  }

  private async failIndexJob(job: ClaimedIndexJob, error: unknown, forceTerminal: boolean) {
    const terminal = forceTerminal || job.attemptCount >= job.maxAttempts;
    const message = error instanceof ValidationError ? error.message : 'Indexing attempt failed; retry is scheduled or exhausted.';
    const backoffMs = Math.min(60_000, JOB_RETRY_BASE_MS * 2 ** Math.max(0, job.attemptCount - 1));

    await prisma.$transaction(async (tx) => {
      const updated = await tx.knowledgeIndexJob.updateMany({
        where: { id: job.id, status: KnowledgeIndexJobStatus.RUNNING, leaseToken: job.leaseToken },
        data: {
          status: terminal ? KnowledgeIndexJobStatus.FAILED : KnowledgeIndexJobStatus.PENDING,
          availableAt: new Date(Date.now() + backoffMs),
          leaseToken: null,
          leaseExpiresAt: null,
          lastError: message,
        },
      });
      if (updated.count !== 1) return;

      await tx.knowledgeDocument.updateMany({
        where: {
          id: job.documentId,
          tenantId: job.tenantId,
          status: { in: [DocumentStatus.CHUNKING, DocumentStatus.EMBEDDING] },
        },
        data: terminal
          ? { status: DocumentStatus.FAILED, stage: 'INDEXING_FAILED', errorMessage: message }
          : { status: DocumentStatus.CHUNKING, stage: 'INDEXING_RETRY_WAIT', errorMessage: message },
      });
    });
  }

  private validateChunkOptions(options?: ChunkOptions): ChunkOptions {
    const validated: ChunkOptions = {};
    const ranges: Array<[keyof ChunkOptions, number | undefined, number, number]> = [
      ['maxTokensPerChunk', options?.maxTokensPerChunk, 32, 2000],
      ['chunkOverlap', options?.chunkOverlap, 0, 200],
      ['minChunkSize', options?.minChunkSize, 1, 1000],
    ];
    for (const [key, value, minimum, maximum] of ranges) {
      if (value === undefined) continue;
      if (!Number.isInteger(value) || value < minimum || value > maximum) {
        throw new ValidationError(`${key} must be an integer between ${minimum} and ${maximum}.`);
      }
      validated[key] = value;
    }
    return validated;
  }

  private assertEmbeddingModeAllowed() {
    if (env.NODE_ENV === 'production' && this.embeddingAdapter.getProviderName() === 'mock') {
      throw new ValidationError('Semantic indexing is disabled in production until an embedding provider is approved and configured.');
    }
  }

  public async searchKnowledge(tenantId: string, queryParams: SearchKnowledgeQuery) {
    const {
      query,
      limit = 10,
      denseTopK = 25,
      lexicalTopK = 25,
      minSimilarity = -1,
      enableReranking = true,
      enableLexical = true,
      minRerankScore,
      assembleParentContext = false,
      maxContextTokens = 2000,
      category,
      fileFormat,
      documentIds,
    } = queryParams;

    if (!query || query.trim().length === 0) {
      throw new ValidationError('Search query cannot be empty');
    }

    if (documentIds !== undefined && documentIds.length === 0) {
      return {
        results: [],
        fusedCandidates: [],
        denseCandidates: [],
        lexicalCandidates: [],
        metadata: {
          denseResultsCount: 0,
          lexicalResultsCount: 0,
          fusedResultsCount: 0,
          rerankingApplied: false,
          rerankerProvider: 'none',
          contextAssemblyApplied: false,
        },
        parentContext: null,
      };
    }

    this.assertEmbeddingModeAllowed();
    if (this.embeddingAdapter.getDimension() !== VECTOR_DIMENSION) {
      throw new ValidationError(`Configured embedding dimension must match the stored vector(${VECTOR_DIMENSION}) column.`);
    }

    const searchPerfStart = performance.now();
    const trimmedQuery = query.trim();
    const sortedDocsKey = documentIds ? [...documentIds].sort().join(',') : 'ALL';
    const kbVerStart = performance.now();
    const kbVer = await getTenantKbVersion(tenantId).catch(() => '0');
    const kbVersionLookupMs = Math.round((performance.now() - kbVerStart) * 100) / 100;
    const embProvider = this.embeddingAdapter.getProviderName();
    const embModel = this.embeddingAdapter.getModelName?.() || '';
    const resultCacheKey = [
      tenantId,
      `v${kbVer}`,
      embProvider,
      embModel,
      sortedDocsKey,
      limit,
      denseTopK,
      lexicalTopK,
      minSimilarity ?? -1,
      minRerankScore ?? -1,
      enableLexical ? 1 : 0,
      enableReranking ? 1 : 0,
      assembleParentContext ? 1 : 0,
      maxContextTokens,
      category || '',
      fileFormat || '',
      trimmedQuery.toLowerCase(),
    ].join(':');
    const cacheLookupStart = performance.now();
    const cachedResult = this.searchResultCache.get(resultCacheKey);
    if (cachedResult && cachedResult.expiresAt > Date.now()) {
      const ragCacheLookupMs = Math.round((performance.now() - cacheLookupStart) * 100) / 100;
      const totalRetrievalMs = Math.round((performance.now() - searchPerfStart) * 100) / 100;
      return {
        ...cachedResult.payload,
        retrievalStages: {
          ...cachedResult.payload.retrievalStages,
          kbVersionLookupMs,
          ragCacheLookupMs,
          totalRetrievalMs,
          cacheHit: true,
        },
      };
    }

    const redisKey = `rag:res:${tenantId}:v${kbVer}:${crypto.createHash('sha256').update(resultCacheKey).digest('hex').slice(0, 24)}`;
    const redisHit = await getRedisJson<any>(redisKey);
    const ragCacheLookupMs = Math.round((performance.now() - cacheLookupStart) * 100) / 100;
    if (redisHit) {
      this.searchResultCache.set(resultCacheKey, {
        payload: redisHit,
        expiresAt: Date.now() + SEARCH_RESULT_CACHE_TTL_MS,
      });
      const totalRetrievalMs = Math.round((performance.now() - searchPerfStart) * 100) / 100;
      return {
        ...redisHit,
        retrievalStages: {
          ...redisHit.retrievalStages,
          kbVersionLookupMs,
          ragCacheLookupMs,
          totalRetrievalMs,
          cacheHit: true,
        },
      };
    }

    const searchStartedAt = Date.now();
    let denseFallbackReason: string | undefined = undefined;
    let embeddingMs = 0;
    let queryEmbeddingMs = 0;
    let embeddingCacheHit = false;
    let vectorSearchMs = 0;
    let denseSearchMs = 0;
    let lexicalSearchMs = 0;
    let rerankMs = 0;
    let vectorSearchRowCount = 0;
    let denseError: string | undefined = undefined;
    let lexicalError: string | undefined = undefined;

    // 1. Parallel execution of Dense Vector Retrieval and Lexical Full-Text Retrieval
    const parallelStart = performance.now();
    const [denseRawResults, lexicalCandidates] = await Promise.all([
      // Dense retrieval
      (async (): Promise<DenseCandidate[]> => {
        const denseBranchStart = performance.now();
        try {
          const embStart = performance.now();
          const cacheKey = `${this.embeddingAdapter.getProviderName()}:${this.embeddingAdapter.getModelName?.() || ''}:${trimmedQuery.toLowerCase()}`;
          const cached = this.queryEmbeddingCache.get(cacheKey);
          let queryVector: number[];

          if (cached && cached.expiresAt > Date.now()) {
            queryVector = cached.vector;
            embeddingCacheHit = true;
          } else {
            queryVector = await this.embeddingAdapter.generateEmbedding(trimmedQuery, {
              inputType: 'query',
            });
            if (queryVector.length === VECTOR_DIMENSION && !queryVector.some((value) => !Number.isFinite(value))) {
              if (this.queryEmbeddingCache.size >= QUERY_EMBEDDING_CACHE_MAX) {
                const oldestKey = this.queryEmbeddingCache.keys().next().value;
                if (oldestKey) this.queryEmbeddingCache.delete(oldestKey);
              }
              this.queryEmbeddingCache.set(cacheKey, {
                vector: queryVector,
                expiresAt: Date.now() + QUERY_EMBEDDING_CACHE_TTL_MS,
              });
            }
          }
          embeddingMs = Math.round((performance.now() - embStart) * 100) / 100;
          queryEmbeddingMs = embeddingMs;

          if (queryVector.length !== VECTOR_DIMENSION || queryVector.some((value) => !Number.isFinite(value))) {
            throw new Error('Embedding provider returned an invalid query vector.');
          }
          const vecStart = performance.now();
          const rows = await this.vectors.search({
            tenantId,
            queryVector,
            embeddingProvider: this.embeddingAdapter.getProviderName(),
            embeddingModel: this.embeddingAdapter.getModelName?.() || this.embeddingAdapter.getProviderName(),
            limit: denseTopK,
            minSimilarity: minSimilarity ?? -1,
            category,
            fileFormat,
            documentIds,
          });
          vectorSearchMs = Math.round((performance.now() - vecStart) * 100) / 100;
          vectorSearchRowCount = rows.length;
          denseSearchMs = Math.round((performance.now() - denseBranchStart) * 100) / 100;

          return rows.map((r: any, idx: number) => ({
            chunkId: r.id || r.chunkId,
            documentId: r.documentId,
            fileName: r.fileName,
            fileFormat: r.fileFormat,
            category: r.category,
            chunkIndex: Number(r.chunkIndex),
            content: r.content,
            heading: r.heading || null,
            pageNumber: r.pageNumber ? Number(r.pageNumber) : null,
            tokenCount: Number(r.tokenCount || 0),
            metadata: r.metadata,
            denseRank: idx + 1,
            denseSimilarity: Number(Number(r.similarity).toFixed(4)),
          }));
        } catch (err: any) {
          denseSearchMs = Math.round((performance.now() - denseBranchStart) * 100) / 100;
          denseError = String(err?.code || err?.name || 'dense_error');
          denseFallbackReason = `Dense retrieval unavailable (${denseError}); falling back to lexical results`;
          return [];
        }
      })(),
      // Lexical retrieval (skipped on ultra-low-latency voice fast path when enableLexical=false)
      (async (): Promise<LexicalCandidate[]> => {
        if (!enableLexical) return [];
        const lexStart = performance.now();
        try {
          const lexRows = await this.lexicalSearch.search({
            tenantId,
            query: trimmedQuery,
            limit: lexicalTopK,
            category,
            fileFormat,
            documentIds,
          });
          lexicalSearchMs = Math.round((performance.now() - lexStart) * 100) / 100;
          return lexRows;
        } catch (err: any) {
          lexicalSearchMs = Math.round((performance.now() - lexStart) * 100) / 100;
          lexicalError = String(err?.code || err?.name || 'lexical_error');
          return [];
        }
      })(),
    ]);
    const totalParallelRetrievalMs = Math.round((performance.now() - parallelStart) * 100) / 100;

    // 2. Reciprocal Rank Fusion (RRF)
    const rrfStart = performance.now();
    const fusedCandidates = reciprocalRankFusion(denseRawResults, lexicalCandidates, {
      k: 60,
      limit: Math.max(limit, 25),
    });
    const rrfFusionMs = Math.round((performance.now() - rrfStart) * 100) / 100;

    // 3. Cross-Encoder Reranking
    let finalCandidates = fusedCandidates;
    let rerankingApplied = false;
    let fallbackReason: string | undefined = denseFallbackReason;

    if (enableReranking && fusedCandidates.length > 0) {
      const rerankStart = performance.now();
      try {
        const rerankWindow = Math.max(25, limit);
        const rerankInput = fusedCandidates.slice(0, rerankWindow).map((c) => ({
          chunkId: c.chunkId,
          content: c.content,
          heading: c.heading,
        }));

        const rerankResults = await this.reranker.rerank(trimmedQuery, rerankInput);
        rerankMs = Math.round((performance.now() - rerankStart) * 100) / 100;
        const rerankMap = new Map(rerankResults.map((r) => [r.chunkId, r]));

        const rerankedList = fusedCandidates.map((candidate) => {
          const rerankData = rerankMap.get(candidate.chunkId);
          return {
            ...candidate,
            rerankRank: rerankData ? rerankData.rerankRank : null,
            rerankScore: rerankData ? rerankData.rerankScore : null,
          };
        });

        rerankedList.sort((a, b) => {
          const aRank = a.rerankRank ?? 999999;
          const bRank = b.rerankRank ?? 999999;
          if (aRank !== bRank) return aRank - bRank;
          return b.rrfScore - a.rrfScore;
        });

        finalCandidates = rerankedList;
        rerankingApplied = true;

        if (minRerankScore !== undefined) {
          finalCandidates = finalCandidates.filter(
            (c) => c.rerankScore !== null && c.rerankScore !== undefined && c.rerankScore >= minRerankScore
          );
        }
      } catch (err: any) {
        fallbackReason = [
          denseFallbackReason,
          err.message || 'Reranker provider failed; falling back to RRF retrieval order',
        ]
          .filter(Boolean)
          .join('; ');
        rerankingApplied = false;
        finalCandidates = fusedCandidates;
      }
    }

    // Limit to requested top-N
    let boundedResults = finalCandidates.slice(0, limit);

    // 4. Source-Aware Parent-Context Assembly
    let assembledContext: AssembledParentContext | undefined = undefined;
    let parentContextMs = 0;
    let contextAssemblyMs = 0;
    if (assembleParentContext && boundedResults.length > 0) {
      const ctxStart = performance.now();
      const assemblyResult = await this.contextAssembly.assembleContext(tenantId, boundedResults, {
        maxContextTokens,
        expandSiblings: true,
      });
      parentContextMs = Math.round((performance.now() - ctxStart) * 100) / 100;
      contextAssemblyMs = parentContextMs;
      boundedResults = assemblyResult.candidatesWithParent;
      assembledContext = assemblyResult.assembledContext;
    }

    metricsService.recordVectorSearch(Date.now() - searchStartedAt);
    const totalRetrievalMs = Math.round((performance.now() - searchPerfStart) * 100) / 100;

    const stagesMetadata: RetrievalStagesMetadata & Record<string, unknown> = {
      denseResultsCount: denseRawResults.length,
      lexicalResultsCount: lexicalCandidates.length,
      fusedResultsCount: fusedCandidates.length,
      rerankingApplied,
      rerankerProvider: this.reranker.getProviderName(),
      fallbackReason,
      contextAssemblyApplied: Boolean(assembleParentContext),
      totalEstimatedContextTokens: assembledContext?.totalEstimatedTokens,
      embeddingMs,
      queryEmbeddingMs,
      embeddingCacheHit,
      vectorSearchMs,
      denseSearchMs,
      lexicalSearchMs,
      totalParallelRetrievalMs,
      rrfFusionMs,
      rerankMs,
      rerankingMs: rerankMs,
      parentContextMs,
      contextAssemblyMs,
      totalRetrievalMs,
      kbVersionLookupMs,
      ragCacheLookupMs,
      cacheHit: false,
      vectorSearchRowCount,
      retrievedChunkCount: boundedResults.length,
      requestedTopK: limit,
      tenantFilterPresent: Boolean(tenantId),
      embeddingProvider: embProvider,
      embeddingModel: embModel || embProvider,
      ...(denseError ? { denseError } : {}),
      ...(lexicalError ? { lexicalError } : {}),
    };

    const responsePayload = {
      query,
      totalResults: boundedResults.length,
      embeddingProvider: this.embeddingAdapter.getProviderName(),
      embeddingModel: this.embeddingAdapter.getModelName?.() || this.embeddingAdapter.getProviderName(),
      retrievalStages: stagesMetadata,
      assembledContext,
      results: boundedResults.map((r) => ({
        chunkId: r.chunkId,
        documentId: r.documentId,
        fileName: r.fileName,
        fileFormat: r.fileFormat,
        category: r.category,
        chunkIndex: r.chunkIndex,
        content: r.content,
        heading: r.heading || null,
        pageNumber: r.pageNumber || null,
        similarity: r.denseSimilarity !== null && r.denseSimilarity !== undefined ? r.denseSimilarity : Number(r.rrfScore.toFixed(4)),
        denseSimilarity: r.denseSimilarity,
        denseRank: r.denseRank,
        lexicalScore: r.lexicalScore,
        lexicalRank: r.lexicalRank,
        rrfScore: Number(r.rrfScore.toFixed(6)),
        rerankScore: r.rerankScore ?? null,
        rerankRank: r.rerankRank ?? null,
        parentContext: r.parentContext ?? null,
        tokenCount: r.tokenCount,
        metadata: r.metadata,
      })),
    };

    if (this.searchResultCache.size >= SEARCH_RESULT_CACHE_MAX) {
      const oldestKey = this.searchResultCache.keys().next().value;
      if (oldestKey) this.searchResultCache.delete(oldestKey);
    }
    this.searchResultCache.set(resultCacheKey, {
      payload: responsePayload,
      expiresAt: Date.now() + SEARCH_RESULT_CACHE_TTL_MS,
    });
    void setRedisJson(redisKey, responsePayload, 300);

    return responsePayload;
  }

  public async listChunks(tenantId: string, documentId: string, query: ListChunksQuery) {
    await this.getDocumentById(tenantId, documentId);

    const { page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    const [totalCount, chunks] = await Promise.all([
      prisma.knowledgeChunk.count({ where: { tenantId, documentId } }),
      prisma.knowledgeChunk.findMany({
        where: { tenantId, documentId },
        skip,
        take,
        orderBy: { chunkIndex: 'asc' },
        select: {
          id: true,
          tenantId: true,
          documentId: true,
          chunkIndex: true,
          content: true,
          tokenCount: true,
          charCount: true,
          heading: true,
          pageNumber: true,
          metadata: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      data: chunks,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize) || 1,
      },
    };
  }
}

export const knowledgeService = new KnowledgeService();
