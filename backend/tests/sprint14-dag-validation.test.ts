import { describe, it, expect, beforeAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { dagValidatorService } from '../src/modules/automation/dag-validator.service';

describe('Sprint 14 Milestone 14.1: Workflow Configuration, Tenant Isolation & DAG Validation (TSK-CRM-28 Slice)', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let writeTokenA: string;
  let readOnlyTokenA: string;
  let noPermTokenA: string;
  let adminTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Transaction & Auth Mocks matching existing sprint test conventions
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

      const memberships = mockStore.tenantMemberships
        .filter((m) => m.userId === user.id)
        .map((m) => ({
          ...m,
          tenant: mockStore.tenants.find((t) => t.id === m.tenantId),
        }));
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

    // 2. Mock Prisma implementations for AutomationWorkflow, WorkflowNode, WorkflowConnection
    (prisma.automationWorkflow.create as any) = async ({ data }: any) => {
      const record = {
        id: `wf-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.automationWorkflows.push(record);
      return record;
    };

    (prisma.automationWorkflow.findUnique as any) = async ({ where, include }: any) => {
      const record = mockStore.automationWorkflows.find((w) => w.id === where.id);
      if (!record) return null;
      const result: any = { ...record };
      if (include?.nodes) {
        result.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === record.id);
      }
      if (include?.connections) {
        result.connections = mockStore.workflowConnections.filter((c) => c.workflowId === record.id);
      }
      return result;
    };

    (prisma.automationWorkflow.findFirst as any) = async ({ where, include }: any) => {
      const record = mockStore.automationWorkflows.find((w) => {
        if (where.id && w.id !== where.id) return false;
        if (where.tenantId && w.tenantId !== where.tenantId) return false;
        if (where.deletedAt === null && w.deletedAt !== null) return false;
        if (where.triggerType && w.triggerType !== where.triggerType) return false;
        if (where.bulkWorkflow !== undefined && w.bulkWorkflow !== where.bulkWorkflow) return false;
        if (where.name?.contains && !w.name.toLowerCase().includes(where.name.contains.toLowerCase())) return false;
        return true;
      });
      if (!record) return null;
      const result: any = { ...record };
      if (include?.nodes) {
        result.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === record.id);
      }
      if (include?.connections) {
        result.connections = mockStore.workflowConnections.filter((c) => c.workflowId === record.id);
      }
      return result;
    };

    (prisma.automationWorkflow.findMany as any) = async ({ where, skip = 0, take = 50, include }: any) => {
      return mockStore.automationWorkflows
        .filter((w) => {
          if (where.tenantId && w.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && w.deletedAt !== null) return false;
          if (where.triggerType && w.triggerType !== where.triggerType) return false;
          if (where.bulkWorkflow !== undefined && w.bulkWorkflow !== where.bulkWorkflow) return false;
          if (where.name?.contains && !w.name.toLowerCase().includes(where.name.contains.toLowerCase())) return false;
          return true;
        })
        .slice(skip, skip + take)
        .map((w) => {
          const result: any = { ...w };
          if (include?.nodes) {
            result.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === w.id);
          }
          if (include?.connections) {
            result.connections = mockStore.workflowConnections.filter((c) => c.workflowId === w.id);
          }
          return result;
        });
    };

    (prisma.automationWorkflow.count as any) = async ({ where }: any) => {
      return mockStore.automationWorkflows.filter((w) => {
        if (where.tenantId && w.tenantId !== where.tenantId) return false;
        if (where.deletedAt === null && w.deletedAt !== null) return false;
        if (where.triggerType && w.triggerType !== where.triggerType) return false;
        if (where.bulkWorkflow !== undefined && w.bulkWorkflow !== where.bulkWorkflow) return false;
        if (where.name?.contains && !w.name.toLowerCase().includes(where.name.contains.toLowerCase())) return false;
        return true;
      }).length;
    };

    (prisma.automationWorkflow.update as any) = async ({ where, data, include }: any) => {
      const record = mockStore.automationWorkflows.find((w) => w.id === where.id);
      if (!record) return null;
      if (data.version?.increment) {
        record.version = (record.version || 1) + data.version.increment;
        delete data.version;
      }
      Object.assign(record, data, { updatedAt: new Date() });

      const result: any = { ...record };
      if (include?.nodes) {
        result.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === record.id);
      }
      if (include?.connections) {
        result.connections = mockStore.workflowConnections.filter((c) => c.workflowId === record.id);
      }
      return result;
    };

    (prisma.workflowNode.create as any) = async ({ data }: any) => {
      const record = {
        id: data.id || `node-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.workflowNodes.push(record);
      return record;
    };

    (prisma.workflowNode.deleteMany as any) = async ({ where }: any) => {
      const prevLen = mockStore.workflowNodes.length;
      mockStore.workflowNodes = mockStore.workflowNodes.filter((n) => {
        if (where.workflowId && n.workflowId === where.workflowId) return false;
        if (where.tenantId && n.tenantId === where.tenantId) return false;
        return true;
      });
      return { count: prevLen - mockStore.workflowNodes.length };
    };

    (prisma.workflowConnection.create as any) = async ({ data }: any) => {
      const record = {
        id: data.id || `conn-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.workflowConnections.push(record);
      return record;
    };

    (prisma.workflowConnection.deleteMany as any) = async ({ where }: any) => {
      const prevLen = mockStore.workflowConnections.length;
      mockStore.workflowConnections = mockStore.workflowConnections.filter((c) => {
        if (where.workflowId && c.workflowId === where.workflowId) return false;
        if (where.tenantId && c.tenantId === where.tenantId) return false;
        return true;
      });
      return { count: prevLen - mockStore.workflowConnections.length };
    };

    // 3. User & Role Setup for RBAC
    // Give staff.beta in Tenant B automations:read and automations:write scoped to Tenant B
    const memB = mockStore.tenantMemberships.find((m) => m.tenantId === TENANT_B);
    if (memB) {
      memB.membershipRoles = [
        {
          id: 'mr-b-auto',
          membershipId: memB.id,
          roleId: 'role-b-auto',
          role: {
            id: 'role-b-auto',
            name: 'TenantBAutomationAdmin',
            rolePermissions: [
              { id: 'rp-b-r', permissionId: 'p-b-r', permission: { id: 'p-b-r', code: 'automations:read' } },
              { id: 'rp-b-w', permissionId: 'p-b-w', permission: { id: 'p-b-w', code: 'automations:write' } },
            ],
          },
        },
      ];
    }

    // Custom user for automations:read and automations:write
    const autoWriteUser = {
      id: 'user-auto-write-1',
      email: 'autowriter@converiqo.com',
      passwordHash: await import('../src/utils/password').then((m) => m.hashPassword('Password123!')),
      firstName: 'Auto',
      lastName: 'Writer',
      phone: '+919876543290',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockStore.users.push(autoWriteUser);
    mockStore.tenantMemberships.push({
      id: 'mem-autowriter',
      tenantId: TENANT_A,
      userId: autoWriteUser.id,
      status: 'ACTIVE',
      isOwner: false,
      membershipRoles: [
        {
          id: 'mr-autowriter',
          membershipId: 'mem-autowriter',
          roleId: 'role-autowriter',
          role: {
            id: 'role-autowriter',
            name: 'AutoWriter',
            rolePermissions: [
              { id: 'rp-ar', permissionId: 'p-ar', permission: { id: 'p-ar', code: 'automations:read' } },
              { id: 'rp-aw', permissionId: 'p-aw', permission: { id: 'p-aw', code: 'automations:write' } },
            ],
          },
        },
      ],
    });

    // Custom user for only automations:read
    const autoReadUser = {
      id: 'user-auto-read-1',
      email: 'autoreader@converiqo.com',
      passwordHash: await import('../src/utils/password').then((m) => m.hashPassword('Password123!')),
      firstName: 'Auto',
      lastName: 'Reader',
      phone: '+919876543291',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockStore.users.push(autoReadUser);
    mockStore.tenantMemberships.push({
      id: 'mem-autoreader',
      tenantId: TENANT_A,
      userId: autoReadUser.id,
      status: 'ACTIVE',
      isOwner: false,
      membershipRoles: [
        {
          id: 'mr-autoreader',
          membershipId: 'mem-autoreader',
          roleId: 'role-autoreader',
          role: {
            id: 'role-autoreader',
            name: 'AutoReader',
            rolePermissions: [
              { id: 'rp-arr', permissionId: 'p-arr', permission: { id: 'p-arr', code: 'automations:read' } },
            ],
          },
        },
      ],
    });

    // Build Fastify App
    app = buildApp();
    await app.ready();

    // 4. Generate Auth Tokens
    const login = async (email: string) => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email, password: 'Password123!' },
      });
      return JSON.parse(res.payload).access_token;
    };

    adminTokenA = await login('admin.alpha@converiqo.com');
    writeTokenA = await login('autowriter@converiqo.com');
    readOnlyTokenA = await login('autoreader@converiqo.com');
    noPermTokenA = await login('viewer.alpha@converiqo.com');
    adminTokenB = await login('staff.beta@converiqo.com');
  });

  // =========================================================================
  // 1. Pure DAG Validator Service Tests
  // =========================================================================
  describe('1. Pure DAG Validator Service Unit Tests', () => {
    it('1.1 should accept a valid linear DAG (Trigger -> Delay -> Action)', () => {
      const nodes = [
        { id: 'n1', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
        { id: 'n2', nodeType: 'DELAY', config: { mode: 'Immediately', delay: 0, unit: 'minutes' } },
        { id: 'n3', nodeType: 'ACTION', config: { actionType: 'WHATSAPP' } },
      ];
      const connections = [
        { sourceNodeId: 'n1', targetNodeId: 'n2' },
        { sourceNodeId: 'n2', targetNodeId: 'n3' },
      ];

      const result = dagValidatorService.validateDAG(nodes, connections);
      expect(result.isValid).toBe(true);
      expect(result.triggerNodeId).toBe('n1');
      expect(result.topologicalOrder).toEqual(['n1', 'n2', 'n3']);
    });

    it('1.2 should accept a valid branching CONDITION DAG with both true and false branches', () => {
      const nodes = [
        { id: 'n-trig', nodeType: 'TRIGGER', config: {} },
        { id: 'n-cond', nodeType: 'CONDITION', config: { field: 'score', operator: 'GREATER_THAN', value: 50 } },
        { id: 'n-act-true', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
        { id: 'n-act-false', nodeType: 'ACTION', config: { actionType: 'SMS' } },
      ];
      const connections = [
        { sourceNodeId: 'n-trig', targetNodeId: 'n-cond' },
        { sourceNodeId: 'n-cond', targetNodeId: 'n-act-true', sourceHandle: 'true' },
        { sourceNodeId: 'n-cond', targetNodeId: 'n-act-false', sourceHandle: 'false' },
      ];

      const result = dagValidatorService.validateDAG(nodes, connections);
      expect(result.isValid).toBe(true);
      expect(result.topologicalOrder).toContain('n-act-true');
      expect(result.topologicalOrder).toContain('n-act-false');
    });

    it('1.3 should reject empty graph with EMPTY_GRAPH', () => {
      expect(() => dagValidatorService.validateDAG([], [])).toThrowError(
        expect.objectContaining({ code: 'EMPTY_GRAPH' })
      );
    });

    it('1.4 should reject graph without a TRIGGER node with NO_TRIGGER_NODE', () => {
      const nodes = [
        { id: 'n1', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
      ];
      expect(() => dagValidatorService.validateDAG(nodes, [])).toThrowError(
        expect.objectContaining({ code: 'NO_TRIGGER_NODE' })
      );
    });

    it('1.5 should reject graph with multiple TRIGGER nodes with MULTIPLE_TRIGGER_NODES', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
        { id: 't2', nodeType: 'TRIGGER', config: {} },
      ];
      expect(() => dagValidatorService.validateDAG(nodes, [])).toThrowError(
        expect.objectContaining({ code: 'MULTIPLE_TRIGGER_NODES' })
      );
    });

    it('1.6 should reject direct self-loop cycle with CYCLE_DETECTED', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
      ];
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 't1' },
      ];
      try {
        dagValidatorService.validateDAG(nodes, connections);
        expect.unreachable('Should have thrown CYCLE_DETECTED');
      } catch (err: any) {
        expect(err.code).toBe('CYCLE_DETECTED');
        expect(err.statusCode).toBe(400);
      }
    });

    it('1.7 should reject simple 2-node cycle (A -> B -> A) with CYCLE_DETECTED', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
        { id: 'a1', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
      ];
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 'a1' },
        { sourceNodeId: 'a1', targetNodeId: 't1' },
      ];
      try {
        dagValidatorService.validateDAG(nodes, connections);
        expect.unreachable('Should have thrown CYCLE_DETECTED');
      } catch (err: any) {
        expect(err.code).toBe('CYCLE_DETECTED');
        expect(err.statusCode).toBe(400);
      }
    });

    it('1.8 should reject multi-node cycle (A -> B -> C -> B) with CYCLE_DETECTED', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
        { id: 'n2', nodeType: 'DELAY', config: { mode: 'Immediately' } },
        { id: 'n3', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
      ];
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 'n2' },
        { sourceNodeId: 'n2', targetNodeId: 'n3' },
        { sourceNodeId: 'n3', targetNodeId: 'n2' }, // Cycle back to n2
      ];
      try {
        dagValidatorService.validateDAG(nodes, connections);
        expect.unreachable('Should have thrown CYCLE_DETECTED');
      } catch (err: any) {
        expect(err.code).toBe('CYCLE_DETECTED');
        expect(err.statusCode).toBe(400);
      }
    });

    it('1.9 should reject unreachable / disconnected node with UNREACHABLE_NODE', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
        { id: 'a1', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
        { id: 'orphan', nodeType: 'ACTION', config: { actionType: 'SMS' } },
      ];
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 'a1' },
      ];
      expect(() => dagValidatorService.validateDAG(nodes, connections)).toThrowError(
        expect.objectContaining({ code: 'UNREACHABLE_NODE' })
      );
    });

    it('1.10 should reject CONDITION node missing false branch with CONDITION_BRANCH_MISSING', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
        { id: 'c1', nodeType: 'CONDITION', config: { field: 'f', operator: 'EQUALS', value: 1 } },
        { id: 'a1', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
      ];
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 'c1' },
        { sourceNodeId: 'c1', targetNodeId: 'a1', sourceHandle: 'true' }, // Missing false handle
      ];
      expect(() => dagValidatorService.validateDAG(nodes, connections)).toThrowError(
        expect.objectContaining({ code: 'CONDITION_BRANCH_MISSING' })
      );
    });

    it('1.11 should not conflate physical canvas anchors with logical handles (Decision 4)', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
        { id: 'c1', nodeType: 'CONDITION', config: { field: 'f', operator: 'EQUALS', value: 1 } },
        { id: 'a1', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
        { id: 'a2', nodeType: 'ACTION', config: { actionType: 'SMS' } },
      ];
      // Has physical fromAnchor ("right", "bottom") but no logical sourceHandle
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 'c1' },
        { sourceNodeId: 'c1', targetNodeId: 'a1', fromAnchor: 'right' },
        { sourceNodeId: 'c1', targetNodeId: 'a2', fromAnchor: 'bottom' },
      ];
      expect(() => dagValidatorService.validateDAG(nodes, connections)).toThrowError(
        expect.objectContaining({ code: 'CONDITION_BRANCH_MISSING' })
      );
    });

    it('1.12 should reject duplicate connections with DUPLICATE_EDGE', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
        { id: 'a1', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
      ];
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 'a1' },
        { sourceNodeId: 't1', targetNodeId: 'a1' }, // Duplicate
      ];
      expect(() => dagValidatorService.validateDAG(nodes, connections)).toThrowError(
        expect.objectContaining({ code: 'DUPLICATE_EDGE' })
      );
    });

    it('1.13 should reject connection with nonexistent source/target node with INVALID_EDGE_ENDPOINT', () => {
      const nodes = [
        { id: 't1', nodeType: 'TRIGGER', config: {} },
      ];
      const connections = [
        { sourceNodeId: 't1', targetNodeId: 'nonexistent-node' },
      ];
      expect(() => dagValidatorService.validateDAG(nodes, connections)).toThrowError(
        expect.objectContaining({ code: 'INVALID_EDGE_ENDPOINT' })
      );
    });
  });

  // =========================================================================
  // 2. Workflow CRUD, Persistence & Lifecycle Endpoints
  // =========================================================================
  describe('2. Workflow CRUD API Endpoints (POST, GET, PATCH, DELETE)', () => {
    let createdWorkflowId: string;

    it('2.1 POST /api/v1/automations: should create valid workflow with canonical schema', async () => {
      const payload = {
        name: 'Enterprise Lead Engagement Sequence',
        description: 'Auto-engages high-value inbound prospects',
        triggerType: 'lead.created',
        bulkWorkflow: false,
        nodes: [
          { id: 'node-trig', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
          { id: 'node-delay', nodeType: 'DELAY', config: { mode: 'After Delay', delay: 15, unit: 'minutes' } },
          { id: 'node-action', nodeType: 'ACTION', config: { actionType: 'WHATSAPP', template: 'welcome_v1' } },
        ],
        connections: [
          { sourceNodeId: 'node-trig', targetNodeId: 'node-delay' },
          { sourceNodeId: 'node-delay', targetNodeId: 'node-action' },
        ],
      };

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload,
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.data.name).toBe(payload.name);
      expect(body.data.triggerType).toBe('lead.created');
      expect(body.data.isActive).toBe(false); // Milestone 14.1 activation deferred
      expect(body.data.status).toBe('Inactive');
      expect(body.data.version).toBe(1);
      expect(body.data.nodes).toHaveLength(3);
      expect(body.data.connections).toHaveLength(2);

      createdWorkflowId = body.data.id;
    });

    it('2.2 POST /api/v1/automations: should accept frontend legacy aliases via adapter (event, type, x, y, fromNodeId, etc.)', async () => {
      const legacyPayload = {
        name: 'Frontend UAT Flow',
        event: 'LEAD_REQUEST_STATUS_CHANGE', // Legacy frontend event
        description: 'Created via legacy UI builder',
        bulkWorkflow: true,
        nodes: [
          { id: 'fe-trig', type: 'trigger', title: 'Status Change', x: 100, y: 150, data: {} },
          { id: 'fe-timing', type: 'timing', title: 'Time Delay', x: 200, y: 150, data: { mode: 'Immediately', delay: 0 } },
          { id: 'fe-wa', type: 'whatsapp', title: 'Send WA', x: 300, y: 150, data: { template: 'status_update' } },
        ],
        connections: [
          { fromNodeId: 'fe-trig', toNodeId: 'fe-timing', fromAnchor: 'right', toAnchor: 'left' },
          { fromNodeId: 'fe-timing', toNodeId: 'fe-wa', fromAnchor: 'right', toAnchor: 'left' },
        ],
      };

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: legacyPayload,
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.payload);
      expect(body.data.triggerType).toBe('lead.status_changed'); // Mapped
      expect(body.data.event).toBe('LEAD_REQUEST_STATUS_CHANGE'); // Dual response
      expect(body.data.bulkWorkflow).toBe(true);
      expect(body.data.nodes[0].nodeType).toBe('TRIGGER');
      expect(body.data.nodes[1].nodeType).toBe('DELAY');
      expect(body.data.nodes[2].nodeType).toBe('ACTION');
      expect(body.data.nodes[2].config.actionType).toBe('WHATSAPP');
      expect(body.data.connections[0].fromAnchor).toBe('right');
    });

    it('2.3 POST /api/v1/automations: should reject activation attempt with ACTIVATION_DEFERRED (Decision 3)', async () => {
      const payload = {
        name: 'Attempted Active Workflow',
        triggerType: 'lead.created',
        isActive: true, // Forbidden in Milestone 14.1
      };

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload,
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('ACTIVATION_DEFERRED');
    });

    it('2.4 GET /api/v1/automations/:id: should retrieve single workflow with full graph', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/${createdWorkflowId}`,
        headers: {
          authorization: `Bearer ${readOnlyTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data.id).toBe(createdWorkflowId);
      expect(body.data.nodes).toHaveLength(3);
      expect(body.data.connections).toHaveLength(2);
    });

    it('2.5 GET /api/v1/automations: should list tenant workflows with pagination and filters', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/automations?page=1&limit=10&triggerType=lead.created',
        headers: {
          authorization: `Bearer ${readOnlyTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.pagination.total).toBeGreaterThanOrEqual(1);
      expect(body.pagination.page).toBe(1);
    });

    it('2.6 PATCH /api/v1/automations/:id (Metadata-only): should update metadata and increment version without altering graph', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/automations/${createdWorkflowId}`,
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Renamed Enterprise Sequence',
          description: 'Updated metadata description',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data.name).toBe('Renamed Enterprise Sequence');
      expect(body.data.version).toBe(2); // Incremented
      expect(body.data.nodes).toHaveLength(3); // Graph preserved
    });

    it('2.7 PATCH /api/v1/automations/:id (Full Graph Replacement): should replace graph atomically and increment version', async () => {
      const newGraphPayload = {
        nodes: [
          { id: 'new-trig', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
          { id: 'new-email', nodeType: 'ACTION', config: { actionType: 'EMAIL', template: 'welcome_direct' } },
        ],
        connections: [
          { sourceNodeId: 'new-trig', targetNodeId: 'new-email' },
        ],
      };

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/automations/${createdWorkflowId}`,
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: newGraphPayload,
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data.version).toBe(3); // Incremented again
      expect(body.data.nodes).toHaveLength(2);
      expect(body.data.nodes.map((n: any) => n.id)).toEqual(['new-trig', 'new-email']);
      expect(body.data.connections).toHaveLength(1);
    });

    it('2.8 PATCH /api/v1/automations/:id: atomic rollback on invalid graph (cycle) leaves existing graph untouched', async () => {
      const invalidCyclePayload = {
        nodes: [
          { id: 'c-trig', nodeType: 'TRIGGER', config: {} },
          { id: 'c-act', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
        ],
        connections: [
          { sourceNodeId: 'c-trig', targetNodeId: 'c-act' },
          { sourceNodeId: 'c-act', targetNodeId: 'c-trig' }, // Cycle!
        ],
      };

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/automations/${createdWorkflowId}`,
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: invalidCyclePayload,
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('CYCLE_DETECTED');

      // Verify that database state was NOT corrupted
      const checkRes = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/${createdWorkflowId}`,
        headers: {
          authorization: `Bearer ${readOnlyTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      const checkBody = JSON.parse(checkRes.payload);
      expect(checkBody.data.version).toBe(3);
      expect(checkBody.data.nodes).toHaveLength(2); // Retains new-trig and new-email
    });

    it('2.9 DELETE /api/v1/automations/:id: should soft-delete workflow using deletedAt (Decision 2)', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/automations/${createdWorkflowId}`,
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);

      // Verify workflow is now excluded from normal GET queries
      const getRes = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/${createdWorkflowId}`,
        headers: {
          authorization: `Bearer ${readOnlyTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      expect(getRes.statusCode).toBe(404);

      // Verify child nodes and connections are retained in mockStore (Decision 2 auditability)
      const childNodes = mockStore.workflowNodes.filter((n) => n.workflowId === createdWorkflowId);
      expect(childNodes.length).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // 3. Multi-Tenant Isolation & Cross-Tenant Boundary Tests
  // =========================================================================
  describe('3. Multi-Tenant Isolation Boundary Tests', () => {
    let tenantAWorkflowId: string;

    beforeAll(async () => {
      // Create a workflow in Tenant A
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Tenant A Confidential Automation',
          triggerType: 'lead.created',
          nodes: [
            { id: 'ta-t', nodeType: 'TRIGGER', config: {} },
            { id: 'ta-a', nodeType: 'ACTION', config: { actionType: 'EMAIL' } },
          ],
          connections: [{ sourceNodeId: 'ta-t', targetNodeId: 'ta-a' }],
        },
      });
      tenantAWorkflowId = JSON.parse(res.payload).data.id;
    });

    it('3.1 Tenant B cannot read Tenant A workflow via GET by ID (returns 404, leaks no existence)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/${tenantAWorkflowId}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('3.2 Tenant B cannot update Tenant A workflow via PATCH (returns 404)', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/automations/${tenantAWorkflowId}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
        payload: { name: 'Malicious Cross-Tenant Rename' },
      });

      expect(res.statusCode).toBe(404);
    });

    it('3.3 Tenant B cannot delete Tenant A workflow via DELETE (returns 404)', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/automations/${tenantAWorkflowId}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('3.4 Tenant B list query returns 0 items for Tenant A workflows', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/automations',
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data).toHaveLength(0);
      expect(body.pagination.total).toBe(0);
    });
  });

  // =========================================================================
  // 4. RBAC Permission Allow/Deny Tests (Decision 3)
  // =========================================================================
  describe('4. RBAC Permission Checks (automations:read & automations:write)', () => {
    let testWfId: string;

    beforeAll(async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: {
          authorization: `Bearer ${writeTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'RBAC Verification Flow',
          triggerType: 'deal.stage_changed',
          nodes: [{ id: 'rb-t', nodeType: 'TRIGGER', config: {} }],
          connections: [],
        },
      });
      testWfId = JSON.parse(res.payload).data.id;
    });

    it('4.1 User with "automations:read" CAN read list and detail', async () => {
      const resList = await app.inject({
        method: 'GET',
        url: '/api/v1/automations',
        headers: { authorization: `Bearer ${readOnlyTokenA}`, 'x-tenant-id': TENANT_A },
      });
      expect(resList.statusCode).toBe(200);

      const resDetail = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/${testWfId}`,
        headers: { authorization: `Bearer ${readOnlyTokenA}`, 'x-tenant-id': TENANT_A },
      });
      expect(resDetail.statusCode).toBe(200);
    });

    it('4.2 User with "automations:read" CANNOT write (POST returns 403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: { authorization: `Bearer ${readOnlyTokenA}`, 'x-tenant-id': TENANT_A },
        payload: { name: 'Unauthorized Create', triggerType: 'lead.created' },
      });

      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.payload).error.code).toBe('FORBIDDEN');
    });

    it('4.3 User with "automations:read" CANNOT patch (PATCH returns 403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/automations/${testWfId}`,
        headers: { authorization: `Bearer ${readOnlyTokenA}`, 'x-tenant-id': TENANT_A },
        payload: { name: 'Unauthorized Rename' },
      });

      expect(res.statusCode).toBe(403);
    });

    it('4.4 User with "automations:read" CANNOT delete (DELETE returns 403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/automations/${testWfId}`,
        headers: { authorization: `Bearer ${readOnlyTokenA}`, 'x-tenant-id': TENANT_A },
      });

      expect(res.statusCode).toBe(403);
    });

    it('4.5 User without automations permissions CANNOT even read (returns 403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/automations',
        headers: { authorization: `Bearer ${noPermTokenA}`, 'x-tenant-id': TENANT_A },
      });

      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.payload).error.code).toBe('FORBIDDEN');
    });

    it('4.6 Unauthenticated request is rejected with 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/automations',
        headers: { 'x-tenant-id': TENANT_A },
      });

      expect(res.statusCode).toBe(401);
      expect(JSON.parse(res.payload).error.code).toBe('UNAUTHORIZED');
    });
  });

  // =========================================================================
  // 5. Execution Boundary Verification
  // =========================================================================
  describe('5. Milestone 14.1 Explicit Execution Boundary', () => {
    it('5.1 Workflows are always persisted as inactive (isActive: false, status: "Inactive")', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: { authorization: `Bearer ${writeTokenA}`, 'x-tenant-id': TENANT_A },
        payload: {
          name: 'Execution Boundary Check',
          triggerType: 'call.completed',
          nodes: [{ id: 'eb-t', nodeType: 'TRIGGER', config: {} }],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.payload);
      expect(body.data.isActive).toBe(false);
      expect(body.data.status).toBe('Inactive');
    });

    it('5.2 Execution endpoints are NOT exposed in Milestone 14.1', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations/fake-id/execute',
        headers: { authorization: `Bearer ${writeTokenA}`, 'x-tenant-id': TENANT_A },
      });

      // No execution endpoint mounted -> standard Fastify 404
      expect(res.statusCode).toBe(404);
    });

    it('5.3 Default Admin without explicit automations:write is denied per Decision 3', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: { authorization: `Bearer ${adminTokenA}`, 'x-tenant-id': TENANT_A },
        payload: {
          name: 'Unassigned Role Create Attempt',
          triggerType: 'call.completed',
          nodes: [{ id: 't1', nodeType: 'TRIGGER', config: {} }],
        },
      });

      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.payload).error.code).toBe('FORBIDDEN');
    });
  });
});
