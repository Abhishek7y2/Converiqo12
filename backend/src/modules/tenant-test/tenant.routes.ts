import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission, requireRole } from '../../middleware/rbacGuard';

export async function tenantTestRoutes(app: FastifyInstance) {
  // 1. Tenant-Scoped Data Route (Proves Tenant Isolation)
  app.get(
    '/data',
    { preHandler: [authenticate, tenantGuard] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      return reply.status(200).send({
        success: true,
        message: 'Tenant data retrieved successfully within authorized scope',
        tenantId: req.tenant?.id,
        tenantName: req.tenant?.name,
        userRole: req.tenant?.roles,
        data: {
          isolatedSecret: `Confidential record for ${req.tenant?.name} only`,
          timestamp: new Date().toISOString(),
        },
      });
    }
  );

  // 2. Permission-Protected Admin Route (Proves Server-Side RBAC Enforcement)
  app.get(
    '/admin-only',
    { preHandler: [authenticate, tenantGuard, requirePermission('admin:access')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      return reply.status(200).send({
        success: true,
        message: 'Admin authorization granted: permission [admin:access] verified',
        tenantId: req.tenant?.id,
      });
    }
  );

  // 3. Role-Protected Manager Route (Proves Role Checking)
  app.get(
    '/manager-only',
    { preHandler: [authenticate, tenantGuard, requireRole('Admin', 'Manager')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      return reply.status(200).send({
        success: true,
        message: 'Manager role authorized',
        tenantId: req.tenant?.id,
      });
    }
  );
}
