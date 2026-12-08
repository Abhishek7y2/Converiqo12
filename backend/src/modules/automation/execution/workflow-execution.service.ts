import { PrismaClient, Prisma } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../config/database';
import { env } from '../../../config/env';
import { AppError } from '../../../middleware/errorHandler';
import { IWorkflowQueue, WorkflowJobData } from './workflow-queue.interface';
import { WorkflowOutboxService } from './workflow-outbox.service';
import { evaluateCondition } from './condition-evaluator';
import { actionDispatcher } from './action-dispatcher';
import {
  ALLOWED_TRIGGER_TYPES,
  EVENT_TO_TRIGGER_TYPE_MAP,
} from '../automation.schema';

export interface PublishEventParams {
  tenantId: string;
  eventType: string;
  payload: Record<string, any>;
  idempotencyKey?: string;
}

export class WorkflowExecutionService {
  constructor(
    private readonly prisma: PrismaClient = defaultPrisma,
    private readonly queue: IWorkflowQueue | null = null,
    private readonly outboxService: WorkflowOutboxService = new WorkflowOutboxService(defaultPrisma, queue)
  ) {}

  /**
   * Trusted internal event publishing interface.
   * Normalizes event type, identifies eligible active workflows, creates immutable
   * execution snapshots, and schedules execution through the transactional outbox.
   */
  public async publishEvent(params: {
    tenantId: string;
    eventType: string;
    payload: Record<string, any>;
    idempotencyKey?: string;
  }) {
    if (!env.WORKFLOW_EXECUTION_ENABLED) {
      throw new AppError(
        'Workflow execution engine is disabled by server configuration feature flag (WORKFLOW_EXECUTION_ENABLED=false).',
        503,
        'WORKFLOW_EXECUTION_DISABLED'
      );
    }

    if (!params.tenantId) {
      throw new AppError('Tenant ID is required for event publishing', 400, 'TENANT_REQUIRED');
    }

    // Normalize event type: support canonical (e.g. lead.created) and frontend aliases (ON_LEAD_CREATION)
    let normalizedTriggerType = params.eventType;
    if (EVENT_TO_TRIGGER_TYPE_MAP[params.eventType]) {
      normalizedTriggerType = EVENT_TO_TRIGGER_TYPE_MAP[params.eventType];
    }

    if (!ALLOWED_TRIGGER_TYPES.includes(normalizedTriggerType as any)) {
      throw new AppError(
        `Event type "${params.eventType}" is not an approved trigger event type.`,
        400,
        'INVALID_EVENT_TYPE'
      );
    }

    // Check idempotency if idempotencyKey is supplied
    if (params.idempotencyKey) {
      const existing = await this.prisma.workflowExecution.findFirst({
        where: {
          tenantId: params.tenantId,
          idempotencyKey: params.idempotencyKey,
        },
      });
      if (existing) {
        return [existing];
      }
    }

    // Query active, non-deleted workflows matching trigger type
    const activeWorkflows = await this.prisma.automationWorkflow.findMany({
      where: {
        tenantId: params.tenantId,
        isActive: true,
        deletedAt: null,
        triggerType: normalizedTriggerType,
      },
      include: {
        nodes: true,
        connections: true,
      },
    });

    if (activeWorkflows.length === 0) {
      return [];
    }

    const createdExecutions = [];

    // For each matching workflow, create execution snapshot and transactional outbox entry
    for (const workflow of activeWorkflows) {
      const execution = await this.prisma.$transaction(async (tx) => {
        const snapshot = {
          workflowId: workflow.id,
          version: workflow.version,
          name: workflow.name,
          triggerType: workflow.triggerType,
          nodes: workflow.nodes.map((n) => ({
            id: n.id,
            nodeType: n.nodeType,
            config: n.config,
            positionX: n.positionX,
            positionY: n.positionY,
          })),
          connections: workflow.connections.map((c) => ({
            id: c.id,
            sourceNodeId: c.sourceNodeId,
            targetNodeId: c.targetNodeId,
            sourceHandle: c.sourceHandle,
            fromAnchor: c.fromAnchor,
            toAnchor: c.toAnchor,
          })),
        };

        const execRecord = await tx.workflowExecution.create({
          data: {
            tenantId: params.tenantId,
            workflowId: workflow.id,
            workflowVersion: workflow.version,
            workflowSnapshot: snapshot as any,
            triggerType: normalizedTriggerType,
            triggerPayload: params.payload,
            status: 'QUEUED',
            idempotencyKey: params.idempotencyKey || null,
            attemptCount: 0,
          },
        });

        await this.outboxService.recordOutboxEntry(tx, {
          tenantId: params.tenantId,
          executionId: execRecord.id,
          workflowId: workflow.id,
          eventType: normalizedTriggerType,
          payload: params.payload,
        });

        return execRecord;
      });

      createdExecutions.push(execution);
    }

    // Try to dispatch outbox immediately if queue is available
    if (this.queue) {
      await this.outboxService.dispatchPendingOutbox().catch(() => {});
    }

    return createdExecutions;
  }

  /**
   * Process a workflow job received from BullMQ or outbox worker.
   */
  public async processExecutionJob(jobData: WorkflowJobData): Promise<void> {
    if (!env.WORKFLOW_EXECUTION_ENABLED) {
      return;
    }

    const execution = await this.prisma.workflowExecution.findFirst({
      where: {
        id: jobData.executionId,
        tenantId: jobData.tenantId,
      },
    });

    if (!execution) {
      return;
    }

    // Terminal statuses are never re-executed (idempotent exit)
    if (['SUCCEEDED', 'FAILED', 'CANCELLED'].includes(execution.status)) {
      return;
    }

    const snapshot = execution.workflowSnapshot as any;
    if (!snapshot || !Array.isArray(snapshot.nodes)) {
      await this.markExecutionFailed(
        execution.id,
        'INVALID_WORKFLOW_SNAPSHOT',
        'Workflow snapshot is corrupted or missing nodes'
      );
      return;
    }

    const nodes: any[] = snapshot.nodes;
    const connections: any[] = snapshot.connections || [];
    const nodeMap = new Map<string, any>(nodes.map((n) => [n.id, n]));

    // Check existing node execution records
    const existingNodeExecs = await this.prisma.workflowNodeExecution.findMany({
      where: { executionId: execution.id },
    });
    const nodeExecMap = new Map<string, any>(existingNodeExecs.map((ne) => [ne.nodeId, ne]));

    try {
      // Update execution status to RUNNING if not already
      if (execution.status === 'QUEUED' || execution.status === 'WAITING') {
      await this.prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
          status: 'RUNNING',
          startedAt: execution.startedAt || new Date(),
          attemptCount: { increment: 1 },
        },
      });
    }

    // Determine starting points
    const queueToProcess: string[] = [];

    if (jobData.nodeId) {
      // Resuming after a DELAY node
      const resumingNode = nodeMap.get(jobData.nodeId);
      if (resumingNode) {
        // Mark the delay node as SUCCEEDED
        await this.recordNodeSuccess(execution.id, execution.tenantId, resumingNode, {
          resumedAt: new Date().toISOString(),
        });
        // Enqueue its outgoing targets
        const outgoing = connections.filter((c) => c.sourceNodeId === resumingNode.id);
        for (const conn of outgoing) {
          queueToProcess.push(conn.targetNodeId);
        }
      }
    } else {
      // Find root trigger node
      const triggerNode = nodes.find((n) => n.nodeType === 'TRIGGER');
      if (!triggerNode) {
        await this.markExecutionFailed(execution.id, 'MISSING_TRIGGER_NODE', 'Root trigger node not found');
        return;
      }
      queueToProcess.push(triggerNode.id);
    }

    const processedInThisRun = new Set<string>();

    while (queueToProcess.length > 0) {
      const currentNodeId = queueToProcess.shift()!;
      if (processedInThisRun.has(currentNodeId)) continue;
      processedInThisRun.add(currentNodeId);

      const node = nodeMap.get(currentNodeId);
      if (!node) continue;

      // Check if already executed
      const priorState = nodeExecMap.get(currentNodeId);
      if (priorState && (priorState.status === 'SUCCEEDED' || priorState.status === 'SKIPPED')) {
        continue;
      }

      // Execute based on nodeType
      switch (node.nodeType) {
        case 'TRIGGER': {
          await this.recordNodeSuccess(execution.id, execution.tenantId, node, {
            event: execution.triggerType,
            payload: execution.triggerPayload,
          });
          const outgoing = connections.filter((c) => c.sourceNodeId === node.id);
          for (const conn of outgoing) {
            queueToProcess.push(conn.targetNodeId);
          }
          break;
        }

        case 'CONDITION': {
          let evaluation = false;
          try {
            evaluation = evaluateCondition(node.config, execution.triggerPayload as any);
          } catch (err: any) {
            await this.recordNodeFailure(
              execution.id,
              execution.tenantId,
              node,
              'CONDITION_EVALUATION_ERROR',
              err.message
            );
            await this.markExecutionFailed(
              execution.id,
              'CONDITION_EVALUATION_ERROR',
              `Condition evaluation failed on node ${node.id}: ${err.message}`
            );
            return;
          }

          await this.recordNodeSuccess(execution.id, execution.tenantId, node, {
            evaluation,
          });

          // Branch selection: match sourceHandle strictly to 'true' or 'false'
          const branchTarget = String(evaluation).toLowerCase();
          const outgoing = connections.filter((c) => c.sourceNodeId === node.id);

          const selectedConn = outgoing.find((c) => c.sourceHandle?.toLowerCase() === branchTarget);
          const unselectedConn = outgoing.find((c) => c.sourceHandle?.toLowerCase() !== branchTarget);

          if (selectedConn) {
            queueToProcess.push(selectedConn.targetNodeId);
          }

          if (unselectedConn) {
            // Mark unselected branch and its downstream subtree as SKIPPED
            await this.skipSubtree(
              unselectedConn.targetNodeId,
              connections,
              nodeMap,
              execution.id,
              execution.tenantId
            );
          }
          break;
        }

        case 'DELAY': {
          const config = node.config || {};
          const delayValue = Number(config.delay || 0);
          const unit = config.unit || 'minutes';
          let delayMs = 0;

          if (unit === 'hours') {
            delayMs = delayValue * 3600 * 1000;
          } else if (unit === 'days') {
            delayMs = delayValue * 86400 * 1000;
          } else {
            delayMs = delayValue * 60 * 1000;
          }

          const maxDelayMs = (env.WORKFLOW_MAX_DELAY_MINUTES || 43200) * 60 * 1000;
          if (delayMs > maxDelayMs) {
            delayMs = maxDelayMs;
          }

          if (delayMs <= 0) {
            // Instant delay, mark succeeded and continue
            await this.recordNodeSuccess(execution.id, execution.tenantId, node, { delayMs: 0 });
            const outgoing = connections.filter((c) => c.sourceNodeId === node.id);
            for (const conn of outgoing) {
              queueToProcess.push(conn.targetNodeId);
            }
          } else {
            // Durable Delay: persist WAITING state on node and execution
            const nextAttemptAt = new Date(Date.now() + delayMs);
            await this.prisma.workflowNodeExecution.upsert({
              where: {
                executionId_nodeId: {
                  executionId: execution.id,
                  nodeId: node.id,
                },
              },
              create: {
                executionId: execution.id,
                tenantId: execution.tenantId,
                nodeId: node.id,
                nodeType: node.nodeType,
                status: 'WAITING',
                nextAttemptAt,
                startedAt: new Date(),
              },
              update: {
                status: 'WAITING',
                nextAttemptAt,
              },
            });

            await this.prisma.workflowExecution.update({
              where: { id: execution.id },
              data: { status: 'WAITING' },
            });

            // Schedule continuation in queue with delay
            if (this.queue) {
              await this.queue.enqueueJob(
                {
                  executionId: execution.id,
                  tenantId: execution.tenantId,
                  workflowId: execution.workflowId,
                  nodeId: node.id,
                  attempt: 1,
                },
                delayMs
              );
            }

            // Pause current execution pass
            return;
          }
          break;
        }

        case 'ACTION': {
          const actionType = node.config?.actionType;
          const actionResult = await actionDispatcher.dispatchAction(
            actionType,
            node.config,
            execution.triggerPayload as any,
            {
              tenantId: execution.tenantId,
              executionId: execution.id,
              nodeId: node.id,
              idempotencyKey: `wf:${execution.id}:${node.id}`,
            }
          );

          if (!actionResult.success) {
            await this.recordNodeFailure(
              execution.id,
              execution.tenantId,
              node,
              actionResult.failureCode || 'ACTION_FAILED',
              actionResult.failureMessage || 'Action dispatch failed'
            );
            await this.markExecutionFailed(
              execution.id,
              actionResult.failureCode || 'ACTION_FAILED',
              actionResult.failureMessage || 'Action dispatch failed'
            );
            return;
          }

          await this.recordNodeSuccess(execution.id, execution.tenantId, node, actionResult.result);
          const outgoing = connections.filter((c) => c.sourceNodeId === node.id);
          for (const conn of outgoing) {
            queueToProcess.push(conn.targetNodeId);
          }
          break;
        }

        default: {
          await this.recordNodeFailure(
            execution.id,
            execution.tenantId,
            node,
            'UNSUPPORTED_NODE_TYPE',
            `Unsupported node type "${node.nodeType}"`
          );
          await this.markExecutionFailed(
            execution.id,
            'UNSUPPORTED_NODE_TYPE',
            `Unsupported node type "${node.nodeType}"`
          );
          return;
        }
      }
    }

    // If execution reached the end of all paths without error or waiting
    const currentExec = await this.prisma.workflowExecution.findUnique({
      where: { id: execution.id },
    });
    if (currentExec && currentExec.status === 'RUNNING') {
      await this.prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
          status: 'SUCCEEDED',
          finishedAt: new Date(),
        },
      });
    }
    } catch (err: any) {
      await this.markExecutionFailed(
        execution.id,
        'EXECUTION_ERROR',
        err?.message || 'Unhandled workflow execution error'
      ).catch(() => {});
      throw err;
    }
  }

  private async skipSubtree(
    startNodeId: string,
    connections: any[],
    nodeMap: Map<string, any>,
    executionId: string,
    tenantId: string
  ) {
    const queue = [startNodeId];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const nodeId = queue.shift()!;
      if (visited.has(nodeId)) continue;
      visited.add(nodeId);

      const node = nodeMap.get(nodeId);
      if (!node) continue;

      await this.prisma.workflowNodeExecution.upsert({
        where: {
          executionId_nodeId: {
            executionId,
            nodeId,
          },
        },
        create: {
          executionId,
          tenantId,
          nodeId,
          nodeType: node.nodeType,
          status: 'SKIPPED',
          finishedAt: new Date(),
        },
        update: {
          status: 'SKIPPED',
          finishedAt: new Date(),
        },
      });

      const outgoing = connections.filter((c) => c.sourceNodeId === nodeId);
      for (const conn of outgoing) {
        queue.push(conn.targetNodeId);
      }
    }
  }

  private async recordNodeSuccess(
    executionId: string,
    tenantId: string,
    node: any,
    result: any
  ) {
    await this.prisma.workflowNodeExecution.upsert({
      where: {
        executionId_nodeId: {
          executionId,
          nodeId: node.id,
        },
      },
      create: {
        executionId,
        tenantId,
        nodeId: node.id,
        nodeType: node.nodeType,
        status: 'SUCCEEDED',
        attemptCount: 1,
        startedAt: new Date(),
        finishedAt: new Date(),
        result,
      },
      update: {
        status: 'SUCCEEDED',
        finishedAt: new Date(),
        result,
      },
    });
  }

  private async recordNodeFailure(
    executionId: string,
    tenantId: string,
    node: any,
    failureCode: string,
    failureMessage: string
  ) {
    await this.prisma.workflowNodeExecution.upsert({
      where: {
        executionId_nodeId: {
          executionId,
          nodeId: node.id,
        },
      },
      create: {
        executionId,
        tenantId,
        nodeId: node.id,
        nodeType: node.nodeType,
        status: 'FAILED',
        attemptCount: 1,
        startedAt: new Date(),
        finishedAt: new Date(),
        failureCode,
        failureMessage,
      },
      update: {
        status: 'FAILED',
        finishedAt: new Date(),
        failureCode,
        failureMessage,
      },
    });
  }

  private async markExecutionFailed(
    executionId: string,
    failureCode: string,
    failureMessage: string
  ) {
    await this.prisma.workflowExecution.update({
      where: { id: executionId },
      data: {
        status: 'FAILED',
        failureCode,
        failureMessage,
        finishedAt: new Date(),
      },
    });
  }
}
