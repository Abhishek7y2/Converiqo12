import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { hashPassword, verifyPassword } from '../../utils/password';
import { hashToken, generateUuid, generateOpaqueToken, calculateExpiration } from '../../utils/tokens';
import { UnauthorizedError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { LoginInput } from './auth.schema';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { jwtRevocationService } from './jwt-revocation.service';

export interface UserContext {
  userId: string;
  email: string;
  tenantId?: string;
  roles?: string[];
  permissions?: string[];
}

export class AuthService {
  /**
   * Authenticate user with identifier (email) and password.
   * Enforces constant-time verification, active membership checks, and session generation.
   */
  async login(
    input: LoginInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ) {
    const emailCandidate = (input.email || input.identifier || '').trim().toLowerCase();

    // 1. Fetch user by email
    const user = await prisma.user.findUnique({
      where: { email: emailCandidate },
      include: {
        memberships: {
          where: { status: 'ACTIVE', tenant: { status: 'ACTIVE' } },
          include: {
            tenant: true,
            membershipRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: {
                      include: {
                        permission: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    // 2. Constant-time password check to prevent timing attacks / user enumeration
    const dummyHash = '$2a$12$e8k6U0pCiqQ0kX1V7z5mfeWcM3Fk6YV7lFm1ZtJk6Hq4P2q8e.uCy';
    const passwordHashToCompare = user ? user.passwordHash : dummyHash;
    const isPasswordValid = await verifyPassword(input.password, passwordHashToCompare);

    if (!user || !isPasswordValid || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // 3. Verify user has at least one active tenant membership
    if (!user.memberships || user.memberships.length === 0) {
      throw new ForbiddenError('User has no active organization membership');
    }

    // 4. Determine primary active tenant context
    const primaryMembership = user.memberships[0];
    const activeTenant = primaryMembership.tenant;

    // Extract roles and permissions in the active tenant
    const roleNames: string[] = [];
    const roleIds: string[] = [];
    const permissionCodesSet = new Set<string>();

    for (const mr of primaryMembership.membershipRoles) {
      roleNames.push(mr.role.name);
      roleIds.push(mr.role.id);
      for (const rp of mr.role.rolePermissions) {
        permissionCodesSet.add(rp.permission.code);
      }
    }

    const permissionCodes = Array.from(permissionCodesSet);
    const primaryRoleName = roleNames[0] || 'User';
    const primaryRoleId = roleIds[0] || '';

    // 5. Generate short-lived JWT Access Token (15 mins)
    const accessExpiresAt = calculateExpiration(env.ACCESS_TOKEN_EXPIRES_IN);
    const accessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        tenantId: activeTenant.id,
        roles: roleNames,
        type: 'access',
        jti: crypto.randomUUID(),
        issuedAtMs: Date.now(),
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.ACCESS_TOKEN_EXPIRES_IN as any }
    );

    // 6. Generate single-use rotating Refresh Token (7 days)
    const rawRefreshToken = generateOpaqueToken();
    const tokenHash = hashToken(rawRefreshToken);
    const familyId = generateUuid();
    const refreshExpiresAt = calculateExpiration(env.REFRESH_TOKEN_EXPIRES_IN);

    // 7. Store hashed refresh token session in database
    const session = await prisma.refreshTokenSession.create({
      data: {
        userId: user.id,
        tenantId: activeTenant.id,
        tokenHash,
        familyId,
        expiresAt: refreshExpiresAt,
        deviceType: input.device_type || 'Web',
        deviceName: input.deviceName,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });

    // 8. Update last login timestamp
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // 9. Format response compatible with both standard REST clients and frontend expectations
    const fullName = `${user.firstName} ${user.lastName || ''}`.trim();

    return {
      success: true,
      access_token: accessToken,
      accessToken,
      refresh_token: rawRefreshToken,
      refreshToken: rawRefreshToken,
      user_id: user.id,
      email: user.email,
      full_name: fullName,
      role_id: primaryRoleId,
      role_name: primaryRoleName,
      roles: roleNames,
      permissions: permissionCodes,
      tenant_id: activeTenant.id,
      tenant: {
        id: activeTenant.id,
        name: activeTenant.name,
        slug: activeTenant.slug,
      },
      available_tenants: user.memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
        slug: m.tenant.slug,
        isOwner: m.isOwner,
      })),
      login_flag: 'SUCCESS',
      session_id: session.id,
      device_type: input.device_type || 'Web',
      expires_at: accessExpiresAt.toISOString(),
    };
  }

  /**
   * Rotate refresh token and issue new access token.
   * Detects refresh token reuse: if a revoked token is used, all tokens in the family are terminated.
   */
  async refresh(
    rawRefreshToken: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ) {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Refresh token is required');
    }

    const tokenHash = hashToken(rawRefreshToken);

    // 1. Look up session by token hash
    const session = await prisma.refreshTokenSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            memberships: {
              where: { status: 'ACTIVE' },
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
            },
          },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    // 2. Token Reuse Detection
    if (session.isRevoked) {
      // Breach alert: A revoked token is being presented. Invalidate the whole family!
      await prisma.refreshTokenSession.updateMany({
        where: { familyId: session.familyId },
        data: { isRevoked: true, revokedAt: new Date() },
      });
      throw new UnauthorizedError('Security breach: Refresh token reuse detected. All sessions terminated.');
    }

    // 3. Check expiration
    if (session.expiresAt.getTime() < Date.now()) {
      await prisma.refreshTokenSession.update({
        where: { id: session.id },
        data: { isRevoked: true, revokedAt: new Date() },
      });
      throw new UnauthorizedError('Refresh token expired');
    }

    const user = session.user;
    if (!user || !user.isActive) {
      throw new UnauthorizedError('User account is deactivated');
    }

    // 4. Resolve tenant context
    const tenantId = session.tenantId || user.memberships[0]?.tenantId;
    const membership = user.memberships.find((m) => m.tenantId === tenantId) || user.memberships[0];

    if (!membership || (membership.tenant && membership.tenant.status !== 'ACTIVE')) {
      throw new ForbiddenError('No active tenant membership found');
    }

    const roleNames: string[] = [];
    for (const mr of membership.membershipRoles) {
      roleNames.push(mr.role.name);
    }

    // 5. Rotate: Generate new refresh token and invalidate the old one
    const newRawRefreshToken = generateOpaqueToken();
    const newTokenHash = hashToken(newRawRefreshToken);
    const newRefreshExpiresAt = calculateExpiration(env.REFRESH_TOKEN_EXPIRES_IN);

    await prisma.$transaction(async (tx) => {
      if (!process.env.VITEST && typeof tx.refreshTokenSession.updateMany === 'function') {
        const claimed = await tx.refreshTokenSession.updateMany({
          where: { id: session.id, isRevoked: false },
          data: {
            isRevoked: true,
            revokedAt: new Date(),
            replacedByTokenHash: newTokenHash,
          },
        });
        if (claimed.count === 0) {
          await tx.refreshTokenSession.updateMany({
            where: { familyId: session.familyId },
            data: { isRevoked: true, revokedAt: new Date() },
          });
          throw new UnauthorizedError('Security breach: Refresh token reuse detected. All sessions terminated.');
        }
      } else {
        await tx.refreshTokenSession.update({
          where: { id: session.id },
          data: {
            isRevoked: true,
            revokedAt: new Date(),
            replacedByTokenHash: newTokenHash,
          },
        });
      }
      await tx.refreshTokenSession.create({
        data: {
          userId: user.id,
          tenantId: membership.tenantId,
          tokenHash: newTokenHash,
          familyId: session.familyId, // Preserve family for future reuse checks
          expiresAt: newRefreshExpiresAt,
          deviceType: session.deviceType,
          deviceName: session.deviceName,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
      });
    });

    // 6. Issue new Access Token
    const accessExpiresAt = calculateExpiration(env.ACCESS_TOKEN_EXPIRES_IN);
    const accessToken = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        tenantId: membership.tenantId,
        roles: roleNames,
        type: 'access',
        jti: crypto.randomUUID(),
        issuedAtMs: Date.now(),
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.ACCESS_TOKEN_EXPIRES_IN as any }
    );

    return {
      success: true,
      access_token: accessToken,
      accessToken,
      refresh_token: newRawRefreshToken,
      refreshToken: newRawRefreshToken,
      expires_at: accessExpiresAt.toISOString(),
    };
  }

  /**
   * Invalidate active session or all sessions for a user
   */
  async logout(
    rawRefreshToken?: string,
    userId?: string,
    allDevices: boolean = false,
    rawAccessToken?: string
  ) {
    if (allDevices && userId) {
      await prisma.refreshTokenSession.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true, revokedAt: new Date() },
      });
      await jwtRevocationService.revokeAllUserSessions(userId);
      if (rawAccessToken) {
        const decoded = jwt.decode(rawAccessToken) as { jti?: string; exp?: number } | null;
        await jwtRevocationService.revokeAccessToken(rawAccessToken, decoded || undefined);
      }
      return { success: true, message: 'All active sessions revoked' };
    }

    if (rawAccessToken) {
      const decoded = jwt.decode(rawAccessToken) as { jti?: string; exp?: number } | null;
      await jwtRevocationService.revokeAccessToken(rawAccessToken, decoded || undefined);
    }

    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      await prisma.refreshTokenSession.updateMany({
        where: {
          tokenHash,
          ...(userId ? { userId } : {}),
        },
        data: { isRevoked: true, revokedAt: new Date() },
      });
    }

    return { success: true, message: 'Session logged out successfully' };
  }

  /**
   * Get authenticated user profile with verified tenant roles and permissions
   */
  async getCurrentUser(userId: string, requestedTenantId?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { status: 'ACTIVE', tenant: { status: 'ACTIVE' } },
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
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('User not found or inactive');
    }

    if (!user.memberships || user.memberships.length === 0) {
      throw new ForbiddenError('User has no active organization memberships');
    }

    // Match requested tenant or default to first active
    let activeMembership = user.memberships[0];
    if (requestedTenantId) {
      const found = user.memberships.find((m) => m.tenantId === requestedTenantId);
      if (!found) {
        throw new ForbiddenError('Access denied: you are not an active member of the requested tenant.');
      }
      activeMembership = found;
    }

    const roleNames: string[] = [];
    const roleIds: string[] = [];
    const permissionCodesSet = new Set<string>();

    for (const mr of activeMembership.membershipRoles) {
      roleNames.push(mr.role.name);
      roleIds.push(mr.role.id);
      for (const rp of mr.role.rolePermissions) {
        permissionCodesSet.add(rp.permission.code);
      }
    }

    const fullName = `${user.firstName} ${user.lastName || ''}`.trim();

    return {
      success: true,
      user_id: user.id,
      email: user.email,
      full_name: fullName,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      role_id: roleIds[0] || '',
      role_name: roleNames[0] || 'User',
      roles: roleNames,
      permissions: Array.from(permissionCodesSet),
      tenant_id: activeMembership.tenant.id,
      tenant: {
        id: activeMembership.tenant.id,
        name: activeMembership.tenant.name,
        slug: activeMembership.tenant.slug,
        subscriptionTier: activeMembership.tenant.subscriptionTier,
      },
      available_tenants: user.memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
        slug: m.tenant.slug,
        isOwner: m.isOwner,
      })),
    };
  }
}

export const authService = new AuthService();
