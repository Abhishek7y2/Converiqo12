import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { FastifyInstance } from 'fastify';

describe('Sprint 5: CRM Operations (Tasks, Follow-ups, Appointments, Field Visits & Durable Reminders)', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let staffTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Mock prisma.user
    (prisma.user.findUnique as any) = async (args: any) => {
      const email = args?.where?.email;
      const id = args?.where?.id;
      const user = email
        ? mockStore.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
        : id
        ? mockStore.users.find((u) => u.id === id)
        : null;

      if (!user) return null;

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

    // 2. Mock prisma.tenantMembership
    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      return (
        mockStore.tenantMemberships.find(
          (m) => m.tenantId === tenantId && m.userId === userId
        ) || null
      );
    };

    (prisma.tenantMembership.findFirst as any) = async (args: any) => {
      const { tenantId, userId, status } = args?.where || {};
      const m = mockStore.tenantMemberships.find((mem) => {
        if (tenantId && mem.tenantId !== tenantId) return false;
        if (userId && mem.userId !== userId) return false;
        if (status && mem.status !== status) return false;
        return true;
      });
      if (!m) return null;
      const user = mockStore.users.find((u) => u.id === m.userId);
      return { ...m, user };
    };

    // 2.5 Mock prisma.refreshTokenSession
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

    // 3. Mock prisma.lead
    (prisma.lead.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.leads.find((l) => {
          if (where.id && l.id !== where.id) return false;
          if (where.tenantId && l.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    // 4. Mock prisma.contact
    (prisma.contact.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.contacts.find((c) => {
          if (where.id && c.id !== where.id) return false;
          if (where.tenantId && c.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && c.deletedAt) return false;
          return true;
        }) || null
      );
    };

    // 5. Mock prisma.organization
    (prisma.organization.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.organizations.find((o) => {
          if (where.id && o.id !== where.id) return false;
          if (where.tenantId && o.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && o.deletedAt) return false;
          return true;
        }) || null
      );
    };

    // 6. Mock prisma.deal
    (prisma.deal.findFirst as any) = async (args: any) => {
      const where = args?.where;
      return (
        mockStore.deals.find((d) => {
          if (where.id && d.id !== where.id) return false;
          if (where.tenantId && d.tenantId !== where.tenantId) return false;
          if (where.deletedAt === null && d.deletedAt) return false;
          return true;
        }) || null
      );
    };

    // 7. Mock prisma.entityJourneyEvent
    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      const evt = { id: `eje-${Date.now()}-${Math.random()}`, ...args.data, createdAt: new Date() };
      mockStore.entityJourneyEvents.push(evt);
      return evt;
    };

    (prisma.entityJourneyEvent.findMany as any) = async (args: any) => {
      const where = args?.where;
      return mockStore.entityJourneyEvents.filter((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.entityType && e.entityType !== where.entityType) return false;
        if (where.entityId && e.entityId !== where.entityId) return false;
        return true;
      });
    };

    (prisma.entityJourneyEvent.count as any) = async (args: any) => {
      const where = args?.where;
      return mockStore.entityJourneyEvents.filter((e) => {
        if (where.tenantId && e.tenantId !== where.tenantId) return false;
        if (where.entityType && e.entityType !== where.entityType) return false;
        if (where.entityId && e.entityId !== where.entityId) return false;
        return true;
      }).length;
    };

    // 8. Mock prisma.task
    (prisma.task.count as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.tasks.filter((t) => {
        if (where.tenantId && t.tenantId !== where.tenantId) return false;
        if (where.status && t.status !== where.status) return false;
        return true;
      }).length;
    };

    (prisma.task.create as any) = async (args: any) => {
      const t = {
        id: `tsk-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        completedAt: null,
        completedReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.tasks.push(t);
      return t;
    };

    (prisma.task.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      const t = mockStore.tasks.find((task) => {
        if (where.id && task.id !== where.id) return false;
        if (where.tenantId && task.tenantId !== where.tenantId) return false;
        return true;
      });
      if (!t) return null;
      const lead = t.leadId ? mockStore.leads.find((l) => l.id === t.leadId) : null;
      const contact = t.contactId ? mockStore.contacts.find((c) => c.id === t.contactId) : null;
      return { ...t, lead, contact };
    };

    (prisma.task.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      let list = mockStore.tasks.filter((task) => {
        if (where.tenantId && task.tenantId !== where.tenantId) return false;
        if (where.status && task.status !== where.status) return false;
        if (where.priority && task.priority !== where.priority) return false;
        if (where.assignedUserId && task.assignedUserId !== where.assignedUserId) return false;
        if (where.leadId && task.leadId !== where.leadId) return false;
        if (where.contactId && task.contactId !== where.contactId) return false;
        if (where.OR && Array.isArray(where.OR)) {
          const match = where.OR.some((c: any) => {
            if (c.title?.contains && task.title.toLowerCase().includes(c.title.contains.toLowerCase())) return true;
            if (c.taskNumber?.contains && task.taskNumber.toLowerCase().includes(c.taskNumber.contains.toLowerCase())) return true;
            return false;
          });
          if (!match) return false;
        }
        return true;
      });

      if (args?.skip) list = list.slice(args.skip);
      if (args?.take) list = list.slice(0, args.take);
      return list;
    };

    (prisma.task.update as any) = async (args: any) => {
      const task = mockStore.tasks.find((t) => t.id === args?.where?.id);
      if (!task) return null;
      Object.assign(task, args.data, { updatedAt: new Date() });
      return task;
    };

    (prisma.task.delete as any) = async (args: any) => {
      const idx = mockStore.tasks.findIndex((t) => t.id === args?.where?.id);
      if (idx !== -1) {
        return mockStore.tasks.splice(idx, 1)[0];
      }
      return null;
    };

    // 9. Mock prisma.followUp
    (prisma.followUp.count as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.followUps.filter((f) => {
        if (where.tenantId && f.tenantId !== where.tenantId) return false;
        if (where.status && f.status !== where.status) return false;
        return true;
      }).length;
    };

    (prisma.followUp.create as any) = async (args: any) => {
      const flw = {
        id: `flw-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        completedAt: null,
        rescheduledReason: null,
        doneReason: null,
        cancelledReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.followUps.push(flw);
      return flw;
    };

    (prisma.followUp.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      const flw = mockStore.followUps.find((f) => {
        if (where.id && f.id !== where.id) return false;
        if (where.tenantId && f.tenantId !== where.tenantId) return false;
        return true;
      });
      if (!flw) return null;
      const lead = flw.leadId ? mockStore.leads.find((l) => l.id === flw.leadId) : null;
      const contact = flw.contactId ? mockStore.contacts.find((c) => c.id === flw.contactId) : null;
      return { ...flw, lead, contact };
    };

    (prisma.followUp.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      let list = mockStore.followUps.filter((f) => {
        if (where.tenantId && f.tenantId !== where.tenantId) return false;
        if (where.status && f.status !== where.status) return false;
        if (where.type && f.type !== where.type) return false;
        if (where.assignedUserId && f.assignedUserId !== where.assignedUserId) return false;
        if (where.leadId && f.leadId !== where.leadId) return false;
        return true;
      });

      if (args?.skip) list = list.slice(args.skip);
      if (args?.take) list = list.slice(0, args.take);
      return list.map((flw) => {
        const lead = flw.leadId ? mockStore.leads.find((l) => l.id === flw.leadId) : null;
        const contact = flw.contactId ? mockStore.contacts.find((c) => c.id === flw.contactId) : null;
        return { ...flw, lead, contact };
      });
    };

    (prisma.followUp.update as any) = async (args: any) => {
      const flw = mockStore.followUps.find((f) => f.id === args?.where?.id);
      if (!flw) return null;
      Object.assign(flw, args.data, { updatedAt: new Date() });
      return flw;
    };

    (prisma.followUp.delete as any) = async (args: any) => {
      const idx = mockStore.followUps.findIndex((f) => f.id === args?.where?.id);
      if (idx !== -1) {
        return mockStore.followUps.splice(idx, 1)[0];
      }
      return null;
    };

    // 10. Mock prisma.appointment
    (prisma.appointment.count as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.appointments.filter((a) => {
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        if (where.status && a.status !== where.status) return false;
        return true;
      }).length;
    };

    (prisma.appointment.create as any) = async (args: any) => {
      const appt = {
        id: `appt-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.appointments.push(appt);
      return appt;
    };

    (prisma.appointment.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.appointments.find((a) => {
        if (where.id && a.id !== where.id) return false;
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        return true;
      }) || null;
    };

    (prisma.appointment.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      let list = mockStore.appointments.filter((a) => {
        if (where.tenantId && a.tenantId !== where.tenantId) return false;
        if (where.status && a.status !== where.status) return false;
        if (where.assignedUserId && a.assignedUserId !== where.assignedUserId) return false;
        return true;
      });
      if (args?.skip) list = list.slice(args.skip);
      if (args?.take) list = list.slice(0, args.take);
      return list;
    };

    (prisma.appointment.update as any) = async (args: any) => {
      const appt = mockStore.appointments.find((a) => a.id === args?.where?.id);
      if (!appt) return null;
      Object.assign(appt, args.data, { updatedAt: new Date() });
      return appt;
    };

    (prisma.appointment.delete as any) = async (args: any) => {
      const idx = mockStore.appointments.findIndex((a) => a.id === args?.where?.id);
      if (idx !== -1) {
        return mockStore.appointments.splice(idx, 1)[0];
      }
      return null;
    };

    // 11. Mock prisma.fieldVisit
    (prisma.fieldVisit.count as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.fieldVisits.filter((v) => {
        if (where.tenantId && v.tenantId !== where.tenantId) return false;
        if (where.isVerified !== undefined && v.isVerified !== where.isVerified) return false;
        return true;
      }).length;
    };

    (prisma.fieldVisit.create as any) = async (args: any) => {
      const v = {
        id: `fv-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        checkInTime: new Date(),
        checkOutTime: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.fieldVisits.push(v);
      return v;
    };

    (prisma.fieldVisit.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.fieldVisits.find((v) => {
        if (where.id && v.id !== where.id) return false;
        if (where.tenantId && v.tenantId !== where.tenantId) return false;
        return true;
      }) || null;
    };

    (prisma.fieldVisit.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      let list = mockStore.fieldVisits.filter((v) => {
        if (where.tenantId && v.tenantId !== where.tenantId) return false;
        if (where.isVerified !== undefined && v.isVerified !== where.isVerified) return false;
        if (where.agentUserId && v.agentUserId !== where.agentUserId) return false;
        return true;
      });
      if (args?.skip) list = list.slice(args.skip);
      if (args?.take) list = list.slice(0, args.take);
      return list;
    };

    (prisma.fieldVisit.update as any) = async (args: any) => {
      const v = mockStore.fieldVisits.find((item) => item.id === args?.where?.id);
      if (!v) return null;
      Object.assign(v, args.data, { updatedAt: new Date() });
      return v;
    };

    // 12. Mock prisma.reminderJob
    (prisma.reminderJob.create as any) = async (args: any) => {
      const r = {
        id: `rj-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        retryCount: 0,
        maxRetries: 3,
        claimedAt: null,
        claimedBy: null,
        sentAt: null,
        lastError: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.reminderJobs.push(r);
      return r;
    };

    (prisma.reminderJob.findUnique as any) = async (args: any) => {
      return mockStore.reminderJobs.find((r) => r.id === args?.where?.id) || null;
    };

    (prisma.reminderJob.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.reminderJobs.filter((r) => {
        if (where.tenantId && r.tenantId !== where.tenantId) return false;
        if (where.status && r.status !== where.status) return false;
        if (where.scheduledFor?.lte && new Date(r.scheduledFor) > where.scheduledFor.lte) return false;
        if (where.id?.in && !where.id.in.includes(r.id)) return false;
        return true;
      });
    };

    (prisma.reminderJob.update as any) = async (args: any) => {
      const r = mockStore.reminderJobs.find((job) => job.id === args?.where?.id);
      if (!r) return null;
      Object.assign(r, args.data, { updatedAt: new Date() });
      return r;
    };

    (prisma.reminderJob.updateMany as any) = async (args: any) => {
      const where = args?.where || {};
      let count = 0;
      mockStore.reminderJobs.forEach((r) => {
        if (where.taskId && r.taskId !== where.taskId) return;
        if (where.followUpId && r.followUpId !== where.followUpId) return;
        if (where.appointmentId && r.appointmentId !== where.appointmentId) return;
        if (where.status && r.status !== where.status) return;
        if (where.id?.in && !where.id.in.includes(r.id)) return;
        Object.assign(r, args.data, { updatedAt: new Date() });
        count++;
      });
      return { count };
    };

    (prisma.reminderJob.deleteMany as any) = async (args: any) => {
      const where = args?.where || {};
      const before = mockStore.reminderJobs.length;
      mockStore.reminderJobs = mockStore.reminderJobs.filter((r) => {
        if (where.taskId && r.taskId === where.taskId) return false;
        if (where.followUpId && r.followUpId === where.followUpId) return false;
        return true;
      });
      return { count: before - mockStore.reminderJobs.length };
    };

    // 13. Mock prisma.$transaction
    (prisma.$transaction as any) = async (cb: any) => {
      if (typeof cb === 'function') {
        return await cb(prisma);
      }
      return cb;
    };

    // Build Fastify App
    app = buildApp();
    await app.ready();

    // Authenticate users
    const loginResA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
    });
    const bodyA = loginResA.json();
    adminTokenA = bodyA.access_token || bodyA.tokens?.accessToken;

    const loginResViewerA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'viewer.alpha@converiqo.com', password: 'Password123!' },
    });
    const bodyViewerA = loginResViewerA.json();
    viewerTokenA = bodyViewerA.access_token || bodyViewerA.tokens?.accessToken;

    const loginResB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'staff.beta@converiqo.com', password: 'Password123!' },
    });
    const bodyB = loginResB.json();
    staffTokenB = bodyB.access_token || bodyB.tokens?.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  // =========================================================================
  // 1. TASKS MANAGEMENT TESTS
  // =========================================================================

  describe('1. Tasks Management', () => {
    let createdTaskId: string;

    it('should create a task with sequential number, reminder job, and journey event', async () => {
      const dueDate = new Date(Date.now() + 86400000).toISOString();
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/tasks',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          title: 'KYC Document Verification',
          description: 'Review and verify identity documents submitted by client',
          priority: 'High',
          dueDate,
          assignedUserId: 'user-admin-a-111',
          linkedRecordType: 'lead',
          linkedRecordId: 'lead-alpha-001',
        },
      });

      expect(res.statusCode).toBe(201);
      const data = res.json();
      expect(data.id).toBeDefined();
      createdTaskId = data.id;
      expect(data.title).toBe('KYC Document Verification');
      expect(data.taskNumber).toContain('# 60');
      expect(data.priority).toBe('High');
      expect(data.status).toBe('Not Started');
      expect(data.assignedTo).toBe('Alice Administrator');

      // Verify reminder job created
      const reminder = mockStore.reminderJobs.find((r) => r.taskId === createdTaskId);
      expect(reminder).toBeDefined();
      expect(reminder?.status).toBe('PENDING');

      // Verify entity journey event recorded
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === 'lead-alpha-001' && e.eventType === 'TASK_CREATED'
      );
      expect(journey).toBeDefined();
      expect(journey?.description).toContain('KYC Document Verification');
    });

    it('should reject task creation when assignee is not an active member of same tenant', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/tasks',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          title: 'Cross Tenant Assignment Test',
          dueDate: new Date().toISOString(),
          assignedUserId: 'user-staff-b-222', // Staff belongs to Tenant B!
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('Assignee must be an active member of the same tenant');
    });

    it('should reject task creation when linked lead belongs to another tenant', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/tasks',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          title: 'Cross Tenant Entity Test',
          dueDate: new Date().toISOString(),
          linkedRecordType: 'lead',
          linkedRecordId: 'lead-beta-001', // Lead belongs to Tenant B!
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('does not belong to this tenant');
    });

    it('should list tasks with pagination and status filtering', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tasks?limit=10&page=1',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data).toBeInstanceOf(Array);
      expect(body.data.length).toBeGreaterThanOrEqual(1);
      expect(body.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it('should retrieve task by ID with linked record context', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/tasks/${createdTaskId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const data = res.json();
      expect(data.id).toBe(createdTaskId);
      expect(data.title).toBe('KYC Document Verification');
    });

    it('should complete task, record completion reason, cancel pending reminder, and append journey event', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/tasks/${createdTaskId}/complete`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          completedReason: 'All KYC documents verified with national registry',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = res.json();
      expect(data.status).toBe('Completed');
      expect(data.completedReason).toBe('All KYC documents verified with national registry');

      // Verify reminder cancelled
      const reminder = mockStore.reminderJobs.find((r) => r.taskId === createdTaskId);
      expect(reminder?.status).toBe('CANCELLED');

      // Verify Journey Event recorded
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === 'lead-alpha-001' && e.eventType === 'TASK_COMPLETED'
      );
      expect(journey).toBeDefined();
    });

    it('should delete a task', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/tasks/${createdTaskId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().success).toBe(true);
    });
  });

  // =========================================================================
  // 2. FOLLOW-UPS MANAGEMENT TESTS
  // =========================================================================

  describe('2. Follow-ups Management', () => {
    let createdFollowUpId: string;

    it('should schedule a follow-up with real-time countdown, reminder, and journey event', async () => {
      const scheduledAt = new Date(Date.now() + 7200000).toISOString(); // +2 hours from now
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/followups',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          title: 'Product Demonstration Call',
          type: 'Call',
          scheduledAt,
          notes: 'Client interested in enterprise API features',
          assignedUserId: 'user-admin-a-111',
          linkedRecordType: 'lead',
          linkedRecordId: 'lead-alpha-001',
        },
      });

      expect(res.statusCode).toBe(201);
      const data = res.json();
      expect(data.id).toBeDefined();
      createdFollowUpId = data.id;
      expect(data.type).toBe('Call');
      expect(data.status).toBe('Planned');
      expect(data.isOverdue).toBe(false);
      expect(data.ageCountdown).toContain('+0d');
      expect(data.contactName).toBe('John Doe'); // Automatically resolved from linked lead

      // Verify reminder job created
      const reminder = mockStore.reminderJobs.find((r) => r.followUpId === createdFollowUpId);
      expect(reminder).toBeDefined();
      expect(reminder?.status).toBe('PENDING');

      // Verify journey event
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === 'lead-alpha-001' && e.eventType === 'FOLLOWUP_SCHEDULED'
      );
      expect(journey).toBeDefined();
    });

    it('should list follow-ups with SLA countdown and status filter', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/followups?type=Call',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data).toBeInstanceOf(Array);
      expect(body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should reschedule follow-up with reason, updating reminder job and appending journey event', async () => {
      const newScheduledAt = new Date(Date.now() + 172800000).toISOString(); // +2 days
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/followups/${createdFollowUpId}/reschedule`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          newScheduledAt,
          rescheduledReason: 'Client requested reschedule due to internal team meeting',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = res.json();
      expect(data.status).toBe('Rescheduled');
      expect(data.reason).toBe('Client requested reschedule due to internal team meeting');

      // Verify journey event
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === 'lead-alpha-001' && e.eventType === 'FOLLOWUP_RESCHEDULED'
      );
      expect(journey).toBeDefined();
    });

    it('should reject reschedule if reason is less than 3 characters', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/followups/${createdFollowUpId}/reschedule`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          newScheduledAt: new Date().toISOString(),
          rescheduledReason: 'no', // too short
        },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should complete follow-up with doneReason and cancel pending reminder', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/followups/${createdFollowUpId}/complete`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          doneReason: 'Demo conducted successfully; client requested quotation',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = res.json();
      expect(data.status).toBe('Done');

      // Verify reminder cancelled
      const reminder = mockStore.reminderJobs.find((r) => r.followUpId === createdFollowUpId);
      expect(reminder?.status).toBe('CANCELLED');

      // Verify journey event
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === 'lead-alpha-001' && e.eventType === 'FOLLOWUP_COMPLETED'
      );
      expect(journey).toBeDefined();
    });

    it('should cancel a follow-up with reason', async () => {
      // Schedule a new one to cancel
      const flwRes = await app.inject({
        method: 'POST',
        url: '/api/v1/followups',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          title: 'Follow-up to Cancel',
          type: 'Call',
          scheduledAt: new Date(Date.now() + 3600000).toISOString(),
          contactName: 'Jane Smith',
        },
      });
      const flwId = flwRes.json().id;

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/followups/${flwId}/cancel`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          cancelledReason: 'Customer decided not to proceed at this time',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = res.json();
      expect(data.status).toBe('Cancelled');
      expect(data.reason).toBe('Customer decided not to proceed at this time');
    });
  });

  // =========================================================================
  // 3. APPOINTMENTS MANAGEMENT TESTS
  // =========================================================================

  describe('3. Appointments Management', () => {
    let apptId: string;

    it('should create an appointment supporting frontend schema conventions', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/appointments',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          service_id: 'srv-consulting',
          contactName: 'Dr. Ramesh Sharma',
          contactPhone: '+919876543210',
          contactEmail: 'dr.ramesh@clinic.com',
          date: '2026-11-25',
          time: '11:00',
          durationMinutes: 45,
          location: 'Conference Room B',
          status: 'confirmed',
          notes: 'Quarterly review discussion',
        },
      });

      expect(res.statusCode).toBe(201);
      const data = res.json();
      expect(data.id).toBeDefined();
      apptId = data.id;
      expect(data.service_id).toBe('srv-consulting');
      expect(data.contactName).toBe('Dr. Ramesh Sharma');
      expect(data.time).toBe('11:00');
      expect(data.status).toBe('confirmed');
    });

    it('should list appointments for tenant', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/appointments',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data).toBeInstanceOf(Array);
      expect(body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should update appointment details', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/appointments/${apptId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          location: 'Virtual Zoom Meeting Room 1',
          status: 'cancelled',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = res.json();
      expect(data.location).toBe('Virtual Zoom Meeting Room 1');
      expect(data.status).toBe('cancelled');
    });

    it('should delete appointment', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/appointments/${apptId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().success).toBe(true);
    });
  });

  // =========================================================================
  // 4. FIELD VISITS & 200M GEOFENCING TESTS
  // =========================================================================

  describe('4. Field Visits & 200m Geofencing', () => {
    // Reference coordinates: Sector 62 Noida
    // Target: 28.6280, 77.3670
    const targetLat = 28.628;
    const targetLng = 77.367;

    it('should accept check-in within 200m radius as verified', async () => {
      // ~50m away from target
      const checkInLat = 28.6284;
      const checkInLng = 77.3672;

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/field-visits/check-in',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          siteName: 'Acme Logistics Hub',
          address: 'Sector 62, Noida, Uttar Pradesh',
          targetLat,
          targetLng,
          checkInLat,
          checkInLng,
          notes: 'Routine inventory safety audit',
          linkedRecordType: 'lead',
          linkedRecordId: 'lead-alpha-001',
        },
      });

      expect(res.statusCode).toBe(201);
      const data = res.json();
      expect(data.id).toBeDefined();
      expect(data.isVerified).toBe(true);
      expect(data.status).toBe('COMPLETED');
      expect(data.distanceMeters).toBeLessThanOrEqual(200);

      // Verify journey event for verified field visit
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === 'lead-alpha-001' && e.eventType === 'FIELD_VISIT_VERIFIED'
      );
      expect(journey).toBeDefined();
    });

    it('should flag check-in outside 200m radius as geofence breach in non-strict mode', async () => {
      // ~2.5km away from target
      const checkInLat = 28.65;
      const checkInLng = 77.38;

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/field-visits/check-in',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          siteName: 'Remote Warehouse',
          targetLat,
          targetLng,
          checkInLat,
          checkInLng,
          strictGeofence: false,
          linkedRecordType: 'lead',
          linkedRecordId: 'lead-alpha-001',
        },
      });

      expect(res.statusCode).toBe(201);
      const data = res.json();
      expect(data.isVerified).toBe(false);
      expect(data.status).toBe('REJECTED_GEOFENCE');
      expect(data.distanceMeters).toBeGreaterThan(200);

      // Verify journey event for breach
      const journey = mockStore.entityJourneyEvents.find(
        (e) => e.entityId === 'lead-alpha-001' && e.eventType === 'FIELD_VISIT_BREACH'
      );
      expect(journey).toBeDefined();
    });

    it('should reject check-in outside 200m radius with 400 Bad Request in strict mode', async () => {
      // 5km away
      const checkInLat = 28.67;
      const checkInLng = 77.4;

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/field-visits/check-in',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          siteName: 'Strict Geofence Site',
          targetLat,
          targetLng,
          checkInLat,
          checkInLng,
          strictGeofence: true, // Strict enforcement!
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toContain('Geofence verification failed');
    });
  });

  // =========================================================================
  // 5. DURABLE REMINDERS OUTBOX WORKER TESTS
  // =========================================================================

  describe('5. Durable Reminders Outbox Worker', () => {
    it('should list reminder jobs for tenant', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/reminders',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toBeInstanceOf(Array);
    });

    it('should claim and process due reminders through outbox worker', async () => {
      // Insert a simulated due reminder in mockStore
      mockStore.reminderJobs.push({
        id: 'rj-test-due-001',
        tenantId: TENANT_A,
        channel: 'IN_APP',
        status: 'PENDING',
        scheduledFor: new Date(Date.now() - 60000), // 1 min ago
        recipientId: 'user-admin-a-111',
        payload: JSON.stringify({ message: 'Urgent task reminder' }),
        retryCount: 0,
        maxRetries: 3,
        claimedAt: null,
        claimedBy: null,
        sentAt: null,
        lastError: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/reminders/process',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          limit: 10,
          workerId: 'worker-unit-test-1',
        },
      });

      expect(res.statusCode).toBe(200);
      const data = res.json();
      expect(data.processedCount).toBeGreaterThanOrEqual(1);

      const processedJob = mockStore.reminderJobs.find((j) => j.id === 'rj-test-due-001');
      expect(processedJob?.status).toBe('SENT');
      expect(processedJob?.claimedBy).toBe('worker-unit-test-1');
    });
  });

  // =========================================================================
  // 6. TENANT ISOLATION & RBAC SECURITY TESTS
  // =========================================================================

  describe('6. Tenant Isolation & RBAC Security', () => {
    it('should prevent Tenant B from reading Tenant A tasks', async () => {
      // List tasks with Tenant B token
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tasks',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      // Tenant B should only see Tenant B tasks (0 currently)
      body.data.forEach((t: any) => {
        expect(t.tenantId).toBe(TENANT_B);
      });
    });

    it('should deny write operations for user without write permission (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/tasks',
        headers: {
          authorization: `Bearer ${viewerTokenA}`, // Viewer has tasks:read only
          'x-tenant-id': TENANT_A,
        },
        payload: {
          title: 'Unauthorized Task',
          dueDate: new Date().toISOString(),
        },
      });

      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe('FORBIDDEN');
    });

    it('should reject unauthenticated request with 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/tasks',
        headers: {
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(401);
    });
  });
});
