import { FastifyInstance } from 'fastify';
import { vaultController } from './vault.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function secureVaultRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  const readGuard = [requirePermission('voice:read')];
  const writeGuard = [requirePermission('voice:write')];

  app.get('/credentials', { preHandler: readGuard }, vaultController.listCredentials.bind(vaultController));
  app.post('/credentials', { preHandler: writeGuard }, vaultController.createCredential.bind(vaultController));
  app.patch('/credentials/:id', { preHandler: writeGuard }, vaultController.updateCredential.bind(vaultController));
  app.post('/credentials/:id/rotate', { preHandler: writeGuard }, vaultController.rotateCredential.bind(vaultController));
  app.post('/credentials/:id/validate', { preHandler: readGuard }, vaultController.validateCredential.bind(vaultController));
  app.post('/credentials/:id/disable', { preHandler: writeGuard }, vaultController.disableCredential.bind(vaultController));
  app.delete('/credentials/:id', { preHandler: writeGuard }, vaultController.deleteCredential.bind(vaultController));
}
