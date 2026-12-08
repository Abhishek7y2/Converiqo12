import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ScheduledFollowUpJobPayload } from './followup.types';

export const VOICE_FOLLOWUP_QUEUE_NAME = 'voice-followup-callbacks';

export function computeBackoffWithJitterMs(
  attempt: number,
  baseDelayMs = 30_000,
  maxDelayMs = 15 * 60_000
): number {
  const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempt - 1)));
  const jitter = Math.floor(Math.random() * Math.min(5_000, exp * 0.25));
  return exp + jitter;
}

export class FollowUpSchedulerService {
  private queue: Queue<ScheduledFollowUpJobPayload> | null = null;
  private connection: IORedis | null = null;
  private inMemoryJobs = new Map<string, ScheduledFollowUpJobPayload & { delayMs: number; enqueuedAt: string }>();

  private ensureQueue(): Queue<ScheduledFollowUpJobPayload> | null {
    if (this.queue) return this.queue;
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl || process.env.NODE_ENV === 'test') {
      return null;
    }

    this.connection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });

    this.queue = new Queue<ScheduledFollowUpJobPayload>(VOICE_FOLLOWUP_QUEUE_NAME, {
      connection: this.connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 30_000,
        },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    });
    return this.queue;
  }

  async scheduleCallbackJob(
    payload: Omit<ScheduledFollowUpJobPayload, 'jobId'>,
    nowMs = Date.now()
  ): Promise<{ jobId: string; delayMs: number; backend: 'bullmq' | 'memory' }> {
    const jobId = `followup_${payload.tenantId}_${payload.idempotencyKey}`;
    const targetMs = new Date(payload.scheduledAt).getTime();
    const delayMs = Math.max(0, targetMs - nowMs);
    const fullPayload: ScheduledFollowUpJobPayload = {
      ...payload,
      jobId,
      attempt: payload.attempt ?? 1,
      maxAttempts: payload.maxAttempts ?? 3,
    };

    const bullQueue = this.ensureQueue();
    if (bullQueue) {
      await bullQueue.add('execute-followup', fullPayload, {
        jobId,
        delay: delayMs,
      });
      return { jobId, delayMs, backend: 'bullmq' };
    }

    // Deduplicated in-memory fallback
    if (!this.inMemoryJobs.has(jobId)) {
      this.inMemoryJobs.set(jobId, {
        ...fullPayload,
        delayMs,
        enqueuedAt: new Date(nowMs).toISOString(),
      });
    }
    return { jobId, delayMs, backend: 'memory' };
  }

  getInMemoryJobs(): Array<ScheduledFollowUpJobPayload & { delayMs: number; enqueuedAt: string }> {
    return Array.from(this.inMemoryJobs.values());
  }

  clearInMemoryJobs(): void {
    this.inMemoryJobs.clear();
  }

  async close(): Promise<void> {
    if (this.queue) {
      await this.queue.close();
      this.queue = null;
    }
    if (this.connection) {
      await this.connection.quit();
      this.connection = null;
    }
  }
}

export const followUpSchedulerService = new FollowUpSchedulerService();
