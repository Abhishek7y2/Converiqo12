import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { AppError } from '../../middleware/errorHandler';
import {
  CreateWorkflowInput,
  UpdateWorkflowInput,
  ListWorkflowsQuery,
  ConditionConfigSchema,
  DelayConfigSchema,
  ActionConfigSchema,
  TriggerConfigSchema,
} from './automation.schema';
import { automationAdapter } from './automation.adapter';
import { dagValidatorService } from './dag-validator.service';

export class AutomationService {
  /**
   * Creates a new automation workflow within tenant scope.
   * If nodes/connections are provided, validates DAG before persisting.
   * Activation is deferred in Milestone 14.1 (workflows remain inactive).
   */
  public async createWorkflow(
    tenantId: string,
    input: CreateWorkflowInput
  ): Promise<Record<string, any>> {
    // 1. Deliberate activation guard: Workflows must be created inactive and activated explicitly
    if (input.isActive === true || input.status === 'Active') {
      throw new ValidationError(
        'Direct activation on creation is deferred. Workflows must be created inactive and activated explicitly.',
        null,
        'ACTIVATION_DEFERRED'
      );
    }

    // 2. Resolve canonical triggerType
    const triggerType = automationAdapter.resolveTriggerType({
      triggerType: input.triggerType,
      event: input.event,
    });

    // 3. Process and validate graph if nodes are provided
    const rawNodes = input.nodes || [];
    const rawConnections = input.connections || [];
    const adaptedNodes = rawNodes.map((n) => automationAdapter.adaptNode(n));
    const adaptedConnections = rawConnections.map((c) => automationAdapter.adaptConnection(c));

    if (adaptedNodes.length > 0) {
      dagValidatorService.validateDAG(adaptedNodes, adaptedConnections);
    }
    // 4. Atomic transaction
    const created = await prisma.$transaction(async (tx) => {
      const workflow = await tx.automationWorkflow.create({
        data: {
          tenantId,
          name: input.name,
          description: input.description || null,
          triggerType,
          isActive: false,
          version: 1,
          bulkWorkflow: input.bulkWorkflow ?? false,
        },
      });

      if (adaptedNodes.length > 0) {
        for (const node of adaptedNodes) {
          await tx.workflowNode.create({
            data: {
              id: node.id,
              workflowId: workflow.id,
              tenantId,
              nodeType: node.nodeType,
              config: node.config,
              positionX: node.positionX ?? 0,
              positionY: node.positionY ?? 0,
            },
          });
        }

        for (const conn of adaptedConnections) {
          await tx.workflowConnection.create({
            data: {
              ...(conn.id ? { id: conn.id } : {}),
              workflowId: workflow.id,
              tenantId,
              sourceNodeId: conn.sourceNodeId,
              targetNodeId: conn.targetNodeId,
              sourceHandle: conn.sourceHandle ?? null,
              fromAnchor: conn.fromAnchor ?? null,
              toAnchor: conn.toAnchor ?? null,
            },
          });
        }
      }

      return tx.automationWorkflow.findUnique({
        where: { id: workflow.id },
        include: {
          nodes: true,
          connections: true,
        },
      });
    });

    return automationAdapter.toResponse(created);
  }

  /**
   * Retrieves a single workflow by ID within tenant scope.
   * Normal API operations exclude soft-deleted workflows (deletedAt === null).
   */
  public async getWorkflowById(
    tenantId: string,
    id: string
  ): Promise<Record<string, any>> {
    const workflow = await prisma.automationWorkflow.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        nodes: true,
        connections: true,
      },
    });

    if (!workflow) {
      throw new NotFoundError(`Workflow "${id}" not found.`);
    }

    return automationAdapter.toResponse(workflow);
  }

  /**
   * Lists workflows with pagination, filtering, and tenant isolation.
   * Normal API operations exclude soft-deleted workflows (deletedAt === null).
   */
  public async listWorkflows(
    tenantId: string,
    query: ListWorkflowsQuery
  ): Promise<{
    items: Record<string, any>[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      deletedAt: null,
    };

    if (query.triggerType || query.event) {
      where.triggerType = automationAdapter.resolveTriggerType({
        triggerType: query.triggerType,
        event: query.event,
      });
    }

    if (query.search) {
      where.name = {
        contains: query.search,
        mode: 'insensitive',
      };
    }

    if (query.bulkWorkflow !== undefined) {
      where.bulkWorkflow = query.bulkWorkflow;
    }

    const [total, records] = await Promise.all([
      prisma.automationWorkflow.count({ where }),
      prisma.automationWorkflow.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          nodes: true,
          connections: true,
        },
      }),
    ]);

    return {
      items: records.map((r) => automationAdapter.toResponse(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Updates an existing workflow within tenant scope.
   * PATCH semantics (Decision 4):
   * - When nodes or connections are supplied, they replace the entire graph atomically.
   * - Metadata-only PATCH does not alter existing nodes or connections.
   * - Increments workflow version atomically.
   */
  public async updateWorkflow(
    tenantId: string,
    id: string,
    input: UpdateWorkflowInput
  ): Promise<Record<string, any>> {
    // 1. Verify existence in tenant context
    const existing = await prisma.automationWorkflow.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        nodes: true,
        connections: true,
      },
    });

    if (!existing) {
      throw new NotFoundError(`Workflow "${id}" not found.`);
    }

    // 2. Prepare metadata updates
    const updateData: any = {};
    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.bulkWorkflow !== undefined) updateData.bulkWorkflow = input.bulkWorkflow;

    if (input.triggerType || input.event) {
      updateData.triggerType = automationAdapter.resolveTriggerType({
        triggerType: input.triggerType,
        event: input.event,
      });
    }

    // Always increment version on any configuration change
    updateData.version = { increment: 1 };

    // 3. Graph replacement check: If nodes or connections are provided, full graph replacement
    const isGraphUpdate = input.nodes !== undefined || input.connections !== undefined;

    let adaptedNodes: any[] = [];
    let adaptedConnections: any[] = [];

    if (isGraphUpdate) {
      const rawNodes = input.nodes || [];
      const rawConnections = input.connections || [];

      adaptedNodes = rawNodes.map((n) => automationAdapter.adaptNode(n));
      adaptedConnections = rawConnections.map((c) => automationAdapter.adaptConnection(c));

      // Validate complete proposed graph before touching database
      if (adaptedNodes.length > 0) {
        dagValidatorService.validateDAG(adaptedNodes, adaptedConnections);
      }
    }

    // 4. Handle activation / deactivation
    if (input.isActive === true || input.status === 'Active') {
      if (!env.WORKFLOW_EXECUTION_ENABLED) {
        throw new AppError(
          'Workflow execution engine is disabled by server configuration feature flag (WORKFLOW_EXECUTION_ENABLED=false).',
          503,
          'WORKFLOW_EXECUTION_DISABLED'
        );
      }
      const nodesToValidate = isGraphUpdate ? adaptedNodes : existing.nodes;
      const connectionsToValidate = isGraphUpdate ? adaptedConnections : existing.connections;
      dagValidatorService.validateDAG(nodesToValidate as any, connectionsToValidate as any);
      this.validateNodeConfigs(nodesToValidate);
      updateData.isActive = true;
    } else if (input.isActive === false || input.status === 'Inactive') {
      updateData.isActive = false;
    }

    // 5. Execute atomic database update
    const updated = await prisma.$transaction(async (tx) => {
      if (isGraphUpdate) {
        // Atomic replacement: Delete existing connections, then nodes
        await tx.workflowConnection.deleteMany({
          where: { workflowId: id, tenantId },
        });

        await tx.workflowNode.deleteMany({
          where: { workflowId: id, tenantId },
        });

        // Insert new nodes
        for (const node of adaptedNodes) {
          await tx.workflowNode.create({
            data: {
              id: node.id,
              workflowId: id,
              tenantId,
              nodeType: node.nodeType,
              config: node.config,
              positionX: node.positionX ?? 0,
              positionY: node.positionY ?? 0,
            },
          });
        }

        // Insert new connections
        for (const conn of adaptedConnections) {
          await tx.workflowConnection.create({
            data: {
              ...(conn.id ? { id: conn.id } : {}),
              workflowId: id,
              tenantId,
              sourceNodeId: conn.sourceNodeId,
              targetNodeId: conn.targetNodeId,
              sourceHandle: conn.sourceHandle ?? null,
              fromAnchor: conn.fromAnchor ?? null,
              toAnchor: conn.toAnchor ?? null,
            },
          });
        }
      }

      return tx.automationWorkflow.update({
        where: { id },
        data: updateData,
        include: {
          nodes: true,
          connections: true,
        },
      });
    });

    return automationAdapter.toResponse(updated);
  }

  /**
   * Soft-deletes a workflow (Decision 2: Soft delete using deletedAt).
   * Excludes workflow from subsequent queries while retaining child nodes/connections.
   */
  public async deleteWorkflow(
    tenantId: string,
    id: string
  ): Promise<{ success: boolean; message: string }> {
    const existing = await prisma.automationWorkflow.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundError(`Workflow "${id}" not found.`);
    }

    await prisma.automationWorkflow.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return {
      success: true,
      message: `Workflow "${id}" has been soft-deleted successfully.`,
    };
  }

  /**
   * Activates a workflow explicitly following DAG and node configuration validation.
   */
  public async activateWorkflow(
    tenantId: string,
    id: string
  ): Promise<Record<string, any>> {
    if (!env.WORKFLOW_EXECUTION_ENABLED) {
      throw new AppError(
        'Workflow execution engine is disabled by server configuration feature flag (WORKFLOW_EXECUTION_ENABLED=false).',
        503,
        'WORKFLOW_EXECUTION_DISABLED'
      );
    }

    const workflow = await prisma.automationWorkflow.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        nodes: true,
        connections: true,
      },
    });

    if (!workflow) {
      throw new NotFoundError(`Workflow "${id}" not found.`);
    }

    // Revalidate graph and configurations
    dagValidatorService.validateDAG(workflow.nodes as any, workflow.connections as any);
    this.validateNodeConfigs(workflow.nodes);

    const updated = await prisma.automationWorkflow.update({
      where: { id: workflow.id },
      data: {
        isActive: true,
        version: { increment: 1 },
      },
      include: {
        nodes: true,
        connections: true,
      },
    });

    return automationAdapter.toResponse(updated);
  }

  /**
   * Deactivates a workflow. Prevents new executions from starting.
   */
  public async deactivateWorkflow(
    tenantId: string,
    id: string
  ): Promise<Record<string, any>> {
    const workflow = await prisma.automationWorkflow.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        nodes: true,
        connections: true,
      },
    });

    if (!workflow) {
      throw new NotFoundError(`Workflow "${id}" not found.`);
    }

    const updated = await prisma.automationWorkflow.update({
      where: { id: workflow.id },
      data: {
        isActive: false,
        version: { increment: 1 },
      },
      include: {
        nodes: true,
        connections: true,
      },
    });

    return automationAdapter.toResponse(updated);
  }

  /**
   * Retrieves execution history for a workflow within tenant scope.
   */
  public async getWorkflowExecutions(
    tenantId: string,
    workflowId: string,
    query?: { page?: number; limit?: number }
  ) {
    const workflow = await prisma.automationWorkflow.findFirst({
      where: { id: workflowId, tenantId, deletedAt: null },
    });
    if (!workflow) {
      throw new NotFoundError(`Workflow "${workflowId}" not found.`);
    }

    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query?.limit) || 20));
    const skip = (page - 1) * limit;

    const [total, items] = await Promise.all([
      prisma.workflowExecution.count({
        where: { tenantId, workflowId },
      }),
      prisma.workflowExecution.findMany({
        where: { tenantId, workflowId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          nodeExecutions: true,
        },
      }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves detailed status of a specific execution including node states.
   */
  public async getExecutionById(tenantId: string, executionId: string) {
    const execution = await prisma.workflowExecution.findFirst({
      where: { id: executionId, tenantId },
      include: {
        nodeExecutions: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!execution) {
      throw new NotFoundError(`Workflow execution "${executionId}" not found.`);
    }

    return execution;
  }

  /**
   * Validate node configuration payloads against their corresponding schemas.
   */
  private validateNodeConfigs(nodes: any[]) {
    for (const node of nodes) {
      const config = node.config || {};
      switch (node.nodeType) {
        case 'CONDITION': {
          const res = ConditionConfigSchema.safeParse(config);
          if (!res.success) {
            throw new ValidationError(
              `Invalid CONDITION configuration on node ${node.id}: ${res.error.errors.map((e) => e.message).join(', ')}`,
              null,
              'INVALID_NODE_CONFIG'
            );
          }
          break;
        }
        case 'DELAY': {
          const res = DelayConfigSchema.safeParse(config);
          if (!res.success) {
            throw new ValidationError(
              `Invalid DELAY configuration on node ${node.id}: ${res.error.errors.map((e) => e.message).join(', ')}`,
              null,
              'INVALID_NODE_CONFIG'
            );
          }
          break;
        }
        case 'ACTION': {
          const res = ActionConfigSchema.safeParse(config);
          if (!res.success) {
            throw new ValidationError(
              `Invalid ACTION configuration on node ${node.id}: ${res.error.errors.map((e) => e.message).join(', ')}`,
              null,
              'INVALID_NODE_CONFIG'
            );
          }
          break;
        }
        case 'TRIGGER': {
          const res = TriggerConfigSchema.safeParse(config);
          if (!res.success) {
            throw new ValidationError(
              `Invalid TRIGGER configuration on node ${node.id}: ${res.error.errors.map((e) => e.message).join(', ')}`,
              null,
              'INVALID_NODE_CONFIG'
            );
          }
          break;
        }
      }
    }
  }
}

export const automationService = new AutomationService();
