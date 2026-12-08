import { FastifyInstance } from 'fastify';
import { walletController } from './wallet.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission, requireRole } from '../../middleware/rbacGuard';

export async function walletRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. Get Wallet Balance & Summary
  app.get(
    '/overview',
    { preHandler: [requirePermission('billing:read')] },
    walletController.getOverview.bind(walletController)
  );
  app.get(
    '/',
    { preHandler: [requirePermission('billing:read')] },
    walletController.getOverview.bind(walletController)
  );

  // 2. Manual Top up / adjustment (restricted strictly to administrative roles; customer top-ups go via verified payment webhook)
  app.post(
    '/topup',
    { preHandler: [requireRole('SuperAdmin', 'Admin', 'TenantAdmin'), requirePermission('billing:write')] },
    walletController.topUp.bind(walletController)
  );

  // 3. Debit credits
  app.post(
    '/debit',
    { preHandler: [requirePermission('billing:write')] },
    walletController.debit.bind(walletController)
  );

  // 4. List wallet transactions
  app.get(
    '/transactions',
    { preHandler: [requirePermission('billing:read')] },
    walletController.listTransactions.bind(walletController)
  );
}
