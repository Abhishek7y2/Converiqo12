import { BullMQWorkflowQueue } from './bullmq-workflow-queue';
import { TestWorkflowQueueDouble } from './test-workflow-queue';
import { IWorkflowQueue } from './workflow-queue.interface';
import { WorkflowOutboxService, WorkflowOutboxWorker } from './workflow-outbox.service';
import { WorkflowExecutionService } from './workflow-execution.service';
import { WorkflowExecutionWorker } from './workflow-execution.worker';
import { prisma } from '../../../config/database';
import { env } from '../../../config/env';

// Create queue instance: in test mode or when REDIS_URL/HOST not configured, use test double if desired
let queueInstance: IWorkflowQueue;

if (process.env.NODE_ENV === 'test') {
  queueInstance = new TestWorkflowQueueDouble({ autoProcess: false });
} else {
  queueInstance = new BullMQWorkflowQueue();
}

export const workflowQueue = queueInstance;
export const workflowOutboxService = new WorkflowOutboxService(prisma, workflowQueue);
export const workflowOutboxWorker = new WorkflowOutboxWorker(workflowOutboxService);
export const workflowExecutionService = new WorkflowExecutionService(prisma, workflowQueue, workflowOutboxService);
export const workflowExecutionWorker = new WorkflowExecutionWorker(
  workflowQueue,
  workflowExecutionService,
  workflowOutboxWorker
);

export * from './workflow-queue.interface';
export * from './test-workflow-queue';
export * from './bullmq-workflow-queue';
export * from './workflow-outbox.service';
export * from './workflow-execution.service';
export * from './workflow-execution.worker';
export * from './condition-evaluator';
export * from './action-dispatcher';
