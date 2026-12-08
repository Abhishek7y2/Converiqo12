import { FastifyInstance } from 'fastify';
import { leadController } from './lead.controller';
import { pipelineController } from '../pipelines/pipeline.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function leadRoutes(app: FastifyInstance) {
  // All CRM lead routes require active authentication + tenant membership
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Leads (Search, Filter, Paginate)
  app.get('/', { preHandler: [requirePermission('leads:read')] }, leadController.getLeads.bind(leadController));

  // 1b. Acceleration KPIs & Bulk Lead Upload
  app.get('/acceleration-kpis', { preHandler: [requirePermission('leads:read')] }, leadController.getAccelerationKpis.bind(leadController));
  app.post('/bulk-upload', { preHandler: [requirePermission('leads:write')] }, leadController.bulkUploadLeads.bind(leadController));

  // 2. Create Lead (Validation, Duplicate Detection, Scoring, Activity Log)
  app.post('/', { preHandler: [requirePermission('leads:write')] }, leadController.createLead.bind(leadController));

  // 3. Get Lead by ID (Lead 360)
  app.get('/:leadId', { preHandler: [requirePermission('leads:read')] }, leadController.getLead.bind(leadController));

  // 4. Get Lead Activity History
  app.get(
    '/:leadId/activities',
    { preHandler: [requirePermission('leads:read')] },
    leadController.getLeadActivities.bind(leadController)
  );

  // 5. Update Lead Status
  app.patch(
    '/:leadId/status',
    { preHandler: [requirePermission('leads:write')] },
    leadController.updateLeadStatus.bind(leadController)
  );

  // 6. Convert Lead to Deal (Opportunity)
  app.post(
    '/:leadId/convert-to-deal',
    { preHandler: [requirePermission('leads:write')] },
    pipelineController.convertLeadToDeal.bind(pipelineController)
  );

  // 7. Update Lead
  app.patch(
    '/:leadId',
    { preHandler: [requirePermission('leads:write')] },
    leadController.updateLead.bind(leadController)
  );

  // 8. Archive / Delete Lead
  app.delete(
    '/:leadId',
    { preHandler: [requirePermission('leads:write')] },
    leadController.deleteLead.bind(leadController)
  );
}
