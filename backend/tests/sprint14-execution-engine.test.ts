import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { env } from '../src/config/env';
import {
  TestWorkflowQueueDouble,
  WorkflowExecutionService,
  WorkflowOutboxService,
  WorkflowExecutionWorker,
  WorkflowOutboxWorker,
} from '../src/modules/automation/execution';
import { evaluateCondition } from '../src/modules/automation/execution/condition-evaluator';
import { actionDispatcher } from '../src/modules/automation/execution/action-dispatcher';

describe('Converiqo Milestone 14.2 — Workflow Execution Engine', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let testQueue: TestWorkflowQueueDouble;
  let outboxService: WorkflowOutboxService;
  let executionService: WorkflowExecutionService;
  let outboxWorker: WorkflowOutboxWorker;
  let executionWorker: WorkflowExecutionWorker;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  let writeTokenA: string;
  let readTokenA: string;
  let adminTokenA: string;
  let writeTokenB: string;

  beforeEach(async () => {
    mockStore = await createInitialMockData();
    testQueue = new TestWorkflowQueueDouble({ autoProcess: false });
    outboxService = new WorkflowOutboxService(prisma as any, testQueue);
    executionService = new WorkflowExecutionService(prisma as any, testQueue, outboxService);
    outboxWorker = new WorkflowOutboxWorker(outboxService, 50);
    executionWorker = new WorkflowExecutionWorker(testQueue, executionService, outboxWorker);

    // Default feature flag to enabled for execution tests
    (env as any).WORKFLOW_EXECUTION_ENABLED = true;

    // Prisma Mocks
    (prisma.user.findUnique as any) = async ({ where }: any) => {
      const u = mockStore.users.find((user) => user.email === where.email || user.id === where.id);
      if (!u) return null;
      return {
        ...u,
        memberships: mockStore.tenantMemberships
          .filter((m) => m.userId === u.id)
          .map((m) => ({
            ...m,
            tenant: mockStore.tenants.find((t) => t.id === m.tenantId),
            membershipRoles: m.membershipRoles || [],
          })),
      };
    };

    (prisma.user.update as any) = async ({ where, data }: any) => {
      const index = mockStore.users.findIndex((u) => u.id === where.id);
      if (index === -1) throw new Error('Record to update not found');
      mockStore.users[index] = { ...mockStore.users[index], ...data };
      return mockStore.users[index];
    };

    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId_userId } = args?.where || {};
      const tenantId = tenantId_userId?.tenantId || args?.where?.tenantId;
      const userId = tenantId_userId?.userId || args?.where?.userId;
      const mem = mockStore.tenantMemberships.find(
        (m) => m.tenantId === tenantId && m.userId === userId
      );
      if (!mem) return null;
      return {
        ...mem,
        status: 'ACTIVE',
        tenant: mockStore.tenants.find((t) => t.id === mem.tenantId),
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

    // Task mock for CREATE_TASK workflow action
    (prisma.task.create as any) = async ({ data }: any) => ({
      id: `task-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    });

    // AutomationWorkflow Mocks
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
      const res: any = { ...record };
      if (include?.nodes) {
        res.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === record.id);
      }
      if (include?.connections) {
        res.connections = mockStore.workflowConnections.filter((c) => c.workflowId === record.id);
      }
      return res;
    };

    (prisma.automationWorkflow.findFirst as any) = async ({ where, include }: any) => {
      const record = mockStore.automationWorkflows.find((w) => {
        if (where.id && w.id !== where.id) return false;
        if (where.tenantId && w.tenantId !== where.tenantId) return false;
        if (where.deletedAt === null && w.deletedAt !== null) return false;
        if (where.triggerType && w.triggerType !== where.triggerType) return false;
        if (where.isActive !== undefined && w.isActive !== where.isActive) return false;
        return true;
      });
      if (!record) return null;
      const res: any = { ...record };
      if (include?.nodes) {
        res.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === record.id);
      }
      if (include?.connections) {
        res.connections = mockStore.workflowConnections.filter((c) => c.workflowId === record.id);
      }
      return res;
    };

    (prisma.automationWorkflow.findMany as any) = async ({ where, include }: any) => {
      return mockStore.automationWorkflows
        .filter((w) => {
          if (where.tenantId && w.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && w.deletedAt !== null) return false;
          if (where.triggerType && w.triggerType !== where.triggerType) return false;
          if (where.isActive !== undefined && w.isActive !== where.isActive) return false;
          return true;
        })
        .map((w) => {
          const res: any = { ...w };
          if (include?.nodes) {
            res.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === w.id);
          }
          if (include?.connections) {
            res.connections = mockStore.workflowConnections.filter((c) => c.workflowId === w.id);
          }
          return res;
        });
    };

    (prisma.automationWorkflow.update as any) = async ({ where, data, include }: any) => {
      const index = mockStore.automationWorkflows.findIndex((w) => w.id === where.id);
      if (index === -1) throw new Error('Workflow not found');
      const updated = {
        ...mockStore.automationWorkflows[index],
        ...data,
        version:
          typeof data.version === 'object' && data.version.increment
            ? (mockStore.automationWorkflows[index].version || 1) + data.version.increment
            : data.version ?? mockStore.automationWorkflows[index].version,
        updatedAt: new Date(),
      };
      mockStore.automationWorkflows[index] = updated;
      const res: any = { ...updated };
      if (include?.nodes) {
        res.nodes = mockStore.workflowNodes.filter((n) => n.workflowId === updated.id);
      }
      if (include?.connections) {
        res.connections = mockStore.workflowConnections.filter((c) => c.workflowId === updated.id);
      }
      return res;
    };

    // WorkflowNode and WorkflowConnection Mocks
    (prisma.workflowNode.create as any) = async ({ data }: any) => {
      const node = { id: data.id || `node-${Date.now()}-${Math.random()}`, createdAt: new Date(), updatedAt: new Date(), ...data };
      mockStore.workflowNodes.push(node);
      return node;
    };

    (prisma.workflowNode.deleteMany as any) = async ({ where }: any) => {
      mockStore.workflowNodes = mockStore.workflowNodes.filter((n) => n.workflowId !== where.workflowId);
      return { count: 1 };
    };

    (prisma.workflowConnection.create as any) = async ({ data }: any) => {
      const conn = { id: data.id || `conn-${Date.now()}-${Math.random()}`, createdAt: new Date(), updatedAt: new Date(), ...data };
      mockStore.workflowConnections.push(conn);
      return conn;
    };

    (prisma.workflowConnection.deleteMany as any) = async ({ where }: any) => {
      mockStore.workflowConnections = mockStore.workflowConnections.filter((c) => c.workflowId !== where.workflowId);
      return { count: 1 };
    };

    // Execution Mocks
    (prisma.workflowExecution.create as any) = async ({ data }: any) => {
      const exec = {
        id: `exec-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.workflowExecutions.push(exec);
      return exec;
    };

    (prisma.workflowExecution.findFirst as any) = async ({ where, include }: any) => {
      const exec = mockStore.workflowExecutions.find((e) => {
        if (where.id && e.id !== where.id) return false;
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.workflowId && e.workflowId !== where.workflowId) return false;
        if (where.idempotencyKey && e.idempotencyKey !== where.idempotencyKey) return false;
        return true;
      });
      if (!exec) return null;
      const res: any = { ...exec };
      if (include?.nodeExecutions) {
        res.nodeExecutions = mockStore.workflowNodeExecutions.filter((ne) => ne.executionId === exec.id);
      }
      return res;
    };

    (prisma.workflowExecution.findUnique as any) = async ({ where, include }: any) => {
      const exec = mockStore.workflowExecutions.find((e) => e.id === where.id);
      if (!exec) return null;
      const res: any = { ...exec };
      if (include?.nodeExecutions) {
        res.nodeExecutions = mockStore.workflowNodeExecutions.filter((ne) => ne.executionId === exec.id);
      }
      return res;
    };

    (prisma.workflowExecution.findMany as any) = async ({ where, include }: any) => {
      return mockStore.workflowExecutions
        .filter((e) => {
          if (where.tenantId && e.tenantId !== where.tenantId) return false;
          if (where.workflowId && e.workflowId !== where.workflowId) return false;
          return true;
        })
        .map((e) => {
          const res: any = { ...e };
          if (include?.nodeExecutions) {
            res.nodeExecutions = mockStore.workflowNodeExecutions.filter((ne) => ne.executionId === e.id);
          }
          return res;
        });
    };

    (prisma.workflowExecution.count as any) = async ({ where }: any) => {
      return mockStore.workflowExecutions.filter((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.workflowId && e.workflowId !== where.workflowId) return false;
        return true;
      }).length;
    };

    (prisma.workflowExecution.update as any) = async ({ where, data }: any) => {
      const idx = mockStore.workflowExecutions.findIndex((e) => e.id === where.id);
      if (idx === -1) throw new Error('Execution not found');
      const updated = {
        ...mockStore.workflowExecutions[idx],
        ...data,
        attemptCount:
          typeof data.attemptCount === 'object' && data.attemptCount.increment
            ? (mockStore.workflowExecutions[idx].attemptCount || 0) + data.attemptCount.increment
            : data.attemptCount ?? mockStore.workflowExecutions[idx].attemptCount,
        updatedAt: new Date(),
      };
      mockStore.workflowExecutions[idx] = updated;
      return updated;
    };

    // Node Execution Mocks
    (prisma.workflowNodeExecution.create as any) = async ({ data }: any) => {
      const ne = {
        id: `ne-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.workflowNodeExecutions.push(ne);
      return ne;
    };

    (prisma.workflowNodeExecution.findMany as any) = async ({ where }: any) => {
      return mockStore.workflowNodeExecutions.filter((ne) => {
        if (where.executionId && ne.executionId !== where.executionId) return false;
        return true;
      });
    };

    (prisma.workflowNodeExecution.upsert as any) = async ({ where, create, update }: any) => {
      const { executionId, nodeId } = where.executionId_nodeId;
      const idx = mockStore.workflowNodeExecutions.findIndex(
        (ne) => ne.executionId === executionId && ne.nodeId === nodeId
      );
      if (idx !== -1) {
        mockStore.workflowNodeExecutions[idx] = {
          ...mockStore.workflowNodeExecutions[idx],
          ...update,
          updatedAt: new Date(),
        };
        return mockStore.workflowNodeExecutions[idx];
      } else {
        const ne = {
          id: `ne-${Date.now()}-${Math.random().toString(36).substring(7)}`,
          executionId,
          nodeId,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...create,
        };
        mockStore.workflowNodeExecutions.push(ne);
        return ne;
      }
    };

    // Outbox Mocks
    (prisma.workflowOutbox.create as any) = async ({ data }: any) => {
      const entry = {
        id: `outbox-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      mockStore.workflowOutbox.push(entry);
      return entry;
    };

    (prisma.workflowOutbox.findMany as any) = async ({ where }: any) => {
      return mockStore.workflowOutbox
        .filter((o) => {
          if (where.status && o.status !== where.status) return false;
          if (where.attempts?.lt && !(o.attempts < where.attempts.lt)) return false;
          return true;
        })
        .map((o) => ({
          ...o,
          execution: mockStore.workflowExecutions.find((e) => e.id === o.executionId),
        }));
    };

    (prisma.workflowOutbox.update as any) = async ({ where, data }: any) => {
      const idx = mockStore.workflowOutbox.findIndex((o) => o.id === where.id);
      if (idx === -1) throw new Error('Outbox entry not found');
      const updated = {
        ...mockStore.workflowOutbox[idx],
        ...data,
        updatedAt: new Date(),
      };
      mockStore.workflowOutbox[idx] = updated;
      return updated;
    };

    // Transaction mock
    (prisma.$transaction as any) = async (cb: any) => {
      return cb(prisma);
    };

    // Auth Users Setup
    const passwordHash = await import('../src/utils/password').then((m) => m.hashPassword('Password123!'));

    const autoWriteUser = {
      id: 'user-auto-write-1',
      email: 'autowriter@converiqo.com',
      passwordHash,
      firstName: 'Auto',
      lastName: 'Writer',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const autoReadUser = {
      id: 'user-auto-read-1',
      email: 'autoreader@converiqo.com',
      passwordHash,
      firstName: 'Auto',
      lastName: 'Reader',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const autoWriteUserB = {
      id: 'user-auto-write-b',
      email: 'autowriter.beta@converiqo.com',
      passwordHash,
      firstName: 'Beta',
      lastName: 'Writer',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockStore.users.push(autoWriteUser, autoReadUser, autoWriteUserB);

    const memWriteA = {
      id: 'mem-auto-write-a',
      userId: autoWriteUser.id,
      tenantId: TENANT_A,
      status: 'ACTIVE',
      isActive: true,
      membershipRoles: [
        {
          id: 'mr-write-a',
          membershipId: 'mem-auto-write-a',
          roleId: 'role-write-a',
          role: {
            id: 'role-write-a',
            name: 'AutomationWriter',
            rolePermissions: [
              { id: 'rp-w-1', permissionId: 'p-w-1', permission: { id: 'p-w-1', code: 'automations:read' } },
              { id: 'rp-w-2', permissionId: 'p-w-2', permission: { id: 'p-w-2', code: 'automations:write' } },
            ],
          },
        },
      ],
    };

    const memReadA = {
      id: 'mem-auto-read-a',
      userId: autoReadUser.id,
      tenantId: TENANT_A,
      status: 'ACTIVE',
      isActive: true,
      membershipRoles: [
        {
          id: 'mr-read-a',
          membershipId: 'mem-auto-read-a',
          roleId: 'role-read-a',
          role: {
            id: 'role-read-a',
            name: 'AutomationReader',
            rolePermissions: [
              { id: 'rp-r-1', permissionId: 'p-r-1', permission: { id: 'p-r-1', code: 'automations:read' } },
            ],
          },
        },
      ],
    };

    const memWriteB = {
      id: 'mem-auto-write-b',
      userId: autoWriteUserB.id,
      tenantId: TENANT_B,
      status: 'ACTIVE',
      isActive: true,
      membershipRoles: [
        {
          id: 'mr-write-b',
          membershipId: 'mem-auto-write-b',
          roleId: 'role-write-b',
          role: {
            id: 'role-write-b',
            name: 'AutomationWriterB',
            rolePermissions: [
              { id: 'rp-wb-1', permissionId: 'p-wb-1', permission: { id: 'p-wb-1', code: 'automations:read' } },
              { id: 'rp-wb-2', permissionId: 'p-wb-2', permission: { id: 'p-wb-2', code: 'automations:write' } },
            ],
          },
        },
      ],
    };

    mockStore.tenantMemberships.push(memWriteA, memReadA, memWriteB);

    app = buildApp();
    await app.ready();

    // Login tokens
    const loginWriteA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'autowriter@converiqo.com', password: 'Password123!' },
    });
    writeTokenA = JSON.parse(loginWriteA.payload).access_token;

    const loginReadA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'autoreader@converiqo.com', password: 'Password123!' },
    });
    readTokenA = JSON.parse(loginReadA.payload).access_token;

    const loginAdminA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
    });
    adminTokenA = JSON.parse(loginAdminA.payload).access_token;

    const loginWriteB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'autowriter.beta@converiqo.com', password: 'Password123!' },
    });
    writeTokenB = JSON.parse(loginWriteB.payload).access_token;
  });

  afterEach(async () => {
    await app.close();
    await executionWorker.stop();
    testQueue.clear();
  });

  // =========================================================================
  // 1. Activation and Security Tests
  // =========================================================================
  describe('1. Activation and Security', () => {
    it('1.1 Should reject activation when WORKFLOW_EXECUTION_ENABLED is false (503)', async () => {
      (env as any).WORKFLOW_EXECUTION_ENABLED = false;

      // Create workflow
      const wfRes = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload: {
          name: 'Disabled Engine Test',
          triggerType: 'lead.created',
          nodes: [
            { id: 't1', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
            { id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Task 1' } },
          ],
          connections: [{ sourceNodeId: 't1', targetNodeId: 'a1' }],
        },
      });
      const wf = JSON.parse(wfRes.payload).data;

      const actRes = await app.inject({
        method: 'POST',
        url: `/api/v1/automations/${wf.id}/activate`,
        headers: { authorization: `Bearer ${writeTokenA}` },
      });

      expect(actRes.statusCode).toBe(503);
      const actBody = JSON.parse(actRes.payload);
      expect(actBody.error.code).toBe('WORKFLOW_EXECUTION_DISABLED');
    });

    it('1.2 Should successfully activate a valid workflow when feature flag is enabled', async () => {
      (env as any).WORKFLOW_EXECUTION_ENABLED = true;

      const wfRes = await app.inject({
        method: 'POST',
        url: '/api/v1/automations',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload: {
          name: 'Active Lead Workflow',
          triggerType: 'lead.created',
          nodes: [
            { id: 't1', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
            { id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Task 1' } },
          ],
          connections: [{ sourceNodeId: 't1', targetNodeId: 'a1' }],
        },
      });
      const wf = JSON.parse(wfRes.payload).data;
      expect(wf.status).toBe('Inactive');

      const actRes = await app.inject({
        method: 'POST',
        url: `/api/v1/automations/${wf.id}/activate`,
        headers: { authorization: `Bearer ${writeTokenA}` },
      });

      expect(actRes.statusCode).toBe(200);
      const actBody = JSON.parse(actRes.payload);
      expect(actBody.success).toBe(true);
      expect(actBody.data.status).toBe('Active');
      expect(actBody.data.isActive).toBe(true);
    });

    it('1.3 Should reject activation for invalid graph (e.g. cycle or disconnected node)', async () => {
      // Create disconnected graph
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Cyclic Graph',
          triggerType: 'lead.created',
          isActive: false,
          version: 1,
        },
      });

      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'n1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'n2', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK' } },
      });
      // Cycle: n1 -> n2 -> n1
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'n1' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'n1', targetNodeId: 'n2' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'n2', targetNodeId: 'n1' },
      });

      const actRes = await app.inject({
        method: 'POST',
        url: `/api/v1/automations/${wf.id}/activate`,
        headers: { authorization: `Bearer ${writeTokenA}` },
      });

      expect(actRes.statusCode).toBe(400);
      const body = JSON.parse(actRes.payload);
      expect(body.error.code).toBe('CYCLE_DETECTED');
    });

    it('1.4 Should reject activation if node configuration is invalid (e.g. invalid condition operator)', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Bad Condition Config',
          triggerType: 'lead.created',
          isActive: false,
          version: 1,
        },
      });

      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: {
          workflowId: wf.id,
          tenantId: TENANT_A,
          id: 'c1',
          nodeType: 'CONDITION',
          config: { field: 'score', operator: 'INVALID_OP', value: 10 },
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a2', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK' } },
      });

      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'c1' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'c1', targetNodeId: 'a1', sourceHandle: 'true' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'c1', targetNodeId: 'a2', sourceHandle: 'false' },
      });

      const actRes = await app.inject({
        method: 'POST',
        url: `/api/v1/automations/${wf.id}/activate`,
        headers: { authorization: `Bearer ${writeTokenA}` },
      });

      expect(actRes.statusCode).toBe(400);
      const body = JSON.parse(actRes.payload);
      expect(body.error.code).toBe('INVALID_NODE_CONFIG');
    });

    it('1.5 Should allow deactivation and set isActive: false', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Deactivation Target',
          triggerType: 'lead.created',
          isActive: true,
          version: 2,
        },
      });

      const deactRes = await app.inject({
        method: 'POST',
        url: `/api/v1/automations/${wf.id}/deactivate`,
        headers: { authorization: `Bearer ${writeTokenA}` },
      });

      expect(deactRes.statusCode).toBe(200);
      const body = JSON.parse(deactRes.payload);
      expect(body.data.isActive).toBe(false);
      expect(body.data.status).toBe('Inactive');
    });

    it('1.6 Tenant isolation: Tenant B cannot activate Tenant A workflow', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Tenant A Secret Flow',
          triggerType: 'lead.created',
          isActive: false,
          version: 1,
        },
      });

      const crossRes = await app.inject({
        method: 'POST',
        url: `/api/v1/automations/${wf.id}/activate`,
        headers: { authorization: `Bearer ${writeTokenB}` },
      });

      expect(crossRes.statusCode).toBe(404);
    });

    it('1.7 RBAC: Reader without automations:write cannot activate workflow', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Workflow For RBAC Test',
          triggerType: 'lead.created',
          isActive: false,
          version: 1,
        },
      });

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/automations/${wf.id}/activate`,
        headers: { authorization: `Bearer ${readTokenA}` },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // 2. Queueing, Outbox & Idempotency Tests
  // =========================================================================
  describe('2. Queueing, Outbox & Idempotency', () => {
    it('2.1 Should reject event submission when WORKFLOW_EXECUTION_ENABLED is false (503)', async () => {
      (env as any).WORKFLOW_EXECUTION_ENABLED = false;

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations/events',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload: {
          eventType: 'lead.created',
          payload: { leadId: 'lead-123' },
        },
      });

      expect(res.statusCode).toBe(503);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('WORKFLOW_EXECUTION_DISABLED');
    });

    it('2.2 Should produce an execution and outbox record on valid event for active workflow', async () => {
      (env as any).WORKFLOW_EXECUTION_ENABLED = true;

      // Seed active workflow in Tenant A
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Active Lead Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Call Lead' } },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'a1' },
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations/events',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload: {
          eventType: 'lead.created',
          payload: { leadId: 'lead-001', score: 85 },
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data.length).toBe(1);
      const execution = body.data[0];
      expect(execution.status).toBe('QUEUED');
      expect(execution.workflowId).toBe(wf.id);

      // Verify transactional outbox entry was created and dispatched
      const outboxEntries = mockStore.workflowOutbox.filter((o) => o.executionId === execution.id);
      expect(outboxEntries.length).toBe(1);
      expect(['PENDING', 'DISPATCHED']).toContain(outboxEntries[0].status);
    });

    it('2.3 Should ignore event when no active workflow matches the trigger', async () => {
      (env as any).WORKFLOW_EXECUTION_ENABLED = true;

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations/events',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload: {
          eventType: 'deal.stage_changed',
          payload: { dealId: 'deal-999' },
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data.length).toBe(0);
      expect(mockStore.workflowExecutions.length).toBe(0);
    });

    it('2.4 Should not execute inactive or soft-deleted workflows', async () => {
      (env as any).WORKFLOW_EXECUTION_ENABLED = true;

      // Inactive workflow
      await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Inactive Flow',
          triggerType: 'lead.created',
          isActive: false,
          version: 1,
        },
      });

      // Soft-deleted workflow
      await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Deleted Flow',
          triggerType: 'lead.created',
          isActive: true,
          deletedAt: new Date(),
          version: 1,
        },
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/automations/events',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload: { eventType: 'lead.created', payload: { leadId: 'lead-002' } },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data.length).toBe(0);
    });

    it('2.5 Idempotency: duplicate event with same idempotencyKey returns existing execution', async () => {
      (env as any).WORKFLOW_EXECUTION_ENABLED = true;

      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Idempotent Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
      });

      const payload = {
        eventType: 'lead.created',
        payload: { leadId: 'lead-idem-1' },
        idempotencyKey: 'idem-key-abc-123',
      };

      const res1 = await app.inject({
        method: 'POST',
        url: '/api/v1/automations/events',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload,
      });
      const exec1 = JSON.parse(res1.payload).data[0];

      const res2 = await app.inject({
        method: 'POST',
        url: '/api/v1/automations/events',
        headers: { authorization: `Bearer ${writeTokenA}` },
        payload,
      });
      const exec2 = JSON.parse(res2.payload).data[0];

      expect(exec1.id).toBe(exec2.id);
      expect(mockStore.workflowExecutions.length).toBe(1);
    });

    it('2.6 Outbox failure test: simulated queue enqueue failure leaves outbox entry PENDING', async () => {
      testQueue.setSimulateFailure(true, 'Redis Connection Refused');
      outboxService.setQueue(testQueue);

      // Seed active workflow & trigger event directly via service
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Outbox Test Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });

      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { test: 1 },
      });

      expect(exec).toBeDefined();

      // Attempt dispatch while queue is down
      const dispatchResult = await outboxService.dispatchPendingOutbox();
      expect(dispatchResult.failed).toBeGreaterThanOrEqual(1);
      expect(dispatchResult.dispatched).toBe(0);

      const entry = mockStore.workflowOutbox.find((o) => o.executionId === exec.id);
      expect(entry?.status).toBe('PENDING');
      expect(entry?.attempts).toBeGreaterThanOrEqual(1);
      expect(entry?.lastError).toContain('Redis Connection Refused');
    });

    it('2.7 Outbox recovery: dispatches committed pending events once queue is restored', async () => {
      // Seed pending outbox record
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Recovery Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      const exec = await (prisma.workflowExecution.create as any)({
        data: {
          tenantId: TENANT_A,
          workflowId: wf.id,
          workflowVersion: 1,
          workflowSnapshot: { nodes: [] },
          triggerType: 'lead.created',
          triggerPayload: {},
          status: 'QUEUED',
        },
      });
      await (prisma.workflowOutbox.create as any)({
        data: {
          tenantId: TENANT_A,
          executionId: exec.id,
          eventType: 'lead.created',
          payload: { workflowId: wf.id },
          status: 'PENDING',
          attempts: 1,
          scheduledAt: new Date(Date.now() - 1000),
        },
      });

      // Restore queue
      testQueue.setSimulateFailure(false);
      outboxService.setQueue(testQueue);

      const recoverResult = await outboxService.dispatchPendingOutbox();
      expect(recoverResult.dispatched).toBeGreaterThanOrEqual(1);

      const entry = mockStore.workflowOutbox.find((o) => o.status === 'DISPATCHED');
      expect(entry).toBeDefined();
      expect(testQueue.jobs.length).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // 3. DAG Traversal and Node Execution Tests
  // =========================================================================
  describe('3. DAG Traversal and Node Execution', () => {
    it('3.1 Linear graph (Trigger -> Action CREATE_TASK) completes in order with SUCCEEDED status', async () => {
      // 1. Setup workflow
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Linear Pipeline',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: { event: 'lead.created' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Task Alpha' } },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'a1' },
      });

      // 2. Publish event
      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { leadId: 'lead-lin-1', name: 'John Doe' },
      });

      // 3. Process execution job directly
      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 1,
      });

      // 4. Verify outcomes
      const updatedExec = mockStore.workflowExecutions.find((e) => e.id === exec.id);
      expect(updatedExec?.status).toBe('SUCCEEDED');
      expect(updatedExec?.finishedAt).toBeDefined();

      const nodeExecs = mockStore.workflowNodeExecutions.filter((ne) => ne.executionId === exec.id);
      expect(nodeExecs.length).toBe(2);
      expect(nodeExecs.find((ne) => ne.nodeId === 't1')?.status).toBe('SUCCEEDED');
      expect(nodeExecs.find((ne) => ne.nodeId === 'a1')?.status).toBe('SUCCEEDED');
      expect(nodeExecs.find((ne) => ne.nodeId === 'a1')?.result.title).toBe('Task Alpha');
    });

    it('3.2 Condition True branch: selects true path and marks false path SKIPPED', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Condition Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: {
          workflowId: wf.id,
          tenantId: TENANT_A,
          id: 'c1',
          nodeType: 'CONDITION',
          config: { field: 'score', operator: 'GREATER_THAN', value: 50 },
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a_true', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'High Priority' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a_false', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Low Priority' } },
      });

      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'c1' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'c1', targetNodeId: 'a_true', sourceHandle: 'true' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'c1', targetNodeId: 'a_false', sourceHandle: 'false' },
      });

      // Score = 85 (True)
      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { score: 85 },
      });

      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 1,
      });

      const updatedExec = mockStore.workflowExecutions.find((e) => e.id === exec.id);
      expect(updatedExec?.status).toBe('SUCCEEDED');

      const nodeExecs = mockStore.workflowNodeExecutions.filter((ne) => ne.executionId === exec.id);
      expect(nodeExecs.find((ne) => ne.nodeId === 'a_true')?.status).toBe('SUCCEEDED');
      expect(nodeExecs.find((ne) => ne.nodeId === 'a_false')?.status).toBe('SKIPPED');
    });

    it('3.3 Condition False branch: selects false path and marks true path SKIPPED', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Condition Flow False',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: {
          workflowId: wf.id,
          tenantId: TENANT_A,
          id: 'c1',
          nodeType: 'CONDITION',
          config: { field: 'score', operator: 'GREATER_THAN', value: 50 },
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a_true', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'High Priority' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a_false', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Low Priority' } },
      });

      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'c1' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'c1', targetNodeId: 'a_true', sourceHandle: 'true' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'c1', targetNodeId: 'a_false', sourceHandle: 'false' },
      });

      // Score = 20 (False)
      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { score: 20 },
      });

      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 1,
      });

      const updatedExec = mockStore.workflowExecutions.find((e) => e.id === exec.id);
      expect(updatedExec?.status).toBe('SUCCEEDED');

      const nodeExecs = mockStore.workflowNodeExecutions.filter((ne) => ne.executionId === exec.id);
      expect(nodeExecs.find((ne) => ne.nodeId === 'a_true')?.status).toBe('SKIPPED');
      expect(nodeExecs.find((ne) => ne.nodeId === 'a_false')?.status).toBe('SUCCEEDED');
    });

    it('3.4 Pure condition operators: evaluates EQUALS, NOT_EQUALS, CONTAINS, IN correctly', () => {
      const ctx = {
        city: 'Mumbai',
        count: 5,
        tags: ['vip', 'enterprise'],
      };

      expect(evaluateCondition({ field: 'city', operator: 'EQUALS', value: 'mumbai' }, ctx)).toBe(true);
      expect(evaluateCondition({ field: 'city', operator: 'NOT_EQUALS', value: 'Delhi' }, ctx)).toBe(true);
      expect(evaluateCondition({ field: 'count', operator: 'GREATER_THAN', value: 3 }, ctx)).toBe(true);
      expect(evaluateCondition({ field: 'count', operator: 'LESS_THAN', value: 10 }, ctx)).toBe(true);
      expect(evaluateCondition({ field: 'tags', operator: 'CONTAINS', value: 'vip' }, ctx)).toBe(true);
      expect(evaluateCondition({ field: 'city', operator: 'IN', value: ['Delhi', 'Mumbai'] }, ctx)).toBe(true);
    });

    it('3.5 External action fails closed with ACTION_NOT_CONFIGURED and marks execution FAILED', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'WhatsApp Action Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: {
          workflowId: wf.id,
          tenantId: TENANT_A,
          id: 'a_wa',
          nodeType: 'ACTION',
          config: { actionType: 'WHATSAPP', template: 'welcome_template' },
        },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'a_wa' },
      });

      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { phone: '+919999999999' },
      });

      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 1,
      });

      const updatedExec = mockStore.workflowExecutions.find((e) => e.id === exec.id);
      expect(updatedExec?.status).toBe('FAILED');
      expect(updatedExec?.failureCode).toBe('ACTION_NOT_CONFIGURED');

      const nodeExec = mockStore.workflowNodeExecutions.find((ne) => ne.nodeId === 'a_wa');
      expect(nodeExec?.status).toBe('FAILED');
      expect(nodeExec?.failureCode).toBe('ACTION_NOT_CONFIGURED');
    });

    it('3.6 Worker redelivery: already SUCCEEDED node is not re-executed', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Redelivery Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Idempotent Task' } },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'a1' },
      });

      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { x: 1 },
      });

      // Pass 1
      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 1,
      });
      expect(mockStore.workflowNodeExecutions.length).toBe(2);

      // Pass 2 (Redelivery)
      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 2,
      });

      // No new node executions created
      expect(mockStore.workflowNodeExecutions.length).toBe(2);
    });
  });

  // =========================================================================
  // 4. Durable Delay Tests
  // =========================================================================
  describe('4. Durable Delay Behavior', () => {
    it('4.1 DELAY node enters WAITING state and enqueues delayed job', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Durable Delay Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'd1', nodeType: 'DELAY', config: { delay: 15, unit: 'minutes' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Delayed Task' } },
      });

      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'd1' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'd1', targetNodeId: 'a1' },
      });

      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { leadId: 'delayed-1' },
      });

      // Run initial pass
      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 1,
      });

      const updatedExec = mockStore.workflowExecutions.find((e) => e.id === exec.id);
      expect(updatedExec?.status).toBe('WAITING');

      const delayNodeExec = mockStore.workflowNodeExecutions.find((ne) => ne.nodeId === 'd1');
      expect(delayNodeExec?.status).toBe('WAITING');
      expect(delayNodeExec?.nextAttemptAt).toBeDefined();

      // Check delayed job scheduled in queue
      const delayedJob = testQueue.jobs.find((j) => j.delayMs > 0);
      expect(delayedJob).toBeDefined();
      expect(delayedJob?.delayMs).toBe(15 * 60 * 1000);
      expect(delayedJob?.data.nodeId).toBe('d1');
    });

    it('4.2 Resuming delayed job completes delay node and transitions to subsequent actions', async () => {
      const wf = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Resume Delay Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 't1', nodeType: 'TRIGGER', config: {} },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'd1', nodeType: 'DELAY', config: { delay: 10, unit: 'minutes' } },
      });
      await (prisma.workflowNode.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, id: 'a1', nodeType: 'ACTION', config: { actionType: 'CREATE_TASK', title: 'Resumed Task' } },
      });

      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 't1', targetNodeId: 'd1' },
      });
      await (prisma.workflowConnection.create as any)({
        data: { workflowId: wf.id, tenantId: TENANT_A, sourceNodeId: 'd1', targetNodeId: 'a1' },
      });

      const [exec] = await executionService.publishEvent({
        tenantId: TENANT_A,
        eventType: 'lead.created',
        payload: { leadId: 'delayed-2' },
      });

      // Pass 1: pauses on delay
      await executionService.processExecutionJob({
        executionId: exec.id,
        tenantId: TENANT_A,
        workflowId: wf.id,
        attempt: 1,
      });

      const delayedJob = testQueue.jobs.find((j) => j.delayMs > 0);
      expect(delayedJob).toBeDefined();

      // Pass 2: resumes execution
      await executionService.processExecutionJob(delayedJob!.data);

      const updatedExec = mockStore.workflowExecutions.find((e) => e.id === delayedJob!.data.executionId);
      expect(updatedExec?.status).toBe('SUCCEEDED');

      const delayNodeExec = mockStore.workflowNodeExecutions.find((ne) => ne.nodeId === 'd1');
      expect(delayNodeExec?.status).toBe('SUCCEEDED');

      const actionNodeExec = mockStore.workflowNodeExecutions.find((ne) => ne.nodeId === 'a1');
      expect(actionNodeExec?.status).toBe('SUCCEEDED');
    });
  });

  // =========================================================================
  // 5. Execution Observability & Inspection Tests
  // =========================================================================
  describe('5. Execution Observability & Inspection', () => {
    let seedWorkflow: any;
    let seedExecution: any;

    beforeEach(async () => {
      seedWorkflow = await (prisma.automationWorkflow.create as any)({
        data: {
          tenantId: TENANT_A,
          name: 'Obs Flow',
          triggerType: 'lead.created',
          isActive: true,
          version: 1,
        },
      });
      seedExecution = await (prisma.workflowExecution.create as any)({
        data: {
          tenantId: TENANT_A,
          workflowId: seedWorkflow.id,
          workflowVersion: 1,
          workflowSnapshot: { nodes: [] },
          triggerType: 'lead.created',
          triggerPayload: { test: 1 },
          status: 'SUCCEEDED',
        },
      });
      await (prisma.workflowNodeExecution.create as any)({
        data: {
          executionId: seedExecution.id,
          tenantId: TENANT_A,
          nodeId: 'node-obs-1',
          nodeType: 'TRIGGER',
          status: 'SUCCEEDED',
        },
      });
    });

    it('5.1 GET /api/v1/automations/:id/executions lists executions for workflow within tenant', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/${seedWorkflow.id}/executions`,
        headers: { authorization: `Bearer ${readTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it('5.2 GET /api/v1/automations/executions/:executionId retrieves full execution detail with node states', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/executions/${seedExecution.id}`,
        headers: { authorization: `Bearer ${readTokenA}` },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.data.id).toBe(seedExecution.id);
      expect(Array.isArray(body.data.nodeExecutions)).toBe(true);
      expect(body.data.nodeExecutions.length).toBe(1);
    });

    it('5.3 Cross-tenant execution inspection returns 404', async () => {
      const crossRes = await app.inject({
        method: 'GET',
        url: `/api/v1/automations/executions/${seedExecution.id}`,
        headers: { authorization: `Bearer ${writeTokenB}` },
      });

      expect(crossRes.statusCode).toBe(404);
    });
  });
});
