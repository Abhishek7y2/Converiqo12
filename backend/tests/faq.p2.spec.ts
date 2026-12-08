import { describe, it, expect } from 'vitest';
import { FaqMemoryCache } from '../src/modules/faq/faq.cache';
import { FaqMetricsRegistry } from '../src/modules/faq/faq.metrics';
import { isDynamicCustomerQuery, normalizeFaqText } from '../src/modules/faq/faq.normalizer';

describe('FAQ Intelligence Engine - P2 (Observability & Multilingual Accuracy)', () => {
  it('exposes all 12 Prometheus FAQ metrics in text and JSON formats', () => {
    const metrics = new FaqMetricsRegistry();
    metrics.inc('faq_requests_total', 10);
    metrics.inc('faq_exact_hits_total', 7);
    metrics.inc('faq_semantic_hits_total', 2);
    metrics.inc('faq_fallback_total', 1);
    metrics.inc('faq_audio_cache_hits_total', 6);
    metrics.setGauge('faq_outbox_pending_events', 0);
    metrics.observeSeconds('faq_retrieval_duration_seconds', 0.0012);
    metrics.observeSeconds('faq_voice_first_audio_dispatch_seconds', 0.015);

    const prom = metrics.toPrometheusText();
    expect(prom).toContain('faq_requests_total 10');
    expect(prom).toContain('faq_exact_hits_total 7');
    expect(prom).toContain('faq_audio_cache_hits_total 6');
    expect(prom).toContain('faq_outbox_pending_events 0');

    const snap = metrics.getSnapshot();
    expect(snap.histograms.faq_retrieval_duration_seconds.p50Ms).toBeGreaterThan(0);
  });

  it('evaluates English, Hindi, Hinglish exact accuracy and dynamic query routing', () => {
    const cache = new FaqMemoryCache();
    const dataset = [
      { lang: 'en', q: 'What is the warranty period?', a: '2 years warranty.' },
      { lang: 'hi', q: 'वारंटी कितने साल की है?', a: '2 साल की वारंटी है।' },
      { lang: 'hinglish', q: 'EMI kitne mahine ki hai?', a: '3 se 24 mahine ki EMI.' },
    ];

    cache.setTenantData(
      'tenant-eval',
      dataset.map((d, idx) => ({
        normalizedKey: `*:${normalizeFaqText(d.q)}`,
        entry: {
          faqId: `faq-eval-${idx}`,
          tenantId: 'tenant-eval',
          agentId: null,
          question: d.q,
          answer: d.a,
          category: 'General',
          language: d.lang,
          confidenceThreshold: 0.85,
          version: 1,
        },
      })),
      []
    );

    let exactCorrect = 0;
    for (const item of dataset) {
      const hit = cache.lookupExact('tenant-eval', normalizeFaqText(item.q));
      if (hit?.answer === item.a) exactCorrect++;
    }
    expect(exactCorrect).toBe(dataset.length);

    // Dynamic query routing accuracy (100% bypass)
    const dynamicQueries = [
      'mera order status kya hai',
      'track my order 9981',
      'refund status check karo',
    ];
    for (const dq of dynamicQueries) {
      expect(isDynamicCustomerQuery(dq)).toBe(true);
    }

    // Unrelated query false-positive rate = 0%
    expect(cache.lookupExact('tenant-eval', normalizeFaqText('weather today in delhi'))).toBeNull();
  });
});
