import { describe, it, expect } from 'vitest';
import { FaqMemoryCache } from '../src/modules/faq/faq.cache';
import { QueryEmbeddingLruCache } from '../src/modules/faq/faq.embedding-cache';
import { isDynamicCustomerQuery, normalizeFaqText } from '../src/modules/faq/faq.normalizer';
import { FaqOutboxProcessor } from '../src/modules/faq/faq.outbox';

describe('FAQ Intelligence Engine - P0 Suite & Benchmarks', () => {
  it('normalizes English, Hindi, and Hinglish queries consistently', () => {
    expect(normalizeFaqText('  What is the PRICE?? ')).toBe('what is the price');
    expect(normalizeFaqText('EMI kitne mahine ki hai?!')).toBe('emi kitne mahine ki hai');
    expect(normalizeFaqText('कीमत क्या है?')).toBe('कीमत क्या है');
  });

  it('guards dynamic customer-specific queries from static FAQ interception', () => {
    expect(isDynamicCustomerQuery('mera order status kya hai')).toBe(true);
    expect(isDynamicCustomerQuery('Check my refund status please')).toBe(true);
    expect(isDynamicCustomerQuery('Track my order #12345')).toBe(true);
    expect(isDynamicCustomerQuery('What is your return policy?')).toBe(false);
    expect(isDynamicCustomerQuery('EMI kitne mahine ki hai?')).toBe(false);
  });

  it('deduplicates concurrent embedding requests and caches by model version', async () => {
    const lru = new QueryEmbeddingLruCache(10);
    let computeCalls = 0;

    const compute = async () => {
      computeCalls++;
      await new Promise((r) => setTimeout(r, 10));
      return [0.1, 0.2, 0.3];
    };

    const results = await Promise.all(
      Array.from({ length: 10 }, () => lru.getOrCompute('gemini-embedding-001', 'price', compute))
    );

    expect(computeCalls).toBe(1);
    expect(results.every((r) => r.embedding.length === 3)).toBe(true);

    const cached = await lru.getOrCompute('gemini-embedding-001', 'price', compute);
    expect(cached.cacheHit).toBe(true);
    expect(computeCalls).toBe(1);
  });

  it('enforces idempotent outbox invalidation across duplicate events', () => {
    const cache = new FaqMemoryCache();
    const outbox = new FaqOutboxProcessor();

    const first = outbox.handleInvalidationEvent({
      eventId: 'evt-1',
      tenantId: 'tenant-a',
      faqId: 'faq-1',
      eventType: 'FAQ_UPDATED',
      timestamp: Date.now(),
    });
    const duplicate = outbox.handleInvalidationEvent({
      eventId: 'evt-1',
      tenantId: 'tenant-a',
      faqId: 'faq-1',
      eventType: 'FAQ_UPDATED',
      timestamp: Date.now(),
    });

    expect(first).toBe(true);
    expect(duplicate).toBe(false);
    expect(cache.isTenantLoaded('tenant-a')).toBe(false);
  });

  it('measures P50/P95/P99 latency for L1 exact and RAM semantic lookups', () => {
    const cache = new FaqMemoryCache();
    const entry = {
      faqId: 'faq-bench',
      tenantId: 'tenant-bench',
      agentId: null,
      question: 'What is the price?',
      answer: 'Starting price is ₹10,000.',
      category: 'Pricing',
      language: 'en',
      confidenceThreshold: 0.85,
      version: 1,
    };

    cache.setTenantData(
      'tenant-bench',
      [{ normalizedKey: '*:what is the price', entry }],
      [
        {
          faqId: 'faq-bench',
          tenantId: 'tenant-bench',
          agentId: null,
          embedding: new Float32Array(768).fill(0.036),
          entry,
        },
      ]
    );

    const timings: number[] = [];
    const qVec = new Array(768).fill(0.036);

    for (let i = 0; i < 200; i++) {
      const t0 = performance.now();
      const exact = cache.lookupExact('tenant-bench', 'what is the price');
      if (!exact) cache.lookupSemantic('tenant-bench', qVec);
      timings.push(performance.now() - t0);
    }

    timings.sort((a, b) => a - b);
    const p50 = timings[Math.floor(timings.length * 0.5)];
    const p95 = timings[Math.floor(timings.length * 0.95)];
    const p99 = timings[Math.floor(timings.length * 0.99)];

    console.log(
      `[BENCHMARK] 200x L1 FAQ Lookup -> P50: ${p50.toFixed(4)}ms, P95: ${p95.toFixed(4)}ms, P99: ${p99.toFixed(4)}ms`
    );

    expect(p99).toBeLessThan(5);
  });
});
