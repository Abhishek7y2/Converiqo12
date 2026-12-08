import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { hashPassword } from '../src/utils/password';

describe('Voice Dashboard Metrics Endpoint (GET /api/v1/voice/dashboard/metrics)', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let noVoicePermTokenA: string;
  let adminTokenB: string;
  let shouldThrowDbError = false;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // Add a user in Tenant A with a role that has NO voice:read permission
    const passwordHash = await hashPassword('Password123!');
    const noVoiceRole = {
      id: 'role-no-voice-id',
      tenantId: TENANT_A,
      name: 'CRM Only',
      description: 'No voice permissions',
      isSystem: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockStore.roles.push(noVoiceRole);

    const noVoiceUser = {
      id: 'user-no-voice-id',
      email: 'crmonly.alpha@converiqo.com',
      passwordHash,
      firstName: 'CRM',
      lastName: 'Only',
      isActive: true,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockStore.users.push(noVoiceUser);

    const noVoiceMembership = {
      id: 'mem-no-voice-a',
      tenantId: TENANT_A,
      userId: noVoiceUser.id,
      status: 'ACTIVE',
      isDefault: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      tenant: mockStore.tenants.find((t) => t.id === TENANT_A),
      membershipRoles: [
        {
          id: 'mr-no-voice-a',
          membershipId: 'mem-no-voice-a',
          roleId: noVoiceRole.id,
          role: {
            ...noVoiceRole,
            rolePermissions: [],
          },
        },
      ],
    };
    mockStore.tenantMemberships.push(noVoiceMembership);

    // Promote User 2 in Tenant B to Admin role for cross-tenant testing
    const adminRole = mockStore.roles.find((r) => r.name === 'Admin' || r.id === 'role-admin-id');
    const memB = mockStore.tenantMemberships.find((m) => m.tenantId === TENANT_B);
    if (memB && adminRole) {
      memB.membershipRoles = [
        { id: 'mr-b-admin', membershipId: memB.id, roleId: adminRole.id, role: adminRole },
      ];
    }

    // Auth Mocks
    (prisma.$transaction as any) = async (opsOrFn: any) => {
      if (typeof opsOrFn === 'function') return opsOrFn(prisma);
      return Promise.all(opsOrFn);
    };

    (prisma.user.findUnique as any) = async (args: any) => {
      const email = args?.where?.email;
      const id = args?.where?.id;
      const user = email
        ? mockStore.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
        : id
        ? mockStore.users.find((u) => u.id === id)
        : null;
      if (!user) return null;
      return {
        ...user,
        memberships: mockStore.tenantMemberships.filter((m) => m.userId === user.id),
      };
    };

    (prisma.user.update as any) = async (args: any) => {
      const user = mockStore.users.find((u) => u.id === args?.where?.id);
      if (user && args?.data) Object.assign(user, args.data);
      return user;
    };

    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId_userId } = args?.where || {};
      const tenantId = tenantId_userId?.tenantId || args?.where?.tenantId;
      const userId = tenantId_userId?.userId || args?.where?.userId;
      const mem = mockStore.tenantMemberships.find(
        (m) => m.tenantId === tenantId && m.userId === userId && m.status === 'ACTIVE'
      );
      if (!mem) return null;
      return {
        ...mem,
        tenant: mockStore.tenants.find((t) => t.id === tenantId),
        membershipRoles: mem.membershipRoles || [],
      };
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

    // VoiceAgent & LeadActivity Mocks (strictly respecting where.tenantId)
    (prisma.voiceAgent.findMany as any) = async ({ where }: any) => {
      if (shouldThrowDbError) {
        throw new Error('Simulated Neon PostgreSQL connection failure');
      }
      return mockStore.voiceAgents.filter((a) => {
        if (where?.tenantId && a.tenantId !== where.tenantId) return false;
        return true;
      });
    };

    (prisma.leadActivity.findMany as any) = async ({ where, take = 100 }: any) => {
      if (shouldThrowDbError) {
        throw new Error('Simulated Neon PostgreSQL connection failure');
      }
      return mockStore.leadActivities
        .filter((act) => {
          if (where?.tenantId && act.tenantId !== where.tenantId) return false;
          if (where?.eventType && act.eventType !== where.eventType) return false;
          if (where?.createdAt?.gte && new Date(act.createdAt) < where.createdAt.gte) return false;
          if (where?.createdAt?.lte && new Date(act.createdAt) > where.createdAt.lte) return false;
          return true;
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, take)
        .map((act) => ({
          ...act,
          lead: mockStore.leads.find((l) => l.id === act.leadId) || null,
        }));
    };

    app = buildApp();
    await app.ready();

    const login = async (email: string) => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email, password: 'Password123!' },
      });
      return JSON.parse(res.payload).access_token;
    };

    adminTokenA = await login('admin.alpha@converiqo.com');
    viewerTokenA = await login('viewer.alpha@converiqo.com');
    noVoicePermTokenA = await login('crmonly.alpha@converiqo.com');
    adminTokenB = await login('staff.beta@converiqo.com');
  });

  beforeEach(() => {
    shouldThrowDbError = false;
    mockStore.voiceAgents = [];
    mockStore.leadActivities = [];
    mockStore.leads = [];
  });

  it('1. returns 401 for unauthenticated requests', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics',
    });
    expect(res.statusCode).toBe(401);
  });

  it('2. returns 403 for authenticated users without voice:read permission', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics',
      headers: { Authorization: `Bearer ${noVoicePermTokenA}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('3. permits viewer with voice:read and returns empty/zero/null metrics when no call history exists (no fabricated fallbacks)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics?dateRange=7d',
      headers: { Authorization: `Bearer ${viewerTokenA}` },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.payload);
    expect(body.success).toBe(true);
    expect(body.data.kpi).toEqual({
      totalCallsProcessed: 0,
      periodComparison: null,
      callSuccessRate: null,
      callSuccessTarget: 90,
      avgDurationSeconds: null,
      avgDurationFormatted: null,
      turnLatencyMs: null,
      activeConcurrency: null,
      concurrencyCapacity: null,
      busyLinesPercentage: null,
    });
    expect(body.data.chart).toEqual({
      categories: [],
      completed: [],
      dropped: [],
    });
    expect(body.data.outcomes).toEqual({
      aiSuccessRate: null,
      slices: [],
    });
    expect(body.data.recentCalls).toEqual([]);
    expect(body.data.operationalHealth.carrierLatencyMs).toBeNull();
    expect(body.data.operationalHealth.webhookDeliverability).toBeNull();
    expect(body.data.operationalHealth.activeConcurrency).toBeNull();

    // Ensure none of the fabricated legacy values appear anywhere in the payload
    const raw = res.payload;
    expect(raw).not.toContain('14820');
    expect(raw).not.toContain('94.2');
    expect(raw).not.toContain('Robert Anderson');
    expect(raw).not.toContain('Jessica Parker');
    expect(raw).not.toContain('Michael Chang');
    expect(raw).not.toContain('+12.4%');
    expect(raw).not.toContain('2m 45s');
  });

  it('4. computes real tenant-scoped metrics when voiceAgents and leadActivities exist', async () => {
    const now = new Date();
    mockStore.leads.push({
      id: 'lead-a-1',
      tenantId: TENANT_A,
      name: 'Alice Tenant A',
      phone: '+919900000001',
    });

    mockStore.voiceAgents.push(
      {
        id: 'ag-a-1',
        tenantId: TENANT_A,
        name: 'Alpha Agent 1',
        status: 'ACTIVE',
        callsHandled: 10,
        successRate: 88.0,
        avgLatencyMs: 420,
      },
      {
        id: 'ag-a-2',
        tenantId: TENANT_A,
        name: 'Alpha Agent 2',
        status: 'ACTIVE',
        callsHandled: 5,
        successRate: 92.0,
        avgLatencyMs: 380,
      }
    );

    mockStore.leadActivities.push(
      {
        id: 'act-a-11111111',
        tenantId: TENANT_A,
        leadId: 'lead-a-1',
        eventType: 'VOICE_CALL_CONVERSATION',
        actorName: 'Alpha Agent 1',
        description: 'Completed call',
        metadata: JSON.stringify({
          durationSeconds: 125,
          disposition: 'Resolved by AI',
          sentiment: 'Positive',
          score: 0.9,
        }),
        createdAt: now,
      },
      {
        id: 'act-a-22222222',
        tenantId: TENANT_A,
        leadId: 'lead-a-1',
        eventType: 'VOICE_CALL_CONVERSATION',
        actorName: 'Alpha Agent 2',
        description: 'Dropped call',
        metadata: JSON.stringify({
          durationSeconds: 45,
          disposition: 'Dropped',
          sentiment: 'Negative',
          score: 0.2,
        }),
        createdAt: now,
      }
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics?dateRange=7d&granularity=daily',
      headers: { Authorization: `Bearer ${adminTokenA}` },
    });

    expect(res.statusCode).toBe(200);
    const { data } = JSON.parse(res.payload);
    expect(data.kpi.totalCallsProcessed).toBe(2);
    expect(data.kpi.callSuccessRate).toBe(90); // avg of 88 and 92
    expect(data.kpi.turnLatencyMs).toBe(400); // avg of 420 and 380
    expect(data.kpi.avgDurationSeconds).toBe(85); // avg of 125 and 45
    expect(data.kpi.avgDurationFormatted).toBe('1m 25s');

    expect(data.chart.categories.length).toBe(1);
    expect(data.chart.completed).toEqual([1]);
    expect(data.chart.dropped).toEqual([1]);
    expect(data.outcomes.aiSuccessRate).toBe('90%');
    expect(data.outcomes.slices).toHaveLength(4);
    expect(data.recentCalls).toHaveLength(2);
    expect(data.recentCalls[0].callerName).toBe('Alice Tenant A');
  });

  it('5. handles missing or null source fields gracefully without fabricating numbers', async () => {
    mockStore.voiceAgents.push({
      id: 'ag-null-1',
      tenantId: TENANT_A,
      name: 'Null Metrics Agent',
      status: 'ACTIVE',
      callsHandled: 3,
      successRate: null,
      avgLatencyMs: null,
    });

    mockStore.leadActivities.push({
      id: 'act-null-111111',
      tenantId: TENANT_A,
      leadId: 'missing-lead',
      eventType: 'VOICE_CALL_CONVERSATION',
      actorName: null,
      description: 'Call with sparse metadata',
      metadata: null,
      createdAt: new Date(),
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics',
      headers: { Authorization: `Bearer ${adminTokenA}` },
    });

    expect(res.statusCode).toBe(200);
    const { data } = JSON.parse(res.payload);
    expect(data.kpi.totalCallsProcessed).toBe(1);
    expect(data.kpi.callSuccessRate).toBeNull();
    expect(data.kpi.turnLatencyMs).toBeNull();
    expect(data.kpi.avgDurationSeconds).toBeNull();
    expect(data.kpi.avgDurationFormatted).toBeNull();
    expect(data.recentCalls[0].caller).toBeNull();
    expect(data.recentCalls[0].duration).toBeNull();
  });

  it('6. rejects invalid dateRange and invalid custom date parameters with 400', async () => {
    const resInvalidEnum = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics?dateRange=999d',
      headers: { Authorization: `Bearer ${adminTokenA}` },
    });
    expect(resInvalidEnum.statusCode).toBe(400);

    const resMissingCustom = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics?dateRange=custom',
      headers: { Authorization: `Bearer ${adminTokenA}` },
    });
    expect(resMissingCustom.statusCode).toBe(400);

    const resReversedCustom = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics?dateRange=custom&startDate=2026-05-10&endDate=2026-05-01',
      headers: { Authorization: `Bearer ${adminTokenA}` },
    });
    expect(resReversedCustom.statusCode).toBe(400);
  });

  it('7. enforces strict cross-tenant isolation and ignores client-supplied tenantId', async () => {
    mockStore.voiceAgents.push({
      id: 'ag-a-secret',
      tenantId: TENANT_A,
      name: 'Tenant A Secret Agent',
      status: 'ACTIVE',
      callsHandled: 50,
      successRate: 99.0,
      avgLatencyMs: 250,
    });
    mockStore.leadActivities.push({
      id: 'act-a-secret-1',
      tenantId: TENANT_A,
      leadId: null,
      eventType: 'VOICE_CALL_CONVERSATION',
      actorName: 'Tenant A Secret Agent',
      description: 'Secret Tenant A call',
      metadata: JSON.stringify({ durationSeconds: 200 }),
      createdAt: new Date(),
    });

    // Tenant B requests metrics, even attempting to pass tenantId=TENANT_A in query
    const resB = await app.inject({
      method: 'GET',
      url: `/api/v1/voice/dashboard/metrics?tenantId=${TENANT_A}`,
      headers: { Authorization: `Bearer ${adminTokenB}` },
    });

    expect(resB.statusCode).toBe(200);
    const bodyB = JSON.parse(resB.payload);
    expect(bodyB.data.kpi.totalCallsProcessed).toBe(0);
    expect(bodyB.data.kpi.callSuccessRate).toBeNull();
    expect(bodyB.data.recentCalls).toEqual([]);
    expect(resB.payload).not.toContain('Secret Tenant A call');
  });

  it('8. propagates database/query errors instead of returning zero-valued 200 metrics', async () => {
    shouldThrowDbError = true;

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/voice/dashboard/metrics',
      headers: { Authorization: `Bearer ${adminTokenA}` },
    });

    expect(res.statusCode).toBe(500);
    const body = JSON.parse(res.payload);
    expect(body.success).toBe(false);
  });
});
