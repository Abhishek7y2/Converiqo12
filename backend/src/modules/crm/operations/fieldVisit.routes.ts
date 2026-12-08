import { FastifyInstance } from 'fastify';
import { fieldVisitController } from './fieldVisit.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function fieldVisitRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Field Visits
  app.get(
    '/',
    { preHandler: [requirePermission('field_visits:read')] },
    fieldVisitController.listVisits.bind(fieldVisitController)
  );

  // 2. Geofenced Field Check-In
  app.post(
    '/check-in',
    { preHandler: [requirePermission('field_visits:write')] },
    fieldVisitController.checkIn.bind(fieldVisitController)
  );

  // 3. Get Field Visit Details
  app.get(
    '/:visitId',
    { preHandler: [requirePermission('field_visits:read')] },
    fieldVisitController.getVisitById.bind(fieldVisitController)
  );

  // 4. Field Check-Out
  app.patch(
    '/:visitId/check-out',
    { preHandler: [requirePermission('field_visits:write')] },
    fieldVisitController.checkOut.bind(fieldVisitController)
  );
}
