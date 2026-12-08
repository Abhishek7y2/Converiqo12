import { FastifyRequest, FastifyReply } from 'fastify';
import { operationsService } from './operations.service';
import {
  CheckInFieldVisitSchema,
  CheckOutFieldVisitSchema,
  QueryFieldVisitsSchema,
} from './operations.schema';

export class FieldVisitController {
  async listVisits(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryFieldVisitsSchema.parse(req.query);
    const result = await operationsService.getFieldVisits(tenantId, query);
    return reply.status(200).send(result);
  }

  async getVisitById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { visitId } = req.params as { visitId: string };
    const result = await operationsService.getFieldVisitById(tenantId, visitId);
    return reply.status(200).send(result);
  }

  async checkIn(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const agentUserId = req.user!.userId;
    const input = CheckInFieldVisitSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.checkIn(tenantId, agentUserId, input, actor);
    return reply.status(201).send(result);
  }

  async checkOut(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { visitId } = req.params as { visitId: string };
    const input = CheckOutFieldVisitSchema.parse(req.body || {});
    const result = await operationsService.checkOut(tenantId, visitId, input);
    return reply.status(200).send(result);
  }
}

export const fieldVisitController = new FieldVisitController();
