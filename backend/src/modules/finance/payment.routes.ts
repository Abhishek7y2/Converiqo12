import { FastifyInstance } from 'fastify';
import { paymentController } from './payment.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function paymentRoutes(app: FastifyInstance) {
  // Public/Gateway Webhook Endpoint
  app.post('/webhook', paymentController.processWebhook.bind(paymentController));

  // Authenticated & Tenant-Scoped Payment Endpoints
  app.register(async (authenticatedApp) => {
    authenticatedApp.addHook('preHandler', authenticate);
    authenticatedApp.addHook('preHandler', tenantGuard);

    // 1. List Payments
    authenticatedApp.get(
      '/',
      { preHandler: [requirePermission('payments:read')] },
      paymentController.listPayments.bind(paymentController)
    );

    // 2. Record Payment (Manual or Gateway confirmation)
    authenticatedApp.post(
      '/',
      { preHandler: [requirePermission('payments:write')] },
      paymentController.recordPayment.bind(paymentController)
    );
  });
}
