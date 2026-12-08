import { voiceTelemetry } from './voice-telemetry';
import { voiceQueues } from '../voice/queues/voice-queues';

export interface MetricSummary {
  activeWebRTCSessions: number;
  redisQueueDepth: number;
  avgVectorSearchDurationMs: number;
  totalRequests: number;
  status2xx: number;
  status4xx: number;
  status5xx: number;
  uptimeSeconds: number;
}

export class MetricsService {
  private activeWebRTCSessions = 0;
  private redisQueueDepth = 0;
  private vectorSearchDurations: number[] = [];
  private totalRequests = 0;
  private status2xx = 0;
  private status4xx = 0;
  private status5xx = 0;

  public recordRequest(statusCode: number, durationMs: number) {
    this.totalRequests++;
    if (statusCode >= 200 && statusCode < 300) {
      this.status2xx++;
    } else if (statusCode >= 400 && statusCode < 500) {
      this.status4xx++;
    } else if (statusCode >= 500) {
      this.status5xx++;
    }
  }

  public recordVectorSearch(durationMs: number) {
    this.vectorSearchDurations.push(durationMs);
    if (this.vectorSearchDurations.length > 1000) {
      this.vectorSearchDurations.shift();
    }
  }

  public setActiveWebRTCSessions(count: number) {
    this.activeWebRTCSessions = Math.max(0, count);
  }

  public incrementWebRTCSessions() {
    this.activeWebRTCSessions++;
  }

  public decrementWebRTCSessions() {
    this.activeWebRTCSessions = Math.max(0, this.activeWebRTCSessions - 1);
  }

  public setRedisQueueDepth(depth: number) {
    this.redisQueueDepth = Math.max(0, depth);
  }

  public getSummary(): MetricSummary {
    const avgVectorSearchDurationMs =
      this.vectorSearchDurations.length > 0
        ? Math.round(
            (this.vectorSearchDurations.reduce((a, b) => a + b, 0) /
              this.vectorSearchDurations.length) *
              100
          ) / 100
        : 0;

    return {
      activeWebRTCSessions: this.activeWebRTCSessions,
      redisQueueDepth: this.redisQueueDepth,
      avgVectorSearchDurationMs,
      totalRequests: this.totalRequests,
      status2xx: this.status2xx,
      status4xx: this.status4xx,
      status5xx: this.status5xx,
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }

  public async getPrometheusTextAsync(): Promise<string> {
    const base = this.getPrometheusText();
    try {
      const qh = await voiceQueues.getHealth();
      const qLines = [
        '# HELP converiqo_voice_queue_depth Number of waiting jobs per voice queue',
        '# TYPE converiqo_voice_queue_depth gauge',
      ];
      for (const [qName, m] of Object.entries(qh.queues)) {
        qLines.push(`converiqo_voice_queue_depth{queue="${qName}"} ${m.depth}`);
      }
      qLines.push('');
      qLines.push('# HELP converiqo_voice_queue_failed Number of failed jobs per voice queue');
      qLines.push('# TYPE converiqo_voice_queue_failed gauge');
      for (const [qName, m] of Object.entries(qh.queues)) {
        qLines.push(`converiqo_voice_queue_failed{queue="${qName}"} ${m.failed}`);
      }
      qLines.push('');
      qLines.push('# HELP converiqo_voice_queue_oldest_age_ms Age of oldest waiting job per voice queue in milliseconds');
      qLines.push('# TYPE converiqo_voice_queue_oldest_age_ms gauge');
      for (const [qName, m] of Object.entries(qh.queues)) {
        qLines.push(`converiqo_voice_queue_oldest_age_ms{queue="${qName}"} ${m.oldestAgeMs}`);
      }
      qLines.push('');
      return `${base}\n${qLines.join('\n')}`;
    } catch {
      return base;
    }
  }

  public getPrometheusText(): string {
    const summary = this.getSummary();
    const mem = process.memoryUsage();

    return [
      '# HELP converiqo_active_webrtc_sessions Number of currently active WebRTC/Voice AI sessions',
      '# TYPE converiqo_active_webrtc_sessions gauge',
      `converiqo_active_webrtc_sessions ${summary.activeWebRTCSessions}`,
      '',
      '# HELP converiqo_redis_queue_depth Estimated pending items in Redis/BullMQ background queues',
      '# TYPE converiqo_redis_queue_depth gauge',
      `converiqo_redis_queue_depth ${summary.redisQueueDepth}`,
      '',
      '# HELP converiqo_vector_search_duration_ms Average duration of knowledge vector search in milliseconds',
      '# TYPE converiqo_vector_search_duration_ms gauge',
      `converiqo_vector_search_duration_ms ${summary.avgVectorSearchDurationMs}`,
      '',
      '# HELP converiqo_http_requests_total Total HTTP requests processed by Converiqo backend',
      '# TYPE converiqo_http_requests_total counter',
      `converiqo_http_requests_total{status="2xx"} ${summary.status2xx}`,
      `converiqo_http_requests_total{status="4xx"} ${summary.status4xx}`,
      `converiqo_http_requests_total{status="5xx"} ${summary.status5xx}`,
      '',
      '# HELP process_resident_memory_bytes Resident memory size in bytes',
      '# TYPE process_resident_memory_bytes gauge',
      `process_resident_memory_bytes ${mem.rss}`,
      '',
      '# HELP nodejs_heap_used_bytes Process heap memory used in bytes',
      '# TYPE nodejs_heap_used_bytes gauge',
      `nodejs_heap_used_bytes ${mem.heapUsed}`,
      '',
      '# HELP process_uptime_seconds Total seconds process has been running',
      '# TYPE process_uptime_seconds gauge',
      `process_uptime_seconds ${summary.uptimeSeconds}`,
      '',
      voiceTelemetry.getPrometheusText(),
    ].join('\n');
  }
}

export const metricsService = new MetricsService();
