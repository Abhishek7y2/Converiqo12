import { FastifyInstance } from 'fastify';
import { contactController } from './contact.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function contactRoutes(app: FastifyInstance): Promise<void> {
  // Global hooks for this route plugin
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List contacts with pagination, search, and filtering
  app.get(
    '/',
    { preHandler: [requirePermission('contacts:read')] },
    contactController.listContacts.bind(contactController)
  );

  // 2. Create contact
  app.post(
    '/',
    { preHandler: [requirePermission('contacts:write')] },
    contactController.createContact.bind(contactController)
  );

  // 3. Share/Export multiple contacts as combined vCard (.vcf)
  app.post(
    '/share',
    { preHandler: [requirePermission('contacts:export')] },
    contactController.shareContacts.bind(contactController)
  );

  // 4. Download single contact as vCard (.vcf)
  app.get(
    '/:id/vcard',
    { preHandler: [requirePermission('contacts:export')] },
    contactController.downloadVCard.bind(contactController)
  );

  // 5. Get single contact by ID
  app.get(
    '/:id',
    { preHandler: [requirePermission('contacts:read')] },
    contactController.getContactById.bind(contactController)
  );

  // 6. Update contact (PATCH and PUT)
  app.patch(
    '/:id',
    { preHandler: [requirePermission('contacts:write')] },
    contactController.updateContact.bind(contactController)
  );
  app.put(
    '/:id',
    { preHandler: [requirePermission('contacts:write')] },
    contactController.updateContact.bind(contactController)
  );

  // 7. Delete (soft-delete / archive) contact
  app.delete(
    '/:id',
    { preHandler: [requirePermission('contacts:write')] },
    contactController.deleteContact.bind(contactController)
  );
}
