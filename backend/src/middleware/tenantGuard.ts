import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../config/database';
import { ForbiddenError, ValidationError } from '../utils/errors';

export interface VerifiedTenantContext {
  id: string;
  name: string;
  slug: string;
  roles: string[];
  permissions: string[];
  isOwner: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    tenant?: VerifiedTenantContext;
  }
}

/**
 * Validates tenant context for multi-tenant isolation.
 *
 * Requirements:
 * 1. Checks requested tenant ID from `X-Tenant-ID` header (or request query/params).
 * 2. Strictly verifies that the authenticated user is an ACTIVE member of that tenant in PostgreSQL.
 * 3. Never trusts an unverified tenant ID from client input.
 * 4. Injects verified tenant details, roles, and permissions into `req.tenant`.
 */
export async function tenantGuard(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const user = req.user;
  if (!user || !user.userId) {
    throw new ForbiddenError('Authentication required before tenant authorization');
  }

  // Check X-Tenant-ID header (case-insensitive in Fastify)
  const headerTenantId = req.headers['x-tenant-id'] as string | undefined;
  const requestedTenantId = headerTenantId || user.tenantId;

  if (!requestedTenantId) {
    throw new ValidationError('Tenant context required: please provide X-Tenant-ID header');
  }

  // Query database to verify active membership
  const membership = await prisma.tenantMembership.findUnique({
    where: {
      tenantId_userId: {
        tenantId: requestedTenantId,
        userId: user.userId,
      },
    },
    include: {
      tenant: true,
      membershipRoles: {
        include: {
          role: {
            include: {
              rolePermissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  // Verify membership exists, is ACTIVE, and tenant is ACTIVE
  if (!membership || membership.status !== 'ACTIVE') {
    throw new ForbiddenError(`Access denied: you are not an active member of tenant ${requestedTenantId}`);
  }

  if (membership.tenant.status !== 'ACTIVE') {
    throw new ForbiddenError(`Tenant account ${membership.tenant.name} is currently ${membership.tenant.status}`);
  }

  // Extract roles and permissions for this tenant scope
  const roleNames: string[] = [];
  const permissionCodesSet = new Set<string>();

  for (const mr of membership.membershipRoles) {
    roleNames.push(mr.role.name);
    for (const rp of mr.role.rolePermissions) {
      permissionCodesSet.add(rp.permission.code);
    }
  }

  req.tenant = {
    id: membership.tenant.id,
    name: membership.tenant.name,
    slug: membership.tenant.slug,
    roles: roleNames,
    permissions: Array.from(permissionCodesSet),
    isOwner: membership.isOwner,
  };
}
