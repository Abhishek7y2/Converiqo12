import crypto from 'crypto';
import { prisma } from '../../../config/database';
import { ConflictError } from '../../../utils/errors';
import { VectorSearchInput, VectorSearchResult, VectorStoreAdapter } from './vector-store.types';
import { memoryVectorCache } from './memory-vector-cache';

const VECTOR_DIMENSION = 768; // Must match migration 0008's vector(768) column.

function toVectorLiteral(vector: number[]): string {
  if (vector.length !== VECTOR_DIMENSION || vector.some((value) => !Number.isFinite(value))) {
    throw new Error(`Embedding must contain exactly ${VECTOR_DIMENSION} finite values`);
  }
  return `[${vector.join(',')}]`;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export class PgVectorStore implements VectorStoreAdapter {
  private hasVectorColumnCache: boolean | null = null;

  private hasVectorColumnCheckedAt = 0;

  private async hasVectorColumn(): Promise<boolean> {
    if (this.hasVectorColumnCache === true) return true;
    if (
      this.hasVectorColumnCache === false &&
      Date.now() - this.hasVectorColumnCheckedAt < 30_000
    ) {
      return false;
    }
    try {
      const rows = await prisma.$queryRawUnsafe<Array<{ exists: boolean }>>(
        `SELECT EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'knowledge_chunks' AND column_name = 'embedding'
         ) AS "exists"`
      );
      this.hasVectorColumnCache = Boolean(rows?.[0]?.exists);
      this.hasVectorColumnCheckedAt = Date.now();
    } catch {
      this.hasVectorColumnCache = false;
      this.hasVectorColumnCheckedAt = Date.now();
    }
    return this.hasVectorColumnCache;
  }

  public async persistDocumentIndex(input: Parameters<VectorStoreAdapter['persistDocumentIndex']>[0]): Promise<void> {
    if (input.chunks.length === 0) throw new Error('Cannot persist an empty document index');
    if (input.chunks.some((chunk) => chunk.embedding.length !== input.embeddingDimension)) {
      throw new Error('Embedding dimension mismatch while persisting document index');
    }

    const usePgVector = await this.hasVectorColumn();

    await prisma.$transaction(async (tx) => {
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
          ...(usePgVector ? {} : { embedding: chunk.embedding }),
        };

        if (usePgVector) {
          await tx.$executeRawUnsafe(
            `INSERT INTO "knowledge_chunks"
              ("id", "tenantId", "documentId", "chunkIndex", "content", "tokenCount", "charCount",
               "heading", "pageNumber", "metadata", "embedding", "createdAt", "updatedAt")
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::vector, NOW(), NOW())`,
            chunkId,
            input.tenantId,
            input.documentId,
            chunk.chunkIndex,
            chunk.content,
            chunk.tokenCount,
            chunk.charCount,
            chunk.heading ?? null,
            chunk.pageNumber ?? null,
            JSON.stringify(metadata),
            toVectorLiteral(chunk.embedding)
          );
        } else {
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
      }

      const persistedRows = await tx.$queryRawUnsafe<Array<{ count: number | bigint }>>(
        usePgVector
          ? `SELECT COUNT(*)::int AS "count" FROM "knowledge_chunks"
             WHERE "tenantId" = $1 AND "documentId" = $2 AND "embedding" IS NOT NULL`
          : `SELECT COUNT(*)::int AS "count" FROM "knowledge_chunks"
             WHERE "tenantId" = $1 AND "documentId" = $2`,
        input.tenantId,
        input.documentId
      );
      if (Number(persistedRows[0]?.count) !== input.chunks.length) {
        throw new ConflictError('Persisted vector count did not match the generated chunk count');
      }

      if (usePgVector) {
        const retrievable = await tx.$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT "id" FROM "knowledge_chunks"
           WHERE "tenantId" = $2 AND "documentId" = $3 AND "embedding" IS NOT NULL
           ORDER BY "embedding" <=> $1::vector ASC
           LIMIT 1`,
          toVectorLiteral(input.chunks[0].embedding),
          input.tenantId,
          input.documentId
        );
        if (retrievable.length === 0) {
          throw new ConflictError('Persisted vectors were not retrievable from pgvector');
        }
      }

      const updated = await tx.knowledgeDocument.updateMany({
        where: { id: input.documentId, tenantId: input.tenantId },
        data: {
          status: 'INDEXED',
          stage: 'INDEXING_COMPLETE',
          errorMessage: null,
        },
      });
      if (updated.count !== 1) throw new ConflictError('Document changed while its index was being persisted');

      await tx.knowledgeIndexJob.update({
        where: { id: input.jobId },
        data: {
          status: 'COMPLETED',
          leaseToken: null,
          leaseExpiresAt: null,
          lastError: null,
        },
      });
    }, { timeout: 120_000, maxWait: 15_000 });
  }

  public async search(input: VectorSearchInput): Promise<VectorSearchResult[]> {
    const cachedResults = await memoryVectorCache.search(input);
    if (cachedResults !== null) {
      return cachedResults;
    }

    const usePgVector = await this.hasVectorColumn();
    if (!usePgVector) {
      const params: unknown[] = [
        input.tenantId,
        input.embeddingProvider,
        input.embeddingModel,
      ];
      const filters: string[] = [];

      if (input.category) {
        params.push(input.category);
        filters.push(`AND d."category" = $${params.length}`);
      }
      if (input.fileFormat) {
        params.push(input.fileFormat);
        filters.push(`AND d."fileFormat" = $${params.length}::"DocumentFormat"`);
      }
      if (input.documentIds !== undefined) {
        if (input.documentIds.length === 0) return [];
        params.push(input.documentIds);
        filters.push(`AND d."id" = ANY($${params.length}::text[])`);
      }

      const sql = `
        SELECT c."id", c."documentId", c."chunkIndex", c."content", c."heading", c."pageNumber",
               c."metadata", c."tokenCount", d."fileName", d."fileFormat", d."category"
        FROM "knowledge_chunks" c
        JOIN "knowledge_documents" d
          ON d."id" = c."documentId" AND d."tenantId" = c."tenantId"
        WHERE c."tenantId" = $1
          AND d."tenantId" = $1
          AND d."status" = 'INDEXED'
          AND c."metadata"->>'embeddingProvider' = $2
          AND c."metadata"->>'embeddingModel' = $3
          ${filters.join('\n          ')}
        ORDER BY c."createdAt" DESC
        LIMIT 500`;

      const rows = await prisma.$queryRawUnsafe<Array<Omit<VectorSearchResult, 'similarity'> & { metadata: any }>>(sql, ...params);
      const scored: VectorSearchResult[] = [];
      for (const row of rows) {
        const storedVec = Array.isArray(row.metadata?.embedding) ? (row.metadata.embedding as number[]) : null;
        if (!storedVec || storedVec.length !== input.queryVector.length) continue;
        const similarity = cosineSimilarity(input.queryVector, storedVec);
        if (input.minSimilarity !== undefined && similarity < input.minSimilarity) continue;
        const { embedding: _omit, ...cleanMeta } = row.metadata || {};
        scored.push({
          ...row,
          metadata: cleanMeta,
          similarity,
        });
      }
      scored.sort((a, b) => b.similarity - a.similarity);
      return scored.slice(0, input.limit);
    }

    const vectorLiteral = toVectorLiteral(input.queryVector);
    const params: unknown[] = [
      vectorLiteral,
      input.tenantId,
      input.limit,
      input.embeddingProvider,
      input.embeddingModel,
    ];
    const filters: string[] = [];

    if (input.minSimilarity !== undefined) {
      params.push(input.minSimilarity);
      filters.push(`AND (1 - (c."embedding" <=> $1::vector)) >= $${params.length}`);
    }

    if (input.category) {
      params.push(input.category);
      filters.push(`AND d."category" = $${params.length}`);
    }
    if (input.fileFormat) {
      params.push(input.fileFormat);
      filters.push(`AND d."fileFormat" = $${params.length}::"DocumentFormat"`);
    }
    if (input.documentIds !== undefined) {
      if (input.documentIds.length === 0) {
        // Explicitly empty document list matches zero documents - fail closed
        return [];
      }
      params.push(input.documentIds);
      filters.push(`AND d."id" = ANY($${params.length}::text[])`);
    }

    const sql = `
      SELECT c."id", c."documentId", c."chunkIndex", c."content", c."heading", c."pageNumber",
             c."metadata", c."tokenCount", d."fileName", d."fileFormat", d."category",
             (1 - (c."embedding" <=> $1::vector)) AS "similarity"
      FROM "knowledge_chunks" c
      JOIN "knowledge_documents" d
        ON d."id" = c."documentId" AND d."tenantId" = c."tenantId"
      WHERE c."tenantId" = $2
        AND d."tenantId" = $2
        AND d."status" = 'INDEXED'
        AND c."embedding" IS NOT NULL
        AND c."metadata"->>'embeddingProvider' = $4
        AND c."metadata"->>'embeddingModel' = $5
        ${filters.join('\n        ')}
      ORDER BY c."embedding" <=> $1::vector ASC
      LIMIT $3`;

    const rows = await prisma.$queryRawUnsafe<VectorSearchResult[]>(sql, ...params);
    return rows.map((row) => ({ ...row, similarity: Number(row.similarity) }));
  }
}

export const vectorStore: VectorStoreAdapter = new PgVectorStore();

export type { VectorSearchInput, VectorSearchResult, VectorStoreAdapter } from './vector-store.types';
