import { FastifyInstance } from 'fastify';
import { reminderController } from './reminder.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function reminderRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Reminders
  app.get(
    '/',
    { preHandler: [requirePermission('tasks:read')] },
    reminderController.listReminders.bind(reminderController)
  );

  // 2. Process Due Reminders (Worker Trigger)
  app.post(
    '/process',
    { preHandler: [requirePermission('tasks:write')] },
    reminderController.processDueReminders.bind(reminderController)
  );
}
