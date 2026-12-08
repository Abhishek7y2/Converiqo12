import { FastifyRequest, FastifyReply } from 'fastify';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

/**
 * Middleware factory to enforce required permissions in current tenant context.
 * Server-side RBAC boundary: cannot be bypassed by frontend state manipulation.
 */
export function requirePermission(...requiredPermissions: string[]) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    if (!req.tenant) {
      throw new ForbiddenError('Tenant authorization required before checking permissions');
    }

    const userPermissions = req.tenant.permissions || [];

    // Check wildcard access or exact matches
    const hasWildcard = userPermissions.includes('*') || userPermissions.includes('admin:*');
    if (hasWildcard) {
      return;
    }

    const hasAll = requiredPermissions.every((perm) => userPermissions.includes(perm));
    if (!hasAll) {
      throw new ForbiddenError(
        `Insufficient permissions. Required: [${requiredPermissions.join(', ')}]. You have: [${userPermissions.join(', ')}]`
      );
    }
  };
}

/**
 * Middleware factory to enforce specific roles in current tenant context.
 */
export function requireRole(...requiredRoles: string[]) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    if (!req.tenant) {
      throw new ForbiddenError('Tenant authorization required before checking roles');
    }

    const userRoles = req.tenant.roles || [];

    // Check if user has SuperAdmin or one of the required roles
    const hasRole = userRoles.some((role) => requiredRoles.includes(role) || role === 'SuperAdmin' || role === 'SUPER_ADMIN');
    if (!hasRole) {
      throw new ForbiddenError(
        `Access denied. Required role: [${requiredRoles.join(', ')}]. Your roles: [${userRoles.join(', ')}]`
      );
    }
  };
}
