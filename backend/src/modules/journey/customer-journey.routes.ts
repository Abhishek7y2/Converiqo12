import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { customerJourneyController } from './customer-journey.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { ForbiddenError, UnauthorizedError } from '../../utils/errors';

/**
 * Enforces journey read authorization.
 * Accepts canonical `journey:read`, or specific entity read permissions `leads:read` / `contacts:read`.
 */
function requireJourneyReadPermission() {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    if (!req.tenant) {
      throw new ForbiddenError('Tenant authorization required before checking permissions');
    }

    const userPermissions = req.tenant.permissions || [];
    const hasWildcard = userPermissions.includes('*') || userPermissions.includes('admin:*');
    if (hasWildcard) {
      return;
    }

    const allowed = ['journey:read', 'leads:read', 'contacts:read'];
    const hasAny = allowed.some((perm) => userPermissions.includes(perm));

    if (!hasAny) {
      throw new ForbiddenError(
        `Insufficient permissions. Required one of: [${allowed.join(', ')}]. You have: [${userPermissions.join(', ')}]`
      );
    }
  };
}

export async function customerJourneyRoutes(app: FastifyInstance) {
  const readGuard = [authenticate, tenantGuard, requireJourneyReadPermission()];

  // 1. Unified Customer Journey Timeline
  app.get('/timeline', { preHandler: readGuard }, customerJourneyController.getTimeline.bind(customerJourneyController));

  // 2. Customer Journey by Type & ID (e.g., /customer/lead/:id or /customer/contact/:id)
  app.get(
    '/customer/:customerType/:customerId',
    { preHandler: readGuard },
    customerJourneyController.getCustomerTimeline.bind(customerJourneyController)
  );

  // 3. Customer Journey by Session / Conversation ID
  app.get(
    '/session/:sessionId',
    { preHandler: readGuard },
    customerJourneyController.getSessionTimeline.bind(customerJourneyController)
  );
}
