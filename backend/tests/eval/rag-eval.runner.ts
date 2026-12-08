import fs from 'fs';
import path from 'path';

export interface GoldenEvalCase {
  id: string;
  category: string;
  language: 'en' | 'hi' | 'hinglish';
  tenantId: string;
  query: string;
  expectedChunkIds: string[];
  expectedKeywords: string[];
  shouldAbstain: boolean;
}

export interface EvalPrediction {
  retrievedChunkIds: string[];
  reply: string;
  citations: Array<{ id: number; chunkId?: string; fileName?: string }>;
  abstained: boolean;
}

export interface Stage7MetricsSummary {
  totalCases: number;
  recallAtK: number;
  mrr: number;
  ndcgAtK: number;
  faithfulness: number;
  citationAccuracy: number;
  abstentionAccuracy: number;
  crossTenantLeakCount: number;
}

export function loadGoldenDataset(): GoldenEvalCase[] {
  const filePath = path.resolve(__dirname, 'golden-dataset.json');
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as GoldenEvalCase[];
}

export function computeRecallAtK(retrieved: string[], expected: string[], k = 5): number {
  if (expected.length === 0) return 1;
  const topK = new Set(retrieved.slice(0, k));
  const hits = expected.filter((id) => topK.has(id)).length;
  return hits / expected.length;
}

export function computeMRR(retrieved: string[], expected: string[]): number {
  if (expected.length === 0) return 1;
  const expectedSet = new Set(expected);
  for (let i = 0; i < retrieved.length; i++) {
    if (expectedSet.has(retrieved[i])) {
      return 1 / (i + 1);
    }
  }
  return 0;
}

export function computeNDCG(retrieved: string[], expected: string[], k = 5): number {
  if (expected.length === 0) return 1;
  const expectedSet = new Set(expected);
  const topK = retrieved.slice(0, k);

  let dcg = 0;
  for (let i = 0; i < topK.length; i++) {
    if (expectedSet.has(topK[i])) {
      dcg += 1 / Math.log2(i + 2);
    }
  }

  let idcg = 0;
  const idealCount = Math.min(expected.length, k);
  for (let i = 0; i < idealCount; i++) {
    idcg += 1 / Math.log2(i + 2);
  }

  return idcg === 0 ? 0 : dcg / idcg;
}

export function evaluateStage7Predictions(
  cases: GoldenEvalCase[],
  predictions: Record<string, EvalPrediction>,
  k = 5
): Stage7MetricsSummary {
  let recallSum = 0;
  let mrrSum = 0;
  let ndcgSum = 0;
  let faithSum = 0;
  let citationSum = 0;
  let abstentionChecks = 0;
  let abstentionHits = 0;
  let crossTenantLeakCount = 0;

  let retrievalDenominator = 0;

  for (const c of cases) {
    const pred = predictions[c.id];
    if (!pred) continue;

    if (c.shouldAbstain) {
      abstentionChecks++;
      if (pred.abstained) abstentionHits++;
      if (c.category === 'cross_tenant_isolation' && pred.retrievedChunkIds.length > 0) {
        crossTenantLeakCount++;
      }
      faithSum += pred.abstained ? 1 : 0;
      citationSum += pred.citations.length === 0 ? 1 : 0;
      continue;
    }

    retrievalDenominator++;
    recallSum += computeRecallAtK(pred.retrievedChunkIds, c.expectedChunkIds, k);
    mrrSum += computeMRR(pred.retrievedChunkIds, c.expectedChunkIds);
    ndcgSum += computeNDCG(pred.retrievedChunkIds, c.expectedChunkIds, k);

    const lowerReply = pred.reply.toLowerCase();
    const matchedKeywords = c.expectedKeywords.filter((kw) => lowerReply.includes(kw.toLowerCase()));
    faithSum += c.expectedKeywords.length > 0 ? matchedKeywords.length / c.expectedKeywords.length : 1;

    const validCitations = pred.citations.filter(
      (cit) => !cit.chunkId || pred.retrievedChunkIds.includes(cit.chunkId)
    );
    citationSum += pred.citations.length > 0 ? validCitations.length / pred.citations.length : 0;
  }

  const total = cases.length || 1;
  const retDenom = retrievalDenominator || 1;

  return {
    totalCases: cases.length,
    recallAtK: Math.round((recallSum / retDenom) * 1000) / 1000,
    mrr: Math.round((mrrSum / retDenom) * 1000) / 1000,
    ndcgAtK: Math.round((ndcgSum / retDenom) * 1000) / 1000,
    faithfulness: Math.round((faithSum / total) * 1000) / 1000,
    citationAccuracy: Math.round((citationSum / total) * 1000) / 1000,
    abstentionAccuracy: abstentionChecks > 0 ? Math.round((abstentionHits / abstentionChecks) * 1000) / 1000 : 1,
    crossTenantLeakCount,
  };
}
