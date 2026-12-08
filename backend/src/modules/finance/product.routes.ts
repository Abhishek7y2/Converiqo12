import { FastifyInstance } from 'fastify';
import { productController } from './product.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function productRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Products
  app.get(
    '/',
    { preHandler: [requirePermission('products:read')] },
    productController.listProducts.bind(productController)
  );

  // 2. Create Product
  app.post(
    '/',
    { preHandler: [requirePermission('products:write')] },
    productController.createProduct.bind(productController)
  );

  // 3. Get Product Detail
  app.get(
    '/:productId',
    { preHandler: [requirePermission('products:read')] },
    productController.getProductById.bind(productController)
  );

  // 4. Update Product
  app.patch(
    '/:productId',
    { preHandler: [requirePermission('products:write')] },
    productController.updateProduct.bind(productController)
  );

  // 5. Delete Product
  app.delete(
    '/:productId',
    { preHandler: [requirePermission('products:write')] },
    productController.deleteProduct.bind(productController)
  );
}
