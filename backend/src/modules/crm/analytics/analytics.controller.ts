import { FastifyRequest, FastifyReply } from 'fastify';
import { analyticsService } from './analytics.service';
import { z } from 'zod';

const analyticsQuerySchema = z.object({
  timeframe: z.string().optional().default('All Time'),
});

export class AnalyticsController {
  async getOverview(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const validated = analyticsQuerySchema.parse(req.query || {});

    const result = await analyticsService.getOverviewAnalytics(tenantId, validated.timeframe);
    return reply.status(200).send(result);
  }
}

export const analyticsController = new AnalyticsController();
