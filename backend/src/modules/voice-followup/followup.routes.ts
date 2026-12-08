import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../../config/database';
import { authenticate } from '../../middleware/authMiddleware';
import { requirePermission } from '../../middleware/rbacGuard';
import { tenantGuard } from '../../middleware/tenantGuard';
import { followUpBookingService } from './followup-booking.service';
import { FollowUpStatusParamSchema, ScheduleFollowUpRequestSchema } from './followup.schema';

export async function voiceFollowupRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.post(
    '/schedule',
    {
      preHandler: [authenticate, tenantGuard, requirePermission('followups:write')],
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const parsed = ScheduleFollowUpRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          details: parsed.error.flatten(),
        });
      }

      const tenantId = req.tenant!.id;
      const actorId = req.user?.userId || 'api-user';

      const result = await followUpBookingService.scheduleFromRequest({
        ...parsed.data,
        tenantId,
        actorId,
      });

      const statusCode = result.success
        ? 200
        : result.status === 'CLARIFICATION_REQUIRED' || result.status === 'REJECTED_NO_FOLLOWUP'
          ? 422
          : 500;

      return reply.status(statusCode).send(result);
    }
  );

  fastify.get(
    '/status/:id',
    {
      preHandler: [authenticate, tenantGuard, requirePermission('followups:read')],
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const parsedParams = FollowUpStatusParamSchema.safeParse(req.params);
      if (!parsedParams.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          details: parsedParams.error.flatten(),
        });
      }

      const tenantId = req.tenant!.id;
      const id = parsedParams.data.id;

      const [followUp, appointment, task] = await Promise.all([
        prisma.followUp.findFirst({ where: { id, tenantId } }),
        prisma.appointment.findFirst({ where: { id, tenantId } }),
        prisma.task.findFirst({ where: { id, tenantId } }),
      ]);

      const record = followUp || appointment || task;
      if (!record) {
        return reply.status(404).send({
          success: false,
          error: 'NOT_FOUND',
          message: 'Follow-up booking record not found in tenant scope.',
        });
      }

      const recordType = followUp
        ? 'FOLLOW_UP'
        : appointment
          ? 'APPOINTMENT'
          : 'TASK';

      return reply.status(200).send({
        success: true,
        recordType,
        record,
      });
    }
  );
}
