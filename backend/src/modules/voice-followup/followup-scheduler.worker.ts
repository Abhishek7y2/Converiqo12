import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { followUpExecutionService } from './followup-execution.service';
import { VOICE_FOLLOWUP_QUEUE_NAME } from './followup-scheduler.service';
import { FollowUpExecutionOutcome, ScheduledFollowUpJobPayload } from './followup.types';

export class FollowUpSchedulerWorker {
  private worker: Worker<ScheduledFollowUpJobPayload, FollowUpExecutionOutcome> | null = null;
  private connection: IORedis | null = null;

  start(): void {
    if (this.worker) return;
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl || process.env.NODE_ENV === 'test') {
      return;
    }

    this.connection = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });

    this.worker = new Worker<ScheduledFollowUpJobPayload, FollowUpExecutionOutcome>(
      VOICE_FOLLOWUP_QUEUE_NAME,
      async (job: Job<ScheduledFollowUpJobPayload>) => {
        return this.processJob(job.data);
      },
      {
        connection: this.connection,
        concurrency: 5,
      }
    );
  }

  async processJob(
    payload: ScheduledFollowUpJobPayload,
    now = new Date()
  ): Promise<FollowUpExecutionOutcome> {
    return followUpExecutionService.executeScheduledFollowUp(payload, now);
  }

  async stop(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    if (this.connection) {
      await this.connection.quit();
      this.connection = null;
    }
  }
}

export const followUpSchedulerWorker = new FollowUpSchedulerWorker();
