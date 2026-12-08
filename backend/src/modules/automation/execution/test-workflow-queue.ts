import { IWorkflowQueue, WorkflowJobData } from './workflow-queue.interface';

export interface EnqueuedJobItem {
  id: string;
  data: WorkflowJobData;
  delayMs: number;
  enqueuedAt: number;
  availableAt: number;
}

/**
 * Clearly labeled deterministic test double for IWorkflowQueue.
 * Used exclusively for deterministic unit and integration testing without live Redis.
 */
export class TestWorkflowQueueDouble implements IWorkflowQueue {
  public jobs: EnqueuedJobItem[] = [];
  public completedJobs: EnqueuedJobItem[] = [];
  public failedJobs: Array<{ item: EnqueuedJobItem; error: Error }> = [];
  public isWorkerRunning = false;
  public simulateFailure = false;
  public failureMessage = 'Simulated Redis/BullMQ connection failure';
  private handler: ((job: WorkflowJobData) => Promise<void>) | null = null;
  private autoProcess = true;
  private currentTime = 0;

  constructor(options?: { autoProcess?: boolean }) {
    this.autoProcess = options?.autoProcess ?? true;
  }

  public setSimulateFailure(fail: boolean, message?: string) {
    this.simulateFailure = fail;
    if (message) this.failureMessage = message;
  }

  public setAutoProcess(auto: boolean) {
    this.autoProcess = auto;
  }

  public advanceTime(ms: number) {
    this.currentTime += ms;
  }

  public async enqueueJob(jobData: WorkflowJobData, delayMs = 0): Promise<string> {
    if (this.simulateFailure) {
      throw new Error(this.failureMessage);
    }
    const jobId = `test-job-${jobData.executionId}-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const now = this.currentTime || Date.now();
    const item: EnqueuedJobItem = {
      id: jobId,
      data: jobData,
      delayMs,
      enqueuedAt: now,
      availableAt: now + delayMs,
    };
    this.jobs.push(item);

    // If worker is running, delayMs is 0, and autoProcess is enabled, process immediately
    if (this.isWorkerRunning && this.handler && delayMs === 0 && this.autoProcess) {
      // Process in next tick
      queueMicrotask(() => {
        this.processJob(item).catch(() => {});
      });
    }

    return jobId;
  }

  public async startWorker(handler: (job: WorkflowJobData) => Promise<void>): Promise<void> {
    this.handler = handler;
    this.isWorkerRunning = true;

    if (this.autoProcess) {
      await this.drainAvailableJobs();
    }
  }

  public async stopWorker(): Promise<void> {
    this.isWorkerRunning = false;
    this.handler = null;
  }

  public async isHealthy(): Promise<boolean> {
    return !this.simulateFailure;
  }

  public async close(): Promise<void> {
    await this.stopWorker();
    this.jobs = [];
  }

  public async drainAvailableJobs(): Promise<number> {
    if (!this.handler) return 0;
    const now = this.currentTime || Date.now();
    const available = this.jobs.filter((j) => j.availableAt <= now);
    let count = 0;
    for (const item of available) {
      await this.processJob(item);
      count++;
    }
    return count;
  }

  public async processJob(item: EnqueuedJobItem): Promise<void> {
    if (!this.handler) return;
    const index = this.jobs.indexOf(item);
    if (index !== -1) {
      this.jobs.splice(index, 1);
    }
    try {
      await this.handler(item.data);
      this.completedJobs.push(item);
    } catch (err: any) {
      this.failedJobs.push({ item, error: err });
      throw err;
    }
  }

  public clear() {
    this.jobs = [];
    this.completedJobs = [];
    this.failedJobs = [];
    this.simulateFailure = false;
  }
}
