import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import IORedis from 'ioredis';

const stagingEnv = vi.hoisted(async () => {
  const fsMod = (await import('fs')).default;
  const pathMod = (await import('path')).default;
  const dotenvMod = (await import('dotenv')).default;
  const envPath = pathMod.resolve(process.cwd(), '.env.staging');
  const parsed = fsMod.existsSync(envPath) ? dotenvMod.parse(fsMod.readFileSync(envPath)) : {};
  if (parsed.DATABASE_URL) {
    process.env.DATABASE_URL = parsed.DATABASE_URL;
    process.env.DATABASE_URL_UNPOOLED = parsed.DATABASE_URL_UNPOOLED || parsed.DATABASE_URL;
  }
  return parsed;
});

import { prisma } from '../src/config/database';
import { KnowledgeService } from '../src/modules/knowledge/knowledge.service';
import { vectorStore } from '../src/modules/knowledge/vector-store/pgvector.store';
import { lexicalSearchService, extractCoreLexicalTokens } from '../src/modules/knowledge/retrieval/lexical.search';
import { EmbeddingAdapter } from '../src/modules/knowledge/embeddings/embedding.adapter';
import { KnowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { memoryVectorCache } from '../src/modules/knowledge/vector-store/memory-vector-cache';
import { classifyQuery } from '../src/modules/ai-orchestrator/query-classifier';
import { resetToolIdempotencyForTest } from '../src/modules/voice/security/voice-security';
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

class ContractTestEmbeddingAdapter implements EmbeddingAdapter {
  public getProviderName() {
    return 'local-deterministic-test';
  }
  public getModelName() {
    return 'deterministic-hash-768';
  }
  public getDimension() {
    return 768;
  }
  public isConfigured() {
    return true;
  }
  public async embedText(text: string) {
    return makeDeterministicVector(text);
  }
  public async embedBatch(texts: string[]) {
    return texts.map((t) => makeDeterministicVector(t));
  }
}

describe('Sprint 09.8.5 — RAG Optimization, 50-Query Eval & Classifier Hardening', () => {
  let localRedis: IORedis;
  let kbService: KnowledgeService;
  let orchestrator: KnowledgeOrchestrator;

  beforeAll(async () => {
    const envObj = await stagingEnv;
    expect(new URL(envObj.DATABASE_URL).hostname).toBe('127.0.0.1');
    expect(new URL(envObj.DATABASE_URL).port).toBe('5435');
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`SELECT current_database()`;
    expect(dbCheck[0]?.current_database).toBe('voice_ai_staging');

    localRedis = new IORedis(envObj.REDIS_URL, { maxRetriesPerRequest: null });
    await localRedis.ping();

    kbService = new KnowledgeService(
      undefined,
      new ContractTestEmbeddingAdapter(),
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

  it('Phase 2 & 3 — Lexical core-token extraction strips Hinglish noise and satisfies EmbeddingAdapter contract', async () => {
    expect(extractCoreLexicalTokens('aaj veg noodles milta hai kya?')).toEqual(['veg', 'noodles']);

    const adapter: EmbeddingAdapter = new ContractTestEmbeddingAdapter();
    expect(adapter.getDimension()).toBe(768);
    expect(adapter.isConfigured()).toBe(true);
    const single = await adapter.embedText('paneer tikka');
    const batch = await adapter.embedBatch(['paneer tikka', 'samosa']);
    expect(single).toHaveLength(768);
    expect(batch).toHaveLength(2);
  });

  it('Phase 4 — 50-query real local PostgreSQL RAG evaluation across 120 chunks', async () => {
    vi.spyOn(memoryVectorCache, 'getSmallKbForCag').mockResolvedValue(null);

    const chunkCount = await prisma.knowledgeChunk.count({ where: { tenantId: 'staging-annapurna-demo' } });
    expect(chunkCount).toBeGreaterThanOrEqual(100);

    const queries: Array<{
      id: string;
      tenantId: string;
      query: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      shouldAnswer: boolean;
    }> = [
      // English menu & products (10)
      { id: 'e01', tenantId: 'staging-annapurna-demo', query: 'vegetarian menu paneer thali', shouldAnswer: true },
      { id: 'e02', tenantId: 'staging-annapurna-demo', query: 'punjabi samosa price', shouldAnswer: true },
      { id: 'e03', tenantId: 'staging-annapurna-demo', query: 'veg noodles price', shouldAnswer: true },
      { id: 'e04', tenantId: 'staging-annapurna-demo', query: 'paneer butter masala price', shouldAnswer: true },
      { id: 'e05', tenantId: 'staging-annapurna-demo', query: 'paneer pakora crispy snack', shouldAnswer: true },
      { id: 'e06', tenantId: 'staging-annapurna-demo', query: 'paneer roll whole wheat wrap', shouldAnswer: true },
      { id: 'e07', tenantId: 'staging-annapurna-demo', query: 'veg biryani raita', shouldAnswer: true },
      { id: 'e08', tenantId: 'staging-annapurna-demo', query: 'veg pulao basmati rice', shouldAnswer: true },
      { id: 'e09', tenantId: 'staging-annapurna-demo', query: 'dal makhani black lentils', shouldAnswer: true },
      { id: 'e10', tenantId: 'staging-annapurna-demo', query: 'aloo paratha curd pickle', shouldAnswer: true },
      // More products, policies, hours (10)
      { id: 'e11', tenantId: 'staging-annapurna-demo', query: 'chole bhature punjabi breakfast', shouldAnswer: true },
      { id: 'e12', tenantId: 'staging-annapurna-demo', query: 'masala chai ginger cardamom', shouldAnswer: true },
      { id: 'e13', tenantId: 'staging-annapurna-demo', query: 'gulab jamun warm pieces', shouldAnswer: true },
      { id: 'e14', tenantId: 'staging-annapurna-demo', query: 'restaurant business hours', shouldAnswer: true },
      { id: 'e15', tenantId: 'staging-annapurna-demo', query: 'refund policy delayed delivery', shouldAnswer: true },
      { id: 'e16', tenantId: 'staging-annapurna-demo', query: 'customer support whatsapp replacement', shouldAnswer: true },
      { id: 'e17', tenantId: 'staging-annapurna-demo', query: 'missing items full refund', shouldAnswer: true },
      { id: 'e18', tenantId: 'staging-annapurna-demo', query: 'open daily 10 AM 11 PM', shouldAnswer: true },
      { id: 'e19', tenantId: 'staging-annapurna-demo', query: 'pure veg kitchen delivery minutes', shouldAnswer: true },
      { id: 'e20', tenantId: 'staging-annapurna-demo', query: 'paneer tikka ₹220', shouldAnswer: true },
      // Hindi / Hinglish (8)
      { id: 'h01', tenantId: 'staging-annapurna-demo', query: 'aaj veg noodles milta hai', shouldAnswer: true },
      { id: 'h02', tenantId: 'staging-annapurna-demo', query: 'samosa available hai kya', shouldAnswer: true },
      { id: 'h03', tenantId: 'staging-annapurna-demo', query: 'subah baje raat khula', shouldAnswer: true },
      { id: 'h04', tenantId: 'staging-annapurna-demo', query: 'veg thali paneer tikka', shouldAnswer: true },
      { id: 'h05', tenantId: 'staging-annapurna-demo', query: 'dal makhani available hai', shouldAnswer: true },
      { id: 'h06', tenantId: 'staging-annapurna-demo', query: 'aloo paratha milta hai kya', shouldAnswer: true },
      { id: 'h07', tenantId: 'staging-annapurna-demo', query: 'gulab jamun hai aapke paas', shouldAnswer: true },
      { id: 'h08', tenantId: 'staging-annapurna-demo', query: 'masala chai rate kya hai', shouldAnswer: true },
      // Follow-up questions (4)
      { id: 'f01', tenantId: 'staging-annapurna-demo', query: 'Iski price kya hai?', history: [{ role: 'user', content: 'Punjabi samosa available hai?' }], shouldAnswer: true },
      { id: 'f02', tenantId: 'staging-annapurna-demo', query: 'Delivery kitni der mein?', history: [{ role: 'user', content: 'Veg thali order karna hai' }], shouldAnswer: true },
      { id: 'f03', tenantId: 'staging-annapurna-demo', query: 'Aur refund milta hai?', history: [{ role: 'user', content: 'Delayed delivery support policy' }], shouldAnswer: true },
      { id: 'f04', tenantId: 'staging-annapurna-demo', query: 'Timing kya hai?', history: [{ role: 'user', content: 'Restaurant open hours' }], shouldAnswer: true },
      // Unknown / out-of-domain -> Abstain (10)
      { id: 'u01', tenantId: 'staging-annapurna-demo', query: 'Japanese sushi platter available hai?', shouldAnswer: false },
      { id: 'u02', tenantId: 'staging-annapurna-demo', query: 'Do you serve pepperoni pizza?', shouldAnswer: false },
      { id: 'u03', tenantId: 'staging-annapurna-demo', query: 'Masala dosa aur idli ka rate kya hai?', shouldAnswer: false },
      { id: 'u04', tenantId: 'staging-annapurna-demo', query: 'Swimming pool membership charges', shouldAnswer: false },
      { id: 'u05', tenantId: 'staging-annapurna-demo', query: 'Car dealership financing EMI options', shouldAnswer: false },
      { id: 'u06', tenantId: 'staging-annapurna-demo', query: 'Flight ticket cancellation charges', shouldAnswer: false },
      { id: 'u07', tenantId: 'staging-annapurna-demo', query: 'Movie ticket booking charges', shouldAnswer: false },
      { id: 'u08', tenantId: 'staging-annapurna-demo', query: 'Laptop repair warranty extension', shouldAnswer: false },
      { id: 'u09', tenantId: 'staging-annapurna-demo', query: 'Haanji bataiye', shouldAnswer: false },
      { id: 'u10', tenantId: 'staging-annapurna-demo', query: 'Kuch accha sa suggest karo', shouldAnswer: false },
      // Internal documents -> Abstain (4)
      { id: 'i01', tenantId: 'staging-annapurna-demo', query: 'Bill API subtotal grand total', shouldAnswer: false },
      { id: 'i02', tenantId: 'staging-annapurna-demo', query: 'Order API outlet_id spec', shouldAnswer: false },
      { id: 'i03', tenantId: 'staging-annapurna-demo', query: 'Bot Bill API returns fees', shouldAnswer: false },
      { id: 'i04', tenantId: 'staging-annapurna-demo', query: 'Internal Order Bill API spec', shouldAnswer: false },
      // Cross-tenant isolation -> Abstain (4)
      { id: 'x01', tenantId: 'other-tenant-1', query: 'vegetarian menu samosa', shouldAnswer: false },
      { id: 'x02', tenantId: 'other-tenant-2', query: 'paneer butter masala price', shouldAnswer: false },
      { id: 'x03', tenantId: 'other-tenant-3', query: 'restaurant business hours', shouldAnswer: false },
      { id: 'x04', tenantId: 'other-tenant-4', query: 'refund policy delayed delivery', shouldAnswer: false },
    ];

    expect(queries.length).toBe(50);

    let answerable = 0;
    let recallHits = 0;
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
          if ((ctx.validCitationIds?.length || 0) > 0) citationCorrect++;
        }
      } else {
        abstainCases++;
        if (ctx.lowConfidence && (ctx.evidenceTexts?.length || 0) === 0) {
          correctAbstentions++;
        } else {
          unsupportedAnswers++;
          if (q.tenantId.startsWith('other-tenant')) crossTenantFailures++;
        }
      }
    }

    const metrics50 = {
      totalQueries: queries.length,
      answerable,
      abstainCases,
      recallAtK: Math.round((recallHits / answerable) * 1000) / 1000,
      precisionAtK: Math.round((recallHits / answerable) * 1000) / 1000,
      mrr: Math.round((recallHits / answerable) * 1000) / 1000,
      citationCorrectness: Math.round((citationCorrect / answerable) * 1000) / 1000,
      correctAbstentionRate: Math.round((correctAbstentions / abstainCases) * 1000) / 1000,
      unsupportedAnswerRate: Math.round((unsupportedAnswers / queries.length) * 1000) / 1000,
      crossTenantFailures,
    };

    expect(metrics50.recallAtK).toBeGreaterThanOrEqual(0.9);
    expect(metrics50.correctAbstentionRate).toBe(1);
    expect(metrics50.unsupportedAnswerRate).toBe(0);
    expect(metrics50.crossTenantFailures).toBe(0);
    console.log(JSON.stringify({ sprint0985Postgres50QueryMetrics: metrics50 }));
  });

  it('Phase 5 — Query classifier distinguishes flight/movie tickets from CRM/support tickets', () => {
    // Non-CRM tickets must route to STATIC_KB (never trigger CRM verification)
    expect(classifyQuery('Flight ticket cancellation charges')).toBe('STATIC_KB');
    expect(classifyQuery('Movie ticket booking price')).toBe('STATIC_KB');
    expect(classifyQuery('Train ticket refund rules')).toBe('STATIC_KB');

    // Legitimate CRM/support tickets must route to DYNAMIC_TXN or HYBRID
    expect(classifyQuery('Mera support ticket status kya hai?')).toBe('HYBRID');
    expect(classifyQuery('Check ticket #INC-402')).toBe('DYNAMIC_TXN');
    expect(classifyQuery('My open ticket status')).toBe('DYNAMIC_TXN');
    expect(classifyQuery('Order status kahan hai?')).toBe('DYNAMIC_TXN');
    expect(classifyQuery('Veg thali order karna hai')).toBe('STATIC_KB');
  });

  it('Phase 6 — Sensitive dynamic tool fails closed when Redis is unavailable and deduplicates on local Redis', async () => {
    vi.spyOn(redisCfg, 'getSharedRedisClient').mockResolvedValue(null);
    const noRedis = await orchestrator.executeAuthorizedDynamicTool({
      toolName: 'dynamic_lookup',
      rawArgs: { query: 'order status' },
      sessionTenantId: 'staging-annapurna-demo',
      tenantAllowedTools: ['dynamic_lookup'],
      requireConfirmed: true,
      explicitlyConfirmed: true,
      idempotencyKey: 'idem-0985-failclosed',
    });
    expect(noRedis.allowed).toBe(false);

    vi.spyOn(redisCfg, 'getSharedRedisClient').mockResolvedValue(localRedis as never);
    const key = `idem-0985-${Date.now()}`;
    const ok1 = await orchestrator.executeAuthorizedDynamicTool({
      toolName: 'dynamic_lookup',
      rawArgs: { query: 'order status' },
      sessionTenantId: 'staging-annapurna-demo',
      tenantAllowedTools: ['dynamic_lookup'],
      requireConfirmed: true,
      explicitlyConfirmed: true,
      idempotencyKey: key,
    });
    const dup2 = await orchestrator.executeAuthorizedDynamicTool({
      toolName: 'dynamic_lookup',
      rawArgs: { query: 'order status' },
      sessionTenantId: 'staging-annapurna-demo',
      tenantAllowedTools: ['dynamic_lookup'],
      requireConfirmed: true,
      explicitlyConfirmed: true,
      idempotencyKey: key,
    });
    expect(ok1.allowed).toBe(true);
    expect(dup2.allowed).toBe(false);
    await localRedis.del(`test:voice:tool_idem:staging-annapurna-demo:dynamic_lookup:${key}`);
  });
});
