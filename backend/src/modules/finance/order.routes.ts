import { FastifyInstance } from 'fastify';
import { orderController } from './order.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function orderRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Orders
  app.get(
    '/',
    { preHandler: [requirePermission('orders:read')] },
    orderController.listOrders.bind(orderController)
  );

  // 2. Create Order
  app.post(
    '/',
    { preHandler: [requirePermission('orders:write')] },
    orderController.createOrder.bind(orderController)
  );

  // 3. Get Order Detail
  app.get(
    '/:orderId',
    { preHandler: [requirePermission('orders:read')] },
    orderController.getOrderById.bind(orderController)
  );

  // 4. Update Status
  app.patch(
    '/:orderId/status',
    { preHandler: [requirePermission('orders:write')] },
    orderController.updateOrderStatus.bind(orderController)
  );
}
