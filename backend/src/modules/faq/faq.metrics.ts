/**
 * Lightweight Prometheus-compatible FAQ Observability Registry.
 * Tracks all 12 P2 FAQ metrics without exposing customer-sensitive data.
 */
export class FaqMetricsRegistry {
  private counters = new Map<string, number>([
    ['faq_requests_total', 0],
    ['faq_exact_hits_total', 0],
    ['faq_semantic_hits_total', 0],
    ['faq_cache_hits_total', 0],
    ['faq_fallback_total', 0],
    ['faq_rejected_matches_total', 0],
    ['faq_outbox_retry_total', 0],
    ['faq_audio_cache_hits_total', 0],
  ]);

  private gauges = new Map<string, number>([['faq_outbox_pending_events', 0]]);

  private histograms = new Map<string, number[]>([
    ['faq_retrieval_duration_seconds', []],
    ['faq_embedding_duration_seconds', []],
    ['faq_voice_first_audio_dispatch_seconds', []],
  ]);

  private recentMissedQueries: Array<{ query: string; timestamp: string }> = [];

  public recordMissedQuery(query: string): void {
    const clean = query.trim();
    if (!clean || clean.length < 3) return;
    if (this.recentMissedQueries.some((m) => m.query.toLowerCase() === clean.toLowerCase())) return;
    this.recentMissedQueries.unshift({ query: clean, timestamp: new Date().toISOString() });
    if (this.recentMissedQueries.length > 20) this.recentMissedQueries.pop();
  }

  public inc(name: string, value = 1): void {
    this.counters.set(name, (this.counters.get(name) ?? 0) + value);
  }

  public setGauge(name: string, value: number): void {
    this.gauges.set(name, value);
  }

  public observeSeconds(name: string, seconds: number): void {
    const arr = this.histograms.get(name);
    if (!arr) return;
    arr.push(seconds);
    if (arr.length > 5000) arr.shift();
  }

  public getSnapshot() {
    const histSummary: Record<string, { count: number; p50Ms: number; p95Ms: number; p99Ms: number }> = {};
    for (const [name, values] of this.histograms.entries()) {
      if (values.length === 0) {
        histSummary[name] = { count: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0 };
        continue;
      }
      const sorted = [...values].sort((a, b) => a - b);
      histSummary[name] = {
        count: sorted.length,
        p50Ms: Number((sorted[Math.floor(sorted.length * 0.5)] * 1000).toFixed(3)),
        p95Ms: Number((sorted[Math.floor(sorted.length * 0.95)] * 1000).toFixed(3)),
        p99Ms: Number((sorted[Math.floor(sorted.length * 0.99)] * 1000).toFixed(3)),
      };
    }

    return {
      counters: Object.fromEntries(this.counters.entries()),
      gauges: Object.fromEntries(this.gauges.entries()),
      histograms: histSummary,
      recentMissedQueries: [...this.recentMissedQueries],
    };
  }

  public toPrometheusText(): string {
    const lines: string[] = [];
    for (const [k, v] of this.counters.entries()) {
      lines.push(`# TYPE ${k} counter`, `${k} ${v}`);
    }
    for (const [k, v] of this.gauges.entries()) {
      lines.push(`# TYPE ${k} gauge`, `${k} ${v}`);
    }
    for (const [k, values] of this.histograms.entries()) {
      const sum = values.reduce((a, b) => a + b, 0);
      lines.push(`# TYPE ${k} summary`, `${k}_sum ${sum.toFixed(6)}`, `${k}_count ${values.length}`);
    }
    return lines.join('\n') + '\n';
  }
}

export const faqMetrics = new FaqMetricsRegistry();
