import { FastifyRequest, FastifyReply } from 'fastify';
import { journeyService } from './journey.service';
import { CreateJourneyEventSchema, GetJourneyQuerySchema } from './journey.schema';
import {
  GetEntityJourneyByIdParamsSchema,
  GetEntityJourneyByTypeParamsSchema,
  GetEntityJourneyQuerySchema,
  TransitionEntitySchema,
} from './entity-transition.schema';
import { entityTransitionService } from './entity-transition.service';

export class JourneyController {
  /**
   * GET /api/v1/journey/entity/:entityType/:entityId
   */
  async getEntityJourney(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { entityType, entityId } = req.params as { entityType: string; entityId: string };
    const query = GetJourneyQuerySchema.parse(req.query);

    const result = await journeyService.getEntityJourney(tenantId, entityType, entityId, query);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  /**
   * GET /api/v1/journey/entity/:id
   * Auto-resolves whether the entity is a Lead, Deal, or Contact within the tenant.
   */
  async getEntityJourneyById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const params = GetEntityJourneyByIdParamsSchema.parse(req.params);
    const query = GetEntityJourneyQuerySchema.parse(req.query);

    const result = await entityTransitionService.getEntityJourneyById(tenantId, params.id, query);
    return reply.status(200).send(result);
  }

  /**
   * POST /api/v1/journey/entity/:entityType/:entityId/transition
   */
  async transitionEntity(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const params = GetEntityJourneyByTypeParamsSchema.parse(req.params);
    const body = TransitionEntitySchema.parse(req.body);

    const actor = {
      id: req.user?.userId,
      name: req.user?.email || 'User',
    };

    const result = await entityTransitionService.transitionEntity(
      tenantId,
      params.entityType,
      params.entityId,
      body,
      actor
    );

    return reply.status(200).send(result);
  }

  /**
   * POST /api/v1/journey/entity/:id/transition
   */
  async transitionEntityById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const params = GetEntityJourneyByIdParamsSchema.parse(req.params);
    const body = TransitionEntitySchema.parse(req.body);

    const actor = {
      id: req.user?.userId,
      name: req.user?.email || 'User',
    };

    // Auto-resolve entity type by inspecting lead or deal
    const result = await entityTransitionService.getEntityJourneyById(tenantId, params.id, { limit: 1 });
    const entityType = result.entity.type;

    const transitionResult = await entityTransitionService.transitionEntity(
      tenantId,
      entityType,
      params.id,
      body,
      actor
    );

    return reply.status(200).send(transitionResult);
  }

  /**
   * POST /api/v1/journey/entity/:entityType/:entityId/events
   */
  async recordEvent(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { entityType, entityId } = req.params as { entityType: string; entityId: string };
    const body = CreateJourneyEventSchema.parse({
      ...(req.body as any),
      entityType,
      entityId,
    });

    const actor = {
      id: req.user?.userId,
      name: req.user?.email || 'User',
    };

    const event = await journeyService.recordEvent(tenantId, body, actor);
    return reply.status(201).send({
      success: true,
      data: event,
    });
  }
}

export const journeyController = new JourneyController();
