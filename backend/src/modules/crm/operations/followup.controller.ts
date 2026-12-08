import { FastifyRequest, FastifyReply } from 'fastify';
import { operationsService } from './operations.service';
import {
  CreateFollowUpSchema,
  RescheduleFollowUpSchema,
  CompleteFollowUpSchema,
  CancelFollowUpSchema,
  QueryFollowUpsSchema,
} from './operations.schema';

export class FollowUpController {
  async listFollowUps(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryFollowUpsSchema.parse(req.query);
    const result = await operationsService.getFollowUps(tenantId, query);
    return reply.status(200).send(result);
  }

  async getFollowUpById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { followUpId } = req.params as { followUpId: string };
    const result = await operationsService.getFollowUpById(tenantId, followUpId);
    return reply.status(200).send(result);
  }

  async createFollowUp(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateFollowUpSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.createFollowUp(tenantId, input, actor);
    return reply.status(201).send(result);
  }

  async rescheduleFollowUp(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { followUpId } = req.params as { followUpId: string };
    const input = RescheduleFollowUpSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.rescheduleFollowUp(tenantId, followUpId, input, actor);
    return reply.status(200).send(result);
  }

  async completeFollowUp(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { followUpId } = req.params as { followUpId: string };
    const input = CompleteFollowUpSchema.parse(req.body || {});
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.completeFollowUp(tenantId, followUpId, input, actor);
    return reply.status(200).send(result);
  }

  async cancelFollowUp(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { followUpId } = req.params as { followUpId: string };
    const input = CancelFollowUpSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.cancelFollowUp(tenantId, followUpId, input, actor);
    return reply.status(200).send(result);
  }

  async deleteFollowUp(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { followUpId } = req.params as { followUpId: string };
    const result = await operationsService.deleteFollowUp(tenantId, followUpId);
    return reply.status(200).send(result);
  }
}

export const followUpController = new FollowUpController();
