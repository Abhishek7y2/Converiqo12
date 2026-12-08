import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { redactPiiForStorage, sanitizeErrorMessage } from '../../guardrails/guardrail.service';

export type VoiceQueueName = 'recording-ingest' | 'post-call-analysis' | 'crm-sync';

export interface RecordingIngestPayload {
  tenantId: string | null;
  callSid: string;
  recordingSid: string;
  recordingUrl: string;
  recordingDurationSec: number;
}

export interface PostCallAnalysisPayload {
  tenantId: string | null;
  callSid: string;
  recordingSid?: string;
  recordingKey?: string;
  recordingDurationSec?: number;
}

export interface CrmSyncPayload {
  tenantId: string | null;
  callSid: string;
  summary: string;
  sentiment: string;
  outcome: string;
  nextAction?: string;
}

export interface DlqEntry {
  queue: VoiceQueueName;
  jobId: string;
  payload: unknown;
  error: string;
  attempts: number;
  failedAt: string;
}

export interface QueueHealthMetrics {
  depth: number;
  active: number;
  completed: number;
  failed: number;
  oldestAgeMs: number;
}

type JobProcessor<T> = (payload: T) => Promise<void>;

/**
 * In-process async queue with idempotent jobIds, exponential backoff retries, and DLQ.
 * Used in local dev / tests when REDIS_URL is not configured.
 */
export class InMemoryVoiceQueue<T> {
  private readonly seenJobIds = new Set<string>();
  private readonly waiting: Array<{ jobId: string; payload: T; enqueuedAt: number }> = [];
  private processor: JobProcessor<T> | null = null;
  private activeCount = 0;
  private completedCount = 0;
  private failedCount = 0;
  private readonly dlq: DlqEntry[];
  private readonly name: VoiceQueueName;
  private readonly maxAttempts: number;
  private readonly baseBackoffMs: number;

  constructor(
    name: VoiceQueueName,
    dlq: DlqEntry[],
    opts?: { maxAttempts?: number; baseBackoffMs?: number }
  ) {
    this.name = name;
    this.dlq = dlq;
    this.maxAttempts = opts?.maxAttempts ?? 3;
    this.baseBackoffMs = opts?.baseBackoffMs ?? 50;
  }

  public registerProcessor(fn: JobProcessor<T>): void {
    this.processor = fn;
  }

  public async add(jobId: string, payload: T): Promise<{ enqueued: boolean; duplicate: boolean }> {
    if (this.seenJobIds.has(jobId)) {
      return { enqueued: false, duplicate: true };
    }
    this.seenJobIds.add(jobId);
    const item = { jobId, payload, enqueuedAt: Date.now() };
    this.waiting.push(item);

    if (this.processor) {
      queueMicrotask(() => {
        void this.drainNext();
      });
    }
    return { enqueued: true, duplicate: false };
  }

  public async replay(jobId: string, payload: T): Promise<{ enqueued: boolean; duplicate: boolean }> {
    this.seenJobIds.delete(jobId);
    return this.add(jobId, payload);
  }

  public async drainNext(): Promise<void> {
    if (!this.processor || this.waiting.length === 0) return;
    const item = this.waiting.shift()!;
    this.activeCount++;
    try {
      await this.executeWithRetry(item.jobId, item.payload, 1);
      this.completedCount++;
    } catch {
      this.failedCount++;
    } finally {
      this.activeCount--;
    }
  }

  private async executeWithRetry(jobId: string, payload: T, attempt: number): Promise<void> {
    try {
      await this.processor!(payload);
    } catch (err: any) {
      if (attempt < this.maxAttempts) {
        const delay = this.baseBackoffMs * Math.pow(2, attempt - 1);
        await new Promise((r) => setTimeout(r, delay));
        return this.executeWithRetry(jobId, payload, attempt + 1);
      }
      const safePayload =
        payload && typeof payload === 'object'
          ? {
              ...(payload as Record<string, unknown>),
              ...(typeof (payload as any).summary === 'string'
                ? { summary: redactPiiForStorage((payload as any).summary) }
                : {}),
              ...(typeof (payload as any).nextAction === 'string'
                ? { nextAction: redactPiiForStorage((payload as any).nextAction) }
                : {}),
            }
          : payload;
      this.dlq.push({
        queue: this.name,
        jobId,
        payload: safePayload,
        error: sanitizeErrorMessage(err),
        attempts: attempt,
        failedAt: new Date().toISOString(),
      });
      throw err;
    }
  }

  public getMetrics(): QueueHealthMetrics {
    const oldest = this.waiting[0];
    return {
      depth: this.waiting.length,
      active: this.activeCount,
      completed: this.completedCount,
      failed: this.failedCount,
      oldestAgeMs: oldest ? Date.now() - oldest.enqueuedAt : 0,
    };
  }

  public resetForTest(): void {
    this.seenJobIds.clear();
    this.waiting.length = 0;
    this.activeCount = 0;
    this.completedCount = 0;
    this.failedCount = 0;
  }
}

export function getVoiceQueuePrefix(): string {
  const scope = String(process.env.APP_ENV || process.env.NODE_ENV || 'dev')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return `converiqo:${scope || 'dev'}`;
}

export class VoiceQueuesManager {
  public readonly dlq: DlqEntry[] = [];
  public readonly recordingIngestMem = new InMemoryVoiceQueue<RecordingIngestPayload>(
    'recording-ingest',
    this.dlq
  );
  public readonly postCallAnalysisMem = new InMemoryVoiceQueue<PostCallAnalysisPayload>(
    'post-call-analysis',
    this.dlq
  );
  public readonly crmSyncMem = new InMemoryVoiceQueue<CrmSyncPayload>('crm-sync', this.dlq);

  private redisConn: IORedis | null = null;
  private bullQueues: Partial<Record<VoiceQueueName | 'voice-dlq', Queue>> = {};

  private shouldUseBullMq(): boolean {
    return Boolean(
      process.env.REDIS_URL &&
        process.env.NODE_ENV !== 'test' &&
        !process.env.VITEST
    );
  }

  private redisBackoffUntil = 0;

  public getRedisConnection(): IORedis | null {
    if (!this.shouldUseBullMq() || Date.now() < this.redisBackoffUntil) return null;
    if (!this.redisConn) {
      try {
        const { getOrCreateSharedRedisClient } = require('../../../config/redis');
        this.redisConn = getOrCreateSharedRedisClient('bullmq-producer');
        if (this.redisConn) {
          this.redisConn.on('error', () => {
            this.redisBackoffUntil = Date.now() + 60_000;
          });
        }
      } catch {
        this.redisBackoffUntil = Date.now() + 60_000;
        return null;
      }
    }
    return this.redisConn;
  }

  private getBullQueue(name: VoiceQueueName | 'voice-dlq'): Queue | null {
    const conn = this.getRedisConnection();
    if (!conn) return null;
    if (!this.bullQueues[name]) {
      this.bullQueues[name] = new Queue(name, {
        connection: conn as any,
        prefix: getVoiceQueuePrefix(),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 500,
          removeOnFail: 1000,
        },
      });
    }
    return this.bullQueues[name]!;
  }

  public async enqueueRecordingIngest(
    payload: RecordingIngestPayload
  ): Promise<{ enqueued: boolean; duplicate: boolean; jobId: string }> {
    if (!payload.tenantId) {
      return { enqueued: false, duplicate: false, jobId: '' };
    }
    const jobId = `${payload.callSid}:${payload.recordingSid}`;
    const q = this.getBullQueue('recording-ingest');
    if (q) {
      try {
        const existing = await q.getJob(jobId);
        if (existing) return { enqueued: false, duplicate: true, jobId };
        await q.add('ingest', payload, { jobId });
        return { enqueued: true, duplicate: false, jobId };
      } catch {
        this.redisBackoffUntil = Date.now() + 60_000;
      }
    }
    const res = await this.recordingIngestMem.add(jobId, payload);
    return { ...res, jobId };
  }

  public async enqueuePostCallAnalysis(
    payload: PostCallAnalysisPayload
  ): Promise<{ enqueued: boolean; duplicate: boolean; jobId: string }> {
    if (!payload.tenantId) {
      return { enqueued: false, duplicate: false, jobId: '' };
    }
    const jobId = `analysis:${payload.callSid}:${payload.recordingSid || 'call'}`;
    const q = this.getBullQueue('post-call-analysis');
    if (q) {
      try {
        const existing = await q.getJob(jobId);
        if (existing) return { enqueued: false, duplicate: true, jobId };
        await q.add('analyze', payload, { jobId });
        return { enqueued: true, duplicate: false, jobId };
      } catch {
        this.redisBackoffUntil = Date.now() + 60_000;
      }
    }
    const res = await this.postCallAnalysisMem.add(jobId, payload);
    return { ...res, jobId };
  }

  public async enqueueCrmSync(
    payload: CrmSyncPayload
  ): Promise<{ enqueued: boolean; duplicate: boolean; jobId: string }> {
    if (!payload.tenantId) {
      return { enqueued: false, duplicate: false, jobId: '' };
    }
    const safePayload: CrmSyncPayload = {
      ...payload,
      summary: redactPiiForStorage(payload.summary),
      ...(payload.nextAction ? { nextAction: redactPiiForStorage(payload.nextAction) } : {}),
    };
    const jobId = `crm:${payload.callSid}`;
    const q = this.getBullQueue('crm-sync');
    if (q) {
      try {
        const existing = await q.getJob(jobId);
        if (existing) return { enqueued: false, duplicate: true, jobId };
        await q.add('sync', safePayload, { jobId });
        return { enqueued: true, duplicate: false, jobId };
      } catch {
        this.redisBackoffUntil = Date.now() + 60_000;
      }
    }
    const res = await this.crmSyncMem.add(jobId, safePayload);
    return { ...res, jobId };
  }

  public async pushToDlq(entry: DlqEntry): Promise<void> {
    this.dlq.push(entry);
    const q = this.getBullQueue('voice-dlq');
    if (q) {
      await q.add(entry.queue, entry, { jobId: `dlq:${entry.queue}:${entry.jobId}` });
    }
  }

  public async getHealth(): Promise<{
    mode: 'bullmq' | 'in_memory';
    dlqCount: number;
    queues: Record<VoiceQueueName, QueueHealthMetrics>;
  }> {
    if (this.shouldUseBullMq()) {
      const names: VoiceQueueName[] = ['recording-ingest', 'post-call-analysis', 'crm-sync'];
      const firstQueue = this.getBullQueue('recording-ingest');
      if (firstQueue) {
        try {
          const withTimeout = <T>(p: Promise<T>, ms = 2000): Promise<T> =>
            Promise.race([
              p,
              new Promise<never>((_res, rej) => setTimeout(() => rej(new Error('Queue health timeout')), ms)),
            ]);
          const entries: Record<string, QueueHealthMetrics> = {};
          for (const name of names) {
            const q = this.getBullQueue(name);
            if (!q) throw new Error('Queue unavailable');
            const [counts, waiting] = await withTimeout(
              Promise.all([
                q.getJobCounts('waiting', 'active', 'completed', 'failed'),
                q.getWaiting(0, 0),
              ])
            );
            const oldestAgeMs = waiting[0]?.timestamp ? Date.now() - waiting[0].timestamp : 0;
            entries[name] = {
              depth: counts.waiting || 0,
              active: counts.active || 0,
              completed: counts.completed || 0,
              failed: counts.failed || 0,
              oldestAgeMs,
            };
          }
          const dlqQueue = this.getBullQueue('voice-dlq');
          const dlqCounts = dlqQueue
            ? await withTimeout(dlqQueue.getJobCounts('waiting', 'failed'))
            : { waiting: 0, failed: 0 };
          return {
            mode: 'bullmq',
            dlqCount: (dlqCounts.waiting || 0) + (dlqCounts.failed || 0),
            queues: entries as Record<VoiceQueueName, QueueHealthMetrics>,
          };
        } catch {
          this.redisBackoffUntil = Date.now() + 60_000;
        }
      }
    }

    return {
      mode: 'in_memory',
      dlqCount: this.dlq.length,
      queues: {
        'recording-ingest': this.recordingIngestMem.getMetrics(),
        'post-call-analysis': this.postCallAnalysisMem.getMetrics(),
        'crm-sync': this.crmSyncMem.getMetrics(),
      },
    };
  }

  public getDlqEntries(): DlqEntry[] {
    return [...this.dlq];
  }

  public async replayDlq(jobId?: string): Promise<{ replayed: number; remaining: number }> {
    const toReplay = jobId ? this.dlq.filter((e) => e.jobId === jobId) : [...this.dlq];
    let replayed = 0;

    for (const entry of toReplay) {
      const idx = this.dlq.indexOf(entry);
      if (idx !== -1) this.dlq.splice(idx, 1);

      if (entry.queue === 'recording-ingest') {
        const p = entry.payload as RecordingIngestPayload;
        await this.recordingIngestMem.replay(entry.jobId, p);
        replayed++;
      } else if (entry.queue === 'post-call-analysis') {
        const p = entry.payload as PostCallAnalysisPayload;
        await this.postCallAnalysisMem.replay(entry.jobId, p);
        replayed++;
      } else if (entry.queue === 'crm-sync') {
        const p = entry.payload as CrmSyncPayload;
        await this.crmSyncMem.replay(entry.jobId, p);
        replayed++;
      }
    }

    return { replayed, remaining: this.dlq.length };
  }
}

export const voiceQueues = new VoiceQueuesManager();
