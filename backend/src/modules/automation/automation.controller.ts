import { FastifyRequest, FastifyReply } from 'fastify';
import { automationService } from './automation.service';
import { workflowExecutionService } from './execution';
import {
  CreateWorkflowSchema,
  UpdateWorkflowSchema,
  ListWorkflowsQuerySchema,
  PublishEventSchema,
} from './automation.schema';
import { ForbiddenError } from '../../utils/errors';

export class AutomationController {
  private getTenantId(req: FastifyRequest): string {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new ForbiddenError('Tenant authorization required.');
    }
    return tenantId;
  }

  public async createWorkflow(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const input = CreateWorkflowSchema.parse(req.body);
    const workflow = await automationService.createWorkflow(tenantId, input);

    return reply.status(201).send({
      success: true,
      data: workflow,
    });
  }

  public async getWorkflow(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const workflow = await automationService.getWorkflowById(tenantId, id);

    return reply.status(200).send({
      success: true,
      data: workflow,
    });
  }

  public async listWorkflows(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const query = ListWorkflowsQuerySchema.parse(req.query);
    const result = await automationService.listWorkflows(tenantId, query);

    return reply.status(200).send({
      success: true,
      data: result.items,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  }

  public async updateWorkflow(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const input = UpdateWorkflowSchema.parse(req.body);
    const workflow = await automationService.updateWorkflow(tenantId, id, input);

    return reply.status(200).send({
      success: true,
      data: workflow,
    });
  }

  public async deleteWorkflow(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const result = await automationService.deleteWorkflow(tenantId, id);

    return reply.status(200).send({
      success: true,
      message: result.message,
    });
  }

  public async activateWorkflow(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const workflow = await automationService.activateWorkflow(tenantId, id);

    return reply.status(200).send({
      success: true,
      data: workflow,
    });
  }

  public async deactivateWorkflow(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const workflow = await automationService.deactivateWorkflow(tenantId, id);

    return reply.status(200).send({
      success: true,
      data: workflow,
    });
  }

  public async getWorkflowExecutions(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const query = req.query as any;
    const result = await automationService.getWorkflowExecutions(tenantId, id, query);

    return reply.status(200).send({
      success: true,
      data: result.items,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  }

  public async getExecution(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const { executionId } = req.params as { executionId: string };
    const execution = await automationService.getExecutionById(tenantId, executionId);

    return reply.status(200).send({
      success: true,
      data: execution,
    });
  }

  public async publishEvent(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const tenantId = this.getTenantId(req);
    const input = PublishEventSchema.parse(req.body);
    const executions = await workflowExecutionService.publishEvent({
      tenantId,
      eventType: input.eventType,
      payload: input.payload,
      idempotencyKey: input.idempotencyKey,
    });

    return reply.status(200).send({
      success: true,
      data: executions,
    });
  }
}

export const automationController = new AutomationController();
