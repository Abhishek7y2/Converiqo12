import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData } from './mockDb';
import { FastifyInstance } from 'fastify';

describe('Sprint 1: Auth, Multi-Tenancy & RBAC Foundation', () => {
  let app: FastifyInstance;
  let mockStore: Awaited<ReturnType<typeof createInitialMockData>>;

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // Mock prisma queries using mockStore to enable 100% reliable, zero-dependency testing
    (prisma.user.findUnique as any) = async (args: any) => {
      const email = args?.where?.email;
      const id = args?.where?.id;
      const user = email
        ? mockStore.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
        : id
        ? mockStore.users.find((u) => u.id === id)
        : null;

      if (!user) return null;

      // Respect membership where clause if provided
      const membershipFilter = args?.include?.memberships?.where;
      let memberships = user.memberships || [];
      if (membershipFilter?.status) {
        memberships = memberships.filter((m: any) => m.status === membershipFilter.status);
      }

      return {
        ...user,
        memberships,
      };
    };

    (prisma.user.update as any) = async (args: any) => {
      const user = mockStore.users.find((u) => u.id === args?.where?.id);
      if (user && args?.data) {
        Object.assign(user, args.data);
      }
      return user;
    };

    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      return (
        mockStore.tenantMemberships.find(
          (m) => m.tenantId === tenantId && m.userId === userId
        ) || null
      );
    };

    (prisma.refreshTokenSession.create as any) = async (args: any) => {
      const session = {
        id: `sess-${Date.now()}-${Math.random()}`,
        ...args.data,
        createdAt: new Date(),
        isRevoked: false,
      };
      mockStore.refreshTokenSessions.push(session);
      return session;
    };

    (prisma.refreshTokenSession.findUnique as any) = async (args: any) => {
      const tokenHash = args?.where?.tokenHash;
      const session = mockStore.refreshTokenSessions.find((s) => s.tokenHash === tokenHash);
      if (!session) return null;

      const user = mockStore.users.find((u) => u.id === session.userId);
      return {
        ...session,
        user,
      };
    };

    (prisma.refreshTokenSession.update as any) = async (args: any) => {
      const session = mockStore.refreshTokenSessions.find((s) => s.id === args?.where?.id);
      if (session && args?.data) {
        Object.assign(session, args.data);
      }
      return session;
    };

    (prisma.refreshTokenSession.updateMany as any) = async (args: any) => {
      let count = 0;
      for (const s of mockStore.refreshTokenSessions) {
        if (args?.where?.familyId && s.familyId === args.where.familyId) {
          Object.assign(s, args.data);
          count++;
        } else if (args?.where?.tokenHash && s.tokenHash === args.where.tokenHash) {
          Object.assign(s, args.data);
          count++;
        } else if (args?.where?.userId && s.userId === args.where.userId) {
          Object.assign(s, args.data);
          count++;
        }
      }
      return { count };
    };

    (prisma.$transaction as any) = async (operations: any) => {
      if (typeof operations === 'function') {
        return operations(prisma);
      }
      return Promise.all(operations);
    };

    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  // =========================================================================
  // 1. HEALTH CHECKS
  // =========================================================================
  describe('Health Checks', () => {
    it('GET /health returns 200 with status ok', async () => {
      const res = await app.inject({ method: 'GET', url: '/health' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.status).toBe('ok');
      expect(body.service).toBe('converiqo-backend');
    });

    it('GET /api/v1/health returns 200 with version and timestamp', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.version).toBe('1.0.0');
    });
  });

  // =========================================================================
  // 2. AUTHENTICATION & LOGIN
  // =========================================================================
  describe('Authentication: Login & Token Issuance', () => {
    it('Valid login succeeds and returns access_token, refresh_token, and tenant context', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'admin.alpha@converiqo.com',
          password: 'Password123!',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.access_token).toBeDefined();
      expect(body.refresh_token).toBeDefined();
      expect(body.user_id).toBe('user-admin-a-111');
      expect(body.tenant_id).toBe('tenant-a-uuid-1111');
      expect(body.roles).toContain('Admin');
      expect(body.permissions).toContain('admin:access');
      expect(body.permissions).toContain('leads:read');
    });

    it('Frontend alias POST /api/v1/login works with identifier parameter', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/login',
        payload: {
          identifier: 'admin.alpha@converiqo.com',
          password: 'Password123!',
          device_type: 'Desktop-Mac',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.full_name).toBe('Alice Administrator');
      expect(body.login_flag).toBe('SUCCESS');
    });

    it('Invalid password fails with 401 without revealing account existence', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'admin.alpha@converiqo.com',
          password: 'WrongPassword!',
        },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
      expect(body.error.message).toBe('Invalid email or password');
    });

    it('Non-existent user email fails with exact same 401 error (prevents user enumeration)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'doesnotexist@unknown.com',
          password: 'SomePassword123!',
        },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.payload);
      expect(body.error.message).toBe('Invalid email or password');
    });

    it('Missing or malformed input is rejected with 400 Bad Request', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'not-an-email',
          password: 'short', // less than 6 chars
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.details).toBeDefined();
    });
  });

  // =========================================================================
  // 3. TOKEN ROTATION, REUSE DETECTION & LOGOUT
  // =========================================================================
  describe('Session Lifecycle: Token Rotation, Reuse Detection & Logout', () => {
    let activeRefreshToken: string;
    let oldRefreshToken: string;

    it('Valid refresh token rotates successfully and issues new token pair', async () => {
      // 1. Login first to get initial token
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'admin.alpha@converiqo.com',
          password: 'Password123!',
        },
      });
      const loginBody = JSON.parse(loginRes.payload);
      oldRefreshToken = loginBody.refresh_token;

      // 2. Perform refresh
      const refreshRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: {
          refreshToken: oldRefreshToken,
        },
      });

      expect(refreshRes.statusCode).toBe(200);
      const refreshBody = JSON.parse(refreshRes.payload);
      expect(refreshBody.access_token).toBeDefined();
      expect(refreshBody.refresh_token).toBeDefined();
      expect(refreshBody.refresh_token).not.toBe(oldRefreshToken);

      activeRefreshToken = refreshBody.refresh_token;
    });

    it('Reuse of an already-rotated refresh token is rejected and terminates token family', async () => {
      // Attempting to present oldRefreshToken that was already rotated
      const reuseRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: {
          refreshToken: oldRefreshToken, // Already used!
        },
      });

      expect(reuseRes.statusCode).toBe(401);
      const body = JSON.parse(reuseRes.payload);
      expect(body.error.code).toBe('UNAUTHORIZED');
      expect(body.error.message).toContain('Refresh token reuse detected');
    });

    it('Logout revokes the refresh session', async () => {
      // Login user to get fresh token
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'admin.alpha@converiqo.com',
          password: 'Password123!',
        },
      });
      const loginBody = JSON.parse(loginRes.payload);
      const tokenToRevoke = loginBody.refresh_token;
      const accessToken = loginBody.access_token;

      // Call logout
      const logoutRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: {
          authorization: `Bearer ${accessToken}`,
        },
        payload: {
          refreshToken: tokenToRevoke,
        },
      });

      expect(logoutRes.statusCode).toBe(200);
      const logoutBody = JSON.parse(logoutRes.payload);
      expect(logoutBody.success).toBe(true);

      // Attempting to refresh with revoked token must fail
      const tryRefresh = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        payload: {
          refreshToken: tokenToRevoke,
        },
      });
      expect(tryRefresh.statusCode).toBe(401);
    });
  });

  // =========================================================================
  // 4. MULTI-TENANCY ISOLATION (TENANT GUARD)
  // =========================================================================
  describe('Multi-Tenancy Isolation: Tenant Guard Enforcement', () => {
    let userAToken: string;
    let userBToken: string;

    beforeAll(async () => {
      // Login User A (Member of Tenant Alpha)
      const resA = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
      });
      userAToken = JSON.parse(resA.payload).access_token;

      // Login User B (Member of Tenant Beta)
      const resB = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'staff.beta@converiqo.com', password: 'Password123!' },
      });
      userBToken = JSON.parse(resB.payload).access_token;
    });

    it('A user can access a tenant they belong to', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tenant/data',
        headers: {
          authorization: `Bearer ${userAToken}`,
          'x-tenant-id': 'tenant-a-uuid-1111',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.tenantId).toBe('tenant-a-uuid-1111');
      expect(body.tenantName).toBe('Tenant Alpha Enterprises');
      expect(body.data.isolatedSecret).toContain('Tenant Alpha Enterprises');
    });

    it('A user CANNOT select a tenant they do not belong to (Tenant A user accessing Tenant B returns 403)', async () => {
      // User A tries to pass X-Tenant-ID of Tenant B
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tenant/data',
        headers: {
          authorization: `Bearer ${userAToken}`,
          'x-tenant-id': 'tenant-b-uuid-2222', // Unauthorized tenant!
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('not an active member of tenant');
    });

    it('Tenant B user cannot access Tenant A data', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tenant/data',
        headers: {
          authorization: `Bearer ${userBToken}`,
          'x-tenant-id': 'tenant-a-uuid-1111', // Tenant A
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    it('User with INACTIVE membership in a tenant is rejected with 403 Forbidden', async () => {
      // User 4 has inactive membership in Tenant A
      const loginRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'inactive.alpha@converiqo.com', password: 'Password123!' },
      });

      // User 4 has no active memberships, login must be forbidden
      expect(loginRes.statusCode).toBe(403);
      const body = JSON.parse(loginRes.payload);
      expect(body.error.message).toContain('no active organization membership');
    });
  });

  // =========================================================================
  // 5. SERVER-SIDE RBAC ENFORCEMENT
  // =========================================================================
  describe('Server-Side RBAC Enforcement: Permissions & Roles', () => {
    let adminToken: string;
    let viewerToken: string;

    beforeAll(async () => {
      // User 1 has admin:access permission
      const resAdmin = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
      });
      adminToken = JSON.parse(resAdmin.payload).access_token;

      // User 3 has leads:read only (NO admin:access)
      const resViewer = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'viewer.alpha@converiqo.com', password: 'Password123!' },
      });
      viewerToken = JSON.parse(resViewer.payload).access_token;
    });

    it('A permitted operation succeeds for user with required permission', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tenant/admin-only',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': 'tenant-a-uuid-1111',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.message).toContain('permission [admin:access] verified');
    });

    it('An authenticated user without required permission receives 403 Forbidden', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tenant/admin-only',
        headers: {
          authorization: `Bearer ${viewerToken}`,
          'x-tenant-id': 'tenant-a-uuid-1111',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('Insufficient permissions');
    });

    it('Unauthenticated request to protected route receives 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tenant/admin-only',
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('GET /api/v1/auth/me returns authenticated user details', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/me',
        headers: {
          authorization: `Bearer ${adminToken}`,
          'x-tenant-id': 'tenant-a-uuid-1111',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.user_id).toBe('user-admin-a-111');
      expect(body.email).toBe('admin.alpha@converiqo.com');
      expect(body.roles).toContain('Admin');
    });
  });
});
