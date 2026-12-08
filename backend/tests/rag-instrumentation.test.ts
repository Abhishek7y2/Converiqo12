import { describe, it, expect, vi, beforeEach } from 'vitest';
import { KnowledgeService } from '../src/modules/knowledge/knowledge.service';
import { MockEmbeddingAdapter } from '../src/modules/knowledge/embeddings/mock.embedding.adapter';
import { MockRerankerAdapter } from '../src/modules/knowledge/rerankers/mock.reranker.adapter';
import { VoiceTurnTracer } from '../src/modules/observability/voice-turn-tracer';

describe('Sprint 08.2 — Enterprise RAG Latency Instrumentation', () => {
  let svc: KnowledgeService;

  beforeEach(() => {
    svc = new KnowledgeService(
      undefined,
      new MockEmbeddingAdapter(768),
      undefined,
      undefined,
      new MockRerankerAdapter()
    );
  });

  it('1. Measures cold-cache miss and warm-cache hit timings separately without exposing raw query PII', async () => {
    const vecSpy = vi.spyOn((svc as any).vectors, 'search').mockResolvedValue([
      {
        id: 'chunk-1',
        documentId: 'doc-1',
        fileName: 'Plans.pdf',
        fileFormat: 'PDF',
        category: 'Pricing',
        chunkIndex: 0,
        content: 'Starter plan is ₹999 per month.',
        heading: 'Pricing',
        pageNumber: 1,
        tokenCount: 10,
        metadata: {},
        similarity: 0.9,
      },
    ]);
    const lexSpy = vi.spyOn((svc as any).lexicalSearch, 'search').mockResolvedValue([]);
    const ctxSpy = vi.spyOn((svc as any).contextAssembly, 'assembleContext').mockResolvedValue({
      candidatesWithParent: [
        {
          chunkId: 'chunk-1',
          documentId: 'doc-1',
          fileName: 'Plans.pdf',
          fileFormat: 'PDF',
          category: 'Pricing',
          chunkIndex: 0,
          content: 'Starter plan is ₹999 per month.',
          heading: 'Pricing',
          pageNumber: 1,
          tokenCount: 10,
          metadata: {},
          denseRank: 1,
          denseSimilarity: 0.9,
          lexicalRank: null,
          lexicalScore: null,
          rrfScore: 0.016,
        },
      ],
      assembledContext: {
        sections: [],
        totalEstimatedTokens: 10,
        tokenBudget: 2000,
        budgetExceeded: false,
        tokenEstimationMethod: 'heuristic-char-div-4',
      },
    });

    const queryWithPii = 'Starter plan price for 9876543210';
    const cold = await svc.searchKnowledge('tenant-rag-1', {
      query: queryWithPii,
      limit: 3,
      enableReranking: false,
      assembleParentContext: true,
    });

    const stagesCold = cold.retrievalStages as any;
    expect(stagesCold.cacheHit).toBe(false);
    expect(typeof stagesCold.kbVersionLookupMs).toBe('number');
    expect(typeof stagesCold.ragCacheLookupMs).toBe('number');
    expect(typeof stagesCold.queryEmbeddingMs).toBe('number');
    expect(typeof stagesCold.denseSearchMs).toBe('number');
    expect(typeof stagesCold.lexicalSearchMs).toBe('number');
    expect(typeof stagesCold.totalParallelRetrievalMs).toBe('number');
    expect(typeof stagesCold.rrfFusionMs).toBe('number');
    expect(typeof stagesCold.parentContextMs).toBe('number');
    expect(typeof stagesCold.contextAssemblyMs).toBe('number');
    expect(typeof stagesCold.totalRetrievalMs).toBe('number');
    expect(stagesCold.vectorSearchRowCount).toBe(1);
    expect(stagesCold.retrievedChunkCount).toBe(1);
    expect(stagesCold.requestedTopK).toBe(3);
    expect(stagesCold.tenantFilterPresent).toBe(true);
    expect(JSON.stringify(stagesCold)).not.toContain('9876543210');

    const warm = await svc.searchKnowledge('tenant-rag-1', {
      query: queryWithPii,
      limit: 3,
      enableReranking: false,
      assembleParentContext: true,
    });
    expect((warm.retrievalStages as any).cacheHit).toBe(true);
    expect(vecSpy).toHaveBeenCalledTimes(1);
    expect(lexSpy).toHaveBeenCalledTimes(1);
    expect(ctxSpy).toHaveBeenCalledTimes(1);
  });

  it('2. Captures failed dense branch and failed lexical branch separately while preserving fallback', async () => {
    vi.spyOn((svc as any).vectors, 'search').mockRejectedValueOnce(new Error('pgvector timeout'));
    vi.spyOn((svc as any).lexicalSearch, 'search').mockResolvedValueOnce([
      {
        chunkId: 'lex-1',
        documentId: 'doc-2',
        fileName: 'FAQ.txt',
        fileFormat: 'TXT',
        category: 'General',
        chunkIndex: 0,
        content: 'Support is open 24x7.',
        heading: null,
        pageNumber: null,
        tokenCount: 6,
        metadata: {},
        lexicalRank: 1,
        lexicalScore: 1.5,
      },
    ]);

    const denseFailRes = await svc.searchKnowledge('tenant-rag-2', {
      query: 'support hours',
      enableReranking: false,
      assembleParentContext: false,
    });
    expect(denseFailRes.results).toHaveLength(1);
    expect((denseFailRes.retrievalStages as any).denseError).toBe('Error');
    expect((denseFailRes.retrievalStages as any).lexicalError).toBeUndefined();

    // Now test failed lexical branch
    vi.spyOn((svc as any).vectors, 'search').mockResolvedValueOnce([]);
    vi.spyOn((svc as any).lexicalSearch, 'search').mockRejectedValueOnce(new Error('fts failure'));
    const lexFailRes = await svc.searchKnowledge('tenant-rag-3', {
      query: 'unknown query',
      enableReranking: false,
      assembleParentContext: false,
    });
    expect(lexFailRes.results).toEqual([]);
    expect((lexFailRes.retrievalStages as any).lexicalError).toBe('Error');
  });

  it('3. Preserves VoiceTurnTracer backward compatibility and exposes retrievalStages', () => {
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-082',
      tenantId: 'tenant-rag-1',
      sessionId: 'sess-082',
      callSid: 'CA-082',
      turnId: 'turn-082',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
    });
    tracer.mark('speech_end', 100);
    tracer.mark('stt_final', 140);
    tracer.mark('rag_start', 145);
    tracer.mark('rag_context_complete', 190);
    tracer.mark('first_frame_sent_to_twilio', 320);
    tracer.mark('turn_complete', 360);
    tracer.setRagSubTimings({ embeddingMs: 12, vectorSearchMs: 18, rerankMs: 0 });
    tracer.setRetrievalStages({
      queryRewriteMs: 0.4,
      kbVersionLookupMs: 0.2,
      ragCacheLookupMs: 0.3,
      denseSearchMs: 18.5,
      lexicalSearchMs: 9.2,
      rrfFusionMs: 0.1,
      parentContextMs: 4.1,
      totalRetrievalMs: 32.8,
      cacheHit: false,
    });

    const summary = tracer.finalize(false)!;
    expect(summary.durationsMs.embeddingMs).toBe(12);
    expect(summary.durationsMs.vectorSearchMs).toBe(18);
    expect(summary.durationsMs.rerankMs).toBe(0);
    expect(summary.durationsMs.ragMs).toBe(45);
    expect(summary.retrievalStages?.rrfFusionMs).toBe(0.1);
    expect(summary.retrievalStages?.parentContextMs).toBe(4.1);
  });
});
