import { FastifyRequest, FastifyReply } from 'fastify';
import { inboxService } from './inbox.service';
import { inboxIngestionService } from './inbox-ingestion.service';
import { inboxGateway } from './inbox.gateway';
import {
  AssignConversationSchema,
  IngestActivitySchema,
  ListActivitiesQuerySchema,
  ListConversationsQuerySchema,
  UpdateReadStatusSchema,
  UpdateStatusSchema,
} from './inbox.schema';
import { ForbiddenError, ValidationError } from '../../utils/errors';

export class InboxController {
  private getTenantId(req: FastifyRequest): string {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new ForbiddenError('Tenant authorization required.');
    }
    return tenantId;
  }

  /**
   * GET /api/v1/inbox/conversations
   */
  public async listConversations(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const query = ListConversationsQuerySchema.parse(req.query);

    const result = await inboxService.listConversations(tenantId, query);
    return reply.status(200).send({
      success: true,
      ...result,
    });
  }

  /**
   * GET /api/v1/inbox/conversations/:id
   */
  public async getConversation(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };

    if (!id) {
      throw new ValidationError('Conversation ID is required.');
    }

    const conversation = await inboxService.getConversationById(tenantId, id);
    return reply.status(200).send({
      success: true,
      data: conversation,
    });
  }

  /**
   * GET /api/v1/inbox/conversations/:id/activities
   */
  public async listActivities(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };

    if (!id) {
      throw new ValidationError('Conversation ID is required.');
    }

    const query = ListActivitiesQuerySchema.parse(req.query);
    const result = await inboxService.listActivities(tenantId, id, query);

    return reply.status(200).send({
      success: true,
      ...result,
    });
  }

  /**
   * PATCH /api/v1/inbox/conversations/:id/assign
   */
  public async assignConversation(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const { assignedUserId } = AssignConversationSchema.parse(req.body);

    const result = await inboxService.assignConversation(tenantId, id, assignedUserId);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  /**
   * PATCH /api/v1/inbox/conversations/:id/read
   */
  public async updateReadStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const { isRead } = UpdateReadStatusSchema.parse(req.body);

    const result = await inboxService.updateReadStatus(tenantId, id, isRead);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  /**
   * PATCH /api/v1/inbox/conversations/:id/status
   */
  public async updateStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const { id } = req.params as { id: string };
    const { status } = UpdateStatusSchema.parse(req.body);

    const result = await inboxService.updateStatus(tenantId, id, status);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  /**
   * POST /api/v1/inbox/ingest (Internal ingestion endpoint)
   */
  public async ingestActivity(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const body = IngestActivitySchema.parse(req.body);

    const result = await inboxIngestionService.ingestActivity(tenantId, body as any);
    return reply.status(201).send({
      success: true,
      data: result,
    });
  }

  /**
   * POST /api/v1/inbox/ticket (Issue single-use WebSocket connection ticket)
   */
  public async createTicket(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const userId = req.user!.userId;
    const ticket = inboxGateway.createTicket(tenantId, userId, 60);

    return reply.status(200).send({
      success: true,
      data: {
        ticket,
        expiresInSeconds: 60,
      },
    });
  }
}

export const inboxController = new InboxController();
