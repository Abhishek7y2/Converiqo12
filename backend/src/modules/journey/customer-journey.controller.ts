import { FastifyRequest, FastifyReply } from 'fastify';
import { customerJourneyService } from './customer-journey.service';
import {
  GetCustomerTimelineParamsSchema,
  GetSessionTimelineParamsSchema,
  GetTimelineQuerySchema,
} from './journey.schema';
import { ForbiddenError } from '../../utils/errors';

export class CustomerJourneyController {
  private getTenantId(req: FastifyRequest): string {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      throw new ForbiddenError('Tenant authorization required.');
    }
    return tenantId;
  }

  /**
   * GET /api/v1/journey/timeline
   */
  public async getTimeline(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const query = GetTimelineQuerySchema.parse(req.query);

    const result = await customerJourneyService.getCustomerTimeline(tenantId, query);
    return reply.status(200).send(result);
  }

  /**
   * GET /api/v1/journey/customer/:customerType/:customerId
   */
  public async getCustomerTimeline(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const params = GetCustomerTimelineParamsSchema.parse(req.params);
    const query = GetTimelineQuerySchema.parse(req.query);

    if (params.customerType === 'lead') {
      query.leadId = params.customerId;
    } else if (params.customerType === 'contact') {
      query.contactId = params.customerId;
    }

    const result = await customerJourneyService.getCustomerTimeline(tenantId, query);
    return reply.status(200).send(result);
  }

  /**
   * GET /api/v1/journey/session/:sessionId
   */
  public async getSessionTimeline(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = this.getTenantId(req);
    const params = GetSessionTimelineParamsSchema.parse(req.params);
    const query = GetTimelineQuerySchema.parse(req.query);

    query.sessionId = params.sessionId;

    const result = await customerJourneyService.getCustomerTimeline(tenantId, query);
    return reply.status(200).send(result);
  }
}

export const customerJourneyController = new CustomerJourneyController();
