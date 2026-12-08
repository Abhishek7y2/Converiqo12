import { crmOutboxService } from './crm-outbox.service';

export interface OutboxWorkerHealth {
  started: boolean;
  isFlushing: boolean;
  lastRunAt: string | null;
  lastError: string | null;
  totalPublished: number;
  totalRetried: number;
  totalDeadLettered: number;
  pendingCount: number;
  deadLetterCount: number;
}

export class CrmOutboxWorker {
  private timer: NodeJS.Timeout | null = null;
  private started = false;
  private isFlushing = false;
  private inFlightPromise: Promise<{
    skipped: boolean;
    published: number;
    retried: number;
    deadLettered: number;
  }> | null = null;

  private lastRunAt: string | null = null;
  private lastError: string | null = null;
  private totalPublished = 0;
  private totalRetried = 0;
  private totalDeadLettered = 0;
  private lastPendingCount = 0;
  private lastDeadLetterCount = 0;

  public start(pollIntervalMs = 5_000, batchSize = 50): void {
    if (this.started) return;
    this.started = true;

    // Immediate catch-up tick on startup to recover any PENDING_PUBLISH events left after a crash
    void this.runOnce(batchSize).catch(() => {});

    this.timer = setInterval(() => {
      void this.runOnce(batchSize).catch(() => {});
    }, pollIntervalMs);
    this.timer.unref?.();
  }

  public async runOnce(batchSize = 50): Promise<{
    skipped: boolean;
    published: number;
    retried: number;
    deadLettered: number;
  }> {
    if (this.isFlushing) {
      return { skipped: true, published: 0, retried: 0, deadLettered: 0 };
    }

    this.isFlushing = true;
    const promise = (async () => {
      try {
        const result = await crmOutboxService.flushPending(batchSize);
        this.totalPublished += result.published;
        this.totalRetried += result.retried;
        this.totalDeadLettered += result.deadLettered;
        this.lastRunAt = new Date().toISOString();
        this.lastError = null;

        const counts = await crmOutboxService.getCounts();
        this.lastPendingCount = counts.pendingCount;
        this.lastDeadLetterCount = counts.deadLetterCount;

        if (counts.deadLetterCount > 0 && result.deadLettered > 0) {
          console.warn(
            `[CrmOutboxWorker] ${result.deadLettered} event(s) moved to DEAD_LETTER (total dead-letter: ${counts.deadLetterCount})`
          );
        }

        return { skipped: false, ...result };
      } catch (err: any) {
        this.lastRunAt = new Date().toISOString();
        this.lastError = err?.message || 'Outbox flush failed';
        return { skipped: false, published: 0, retried: 0, deadLettered: 0 };
      } finally {
        this.isFlushing = false;
        this.inFlightPromise = null;
      }
    })();

    this.inFlightPromise = promise;
    return promise;
  }

  public async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.started = false;
    if (this.inFlightPromise) {
      await this.inFlightPromise.catch(() => {});
    }
  }

  public async getHealth(): Promise<OutboxWorkerHealth> {
    try {
      const counts = await crmOutboxService.getCounts();
      this.lastPendingCount = counts.pendingCount;
      this.lastDeadLetterCount = counts.deadLetterCount;
    } catch {
      // Keep last known counts if DB is temporarily unreachable
    }

    return {
      started: this.started,
      isFlushing: this.isFlushing,
      lastRunAt: this.lastRunAt,
      lastError: this.lastError,
      totalPublished: this.totalPublished,
      totalRetried: this.totalRetried,
      totalDeadLettered: this.totalDeadLettered,
      pendingCount: this.lastPendingCount,
      deadLetterCount: this.lastDeadLetterCount,
    };
  }
}

export const crmOutboxWorker = new CrmOutboxWorker();
