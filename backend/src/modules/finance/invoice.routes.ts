import { FastifyInstance } from 'fastify';
import { invoiceController } from './invoice.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function invoiceRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Invoices
  app.get(
    '/',
    { preHandler: [requirePermission('invoices:read')] },
    invoiceController.listInvoices.bind(invoiceController)
  );

  // 2. Create Invoice
  app.post(
    '/',
    { preHandler: [requirePermission('invoices:write')] },
    invoiceController.createInvoice.bind(invoiceController)
  );

  // 3. Get Invoice Detail
  app.get(
    '/:invoiceId',
    { preHandler: [requirePermission('invoices:read')] },
    invoiceController.getInvoiceById.bind(invoiceController)
  );

  // 4. Update Status
  app.patch(
    '/:invoiceId/status',
    { preHandler: [requirePermission('invoices:write')] },
    invoiceController.updateInvoiceStatus.bind(invoiceController)
  );

  // 5. Generate / Preview PDF
  app.get(
    '/:invoiceId/pdf',
    { preHandler: [requirePermission('invoices:read')] },
    invoiceController.generatePdf.bind(invoiceController)
  );
}
