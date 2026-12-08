import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { journeyController } from './journey.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { ForbiddenError, UnauthorizedError } from '../../../utils/errors';

function requireJourneyReadPermission() {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    if (!req.tenant) throw new ForbiddenError('Tenant authorization required');

    const perms = req.tenant.permissions || [];
    if (perms.includes('*') || perms.includes('admin:*')) return;

    const allowed = ['journey:read', 'leads:read', 'contacts:read', 'pipelines:read', 'deals:read'];
    const hasAny = allowed.some((p) => perms.includes(p));
    if (!hasAny) {
      throw new ForbiddenError(
        `Insufficient permissions. Required one of: [${allowed.join(', ')}]. You have: [${perms.join(', ')}]`
      );
    }
  };
}

function requireJourneyTransitionPermission() {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    if (!req.tenant) throw new ForbiddenError('Tenant authorization required');

    const perms = req.tenant.permissions || [];
    if (perms.includes('*') || perms.includes('admin:*')) return;

    const allowed = ['journey:write', 'leads:write', 'pipelines:write', 'deals:write'];
    const hasAny = allowed.some((p) => perms.includes(p));
    if (!hasAny) {
      throw new ForbiddenError(
        `Insufficient permissions. Required one of: [${allowed.join(', ')}]. You have: [${perms.join(', ')}]`
      );
    }
  };
}

export async function journeyRoutes(app: FastifyInstance) {
  // All CRM Journey routes require active authentication + tenant membership
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  const readGuard = [requireJourneyReadPermission()];
  const writeGuard = [requireJourneyTransitionPermission()];

  // 1. Get Entity Journey Timeline by type and ID
  app.get('/entity/:entityType/:entityId', { preHandler: readGuard }, journeyController.getEntityJourney.bind(journeyController));

  // 2. Get Entity Journey Timeline by ID (auto-resolved for /api/v1/journey/entity/{id} frontend screen)
  app.get('/entity/:id', { preHandler: readGuard }, journeyController.getEntityJourneyById.bind(journeyController));

  // 3. State Machine Transition by entity type & ID
  app.post(
    '/entity/:entityType/:entityId/transition',
    { preHandler: writeGuard },
    journeyController.transitionEntity.bind(journeyController)
  );

  // 4. State Machine Transition by entity ID
  app.post(
    '/entity/:id/transition',
    { preHandler: writeGuard },
    journeyController.transitionEntityById.bind(journeyController)
  );

  // 5. Append Custom Event / Milestone to Entity Journey
  app.post(
    '/entity/:entityType/:entityId/events',
    { preHandler: writeGuard },
    journeyController.recordEvent.bind(journeyController)
  );
}
