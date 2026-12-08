import { describe, it, expect } from 'vitest';
import {
  loadGoldenDataset,
  evaluateStage7Predictions,
  EvalPrediction,
} from './eval/rag-eval.runner';

describe('Stage 7 — RAG Evaluation Harness (Recall@K, MRR, NDCG, Faithfulness, Citation, Isolation)', () => {
  it('evaluates golden dataset across English, Hindi, Hinglish, SKU, abstention, and cross-tenant isolation', () => {
    const cases = loadGoldenDataset();
    expect(cases.length).toBeGreaterThanOrEqual(6);

    // Tenant-scoped mock retrieval + grounded generator corpus
    const tenantChunks: Record<
      string,
      Array<{ chunkId: string; keywords: string[]; answer: string; fileName: string }>
    > = {
      'tenant-eval-a': [
        {
          chunkId: 'chunk-pricing-ent',
          keywords: ['enterprise', 'price', 'monthly', 'एंटरप्राइज', 'कीमत', 'मासिक', '14999'],
          answer: 'The Enterprise Voice AI plan costs 14999 INR per month [ID:1].',
          fileName: 'pricing-2026.pdf',
        },
        {
          chunkId: 'chunk-visit-hours',
          keywords: ['site visit', 'sunday', 'kitne baje', 'book', '10:00 am', '6:00 pm'],
          answer: 'Site visits are open on Sunday between 10:00 AM and 6:00 PM [ID:1].',
          fileName: 'site-visit-faq.pdf',
        },
        {
          chunkId: 'chunk-sku-01',
          keywords: ['sku-cloud-ent-01', 'specs', 'concurrent'],
          answer: 'SKU-CLOUD-ENT-01 supports up to 50 concurrent voice channels [ID:1].',
          fileName: 'sku-catalog.pdf',
        },
      ],
      'tenant-eval-b': [],
    };

    const predictions: Record<string, EvalPrediction> = {};

    for (const c of cases) {
      const qLower = c.query.toLowerCase();
      const corpus = tenantChunks[c.tenantId] || [];
      const hits = corpus.filter((doc) =>
        doc.keywords.some((kw) => qLower.includes(kw.toLowerCase()))
      );

      if (hits.length === 0) {
        predictions[c.id] = {
          retrievedChunkIds: [],
          reply: 'I do not have verified information in your knowledge base to answer that.',
          citations: [],
          abstained: true,
        };
      } else {
        predictions[c.id] = {
          retrievedChunkIds: hits.map((h) => h.chunkId),
          reply: hits[0].answer,
          citations: [{ id: 1, chunkId: hits[0].chunkId, fileName: hits[0].fileName }],
          abstained: false,
        };
      }
    }

    const metrics = evaluateStage7Predictions(cases, predictions, 5);
    expect(metrics.recallAtK).toBe(1);
    expect(metrics.mrr).toBe(1);
    expect(metrics.ndcgAtK).toBe(1);
    expect(metrics.faithfulness).toBeGreaterThanOrEqual(0.95);
    expect(metrics.citationAccuracy).toBe(1);
    expect(metrics.abstentionAccuracy).toBe(1);
    expect(metrics.crossTenantLeakCount).toBe(0);
  });
});
