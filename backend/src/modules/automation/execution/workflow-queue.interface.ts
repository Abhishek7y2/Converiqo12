/**
 * Workflow Execution Queue Types and Interface
 * Converiqo Enterprise — Sprint 14 Milestone 14.2
 */

export interface WorkflowJobData {
  executionId: string;
  tenantId: string;
  workflowId: string;
  nodeId?: string; // Optional: specific node to resume, e.g. after DELAY
  attempt: number;
}

export interface IWorkflowQueue {
  /**
   * Enqueue a job for workflow execution, optionally with a durable delay in milliseconds.
   */
  enqueueJob(job: WorkflowJobData, delayMs?: number): Promise<string>;

  /**
   * Start worker consumption with the supplied job processor.
   */
  startWorker(handler: (job: WorkflowJobData) => Promise<void>): Promise<void>;

  /**
   * Gracefully stop the worker.
   */
  stopWorker(): Promise<void>;

  /**
   * Check connection health and availability.
   */
  isHealthy(): Promise<boolean>;

  /**
   * Disconnect and cleanup resources.
   */
  close(): Promise<void>;
}
