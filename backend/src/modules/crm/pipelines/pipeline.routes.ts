import { FastifyInstance } from 'fastify';
import { pipelineController } from './pipeline.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function pipelineRoutes(app: FastifyInstance) {
  // All Pipeline routes require active authentication + tenant membership
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Pipelines
  app.get(
    '/',
    { preHandler: [requirePermission('pipelines:read')] },
    pipelineController.getPipelines.bind(pipelineController)
  );

  // 2. Get Default Pipeline Kanban Board
  app.get(
    '/board',
    { preHandler: [requirePermission('pipelines:read')] },
    pipelineController.getPipelineBoard.bind(pipelineController)
  );

  // 3. Create Custom Pipeline
  app.post(
    '/',
    { preHandler: [requirePermission('pipelines:write')] },
    pipelineController.createPipeline.bind(pipelineController)
  );

  // 4. Get Pipeline by ID
  app.get(
    '/:pipelineId',
    { preHandler: [requirePermission('pipelines:read')] },
    pipelineController.getPipeline.bind(pipelineController)
  );

  // 5. Get Pipeline Board by Pipeline ID
  app.get(
    '/:pipelineId/board',
    { preHandler: [requirePermission('pipelines:read')] },
    pipelineController.getPipelineBoard.bind(pipelineController)
  );

  // 6. Reorder Pipeline Stages
  app.patch(
    '/:pipelineId/stages/reorder',
    { preHandler: [requirePermission('pipelines:write')] },
    pipelineController.reorderStages.bind(pipelineController)
  );

  // 7. Update Pipeline
  app.patch(
    '/:pipelineId',
    { preHandler: [requirePermission('pipelines:write')] },
    pipelineController.updatePipeline.bind(pipelineController)
  );

  // 8. Delete (Deactivate) Pipeline
  app.delete(
    '/:pipelineId',
    { preHandler: [requirePermission('pipelines:write')] },
    pipelineController.deletePipeline.bind(pipelineController)
  );
}
