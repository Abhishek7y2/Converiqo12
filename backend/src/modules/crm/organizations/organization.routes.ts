import { FastifyInstance } from 'fastify';
import { organizationController } from './organization.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function organizationRoutes(app: FastifyInstance): Promise<void> {
  // Global hooks for this route plugin
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List organizations with pagination, search, and filtering
  app.get(
    '/',
    { preHandler: [requirePermission('organizations:read')] },
    organizationController.listOrganizations.bind(organizationController)
  );

  // 2. Create organization
  app.post(
    '/',
    { preHandler: [requirePermission('organizations:write')] },
    organizationController.createOrganization.bind(organizationController)
  );

  // 3. Organization 360 overview
  app.get(
    '/:id/360',
    { preHandler: [requirePermission('organizations:read')] },
    organizationController.getOrganization360.bind(organizationController)
  );

  // 4. Get single organization
  app.get(
    '/:id',
    { preHandler: [requirePermission('organizations:read')] },
    organizationController.getOrganizationById.bind(organizationController)
  );

  // 5. Update organization (PATCH and PUT)
  app.patch(
    '/:id',
    { preHandler: [requirePermission('organizations:write')] },
    organizationController.updateOrganization.bind(organizationController)
  );
  app.put(
    '/:id',
    { preHandler: [requirePermission('organizations:write')] },
    organizationController.updateOrganization.bind(organizationController)
  );

  // 6. Delete (soft-delete / archive) organization
  app.delete(
    '/:id',
    { preHandler: [requirePermission('organizations:write')] },
    organizationController.deleteOrganization.bind(organizationController)
  );
}
