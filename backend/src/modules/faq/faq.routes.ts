import { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';
import { faqController } from './faq.controller';

export async function faqRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  const readGuard = [requirePermission('knowledge:read')];
  const writeGuard = [requirePermission('knowledge:write')];
  const deleteGuard = [requirePermission('knowledge:delete')];

  app.get('/', { preHandler: readGuard }, faqController.list.bind(faqController));
  app.get('/metrics', { preHandler: readGuard }, faqController.metrics.bind(faqController));
  app.get('/:id/evidence', { preHandler: readGuard }, faqController.evidence.bind(faqController));
  app.post('/', { preHandler: writeGuard }, faqController.create.bind(faqController));
  app.post('/import', { preHandler: writeGuard }, faqController.bulkImport.bind(faqController));
  app.post('/extract/:documentId', { preHandler: writeGuard }, faqController.extractFromDocument.bind(faqController));
  app.post('/match', { preHandler: readGuard }, faqController.testMatch.bind(faqController));
  app.patch('/:id', { preHandler: writeGuard }, faqController.update.bind(faqController));
  app.post('/:id/approve', { preHandler: writeGuard }, faqController.approve.bind(faqController));
  app.delete('/:id', { preHandler: deleteGuard }, faqController.remove.bind(faqController));
}
