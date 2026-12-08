import { FastifyInstance } from 'fastify';
import { analyticsController } from './analytics.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function analyticsRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // GET /api/v1/analytics/overview
  app.get('/overview', { preHandler: [requirePermission('leads:read')] }, analyticsController.getOverview.bind(analyticsController));
}
