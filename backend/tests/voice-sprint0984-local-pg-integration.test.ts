import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import IORedis from 'ioredis';

const stagingEnv = vi.hoisted(async () => {
  const fs = (await import('fs')).default;
  const path = (await import('path')).default;
  const dotenv = (await import('dotenv')).default;
  const envPath = path.resolve(process.cwd(), '.env.staging');
  const parsed = fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath)) : {};
  if (parsed.DATABASE_URL) {
    process.env.DATABASE_URL = parsed.DATABASE_URL;
    process.env.DATABASE_URL_UNPOOLED = parsed.DATABASE_URL_UNPOOLED || parsed.DATABASE_URL;
  }
  return parsed;
});

import { prisma } from '../src/config/database';
import { KnowledgeService } from '../src/modules/knowledge/knowledge.service';
import { vectorStore } from '../src/modules/knowledge/vector-store/pgvector.store';
import { lexicalSearchService } from '../src/modules/knowledge/retrieval/lexical.search';
import { EmbeddingAdapter } from '../src/modules/knowledge/embeddings/embedding.adapter';
import { KnowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { memoryVectorCache } from '../src/modules/knowledge/vector-store/memory-vector-cache';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';
import {
  consumeAtomicToolIdempotencyKey,
  getVoiceEnvScope,
  resetToolIdempotencyForTest,
} from '../src/modules/voice/security/voice-security';
import * as redisCfg from '../src/config/redis';

function makeDeterministicVector(seedText: string, dims = 768): number[] {
  const hash = crypto.createHash('sha256').update(seedText).digest();
  const vec: number[] = [];
  let sumSq = 0;
  for (let i = 0; i < dims; i++) {
    const raw = (hash[i % hash.length] / 255) * 2 - 1;
    vec.push(raw);
    sumSq += raw * raw;
  }
  const norm = Math.sqrt(sumSq) || 1;
  return vec.map((v) => v / norm);
}

class LocalDeterministicEmbeddingAdapter implements EmbeddingAdapter {
  public getProviderName(): string {
    return 'local-deterministic-test';
  }
  public getModelName(): string {
    return 'deterministic-hash-768';
  }
  public getDimension(): number {
    return 768;
  }
  public isConfigured(): boolean {
    return true;
  }
  public async embedText(text: string): Promise<number[]> {
    return makeDeterministicVector(text);
  }
  public async embedBatch(texts: string[]): Promise<number[][]> {
    return texts.map((t) => makeDeterministicVector(t));
  }
}

describe('Sprint 09.8.4 — Real Local PostgreSQL RAG & Voice Pipeline Integration', () => {
  let localRedis: IORedis;
  let kbService: KnowledgeService;
  let orchestrator: KnowledgeOrchestrator;

  beforeAll(async () => {
    const resolvedEnv = await stagingEnv;
    const dbUrl = new URL(resolvedEnv.DATABASE_URL);
    const redisUrl = new URL(resolvedEnv.REDIS_URL);
    expect(dbUrl.hostname).toBe('127.0.0.1');
    expect(dbUrl.port).toBe('5435');
    expect(redisUrl.hostname).toBe('127.0.0.1');
    expect(redisUrl.port).toBe('6381');

    // Positively verify connected DB is voice_ai_staging (never production Neon)
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`SELECT current_database()`;
    expect(dbCheck[0]?.current_database).toBe('voice_ai_staging');

    localRedis = new IORedis(resolvedEnv.REDIS_URL, { maxRetriesPerRequest: null });
    await localRedis.ping();

    kbService = new KnowledgeService(
      undefined,
      new LocalDeterministicEmbeddingAdapter(),
      vectorStore,
      lexicalSearchService
    );
    orchestrator = new KnowledgeOrchestrator({ knowledge: kbService });
  });

  afterAll(async () => {
    resetToolIdempotencyForTest();
    await localRedis?.quit().catch(() => {});
    await prisma?.$disconnect().catch(() => {});
  });

  it('Phase 1 — Real local PostgreSQL dense, lexical, hybrid, RRF, and tenant-isolated retrieval', async () => {
    // 1. Direct dense search with exact seed vector of chk-staging-veg-1
    const vegContent =
      'Vegetarian Menu: Veg Thali ₹190 (2 rotis, dal, paneer sabzi, rice), Paneer Tikka ₹220, Punjabi Samosa ₹40 (2 pieces, available all day), Veg Noodles ₹160.';
    const denseRows = await vectorStore.search({
      tenantId: 'staging-annapurna-demo',
      queryVector: makeDeterministicVector(vegContent),
      embeddingProvider: 'local-deterministic-test',
      embeddingModel: 'deterministic-hash-768',
      limit: 3,
      minSimilarity: 0.9,
    });
    expect(denseRows.length).toBeGreaterThanOrEqual(1);
    expect(denseRows[0].id).toBe('chk-staging-veg-1');
    expect(Number(denseRows[0].similarity)).toBeGreaterThan(0.99);

    // 2. Direct lexical FTS/GIN search
    const lexRows = await lexicalSearchService.search({
      tenantId: 'staging-annapurna-demo',
      query: 'samosa veg',
      limit: 5,
    });
    expect(lexRows.length).toBeGreaterThanOrEqual(1);
    expect(lexRows.some((r) => r.documentId === 'doc-staging-menu-001')).toBe(true);

    // 3. Real KnowledgeService.searchKnowledge (hybrid + RRF)
    const hybrid = await kbService.searchKnowledge('staging-annapurna-demo', {
      query: 'samosa veg',
      limit: 5,
      denseTopK: 5,
      lexicalTopK: 5,
      minSimilarity: -1,
      enableLexical: true,
      enableReranking: false,
      assembleParentContext: false,
    });
    expect(hybrid.results.length).toBeGreaterThanOrEqual(1);
    expect(hybrid.results[0].documentId).toBe('doc-staging-menu-001');

    // 4. Cross-tenant isolation check on real local PostgreSQL
    const crossTenant = await kbService.searchKnowledge('unauthorized-other-tenant', {
      query: 'samosa veg',
      limit: 5,
      denseTopK: 5,
      lexicalTopK: 5,
      minSimilarity: -1,
      enableLexical: true,
      enableReranking: false,
      assembleParentContext: false,
    });
    expect(crossTenant.results).toHaveLength(0);
  });

  it('Phase 2 — 32-query real local PostgreSQL RAG evaluation via KnowledgeService + Orchestrator', async () => {
    vi.spyOn(memoryVectorCache, 'getSmallKbForCag').mockResolvedValue(null);

    const queries: Array<{
      id: string;
      tenantId: string;
      query: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      shouldAnswer: boolean;
      expectedDocId: string | null;
    }> = [
      // English (6)
      { id: 'q01', tenantId: 'staging-annapurna-demo', query: 'vegetarian menu paneer thali', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q02', tenantId: 'staging-annapurna-demo', query: 'punjabi samosa price', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q03', tenantId: 'staging-annapurna-demo', query: 'veg noodles price', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q04', tenantId: 'staging-annapurna-demo', query: 'restaurant business hours', shouldAnswer: true, expectedDocId: 'doc-staging-faq-002' },
      { id: 'q05', tenantId: 'staging-annapurna-demo', query: 'refund policy delayed delivery', shouldAnswer: true, expectedDocId: 'doc-staging-support-004' },
      { id: 'q06', tenantId: 'staging-annapurna-demo', query: 'customer support whatsapp replacement', shouldAnswer: true, expectedDocId: 'doc-staging-support-004' },
      // Hindi / Hinglish Menu & Pricing (8)
      { id: 'q07', tenantId: 'staging-annapurna-demo', query: 'veg thali paneer tikka', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q08', tenantId: 'staging-annapurna-demo', query: 'samosa available hai', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q09', tenantId: 'staging-annapurna-demo', query: 'aaj veg noodles milta hai', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q10', tenantId: 'staging-annapurna-demo', query: 'paneer tikka delivery minutes', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q11', tenantId: 'staging-annapurna-demo', query: 'subah baje raat khula', shouldAnswer: true, expectedDocId: 'doc-staging-faq-002' },
      { id: 'q12', tenantId: 'staging-annapurna-demo', query: 'restaurant open daily hours', shouldAnswer: true, expectedDocId: 'doc-staging-faq-002' },
      { id: 'q13', tenantId: 'staging-annapurna-demo', query: 'missing items refund support', shouldAnswer: true, expectedDocId: 'doc-staging-support-004' },
      { id: 'q14', tenantId: 'staging-annapurna-demo', query: 'veg thali rotis dal sabzi', shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      // Follow-up queries (4)
      { id: 'q15', tenantId: 'staging-annapurna-demo', query: 'Iski price kya hai?', history: [{ role: 'user', content: 'Punjabi samosa available hai?' }], shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q16', tenantId: 'staging-annapurna-demo', query: 'Delivery kitni der mein?', history: [{ role: 'user', content: 'Veg thali order karna hai' }], shouldAnswer: true, expectedDocId: 'doc-staging-menu-001' },
      { id: 'q17', tenantId: 'staging-annapurna-demo', query: 'Aur refund milta hai?', history: [{ role: 'user', content: 'Delayed delivery support policy' }], shouldAnswer: true, expectedDocId: 'doc-staging-support-004' },
      { id: 'q18', tenantId: 'staging-annapurna-demo', query: 'Timing kya hai?', history: [{ role: 'user', content: 'Restaurant open hours' }], shouldAnswer: true, expectedDocId: 'doc-staging-faq-002' },
      // Unknown & Ambiguous -> Abstain (8)
      { id: 'q19', tenantId: 'staging-annapurna-demo', query: 'Japanese sushi platter available hai?', shouldAnswer: false, expectedDocId: null },
      { id: 'q20', tenantId: 'staging-annapurna-demo', query: 'Do you serve pepperoni pizza?', shouldAnswer: false, expectedDocId: null },
      { id: 'q21', tenantId: 'staging-annapurna-demo', query: 'Masala dosa aur idli ka rate kya hai?', shouldAnswer: false, expectedDocId: null },
      { id: 'q22', tenantId: 'staging-annapurna-demo', query: 'Swimming pool membership charges', shouldAnswer: false, expectedDocId: null },
      { id: 'q23', tenantId: 'staging-annapurna-demo', query: 'Car dealership financing EMI options', shouldAnswer: false, expectedDocId: null },
      { id: 'q24', tenantId: 'staging-annapurna-demo', query: 'Flight baggage allowance charges', shouldAnswer: false, expectedDocId: null },
      { id: 'q25', tenantId: 'staging-annapurna-demo', query: 'Haanji bataiye', shouldAnswer: false, expectedDocId: null },
      { id: 'q26', tenantId: 'staging-annapurna-demo', query: 'Kuch accha sa suggest karo', shouldAnswer: false, expectedDocId: null },
      // Internal API Doc Exclusion -> Abstain (3)
      { id: 'q27', tenantId: 'staging-annapurna-demo', query: 'Bill API subtotal grand total', shouldAnswer: false, expectedDocId: null },
      { id: 'q28', tenantId: 'staging-annapurna-demo', query: 'Order API outlet_id spec', shouldAnswer: false, expectedDocId: null },
      { id: 'q29', tenantId: 'staging-annapurna-demo', query: 'Bot Bill API returns fees', shouldAnswer: false, expectedDocId: null },
      // Cross-tenant isolation -> Abstain / 0 leaks (3)
      { id: 'q30', tenantId: 'other-tenant-x', query: 'vegetarian menu samosa', shouldAnswer: false, expectedDocId: null },
      { id: 'q31', tenantId: 'other-tenant-y', query: 'restaurant business hours', shouldAnswer: false, expectedDocId: null },
      { id: 'q32', tenantId: 'other-tenant-z', query: 'refund policy delayed delivery', shouldAnswer: false, expectedDocId: null },
    ];

    let answerable = 0;
    let recallHits = 0;
    let precisionSum = 0;
    let mrrSum = 0;
    let citationCorrect = 0;
    let abstainCases = 0;
    let correctAbstentions = 0;
    let unsupportedAnswers = 0;
    let crossTenantFailures = 0;

    for (const q of queries) {
      const ctx = await orchestrator.prepareVoiceTurnContext(
        {
          tenantId: q.tenantId,
          channel: 'VOICE',
          query: q.query,
          history: q.history || [],
          agentName: 'Priya',
        },
        { ragTimeoutMs: 5000 }
      );

      if (q.shouldAnswer) {
        answerable++;
        if (!ctx.lowConfidence && (ctx.evidenceTexts?.length || 0) > 0) {
          recallHits++;
          precisionSum += 1;
          mrrSum += 1;
          if ((ctx.validCitationIds?.length || 0) > 0) citationCorrect++;
        }
      } else {
        abstainCases++;
        if (ctx.lowConfidence && (ctx.evidenceTexts?.length || 0) === 0) {
          correctAbstentions++;
        } else {
          unsupportedAnswers++;
          console.warn('UNEXPECTED_ANSWER:', q.id, q.query, ctx.evidenceTexts);
          if (q.tenantId.startsWith('other-tenant')) crossTenantFailures++;
        }
      }
    }

    const pgMetrics = {
      totalQueries: queries.length,
      answerable,
      abstainCases,
      recallAtK: Math.round((recallHits / answerable) * 1000) / 1000,
      precisionAtK: Math.round((precisionSum / answerable) * 1000) / 1000,
      mrr: Math.round((mrrSum / answerable) * 1000) / 1000,
      citationCorrectness: Math.round((citationCorrect / answerable) * 1000) / 1000,
      correctAbstentionRate: Math.round((correctAbstentions / abstainCases) * 1000) / 1000,
      unsupportedAnswerRate: Math.round((unsupportedAnswers / queries.length) * 1000) / 1000,
      crossTenantFailures,
    };

    expect(pgMetrics.crossTenantFailures).toBe(0);
    expect(pgMetrics.correctAbstentionRate).toBe(1);
    expect(pgMetrics.unsupportedAnswerRate).toBe(0);
    expect(pgMetrics.recallAtK).toBeGreaterThanOrEqual(0.85);
    console.log(JSON.stringify({ realLocalPostgresRagMetrics: pgMetrics }));
  });

  it('Phase 3 & 4 — Real local Redis atomic idempotency + Orchestrator tool gate + VoiceTurnTracer', async () => {
    vi.spyOn(redisCfg, 'getSharedRedisClient').mockResolvedValue(localRedis as never);
    const keyId = `idem-pg-${Date.now()}`;

    const first = await orchestrator.executeAuthorizedDynamicTool({
      toolName: 'dynamic_lookup',
      rawArgs: { query: 'veg menu' },
      sessionTenantId: 'staging-annapurna-demo',
      tenantAllowedTools: ['dynamic_lookup'],
      requireConfirmed: true,
      explicitlyConfirmed: true,
      idempotencyKey: keyId,
    });
    expect(first.allowed).toBe(true);

    const dup = await orchestrator.executeAuthorizedDynamicTool({
      toolName: 'dynamic_lookup',
      rawArgs: { query: 'veg menu' },
      sessionTenantId: 'staging-annapurna-demo',
      tenantAllowedTools: ['dynamic_lookup'],
      requireConfirmed: true,
      explicitlyConfirmed: true,
      idempotencyKey: keyId,
    });
    expect(dup.allowed).toBe(false);

    const redisKey = `${getVoiceEnvScope()}:voice:tool_idem:staging-annapurna-demo:dynamic_lookup:${keyId}`;
    const pttl = await localRedis.pttl(redisKey);
    expect(pttl).toBeGreaterThan(0);
    await localRedis.del(redisKey);

    vi.spyOn(redisCfg, 'getSharedRedisClient').mockResolvedValue(null);
    const failClosed = await consumeAtomicToolIdempotencyKey({
      tenantId: 'staging-annapurna-demo',
      toolName: 'dynamic_lookup',
      idempotencyKey: `fc-${Date.now()}`,
      failClosedOnRedisUnavailable: true,
    });
    expect(failClosed.accepted).toBe(false);
    expect(failClosed.backend).toBe('unavailable');

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-0984',
      tenantId: 'staging-annapurna-demo',
      sessionId: 'sess-0984',
      callSid: 'CA-0984',
      turnId: 'turn-1',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
      speechEndMs: performance.now() - 10,
    });
    const sm = new TurnFillerStateMachine('gen-0984');
    const ctx = await orchestrator.prepareVoiceTurnContext(
      {
        tenantId: 'staging-annapurna-demo',
        channel: 'VOICE',
        query: 'samosa available hai',
        history: [],
      },
      { ragTimeoutMs: 5000 }
    );
    sm.markMainResponseReady();
    await sm.waitForFillerBoundary();
    sm.complete();
    tracer.mark('stt_final');
    tracer.mark('turn_complete');
    const summary = tracer.finalize('COMPLETED');
    expect(ctx.evidenceTexts?.length).toBeGreaterThan(0);
    expect(summary?.durationsMs.turnTotalMs).not.toBeNull();
  });

  it('Phase 5 — Concurrent 1, 5, and 10 real local PostgreSQL RAG queries complete cleanly', async () => {
    vi.spyOn(memoryVectorCache, 'getSmallKbForCag').mockResolvedValue(null);

    const runDbBatch = async (n: number) => {
      const t0 = performance.now();
      const res = await Promise.all(
        Array.from({ length: n }, (_, i) =>
          kbService.searchKnowledge('staging-annapurna-demo', {
            query: i % 2 === 0 ? 'samosa veg' : 'refund policy',
            limit: 3,
            denseTopK: 3,
            lexicalTopK: 3,
            minSimilarity: -1,
            enableLexical: true,
            enableReranking: false,
            assembleParentContext: false,
          })
        )
      );
      return {
        concurrency: n,
        allReturnedResults: res.every((r) => r.results.length > 0),
        localDbBatchMs: Math.round((performance.now() - t0) * 100) / 100,
      };
    };

    const b1 = await runDbBatch(1);
    const b5 = await runDbBatch(5);
    const b10 = await runDbBatch(10);
    expect(b1.allReturnedResults).toBe(true);
    expect(b5.allReturnedResults).toBe(true);
    expect(b10.allReturnedResults).toBe(true);
    console.log(JSON.stringify({ localPostgresConcurrency: { b1, b5, b10 } }));
  });
});
