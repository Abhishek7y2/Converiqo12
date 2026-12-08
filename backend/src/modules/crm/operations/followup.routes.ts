import { FastifyInstance } from 'fastify';
import { followUpController } from './followup.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function followUpRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Follow-ups
  app.get(
    '/',
    { preHandler: [requirePermission('followups:read')] },
    followUpController.listFollowUps.bind(followUpController)
  );

  // 2. Schedule Follow-up
  app.post(
    '/',
    { preHandler: [requirePermission('followups:write')] },
    followUpController.createFollowUp.bind(followUpController)
  );

  // 3. Get Follow-up Detail
  app.get(
    '/:followUpId',
    { preHandler: [requirePermission('followups:read')] },
    followUpController.getFollowUpById.bind(followUpController)
  );

  // 4. Reschedule Follow-up
  app.post(
    '/:followUpId/reschedule',
    { preHandler: [requirePermission('followups:write')] },
    followUpController.rescheduleFollowUp.bind(followUpController)
  );

  // 5. Complete Follow-up
  app.post(
    '/:followUpId/complete',
    { preHandler: [requirePermission('followups:write')] },
    followUpController.completeFollowUp.bind(followUpController)
  );

  // 6. Cancel Follow-up
  app.post(
    '/:followUpId/cancel',
    { preHandler: [requirePermission('followups:write')] },
    followUpController.cancelFollowUp.bind(followUpController)
  );

  // 7. Delete Follow-up
  app.delete(
    '/:followUpId',
    { preHandler: [requirePermission('followups:write')] },
    followUpController.deleteFollowUp.bind(followUpController)
  );
}
