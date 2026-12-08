import { describe, it, expect, beforeAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { voiceAgentService } from '../src/modules/voice/agent.service';

describe('Sprint 12: Voice Agent Studio & Custom Tool Registry (TSK-AI-02..04, TSK-AI-10, TSK-AI-11)', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let adminTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Transaction & Auth Mocks
    (prisma.$transaction as any) = async (opsOrFn: any) => {
      if (typeof opsOrFn === 'function') {
        return opsOrFn(prisma);
      }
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

      let memberships = mockStore.tenantMemberships.filter((m) => m.userId === user.id);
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

    // Promote User 2 in Tenant B to have Admin role for cross-tenant admin operations
    const adminRole = mockStore.roles.find((r) => r.name === 'Admin' || r.id === 'role-admin-id');
    const memB = mockStore.tenantMemberships.find((m) => m.tenantId === TENANT_B);
    if (memB && adminRole) {
      memB.membershipRoles = [{ id: 'mr-b-admin', membershipId: memB.id, roleId: adminRole.id, role: adminRole }];
    }

    // 2. Mock Prisma implementations for VoiceAgent
    (prisma.voiceAgent.create as any) = async ({ data }: any) => {
      const record = {
        id: `ag-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        callsHandled: 0,
        successRate: 0.0,
        avgLatencyMs: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.voiceAgents.push(record);
      return record;
    };

    (prisma.voiceAgent.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.voiceAgents.find((a) => {
          if (where.id && a.id !== where.id) return false;
          if (where.tenantId && a.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    (prisma.voiceAgent.findMany as any) = async ({ where, skip = 0, take = 50 }: any) => {
      return mockStore.voiceAgents
        .filter((a) => {
          if (where.tenantId && a.tenantId !== where.tenantId) return false;
          if (where.status && a.status !== where.status) return false;
          if (where.department && a.department !== where.department) return false;
          if (where.OR) {
            const matches = where.OR.some((clause: any) => {
              if (clause.name?.contains && a.name.toLowerCase().includes(clause.name.contains.toLowerCase())) return true;
              if (clause.personaTitle?.contains && a.personaTitle.toLowerCase().includes(clause.personaTitle.contains.toLowerCase())) return true;
              return false;
            });
            if (!matches) return false;
          }
          return true;
        })
        .slice(skip, skip + take);
    };

    (prisma.voiceAgent.count as any) = async ({ where }: any) => {
      return mockStore.voiceAgents.filter((a) => {
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        if (where.status && a.status !== where.status) return false;
        return true;
      }).length;
    };

    (prisma.voiceAgent.update as any) = async ({ where, data }: any) => {
      const idx = mockStore.voiceAgents.findIndex((a) => a.id === where.id);
      if (idx === -1) throw new Error('Not found');
      mockStore.voiceAgents[idx] = {
        ...mockStore.voiceAgents[idx],
        ...data,
        updatedAt: new Date(),
      };
      return mockStore.voiceAgents[idx];
    };

    (prisma.voiceAgent.delete as any) = async ({ where }: any) => {
      const idx = mockStore.voiceAgents.findIndex((a) => a.id === where.id);
      if (idx === -1) throw new Error('Not found');
      const removed = mockStore.voiceAgents.splice(idx, 1)[0];
      return removed;
    };

    // 3. Mock Prisma implementations for CustomTool
    (prisma.customTool.create as any) = async ({ data }: any) => {
      const record = {
        id: `tool-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        enabledAgentsCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.customTools.push(record);
      return record;
    };

    (prisma.customTool.findFirst as any) = async ({ where }: any) => {
      return (
        mockStore.customTools.find((t) => {
          if (where.id && t.id !== where.id) return false;
          if (where.tenantId && t.tenantId !== where.tenantId) return false;
          if (where.name && t.name !== where.name) return false;
          return true;
        }) || null
      );
    };

    (prisma.customTool.findMany as any) = async ({ where, skip = 0, take = 50 }: any) => {
      return mockStore.customTools
        .filter((t) => {
          if (where.tenantId && t.tenantId !== where.tenantId) return false;
          if (where.status && t.status !== where.status) return false;
          return true;
        })
        .slice(skip, skip + take);
    };

    (prisma.customTool.count as any) = async ({ where }: any) => {
      return mockStore.customTools.filter((t) => {
        if (where.tenantId && t.tenantId !== where.tenantId) return false;
        if (where.status && t.status !== where.status) return false;
        return true;
      }).length;
    };

    (prisma.customTool.update as any) = async ({ where, data }: any) => {
      const idx = mockStore.customTools.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Not found');
      mockStore.customTools[idx] = {
        ...mockStore.customTools[idx],
        ...data,
        updatedAt: new Date(),
      };
      return mockStore.customTools[idx];
    };

    (prisma.customTool.delete as any) = async ({ where }: any) => {
      const idx = mockStore.customTools.findIndex((t) => t.id === where.id);
      if (idx === -1) throw new Error('Not found');
      const removed = mockStore.customTools.splice(idx, 1)[0];
      return removed;
    };

    app = buildApp();
    await app.ready();

    // 4. Authenticate via standard auth route to obtain cryptographically valid JWT tokens
    const resAdminA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'admin.alpha@converiqo.com',
        password: 'Password123!',
      },
    });
    adminTokenA = JSON.parse(resAdminA.payload).access_token;

    const resViewerA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'viewer.alpha@converiqo.com',
        password: 'Password123!',
      },
    });
    viewerTokenA = JSON.parse(resViewerA.payload).access_token;

    const resAdminB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'staff.beta@converiqo.com',
        password: 'Password123!',
      },
    });
    adminTokenB = JSON.parse(resAdminB.payload).access_token;
  });

  // =========================================================================
  // 1. AUTHENTICATION & RBAC BOUNDARIES
  // =========================================================================
  describe('1. Authentication & RBAC Boundaries', () => {
    it('should deny unauthenticated requests with 401', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/voice/agents',
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('UNAUTHORIZED');
    });

    it('should permit user with voice:read to list agents', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
    });

    it('should deny viewer user without voice:write from creating an agent with 403', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Unauthorized Agent',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('FORBIDDEN');
    });

    it('should deny viewer user without voice:write from creating a tool with 403', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/tools',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'unauthorized_tool',
          description: 'A tool created by unauthorized user',
          endpoint: '/v1/test',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('FORBIDDEN');
    });
  });

  // =========================================================================
  // 2. VOICE AGENT STUDIO CRUD & VALIDATION BOUNDARIES (TSK-AI-02, TSK-AI-04)
  // =========================================================================
  describe('2. Voice Agent Studio CRUD & Validation Boundaries', () => {
    let createdAgentId: string;

    it('should successfully create a valid agent profile', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Sarah - Customer Support',
          role: 'Inbound Support Specialist',
          department: 'Support',
          personaTitle: 'Senior Customer Experience Specialist',
          provider: 'ElevenLabs',
          voiceName: 'Rachel (Calm & Clear)',
          status: 'active',
          modelProvider: 'gpt-4o',
          temperature: 0.7,
          maxTokens: 300,
          systemPrompt: 'You are an empathetic, concise virtual concierge for Converiqo.',
          speakingRate: 1.1,
          stability: 0.8,
          forbiddenWords: ['lawsuit', 'competitor'],
          boundTools: ['book_appointment'],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
      expect(body.data.name).toBe('Sarah - Customer Support');
      expect(body.data.tenantId).toBe(TENANT_A);
      expect(body.data.modelProvider).toBe('gpt-4o');
      expect(body.data.temperature).toBe(0.7);
      expect(body.data.forbiddenWords).toContain('lawsuit');
      expect(body.data.webhookSecret).toBeUndefined();
      expect(body.data.isRunnable).toBe(false);
      expect(body.data.executionStatus).toBe('CONFIGURATION_ONLY');
      createdAgentId = body.data.id;
    });

    it('should never accept, persist, or expose secrets like webhookSecret in responses', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Secret Leak Regression Agent',
          webhookUrl: 'https://api.example.com/events',
          webhookSecret: 'secret_leak_attempt_token_xyz999',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.data.name).toBe('Secret Leak Regression Agent');
      // Assert that webhookSecret is NOT returned in the serialized response
      expect(body.data.webhookSecret).toBeUndefined();
      expect(JSON.stringify(body)).not.toContain('secret_leak_attempt_token_xyz999');

      // Verify that a subsequent GET also does not leak the secret
      const getRes = await app.inject({
        method: 'GET',
        url: `/api/v1/voice/agents/${body.data.id}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      expect(getRes.statusCode).toBe(200);
      const getBody = JSON.parse(getRes.body);
      expect(getBody.data.webhookSecret).toBeUndefined();
      expect(JSON.stringify(getBody)).not.toContain('secret_leak_attempt_token_xyz999');
      expect(getBody.data.isRunnable).toBe(false);
      expect(getBody.data.executionStatus).toBe('CONFIGURATION_ONLY');
    });

    it('should reject agent creation with an unapproved LLM model', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Invalid LLM Agent',
          modelProvider: 'unapproved-huggingface-model-v99',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('BAD_REQUEST');
      expect(body.error?.message || body.message).toContain('Invalid agent configuration payload');
    });

    it('should reject agent creation with an unapproved Voice Provider', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Invalid TTS Agent',
          provider: 'unsupported-tts-vendor',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('BAD_REQUEST');
    });

    it('should reject temperature out of bounds (< 0.0 or > 2.0)', async () => {
      const resBelow = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Negative Temp Agent',
          temperature: -0.5,
        },
      });
      expect(resBelow.statusCode).toBe(400);

      const resAbove = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'High Temp Agent',
          temperature: 2.5,
        },
      });
      expect(resAbove.statusCode).toBe(400);
    });

    it('should reject maxTokens exceeding 4096 limit', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Excessive Token Agent',
          maxTokens: 8192,
        },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should reject speakingRate outside [0.5, 2.0]', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Super Speed Agent',
          speakingRate: 3.5,
        },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should reject system prompt exceeding 10,000 characters', async () => {
      const hugePrompt = 'A'.repeat(10001);
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Huge Prompt Agent',
          systemPrompt: hugePrompt,
        },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should perform atomic PATCH update without resetting omitted fields', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/voice/agents/${createdAgentId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          temperature: 0.85,
          speakingRate: 1.25,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.data.temperature).toBe(0.85);
      expect(body.data.speakingRate).toBe(1.25);
      // Preserved omitted fields
      expect(body.data.name).toBe('Sarah - Customer Support');
      expect(body.data.modelProvider).toBe('gpt-4o');
      expect(body.data.systemPrompt).toBe('You are an empathetic, concise virtual concierge for Converiqo.');
    });

    it('should retrieve single agent by ID via direct alias route (/voice/agents/:id)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/voice/agents/${createdAgentId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.data.id).toBe(createdAgentId);
    });
  });

  // =========================================================================
  // 3. MULTI-TENANT ISOLATION & IDENTITY SPOOFING DEFENSE
  // =========================================================================
  describe('3. Multi-Tenant Isolation & Identity Spoofing Defense', () => {
    let agentTenantA: any;

    beforeAll(async () => {
      agentTenantA = await voiceAgentService.createAgent(TENANT_A, {
        name: 'Alpha Confidential Agent',
        role: 'Internal Auditor',
        department: 'Finance',
        personaTitle: 'Internal Compliance Officer',
        provider: 'ElevenLabs',
        voiceName: 'Rachel (Calm & Clear)',
        status: 'active',
        modelProvider: 'claude-3-5-sonnet',
        temperature: 0.2,
        maxTokens: 500,
        speakingRate: 1.0,
        stability: 0.9,
        interruptionSensitivity: 'gentle',
        backgroundAmbience: 'none',
        noiseSuppression: 'high',
        silenceTimeoutMs: 700,
        postCallSms: false,
        postCallCrmSync: true,
        forbiddenWords: [],
        knowledgeDocs: [],
        boundTools: [],
      });
    });

    it('Tenant B cannot read Tenant A agent (returns 404)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/voice/agents/${agentTenantA.id}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('Tenant B cannot update Tenant A agent (returns 404)', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/voice/agents/${agentTenantA.id}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
        payload: {
          name: 'Hacked by Tenant B',
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('Tenant B cannot delete Tenant A agent (returns 404)', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/voice/agents/${agentTenantA.id}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('Request body cannot override authenticated tenantId', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/agents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Spoof Attempt Agent',
          tenantId: TENANT_B, // Attempted spoof
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.data.tenantId).toBe(TENANT_A); // Bound strictly to authenticated context
      expect(body.data.tenantId).not.toBe(TENANT_B);
    });
  });

  // =========================================================================
  // 4. CUSTOM TOOL REGISTRY & SAFE EXECUTION BOUNDARY (TSK-AI-10)
  // =========================================================================
  describe('4. Custom Tool Registry & Safe Execution Boundary', () => {
    let createdToolId: string;

    it('should register a valid OpenAPI custom tool', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/tools',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'book_calendar_slot',
          description: 'Schedules meetings directly in Google Calendar or CRM.',
          method: 'POST',
          endpoint: '/v1/calendar/book',
          parameters: [
            { name: 'customer_name', type: 'string', description: 'Caller full name', required: true },
            { name: 'phone', type: 'string', description: 'Caller phone in E.164', required: true },
            { name: 'start_time', type: 'string', description: 'ISO 8601 start time', required: true },
          ],
          timeoutMs: 4000,
          status: 'Active',
          authRequired: true,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
      expect(body.data.name).toBe('book_calendar_slot');
      expect(body.data.parameters.length).toBe(3);
      createdToolId = body.data.id;
    });

    it('should reject tool registration with invalid tool name format', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/tools',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Invalid Tool Name With Spaces!',
          description: 'Invalid name',
          endpoint: '/v1/test',
        },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should reject duplicate tool name in same tenant with 409 Conflict', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/tools',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'book_calendar_slot',
          description: 'Duplicate tool',
          endpoint: '/v1/duplicate',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('CONFLICT');
    });

    it('Execution boundary gate fails closed with 503 (TOOL_EXECUTION_BLOCKED)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/voice/tools/${createdToolId}/execute`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          customer_name: 'John Doe',
          phone: '+919876543210',
          start_time: '2026-11-25T10:00:00Z',
        },
      });

      expect(res.statusCode).toBe(503);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('TOOL_EXECUTION_BLOCKED');
      expect(body.error?.details?.policy || body.details?.policy).toBe('FAIL_CLOSED');
    });
  });

  // =========================================================================
  // 5. CREDENTIAL VAULT GATE & ZERO SECRET LEAKAGE (TSK-AI-11)
  // =========================================================================
  describe('5. Credential Vault Security Gate (TSK-AI-11)', () => {
    it('GET /api/v1/voice/vault/credentials fails closed with 503 (VAULT_BLOCKED)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/voice/vault/credentials',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(503);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('VAULT_BLOCKED');
      expect(body.error?.details?.policy || body.details?.policy).toBe('ZERO_PLAINTEXT_SECRETS');
    });

    it('POST /api/v1/voice/vault/credentials fails closed with 503 (VAULT_BLOCKED)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/vault/credentials',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'ElevenLabs Production Key',
          provider: 'ElevenLabs',
          apiKey: 'xi-api-key-test-fake',
        },
      });

      expect(res.statusCode).toBe(503);
      const body = JSON.parse(res.body);
      expect(body.error?.code || body.code).toBe('VAULT_BLOCKED');
    });
  });
});
