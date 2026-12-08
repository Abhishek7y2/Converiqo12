import { FastifyInstance } from 'fastify';
import { inventoryController } from './inventory.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function inventoryRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Warehouses
  app.get(
    '/warehouses',
    { preHandler: [requirePermission('inventory:read')] },
    inventoryController.listWarehouses.bind(inventoryController)
  );

  // 2. Create Warehouse
  app.post(
    '/warehouses',
    { preHandler: [requirePermission('inventory:write')] },
    inventoryController.createWarehouse.bind(inventoryController)
  );

  // 3. List Stock / Inventory
  app.get(
    '/',
    { preHandler: [requirePermission('inventory:read')] },
    inventoryController.listInventory.bind(inventoryController)
  );
  app.get(
    '/stock',
    { preHandler: [requirePermission('inventory:read')] },
    inventoryController.listInventory.bind(inventoryController)
  );

  // 4. Record Stock Movement (Inward, Outward, Transfer, Adjustment)
  app.post(
    '/movements',
    { preHandler: [requirePermission('inventory:write')] },
    inventoryController.recordStockMovement.bind(inventoryController)
  );
}
