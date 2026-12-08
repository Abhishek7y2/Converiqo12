import { PrismaClient, Prisma } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../config/database';
import { IWorkflowQueue } from './workflow-queue.interface';
import { env } from '../../../config/env';

export interface CreateOutboxParams {
  tenantId: string;
  executionId: string;
  workflowId: string;
  eventType: string;
  payload: any;
}

export class WorkflowOutboxService {
  constructor(
    private readonly prisma: PrismaClient = defaultPrisma,
    private queue: IWorkflowQueue | null = null
  ) {}

  public setQueue(queue: IWorkflowQueue) {
    this.queue = queue;
  }

  /**
   * Insert outbox entry within an existing Prisma transaction to ensure atomicity with execution creation.
   */
  public async recordOutboxEntry(
    tx: Prisma.TransactionClient,
    params: CreateOutboxParams
  ) {
    return tx.workflowOutbox.create({
      data: {
        tenantId: params.tenantId,
        executionId: params.executionId,
        eventType: params.eventType,
        payload: {
          ...params.payload,
          workflowId: params.workflowId,
        },
        status: 'PENDING',
        attempts: 0,
        scheduledAt: new Date(),
      },
    });
  }

  /**
   * Drain pending outbox records and enqueue them into BullMQ.
   * If enqueueing succeeds, mark as DISPATCHED.
   * If enqueueing fails, increment attempts, record error, and fail closed.
   */
  public async dispatchPendingOutbox(limit = 20): Promise<{
    processed: number;
    dispatched: number;
    failed: number;
  }> {
    if (!this.queue) {
      return { processed: 0, dispatched: 0, failed: 0 };
    }

    const pendingEntries = await this.prisma.workflowOutbox.findMany({
      where: {
        status: 'PENDING',
        scheduledAt: { lte: new Date() },
        attempts: { lt: 5 }, // Max 5 delivery attempts to queue
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: {
        execution: true,
      },
    });

    let dispatched = 0;
    let failed = 0;

    for (const entry of pendingEntries) {
      try {
        const payload = (entry.payload as any) || {};
        await this.queue.enqueueJob({
          executionId: entry.executionId,
          tenantId: entry.tenantId,
          workflowId: entry.execution?.workflowId || payload.workflowId,
          attempt: entry.attempts + 1,
        });

        await this.prisma.workflowOutbox.update({
          where: { id: entry.id },
          data: {
            status: 'DISPATCHED',
            dispatchedAt: new Date(),
            attempts: { increment: 1 },
          },
        });
        dispatched++;
      } catch (err: any) {
        failed++;
        const nextAttempts = entry.attempts + 1;
        await this.prisma.workflowOutbox.update({
          where: { id: entry.id },
          data: {
            status: nextAttempts >= 5 ? 'FAILED' : 'PENDING',
            attempts: nextAttempts,
            lastError: err?.message || 'Failed to dispatch to workflow queue',
            // Simple exponential backoff for outbox retry: 2^attempts seconds
            scheduledAt: new Date(Date.now() + Math.pow(2, nextAttempts) * 1000),
          },
        });
      }
    }

    return { processed: pendingEntries.length, dispatched, failed };
  }
}

export class WorkflowOutboxWorker {
  private running = false;
  private loopPromise: Promise<void> | null = null;

  constructor(
    private readonly service: WorkflowOutboxService,
    private readonly pollMs = env.WORKFLOW_OUTBOX_POLL_MS || 1000
  ) {}

  public start() {
    if (this.running) return;
    this.running = true;
    this.loopPromise = this.runLoop();
  }

  public async stop() {
    this.running = false;
    await this.loopPromise;
    this.loopPromise = null;
  }

  private async runLoop() {
    while (this.running) {
      try {
        const res = await this.service.dispatchPendingOutbox();
        if (res.processed > 0 && res.dispatched > 0) {
          // Process next batch immediately if there were items
          continue;
        }
      } catch (err: any) {
        console.warn(`[WorkflowOutboxWorker] Error during outbox dispatch: ${err.message}`);
      }
      await new Promise((resolve) => setTimeout(resolve, this.pollMs));
    }
  }
}
