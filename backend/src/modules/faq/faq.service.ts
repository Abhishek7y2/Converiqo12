import { FaqStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { createEmbeddingAdapter } from '../knowledge/embeddings/embedding.factory';
import { CachedFaqEntry, CachedFaqVector, faqMemoryCache } from './faq.cache';
import { queryEmbeddingLruCache } from './faq.embedding-cache';
import { faqMetrics } from './faq.metrics';
import { normalizeFaqText } from './faq.normalizer';
import { getL2CachedFaq, setL2CachedFaq } from './faq.outbox';
import { voiceProviderRouter } from '../voice/providers/adapters';

export interface CreateFaqInput {
  tenantId: string;
  agentId?: string | null;
  documentId?: string | null;
  question: string;
  answer: string;
  category?: string;
  language?: string;
  confidenceThreshold?: number;
  variants?: string[];
  status?: FaqStatus;
  createdById?: string | null;
}

export interface UpdateFaqInput {
  question?: string;
  answer?: string;
  category?: string;
  language?: string;
  confidenceThreshold?: number;
  agentId?: string | null;
  status?: FaqStatus;
  variants?: string[];
}

export interface FaqMatchResult {
  matched: boolean;
  source: 'L1_EXACT' | 'L2_REDIS' | 'RAM_SEMANTIC' | 'PGVECTOR_SEMANTIC' | 'NONE';
  score: number;
  latencyMs: number;
  faq?: CachedFaqEntry;
}

function toPgVectorLiteral(vec: number[]): string {
  return `[${vec.map((n) => (Number.isFinite(n) ? n : 0)).join(',')}]`;
}

function parsePgVectorLiteral(raw: string | null | undefined): number[] | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^\[|\]$/g, '');
  if (!trimmed) return null;
  return trimmed.split(',').map((v) => Number(v));
}

let faqSchemaEnsured = false;
let faqSchemaPromise: Promise<void> | null = null;

async function ensureFaqTablesExist(): Promise<void> {
  if (faqSchemaEnsured) return;
  if (typeof (prisma as any)?.$executeRawUnsafe !== 'function') {
    faqSchemaEnsured = true;
    return;
  }
  if (faqSchemaPromise) return faqSchemaPromise;

  faqSchemaPromise = (async () => {
    try {
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FaqStatus') THEN
            CREATE TYPE "FaqStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
          END IF;
        END $$;
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "faqs" (
          "id" TEXT NOT NULL,
          "tenantId" TEXT NOT NULL,
          "agentId" VARCHAR(64),
          "documentId" TEXT,
          "question" TEXT NOT NULL,
          "normalizedQuestion" TEXT NOT NULL,
          "answer" TEXT NOT NULL,
          "category" VARCHAR(100) NOT NULL DEFAULT 'General',
          "language" VARCHAR(20) NOT NULL DEFAULT 'en',
          "status" "FaqStatus" NOT NULL DEFAULT 'DRAFT',
          "confidenceThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0.85,
          "version" INTEGER NOT NULL DEFAULT 1,
          "hitCount" INTEGER NOT NULL DEFAULT 0,
          "createdById" VARCHAR(36),
          "approvedById" VARCHAR(36),
          "approvedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "faqs_pkey" PRIMARY KEY ("id")
        );
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "faq_variants" (
          "id" TEXT NOT NULL,
          "tenantId" TEXT NOT NULL,
          "faqId" TEXT NOT NULL,
          "variantQuestion" TEXT NOT NULL,
          "normalizedVariant" TEXT NOT NULL,
          "language" VARCHAR(20) NOT NULL DEFAULT 'en',
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "faq_variants_pkey" PRIMARY KEY ("id")
        );
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "faq_outbox" (
          "id" TEXT NOT NULL,
          "tenantId" TEXT NOT NULL,
          "faqId" TEXT NOT NULL,
          "eventType" VARCHAR(50) NOT NULL,
          "payload" JSONB,
          "processedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "faq_outbox_pkey" PRIMARY KEY ("id")
        );
      `);

      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "faqs" ADD COLUMN IF NOT EXISTS "embedding" vector(768);
        EXCEPTION WHEN OTHERS THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          ALTER TABLE "faq_variants" ADD COLUMN IF NOT EXISTS "embedding" vector(768);
        EXCEPTION WHEN OTHERS THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'faq_variants_faqId_fkey') THEN
            ALTER TABLE "faq_variants" ADD CONSTRAINT "faq_variants_faqId_fkey"
              FOREIGN KEY ("faqId") REFERENCES "faqs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
          END IF;
        EXCEPTION WHEN OTHERS THEN NULL;
        END $$;
      `);
      await prisma.$executeRawUnsafe(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'faqs_documentId_fkey') THEN
            ALTER TABLE "faqs" ADD CONSTRAINT "faqs_documentId_fkey"
              FOREIGN KEY ("documentId") REFERENCES "knowledge_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
          END IF;
        EXCEPTION WHEN OTHERS THEN NULL;
        END $$;
      `);

      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "faqs_tenantId_status_idx" ON "faqs"("tenantId", "status");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "faqs_tenantId_agentId_status_idx" ON "faqs"("tenantId", "agentId", "status");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "faqs_tenantId_normalizedQuestion_idx" ON "faqs"("tenantId", "normalizedQuestion");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "faqs_tenantId_documentId_idx" ON "faqs"("tenantId", "documentId");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "faq_variants_tenantId_faqId_idx" ON "faq_variants"("tenantId", "faqId");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "faq_variants_tenantId_normalizedVariant_idx" ON "faq_variants"("tenantId", "normalizedVariant");`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "faq_outbox_tenantId_processedAt_idx" ON "faq_outbox"("tenantId", "processedAt");`);

      faqSchemaEnsured = true;
    } catch (err) {
      console.warn('[FaqService] ensureFaqTablesExist failed (will retry on next call):', (err as Error)?.message || err);
    } finally {
      faqSchemaPromise = null;
    }
  })();

  return faqSchemaPromise;
}

export class FaqService {
  private embeddingAdapter = createEmbeddingAdapter();

  public async listFaqs(
    tenantId: string,
    filters?: {
      status?: FaqStatus;
      category?: string;
      language?: string;
      agentId?: string;
      documentId?: string;
      search?: string;
    }
  ) {
    await ensureFaqTablesExist();
    const where: Prisma.FaqWhereInput = { tenantId };
    if (filters?.status) where.status = filters.status;
    if (filters?.category) where.category = filters.category;
    if (filters?.language) where.language = filters.language;
    const andClauses: Prisma.FaqWhereInput[] = [];
    if (filters?.agentId) {
      let boundDocIds: string[] = [];
      try {
        const agent = await prisma.voiceAgent.findFirst({
          where: { id: filters.agentId, tenantId },
          select: { knowledgeDocsJson: true },
        });
        const parsedDocs = agent?.knowledgeDocsJson ? JSON.parse(agent.knowledgeDocsJson) : [];
        const refs: string[] = Array.isArray(parsedDocs) ? parsedDocs : [];
        if (refs.length > 0) {
          const docs = await prisma.knowledgeDocument.findMany({
            where: {
              tenantId,
              OR: [{ id: { in: refs } }, { fileName: { in: refs } }],
            },
            select: { id: true },
          });
          boundDocIds = docs.map((d) => d.id);
        }
      } catch {
        // Fallback to agentId-only filter if agent/doc lookup fails
      }

      if (boundDocIds.length > 0) {
        andClauses.push({
          OR: [{ agentId: filters.agentId }, { documentId: { in: boundDocIds } }],
        });
      } else {
        where.agentId = filters.agentId;
      }
    }
    if (filters?.documentId) where.documentId = filters.documentId;
    if (filters?.search) {
      andClauses.push({
        OR: [
          { question: { contains: filters.search, mode: 'insensitive' } },
          { answer: { contains: filters.search, mode: 'insensitive' } },
        ],
      });
    }
    if (andClauses.length > 0) {
      where.AND = andClauses;
    }

    return prisma.faq.findMany({
      where,
      include: { variants: true },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  public async createFaq(input: CreateFaqInput) {
    await ensureFaqTablesExist();
    const normalizedQuestion = normalizeFaqText(input.question);
    const status = input.status ?? FaqStatus.DRAFT;

    const faq = await prisma.faq.create({
      data: {
        tenantId: input.tenantId,
        agentId: input.agentId ?? null,
        documentId: input.documentId ?? null,
        question: input.question.trim(),
        normalizedQuestion,
        answer: input.answer.trim(),
        category: input.category?.trim() || 'General',
        language: input.language?.trim() || 'en',
        confidenceThreshold: input.confidenceThreshold ?? 0.85,
        status,
        createdById: input.createdById ?? null,
        variants: input.variants?.length
          ? {
              create: input.variants
                .map((v) => v.trim())
                .filter(Boolean)
                .map((variantQuestion) => ({
                  tenantId: input.tenantId,
                  variantQuestion,
                  normalizedVariant: normalizeFaqText(variantQuestion),
                  language: input.language?.trim() || 'en',
                })),
            }
          : undefined,
      },
      include: { variants: true },
    });

    if (status === FaqStatus.PUBLISHED) {
      await this.embedFaqAndVariants(faq.id);
      await this.emitFaqUpdated(input.tenantId, faq.id, 'FAQ_UPDATED');
      this.prewarmFaqUlawAudio(faq.id, faq.version, faq.answer, faq.language);
    }

    return faq;
  }

  public async updateFaq(tenantId: string, faqId: string, input: UpdateFaqInput) {
    await ensureFaqTablesExist();
    const existing = await prisma.faq.findFirst({
      where: { id: faqId, tenantId },
      include: { variants: true },
    });
    if (!existing) return null;

    const updated = await prisma.faq.update({
      where: { id: faqId },
      data: {
        question: input.question !== undefined ? input.question.trim() : undefined,
        normalizedQuestion:
          input.question !== undefined ? normalizeFaqText(input.question) : undefined,
        answer: input.answer !== undefined ? input.answer.trim() : undefined,
        category: input.category !== undefined ? input.category.trim() : undefined,
        language: input.language !== undefined ? input.language.trim() : undefined,
        confidenceThreshold: input.confidenceThreshold,
        agentId: input.agentId,
        status: input.status,
        version: { increment: 1 },
      },
      include: { variants: true },
    });

    if (input.variants) {
      await prisma.faqVariant.deleteMany({ where: { faqId, tenantId } });
      if (input.variants.length > 0) {
        await prisma.faqVariant.createMany({
          data: input.variants
            .map((v) => v.trim())
            .filter(Boolean)
            .map((variantQuestion) => ({
              tenantId,
              faqId,
              variantQuestion,
              normalizedVariant: normalizeFaqText(variantQuestion),
              language: updated.language,
            })),
        });
      }
    }

    if (updated.status === FaqStatus.PUBLISHED) {
      await this.embedFaqAndVariants(faqId);
    }
    await this.emitFaqUpdated(tenantId, faqId, 'FAQ_UPDATED');

    return prisma.faq.findUnique({ where: { id: faqId }, include: { variants: true } });
  }

  public async approveFaq(tenantId: string, faqId: string, approvedById?: string | null) {
    await ensureFaqTablesExist();
    const existing = await prisma.faq.findFirst({ where: { id: faqId, tenantId } });
    if (!existing) return null;

    const updated = await prisma.faq.update({
      where: { id: faqId },
      data: {
        status: FaqStatus.PUBLISHED,
        approvedById: approvedById ?? null,
        approvedAt: new Date(),
        version: { increment: 1 },
      },
      include: { variants: true },
    });

    await this.embedFaqAndVariants(faqId);
    await this.emitFaqUpdated(tenantId, faqId, 'FAQ_UPDATED');
    this.prewarmFaqUlawAudio(updated.id, updated.version, updated.answer, updated.language);
    return updated;
  }

  public async deleteFaq(tenantId: string, faqId: string) {
    await ensureFaqTablesExist();
    const existing = await prisma.faq.findFirst({ where: { id: faqId, tenantId } });
    if (!existing) return false;

    await prisma.faq.delete({ where: { id: faqId } });
    await this.emitFaqUpdated(tenantId, faqId, 'FAQ_DELETED');
    return true;
  }

  public async bulkImportFaqs(
    tenantId: string,
    items: Array<Omit<CreateFaqInput, 'tenantId'>>,
    createdById?: string | null
  ) {
    const results = [];
    for (const item of items) {
      if (!item.question?.trim() || !item.answer?.trim()) continue;
      const created = await this.createFaq({
        ...item,
        tenantId,
        createdById,
      });
      results.push(created);
    }
    return { importedCount: results.length, faqs: results };
  }

  private async embedFaqAndVariants(faqId: string): Promise<void> {
    try {
      const faq = await prisma.faq.findUnique({
        where: { id: faqId },
        include: { variants: true },
      });
      if (!faq) return;

      const texts = [faq.question, ...faq.variants.map((v) => v.variantQuestion)];
      const embeddings = await this.embeddingAdapter.generateBatchEmbeddings(texts, {
        inputType: 'document',
      });

      if (embeddings[0]?.length) {
        const vecLiteral = toPgVectorLiteral(embeddings[0]);
        await prisma.$executeRawUnsafe(
          `UPDATE "faqs" SET "embedding" = $1::vector WHERE "id" = $2`,
          vecLiteral,
          faq.id
        );
      }

      for (let i = 0; i < faq.variants.length; i++) {
        const emb = embeddings[i + 1];
        if (emb?.length) {
          const vecLiteral = toPgVectorLiteral(emb);
          await prisma.$executeRawUnsafe(
            `UPDATE "faq_variants" SET "embedding" = $1::vector WHERE "id" = $2`,
            vecLiteral,
            faq.variants[i].id
          );
        }
      }
    } catch (err: any) {
      console.warn('Failed to embed FAQ/variants (non-fatal)', {
        faqId,
        error: err?.message,
      });
    }
  }

  private async emitFaqUpdated(
    tenantId: string,
    faqId: string,
    eventType: 'FAQ_UPDATED' | 'FAQ_DELETED'
  ): Promise<void> {
    try {
      await prisma.faqOutbox.create({
        data: { tenantId, faqId, eventType, payload: { timestamp: Date.now() } },
      });
    } catch (err: any) {
      console.warn('Failed to write faq_outbox', { faqId, error: err?.message });
    }
    faqMemoryCache.invalidateTenant(tenantId);
  }

  public async warmTenantCache(tenantId: string): Promise<void> {
    await ensureFaqTablesExist();
    const rows = await prisma.$queryRawUnsafe<
      Array<{
        id: string;
        tenantId: string;
        agentId: string | null;
        question: string;
        normalizedQuestion: string;
        answer: string;
        category: string;
        language: string;
        confidenceThreshold: number;
        version: number;
        embeddingText: string | null;
      }>
    >(
      `SELECT "id", "tenantId", "agentId", "question", "normalizedQuestion", "answer", "category", "language", "confidenceThreshold", "version", "embedding"::text AS "embeddingText"
       FROM "faqs"
       WHERE "tenantId" = $1 AND "status" = 'PUBLISHED'`,
      tenantId
    );

    const variantRows = await prisma.$queryRawUnsafe<
      Array<{
        faqId: string;
        normalizedVariant: string;
        embeddingText: string | null;
      }>
    >(
      `SELECT "faqId", "normalizedVariant", "embedding"::text AS "embeddingText"
       FROM "faq_variants"
       WHERE "tenantId" = $1`,
      tenantId
    );

    const exactEntries: Array<{ normalizedKey: string; entry: CachedFaqEntry }> = [];
    const vectors: CachedFaqVector[] = [];
    const entryById = new Map<string, CachedFaqEntry>();

    for (const r of rows) {
      const entry: CachedFaqEntry = {
        faqId: r.id,
        tenantId: r.tenantId,
        agentId: r.agentId,
        question: r.question,
        answer: r.answer,
        category: r.category,
        language: r.language,
        confidenceThreshold: r.confidenceThreshold ?? 0.85,
        version: r.version,
      };
      entryById.set(r.id, entry);

      const prefix = r.agentId ? `${r.agentId}::` : '*:';
      exactEntries.push({ normalizedKey: `${prefix}${r.normalizedQuestion}`, entry });

      const parsed = parsePgVectorLiteral(r.embeddingText);
      if (parsed?.length) {
        vectors.push({
          faqId: r.id,
          tenantId: r.tenantId,
          agentId: r.agentId,
          embedding: new Float32Array(parsed),
          entry,
        });
      }
    }

    for (const v of variantRows) {
      const entry = entryById.get(v.faqId);
      if (!entry) continue;
      const prefix = entry.agentId ? `${entry.agentId}::` : '*:';
      exactEntries.push({ normalizedKey: `${prefix}${v.normalizedVariant}`, entry });

      const parsed = parsePgVectorLiteral(v.embeddingText);
      if (parsed?.length) {
        vectors.push({
          faqId: entry.faqId,
          tenantId: entry.tenantId,
          agentId: entry.agentId,
          embedding: new Float32Array(parsed),
          entry,
        });
      }
    }

    faqMemoryCache.setTenantData(tenantId, exactEntries, vectors);
  }

  /**
   * Primary runtime FAQ lookup:
   * 1. L1 RAM Exact Match (< 0.1 ms)
   * 2. In-RAM Semantic Vector Match (~1 ms + embedding)
   */
  public async matchFaq(
    tenantId: string,
    query: string,
    agentId?: string | null
  ): Promise<FaqMatchResult> {
    const start = performance.now();
    faqMetrics.inc('faq_requests_total');

    const normalized = normalizeFaqText(query);
    if (!normalized) {
      faqMetrics.inc('faq_fallback_total');
      return { matched: false, source: 'NONE', score: 0, latencyMs: performance.now() - start };
    }

    if (!faqMemoryCache.isTenantLoaded(tenantId)) {
      await this.warmTenantCache(tenantId);
    }

    // 1. Exact L1 RAM lookup (< 0.1 ms)
    const exact = faqMemoryCache.lookupExact(tenantId, normalized, agentId);
    if (exact) {
      this.incrementHitCount(exact.faqId);
      faqMetrics.inc('faq_exact_hits_total');
      faqMetrics.inc('faq_cache_hits_total');
      faqMetrics.observeSeconds('faq_retrieval_duration_seconds', (performance.now() - start) / 1000);
      return {
        matched: true,
        source: 'L1_EXACT',
        score: 1.0,
        latencyMs: Number((performance.now() - start).toFixed(2)),
        faq: exact,
      };
    }

    // 2. L2 Redis lookup (graceful fallback if Redis is down)
    try {
      const l2Hit = await getL2CachedFaq<CachedFaqEntry>(tenantId, normalized, agentId);
      if (l2Hit) {
        this.incrementHitCount(l2Hit.faqId);
        faqMetrics.inc('faq_exact_hits_total');
        faqMetrics.inc('faq_cache_hits_total');
        faqMetrics.observeSeconds('faq_retrieval_duration_seconds', (performance.now() - start) / 1000);
        return {
          matched: true,
          source: 'L2_REDIS',
          score: 1.0,
          latencyMs: Number((performance.now() - start).toFixed(2)),
          faq: l2Hit,
        };
      }
    } catch {
      // Redis unavailable -> fall through seamlessly
    }

    // 3. QueryEmbeddingLruCache + Semantic RAM vector lookup
    try {
      const tEmb = performance.now();
      const { embedding: queryEmbedding, cacheHit } = await queryEmbeddingLruCache.getOrCompute(
        'gemini-embedding-001',
        normalized,
        () => this.embeddingAdapter.generateEmbedding(query, { inputType: 'query' })
      );
      if (!cacheHit) {
        faqMetrics.observeSeconds('faq_embedding_duration_seconds', (performance.now() - tEmb) / 1000);
      }

      const semantic = faqMemoryCache.lookupSemantic(tenantId, queryEmbedding, agentId);
      if (semantic) {
        this.incrementHitCount(semantic.entry.faqId);
        faqMetrics.inc('faq_semantic_hits_total');
        faqMetrics.observeSeconds('faq_retrieval_duration_seconds', (performance.now() - start) / 1000);
        setL2CachedFaq(tenantId, normalized, semantic.entry, agentId, 300).catch(() => {});
        return {
          matched: true,
          source: 'RAM_SEMANTIC',
          score: Number(semantic.score.toFixed(4)),
          latencyMs: Number((performance.now() - start).toFixed(2)),
          faq: semantic.entry,
        };
      }
    } catch (err: any) {
      console.warn('FAQ semantic lookup failed, falling back to RAG', {
        tenantId,
        error: err?.message,
      });
    }

    faqMetrics.inc('faq_fallback_total');
    faqMetrics.recordMissedQuery(query);
    faqMetrics.observeSeconds('faq_retrieval_duration_seconds', (performance.now() - start) / 1000);
    return {
      matched: false,
      source: 'NONE',
      score: 0,
      latencyMs: Number((performance.now() - start).toFixed(2)),
    };
  }

  public async getFaqEvidence(tenantId: string, faqId: string) {
    await ensureFaqTablesExist();
    const faq = await prisma.faq.findFirst({
      where: { id: faqId, tenantId },
      include: {
        variants: true,
        document: {
          select: { id: true, fileName: true, fileFormat: true, pageCount: true, updatedAt: true },
        },
      },
    });
    if (!faq) return null;

    const chunks = faq.documentId
      ? await prisma.knowledgeChunk.findMany({
          where: { tenantId, documentId: faq.documentId },
          orderBy: { chunkIndex: 'asc' },
          take: 5,
          select: { id: true, chunkIndex: true, heading: true, pageNumber: true, content: true },
        })
      : [];

    return {
      faq: {
        id: faq.id,
        question: faq.question,
        answer: faq.answer,
        status: faq.status,
        version: faq.version,
        hitCount: faq.hitCount,
        createdAt: faq.createdAt,
        updatedAt: faq.updatedAt,
        approvedAt: faq.approvedAt,
        approvedById: faq.approvedById,
      },
      document: faq.document,
      chunks,
    };
  }

  private incrementHitCount(faqId: string): void {
    prisma.faq
      .update({ where: { id: faqId }, data: { hitCount: { increment: 1 } } })
      .catch(() => {});
  }

  private prewarmFaqUlawAudio(
    faqId: string,
    version: number,
    answer: string,
    language?: string
  ): void {
    const langCode = language === 'en' ? 'en-IN' : 'hi-IN';
    voiceProviderRouter
      .synthesizeMulaw8kWithFallback(answer, { languageCode: langCode, speaker: 'priya' })
      .then((res: { audio?: Buffer }) => {
        if (res?.audio && res.audio.length > 0) {
          faqMemoryCache.setAudio(faqId, version, 'ulaw_8000', res.audio);
        }
      })
      .catch(() => {});
  }
}

export const faqService = new FaqService();
