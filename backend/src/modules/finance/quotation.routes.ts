import { FastifyInstance } from 'fastify';
import { quotationController } from './quotation.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function quotationRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Quotations
  app.get(
    '/',
    { preHandler: [requirePermission('quotations:read')] },
    quotationController.listQuotations.bind(quotationController)
  );

  // 2. Create Quotation
  app.post(
    '/',
    { preHandler: [requirePermission('quotations:write')] },
    quotationController.createQuotation.bind(quotationController)
  );

  // 3. Get Quotation Detail
  app.get(
    '/:quotationId',
    { preHandler: [requirePermission('quotations:read')] },
    quotationController.getQuotationById.bind(quotationController)
  );

  // 4. Update Status
  app.patch(
    '/:quotationId/status',
    { preHandler: [requirePermission('quotations:write')] },
    quotationController.updateQuotationStatus.bind(quotationController)
  );

  // 5. Convert to Invoice
  app.post(
    '/:quotationId/convert',
    { preHandler: [requirePermission('quotations:write')] },
    quotationController.convertToInvoice.bind(quotationController)
  );
}
