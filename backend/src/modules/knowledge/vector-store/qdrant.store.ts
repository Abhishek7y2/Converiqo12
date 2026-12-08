import crypto from 'crypto';
import { QdrantClient } from '@qdrant/js-client-rest';
import { DocumentFormat } from '@prisma/client';
import { prisma } from '../../../config/database';
import { env } from '../../../config/env';
import { ConflictError } from '../../../utils/errors';
import {
  PersistDocumentIndexInput,
  VectorSearchInput,
  VectorSearchResult,
  VectorStoreAdapter,
} from './vector-store.types';

const VECTOR_DIMENSION = 768;
const UPSERT_BATCH_SIZE = 100;

function toDeterministicUuid(seed: string): string {
  const hex = crypto.createHash('sha256').update(seed).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export class QdrantVectorStore implements VectorStoreAdapter {
  private client: QdrantClient;
  private collectionName: string;
  private collectionReadyPromise: Promise<void> | null = null;

  constructor(customClient?: QdrantClient, customCollectionName?: string) {
    if (!customClient && (!env.QDRANT_URL || !env.QDRANT_API_KEY)) {
      throw new Error('QDRANT_URL and QDRANT_API_KEY must be configured to use QdrantVectorStore');
    }

    this.client =
      customClient ||
      new QdrantClient({
        url: env.QDRANT_URL!,
        apiKey: env.QDRANT_API_KEY!,
      });
    this.collectionName = customCollectionName || env.QDRANT_COLLECTION_NAME || 'voice_knowledge_base';
  }

  public async ensureCollection(): Promise<void> {
    if (this.collectionReadyPromise) {
      return this.collectionReadyPromise;
    }

    this.collectionReadyPromise = (async () => {
      const collectionsRes = await this.client.getCollections();
      const exists = collectionsRes.collections.some((c) => c.name === this.collectionName);

      if (!exists) {
        await this.client.createCollection(this.collectionName, {
          vectors: {
            size: VECTOR_DIMENSION,
            distance: 'Cosine',
          },
        });
      }

      // Ensure keyword payload indexes for sub-50ms multi-tenant & agent-scoped filtering
      const indexFields = [
        'tenantId',
        'documentId',
        'category',
        'fileFormat',
        'embeddingProvider',
        'embeddingModel',
      ];
      for (const fieldName of indexFields) {
        await this.client
          .createPayloadIndex(this.collectionName, {
            field_name: fieldName,
            field_schema: 'keyword',
            wait: false,
          })
          .catch(() => {
            // Ignore if index already exists
          });
      }
    })().catch((err) => {
      this.collectionReadyPromise = null;
      throw err;
    });

    return this.collectionReadyPromise;
  }

  public async persistDocumentIndex(input: PersistDocumentIndexInput): Promise<void> {
    if (input.chunks.length === 0) {
      throw new Error('Cannot persist an empty document index');
    }
    if (input.chunks.some((chunk) => chunk.embedding.length !== input.embeddingDimension)) {
      throw new Error('Embedding dimension mismatch while persisting document index');
    }

    await this.ensureCollection();

    // 1. Validate lease and fetch document metadata from PostgreSQL
    const doc = await prisma.$transaction(async (tx) => {
      const lease = await tx.$queryRawUnsafe<Array<{ id: string }>>(
        `SELECT "id" FROM "knowledge_index_jobs"
         WHERE "id" = $1 AND "status" = 'RUNNING' AND "leaseToken" = $2
           AND "tenantId" = $3 AND "documentId" = $4
           AND "leaseExpiresAt" > NOW()
         FOR UPDATE`,
        input.jobId,
        input.leaseToken,
        input.tenantId,
        input.documentId
      );
      if (lease.length !== 1) {
        throw new ConflictError('Indexing lease expired before vector persistence');
      }

      const foundDoc = await tx.knowledgeDocument.findFirst({
        where: { id: input.documentId, tenantId: input.tenantId },
        select: { id: true, fileName: true, fileFormat: true, category: true },
      });
      if (!foundDoc) {
        throw new ConflictError('Document not found while persisting Qdrant index');
      }
      return foundDoc;
    });

    // 2. Remove stale points for this document (idempotent re-indexing)
    await this.deleteDocumentIndex(input.tenantId, input.documentId);

    // 3. Upsert points in batches with full chunk payload for single-hop RAG retrieval
    const points = input.chunks.map((chunk) => {
      const chunkId = `chunk-${crypto
        .createHash('sha256')
        .update(`${input.documentId}:${chunk.chunkIndex}`)
        .digest('hex')}`;
      const pointId = toDeterministicUuid(`${input.tenantId}:${input.documentId}:${chunk.chunkIndex}`);

      return {
        id: pointId,
        vector: chunk.embedding,
        payload: {
          chunkId,
          tenantId: input.tenantId,
          documentId: input.documentId,
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          tokenCount: chunk.tokenCount,
          charCount: chunk.charCount,
          heading: chunk.heading ?? null,
          pageNumber: chunk.pageNumber ?? null,
          fileName: doc.fileName,
          fileFormat: doc.fileFormat,
          category: doc.category,
          embeddingProvider: input.embeddingProvider,
          embeddingModel: input.embeddingModel,
          embeddingDimension: input.embeddingDimension,
          metadata: chunk.metadata ?? {},
        },
      };
    });

    for (let i = 0; i < points.length; i += UPSERT_BATCH_SIZE) {
      const batch = points.slice(i, i + UPSERT_BATCH_SIZE);
      await this.client.upsert(this.collectionName, {
        wait: true,
        points: batch,
      });
    }

    // 4. Sync text-only chunk rows for PostgreSQL Lexical Search & UI chunk viewer, and mark COMPLETED
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        'DELETE FROM "knowledge_chunks" WHERE "tenantId" = $1 AND "documentId" = $2',
        input.tenantId,
        input.documentId
      );

      for (const chunk of input.chunks) {
        const chunkId = `chunk-${crypto
          .createHash('sha256')
          .update(`${input.documentId}:${chunk.chunkIndex}`)
          .digest('hex')}`;
        const metadata = {
          ...chunk.metadata,
          embeddingProvider: input.embeddingProvider,
          embeddingModel: input.embeddingModel,
          embeddingDimension: input.embeddingDimension,
          vectorStore: 'qdrant',
        };

        await tx.$executeRawUnsafe(
          `INSERT INTO "knowledge_chunks"
            ("id", "tenantId", "documentId", "chunkIndex", "content", "tokenCount", "charCount",
             "heading", "pageNumber", "metadata", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, NOW(), NOW())`,
          chunkId,
          input.tenantId,
          input.documentId,
          chunk.chunkIndex,
          chunk.content,
          chunk.tokenCount,
          chunk.charCount,
          chunk.heading ?? null,
          chunk.pageNumber ?? null,
          JSON.stringify(metadata)
        );
      }

      const updated = await tx.knowledgeDocument.updateMany({
        where: { id: input.documentId, tenantId: input.tenantId },
        data: {
          status: 'INDEXED',
          stage: 'INDEXING_COMPLETE',
          errorMessage: null,
        },
      });
      if (updated.count !== 1) {
        throw new ConflictError('Document changed while its Qdrant index was being persisted');
      }

      await tx.knowledgeIndexJob.update({
        where: { id: input.jobId },
        data: {
          status: 'COMPLETED',
          leaseToken: null,
          leaseExpiresAt: null,
          lastError: null,
        },
      });
    });
  }

  public async deleteDocumentIndex(tenantId: string, documentId: string): Promise<void> {
    await this.ensureCollection();
    await this.client.delete(this.collectionName, {
      wait: true,
      filter: {
        must: [
          { key: 'tenantId', match: { value: tenantId } },
          { key: 'documentId', match: { value: documentId } },
        ],
      },
    });
    await prisma.$executeRawUnsafe(
      'DELETE FROM "knowledge_chunks" WHERE "tenantId" = $1 AND "documentId" = $2',
      tenantId,
      documentId
    ).catch(() => {});
  }

  public async search(input: VectorSearchInput): Promise<VectorSearchResult[]> {
    if (input.documentIds !== undefined && input.documentIds.length === 0) {
      // Explicitly empty document list matches zero documents — fail closed
      return [];
    }

    await this.ensureCollection();

    const mustFilters: Array<Record<string, unknown>> = [
      { key: 'tenantId', match: { value: input.tenantId } },
      { key: 'embeddingProvider', match: { value: input.embeddingProvider } },
      { key: 'embeddingModel', match: { value: input.embeddingModel } },
    ];

    if (input.category) {
      mustFilters.push({ key: 'category', match: { value: input.category } });
    }
    if (input.fileFormat) {
      mustFilters.push({ key: 'fileFormat', match: { value: input.fileFormat } });
    }
    if (input.documentIds && input.documentIds.length > 0) {
      mustFilters.push({ key: 'documentId', match: { any: input.documentIds } });
    }

    const res = await this.client.query(this.collectionName, {
      query: input.queryVector,
      limit: input.limit,
      score_threshold: input.minSimilarity,
      with_payload: true,
      with_vector: false,
      filter: { must: mustFilters as any },
    });

    const results = res.points || [];
    return results.map((hit) => {
      const p = (hit.payload || {}) as Record<string, unknown>;
      return {
        id: String(p.chunkId || hit.id),
        documentId: String(p.documentId || ''),
        chunkIndex: Number(p.chunkIndex ?? 0),
        content: String(p.content || ''),
        heading: (p.heading as string | null) ?? null,
        pageNumber: p.pageNumber !== undefined && p.pageNumber !== null ? Number(p.pageNumber) : null,
        metadata: (p.metadata as Record<string, unknown> | null) ?? null,
        tokenCount: Number(p.tokenCount ?? 0),
        fileName: String(p.fileName || 'Knowledge Document'),
        fileFormat: (p.fileFormat as DocumentFormat) || 'PDF',
        category: String(p.category || 'general'),
        similarity: Number(hit.score ?? 0),
      };
    });
  }
}
