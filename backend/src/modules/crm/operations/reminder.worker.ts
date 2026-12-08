import { Queue, Worker, Job } from 'bullmq';
import {
  createDedicatedRedisConnection,
  getOrCreateSharedRedisClient,
} from '../../../config/redis';
import { operationsService } from './operations.service';
export {
  reminderDeliveryRegistry,
  computeReminderBackoffMs,
  ReminderDeliveryRegistry,
  type ReminderDeliveryProvider,
  type ReminderDeliveryResult,
} from './reminder.delivery';

const REMINDER_QUEUE_NAME = 'crm-due-reminders';

export class ReminderWorker {
  private queue: Queue<{ reminderId: string; tenantId: string }> | null = null;
  private worker: Worker<{ reminderId: string; tenantId: string }> | null = null;
  private workerRedis: any = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private started = false;

  public start(pollIntervalMs = 15_000): void {
    if (this.started) return;
    this.started = true;

    const producerConn = getOrCreateSharedRedisClient('bullmq-producer');
    if (producerConn && process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
      this.queue = new Queue(REMINDER_QUEUE_NAME, {
        connection: producerConn,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 30_000 },
          removeOnComplete: 500,
          removeOnFail: 1000,
        },
      });
      this.workerRedis = createDedicatedRedisConnection('crm-reminders');
      if (this.workerRedis) {
        this.worker = new Worker(
          REMINDER_QUEUE_NAME,
          async (job: Job<{ reminderId: string; tenantId: string }>) => {
            await operationsService.processReminder(
              job.data.reminderId,
              'crm-reminder-worker',
              job.data.tenantId
            );
          },
          { connection: this.workerRedis, concurrency: 5 }
        );
      }
    }

    this.pollTimer = setInterval(() => {
      void this.pollAndDispatchDueReminders().catch(() => {});
    }, pollIntervalMs);
    this.pollTimer.unref?.();
  }

  public async pollAndDispatchDueReminders(limit = 20): Promise<number> {
    const claimed = await operationsService.claimDueReminders(limit, 'crm-reminder-worker');
    if (!claimed.length) return 0;

    for (const job of claimed) {
      if (this.queue) {
        await this.queue.add(
          'deliver-reminder',
          { reminderId: job.id, tenantId: job.tenantId },
          { jobId: `rem_${job.id}_${job.retryCount || 0}` }
        );
      } else {
        await operationsService.processReminder(job.id, 'crm-reminder-worker', job.tenantId);
      }
    }
    return claimed.length;
  }

  public isRunning(): boolean {
    return this.started;
  }

  public async stop(): Promise<void> {
    this.started = false;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.worker) {
      await this.worker.close().catch(() => {});
      this.worker = null;
    }
    if (this.queue) {
      await this.queue.close().catch(() => {});
      this.queue = null;
    }
    if (this.workerRedis) {
      try {
        await this.workerRedis.quit();
      } catch {
        try {
          this.workerRedis.disconnect();
        } catch {}
      }
      this.workerRedis = null;
    }
  }
}

export const reminderWorker = new ReminderWorker();
