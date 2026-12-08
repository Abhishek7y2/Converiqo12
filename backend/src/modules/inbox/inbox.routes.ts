import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { inboxController } from './inbox.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { ForbiddenError, UnauthorizedError } from '../../utils/errors';

/**
 * Enforces unified inbox permissions (or fallback to existing whatsapp permissions)
 */
function requireInboxPermission(action: 'read' | 'write') {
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

    const primary = `inbox:${action}`;
    const fallback = `whatsapp:${action}`;

    if (!userPermissions.includes(primary) && !userPermissions.includes(fallback)) {
      throw new ForbiddenError(
        `Insufficient permissions. Required: [${primary}]. You have: [${userPermissions.join(', ')}]`
      );
    }
  };
}

export async function inboxRoutes(app: FastifyInstance) {
  const readGuard = [authenticate, tenantGuard, requireInboxPermission('read')];
  const writeGuard = [authenticate, tenantGuard, requireInboxPermission('write')];

  // 1. List Conversations
  app.get('/conversations', { preHandler: readGuard }, inboxController.listConversations.bind(inboxController));

  // 2. Conversation Detail
  app.get('/conversations/:id', { preHandler: readGuard }, inboxController.getConversation.bind(inboxController));

  // 3. Conversation Messages/Activities
  app.get(
    '/conversations/:id/activities',
    { preHandler: readGuard },
    inboxController.listActivities.bind(inboxController)
  );

  // 4. Assign Conversation
  app.patch(
    '/conversations/:id/assign',
    { preHandler: writeGuard },
    inboxController.assignConversation.bind(inboxController)
  );

  // 5. Update Read / Unread Status
  app.patch(
    '/conversations/:id/read',
    { preHandler: writeGuard },
    inboxController.updateReadStatus.bind(inboxController)
  );

  // 6. Update Conversation Status
  app.patch(
    '/conversations/:id/status',
    { preHandler: writeGuard },
    inboxController.updateStatus.bind(inboxController)
  );

  // 7. Internal Trusted Ingestion Endpoint
  app.post('/ingest', { preHandler: writeGuard }, inboxController.ingestActivity.bind(inboxController));

  // 8. WebSocket Single-Use Authentication Ticket (Zero JWT Query Parameter Leakage)
  app.post('/ticket', { preHandler: readGuard }, inboxController.createTicket.bind(inboxController));
}
