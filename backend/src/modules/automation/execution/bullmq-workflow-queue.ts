import { Queue, Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { IWorkflowQueue, WorkflowJobData } from './workflow-queue.interface';
import { env } from '../../../config/env';

export class BullMQWorkflowQueue implements IWorkflowQueue {
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private redisConnection: Redis | null = null;
  private isShuttingDown = false;

  constructor(private readonly queueName = 'converiqo-workflow-executions') {}

  private getRedisOptions() {
    if (env.REDIS_URL) {
      return env.REDIS_URL;
    }
    return {
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      commandTimeout: 3000,
    };
  }

  private getClient(): Redis {
    if (!this.redisConnection) {
      const opts = this.getRedisOptions();
      if (typeof opts === 'string') {
        this.redisConnection = new Redis(opts, {
          maxRetriesPerRequest: null,
          enableReadyCheck: false,
          commandTimeout: 3000,
        });
      } else {
        this.redisConnection = new Redis(opts);
      }
    }
    return this.redisConnection;
  }

  private getQueue(): Queue {
    if (!this.queue) {
      this.queue = new Queue(this.queueName, {
        connection: this.getClient() as any,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      });
    }
    return this.queue;
  }

  public async enqueueJob(jobData: WorkflowJobData, delayMs = 0): Promise<string> {
    if (this.isShuttingDown) {
      throw new Error('QUEUE_SHUTTING_DOWN: Cannot enqueue job during worker shutdown');
    }
    const q = this.getQueue();
    const jobId = `${jobData.executionId}${jobData.nodeId ? `-${jobData.nodeId}` : ''}-${Date.now()}`;
    const job = await q.add(
      'execute-workflow',
      jobData,
      {
        jobId,
        delay: delayMs > 0 ? delayMs : undefined,
      }
    );
    return job.id || jobId;
  }

  public async startWorker(handler: (job: WorkflowJobData) => Promise<void>): Promise<void> {
    if (this.worker) return;
    this.isShuttingDown = false;

    this.worker = new Worker(
      this.queueName,
      async (job: Job) => {
        await handler(job.data as WorkflowJobData);
      },
      {
        connection: this.getClient() as any,
        concurrency: 5,
      }
    );

    this.worker.on('failed', (job, err) => {
      console.warn(`[BullMQWorker] Job ${job?.id} failed: ${err.message}`);
    });
  }

  public async stopWorker(): Promise<void> {
    this.isShuttingDown = true;
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
  }

  public async isHealthy(): Promise<boolean> {
    try {
      const client = this.getClient();
      const pong = await Promise.race([
        client.ping(),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('BullMQ Redis PING timeout')), 2000),
        ),
      ]);
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  public async close(): Promise<void> {
    await this.stopWorker();
    if (this.queue) {
      await this.queue.close();
      this.queue = null;
    }
    if (this.redisConnection) {
      await this.redisConnection.quit().catch(() => {});
      this.redisConnection = null;
    }
  }
}
