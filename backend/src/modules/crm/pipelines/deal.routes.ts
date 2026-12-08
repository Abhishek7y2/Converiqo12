import { FastifyInstance } from 'fastify';
import { pipelineController } from './pipeline.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function dealRoutes(app: FastifyInstance) {
  // All Deal/Opportunity routes require active authentication + tenant membership
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Deals (Filter by pipeline, stage, status, priority, search, paginate)
  app.get(
    '/',
    { preHandler: [requirePermission('deals:read')] },
    pipelineController.getDeals.bind(pipelineController)
  );

  // 2. Create Deal / Opportunity
  app.post(
    '/',
    { preHandler: [requirePermission('deals:write')] },
    pipelineController.createDeal.bind(pipelineController)
  );

  // 3. Get Deal Detail (Deal 360, Stage History, Linked Records)
  app.get(
    '/:dealId',
    { preHandler: [requirePermission('deals:read')] },
    pipelineController.getDeal.bind(pipelineController)
  );

  // 4. Update Deal Properties
  app.patch(
    '/:dealId',
    { preHandler: [requirePermission('deals:write')] },
    pipelineController.updateDeal.bind(pipelineController)
  );

  // 5. Kanban Drag-and-Drop Stage Transition (with Optimistic Locking)
  app.patch(
    '/:dealId/stage',
    { preHandler: [requirePermission('deals:write')] },
    pipelineController.updateDealStage.bind(pipelineController)
  );

  // 6. Delete Deal (Soft Delete)
  app.delete(
    '/:dealId',
    { preHandler: [requirePermission('deals:write')] },
    pipelineController.deleteDeal.bind(pipelineController)
  );
}
