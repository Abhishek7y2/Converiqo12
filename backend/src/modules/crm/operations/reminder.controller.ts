import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { operationsService } from './operations.service';

const processDueRemindersSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  workerId: z.string().min(1).max(100).default('crm-worker-1'),
});

export class ReminderController {
  async listReminders(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { status } = req.query as { status?: string };
    const result = await operationsService.getReminders(tenantId, status);
    return reply.status(200).send(result);
  }

  async processDueReminders(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parsed = processDueRemindersSchema.safeParse(req.body || {});
    const { limit, workerId } = parsed.success ? parsed.data : { limit: 20, workerId: 'crm-worker-1' };
    const claimed = await operationsService.claimDueReminders(limit, workerId, tenantId);
    const results = [];
    for (const job of claimed) {
      const outcome = await operationsService.processReminder(job.id, workerId, tenantId);
      results.push({ id: job.id, ...outcome });
    }
    return reply.status(200).send({
      processedCount: results.length,
      jobs: results,
    });
  }
}

export const reminderController = new ReminderController();
