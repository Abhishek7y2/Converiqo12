import { IWorkflowQueue } from './workflow-queue.interface';
import { WorkflowExecutionService } from './workflow-execution.service';
import { WorkflowOutboxWorker } from './workflow-outbox.service';
import { env } from '../../../config/env';

export class WorkflowExecutionWorker {
  private isRunning = false;

  constructor(
    private readonly queue: IWorkflowQueue,
    private readonly executionService: WorkflowExecutionService,
    private readonly outboxWorker: WorkflowOutboxWorker
  ) {}

  public async start(): Promise<void> {
    if (!env.WORKFLOW_EXECUTION_ENABLED) {
      console.log('[WorkflowExecutionWorker] Execution is disabled (WORKFLOW_EXECUTION_ENABLED=false); worker will not start.');
      return;
    }

    if (this.isRunning) return;
    this.isRunning = true;

    // Start consuming queue jobs
    await this.queue.startWorker(async (jobData) => {
      await this.executionService.processExecutionJob(jobData);
    });

    // Start draining transactional outbox
    this.outboxWorker.start();
    console.log('[WorkflowExecutionWorker] Workflow execution worker and outbox dispatcher started.');
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) return;
    this.isRunning = false;

    await this.outboxWorker.stop();
    await this.queue.stopWorker();
    console.log('[WorkflowExecutionWorker] Workflow execution worker stopped.');
  }

  public async health() {
    const queueHealthy = await this.queue.isHealthy();
    return {
      running: this.isRunning,
      enabled: env.WORKFLOW_EXECUTION_ENABLED,
      queueHealthy,
    };
  }
}
