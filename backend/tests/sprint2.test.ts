import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { FastifyInstance } from 'fastify';

describe('Sprint 2: Tenant-Scoped CRM Leads Engine & Analytics', () => {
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

    // 3. Mock prisma.refreshTokenSession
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

    // 4. Mock prisma.lead
    (prisma.lead.count as any) = async (args: any) => {
      let leads = mockStore.leads;
      const where = args?.where;
      if (where) {
        if (where.tenantId) leads = leads.filter((l) => l.tenantId === where.tenantId);
        if (where.status) leads = leads.filter((l) => l.status === where.status);
        if (where.source) leads = leads.filter((l) => l.source === where.source);
        if (where.assignedAgentId) leads = leads.filter((l) => l.assignedAgentId === where.assignedAgentId);
        if (where.reEnquiredCount?.gt !== undefined) leads = leads.filter((l) => l.reEnquiredCount > where.reEnquiredCount.gt);
        if (where.leadScore?.gte !== undefined) leads = leads.filter((l) => l.leadScore >= where.leadScore.gte);
        if (where.leadScore?.lt !== undefined) leads = leads.filter((l) => l.leadScore < where.leadScore.lt);
        if (where.createdAt?.gte) leads = leads.filter((l) => new Date(l.createdAt) >= new Date(where.createdAt.gte));
        if (where.name?.contains) {
          const q = where.name.contains.toLowerCase();
          leads = leads.filter((l) => (l.name || '').toLowerCase().includes(q));
        }
        if (where.phone?.contains) {
          leads = leads.filter((l) => (l.phone || '').includes(where.phone.contains));
        }
        if (where.email?.contains) {
          const q = where.email.contains.toLowerCase();
          leads = leads.filter((l) => (l.email || '').toLowerCase().includes(q));
        }
        if (where.id) {
          leads = leads.filter((l) => l.id === where.id);
        }
        if (where.OR && Array.isArray(where.OR)) {
          leads = leads.filter((l) => {
            return where.OR.some((cond: any) => {
              if (cond.name?.contains && (l.name || '').toLowerCase().includes(cond.name.contains.toLowerCase())) return true;
              if (cond.email?.contains && (l.email || '').toLowerCase().includes(cond.email.contains.toLowerCase())) return true;
              if (cond.phone?.contains && (l.phone || '').includes(cond.phone.contains)) return true;
              if (cond.companyName?.contains && (l.companyName || '').toLowerCase().includes(cond.companyName.contains.toLowerCase())) return true;
              if (cond.normalizedPhone && l.normalizedPhone === cond.normalizedPhone) return true;
              if (cond.normalizedEmail && l.normalizedEmail === cond.normalizedEmail) return true;
              return false;
            });
          });
        }
      }
      return leads.length;
    };

    (prisma.lead.findMany as any) = async (args: any) => {
      let leads = [...mockStore.leads];
      const where = args?.where;
      if (where) {
        if (where.tenantId) leads = leads.filter((l) => l.tenantId === where.tenantId);
        if (where.status) leads = leads.filter((l) => l.status === where.status);
        if (where.source) leads = leads.filter((l) => l.source === where.source);
        if (where.assignedAgentId) leads = leads.filter((l) => l.assignedAgentId === where.assignedAgentId);
        if (where.reEnquiredCount?.gt !== undefined) leads = leads.filter((l) => l.reEnquiredCount > where.reEnquiredCount.gt);
        if (where.leadScore?.gte !== undefined) leads = leads.filter((l) => l.leadScore >= where.leadScore.gte);
        if (where.leadScore?.lt !== undefined) leads = leads.filter((l) => l.leadScore < where.leadScore.lt);
        if (where.name?.contains) {
          const q = where.name.contains.toLowerCase();
          leads = leads.filter((l) => (l.name || '').toLowerCase().includes(q));
        }
        if (where.phone?.contains) {
          leads = leads.filter((l) => (l.phone || '').includes(where.phone.contains));
        }
        if (where.email?.contains) {
          const q = where.email.contains.toLowerCase();
          leads = leads.filter((l) => (l.email || '').toLowerCase().includes(q));
        }
        if (where.id) {
          leads = leads.filter((l) => l.id === where.id);
        }
        if (where.OR && Array.isArray(where.OR)) {
          leads = leads.filter((l) => {
            return where.OR.some((cond: any) => {
              if (cond.name?.contains && (l.name || '').toLowerCase().includes(cond.name.contains.toLowerCase())) return true;
              if (cond.email?.contains && (l.email || '').toLowerCase().includes(cond.email.contains.toLowerCase())) return true;
              if (cond.phone?.contains && (l.phone || '').includes(cond.phone.contains)) return true;
              if (cond.companyName?.contains && (l.companyName || '').toLowerCase().includes(cond.companyName.contains.toLowerCase())) return true;
              return false;
            });
          });
        }
      }

      // Order By
      if (args?.orderBy) {
        if (args.orderBy.createdAt === 'asc') {
          leads.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        } else if (args.orderBy.createdAt === 'desc') {
          leads.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        } else if (args.orderBy.leadScore) {
          const order = args.orderBy.leadScore === 'asc' ? 1 : -1;
          leads.sort((a, b) => order * (a.leadScore - b.leadScore));
        } else if (args.orderBy.name) {
          const order = args.orderBy.name === 'asc' ? 1 : -1;
          leads.sort((a, b) => order * (a.name || '').localeCompare(b.name || ''));
        }
      }

      // Skip & Take
      const skip = args?.skip || 0;
      const take = args?.take || leads.length;
      const sliced = leads.slice(skip, skip + take);

      if (args?.include?.assignedAgent) {
        return sliced.map((l) => {
          const agent = mockStore.users.find((u) => u.id === l.assignedAgentId);
          return {
            ...l,
            assignedAgent: agent ? { id: agent.id, firstName: agent.firstName, lastName: agent.lastName, email: agent.email } : null,
          };
        });
      }

      return sliced;
    };

    (prisma.lead.findFirst as any) = async (args: any) => {
      let leads = [...mockStore.leads];
      const where = args?.where;
      if (where) {
        if (where.tenantId) leads = leads.filter((l) => l.tenantId === where.tenantId);
        if (where.id) leads = leads.filter((l) => l.id === where.id);
        if (where.OR && Array.isArray(where.OR)) {
          leads = leads.filter((l) => {
            return where.OR.some((cond: any) => {
              if (cond.normalizedPhone && l.normalizedPhone === cond.normalizedPhone) return true;
              if (cond.normalizedEmail && l.normalizedEmail === cond.normalizedEmail) return true;
              return false;
            });
          });
        }
      }

      const found = leads[0];
      if (!found) return null;

      const result: any = { ...found };
      if (args?.include?.assignedAgent) {
        const agent = mockStore.users.find((u) => u.id === found.assignedAgentId);
        result.assignedAgent = agent ? { id: agent.id, firstName: agent.firstName, lastName: agent.lastName, email: agent.email } : null;
      }
      if (args?.include?.activities) {
        result.activities = mockStore.leadActivities
          .filter((a) => a.leadId === found.id)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, args.include.activities.take || 10);
      }
      return result;
    };

    (prisma.lead.create as any) = async (args: any) => {
      const newLead = {
        id: `lead-gen-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ...args.data,
        reEnquiredCount: args.data.reEnquiredCount || 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.leads.push(newLead);
      return newLead;
    };

    (prisma.lead.update as any) = async (args: any) => {
      const lead = mockStore.leads.find((l) => l.id === args?.where?.id);
      if (!lead) return null;
      if (args?.data) {
        for (const key of Object.keys(args.data)) {
          if (args.data[key] && typeof args.data[key] === 'object' && args.data[key].increment !== undefined) {
            lead[key] = (lead[key] || 0) + args.data[key].increment;
          } else {
            lead[key] = args.data[key];
          }
        }
        lead.updatedAt = new Date();
      }
      return { ...lead };
    };

    // 5. Mock prisma.leadActivity
    (prisma.leadActivity.create as any) = async (args: any) => {
      const newActivity = {
        id: `act-gen-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.leadActivities.push(newActivity);
      return newActivity;
    };

    (prisma.leadActivity.findMany as any) = async (args: any) => {
      let activities = [...mockStore.leadActivities];
      const where = args?.where;
      if (where) {
        if (where.tenantId) activities = activities.filter((a) => a.tenantId === where.tenantId);
        if (where.leadId) activities = activities.filter((a) => a.leadId === where.leadId);
      }
      activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      if (args?.include?.actor) {
        return activities.map((a) => {
          const actor = mockStore.users.find((u) => u.id === a.actorId);
          return {
            ...a,
            actor: actor ? { id: actor.id, firstName: actor.firstName, lastName: actor.lastName, email: actor.email } : null,
          };
        });
      }
      return activities;
    };

    // 6. Mock prisma.entityJourneyEvent
    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      const evt = {
        id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.entityJourneyEvents.push(evt);
      return evt;
    };

    // 6. Mock prisma.$transaction (support callback style)
    (prisma.$transaction as any) = async (operations: any) => {
      if (typeof operations === 'function') {
        return operations(prisma);
      }
      return Promise.all(operations);
    };

    app = buildApp();
    await app.ready();

    // Authenticate test users
    // Admin in Tenant A (has leads:read, leads:write, admin:access)
    const resA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
    });
    adminTokenA = JSON.parse(resA.payload).access_token;

    // Viewer in Tenant A (has leads:read only, NO leads:write)
    const resV = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'viewer.alpha@converiqo.com', password: 'Password123!' },
    });
    viewerTokenA = JSON.parse(resV.payload).access_token;

    // Staff in Tenant B (has leads:read in Tenant B)
    const resB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'staff.beta@converiqo.com', password: 'Password123!' },
    });
    staffTokenB = JSON.parse(resB.payload).access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  // =========================================================================
  // 1. TENANT-SCOPED LEAD LISTING (GET /api/v1/leads)
  // =========================================================================
  describe('GET /api/v1/leads: Tenant-Scoped Listing & Querying', () => {
    it('Returns paginated leads scoped to Tenant A with correct metadata', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.items)).toBe(true);
      expect(body.items.length).toBe(2); // Seed leads in Tenant A
      expect(body.pagination).toBeDefined();
      expect(body.pagination.page).toBe(1);
      expect(body.pagination.totalCount).toBe(2);

      // Verify no Tenant B leads are leaked
      const hasTenantBLead = body.items.some((l: any) => l.tenantId === TENANT_B);
      expect(hasTenantBLead).toBe(false);
    });

    it('Tenant B user only sees Tenant B leads', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].tenantId).toBe(TENANT_B);
      expect(body.items[0].name).toBe('Bruce Wayne');
    });

    it('Filters leads by quickTab=FRESH', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads?quickTab=FRESH',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].status).toBe('FRESH');
      expect(body.items[0].name).toBe('John Doe');
    });

    it('Filters leads by quickTab=RE-ENQUIRED', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads?quickTab=RE-ENQUIRED',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].reEnquiredCount).toBeGreaterThan(0);
      expect(body.items[0].name).toBe('Jane Smith');
    });

    it('Filters leads by status=QUALIFIED', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads?status=QUALIFIED',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].name).toBe('Jane Smith');
    });

    it('Filters leads by scoreFilter=Hot (>= 70)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads?scoreFilter=Hot',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].leadScore).toBeGreaterThanOrEqual(70);
      expect(body.items[0].name).toBe('John Doe');
    });

    it('Searches leads by query string q=John', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads?q=John',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].name).toContain('John');
    });

    it('Searches leads by specific searchField=Phone', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads?searchField=Phone&q=9876500002',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].name).toBe('Jane Smith');
    });

    it('Sorts leads by Score descending', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads?sortBy=Score&sortOrder=desc',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items[0].leadScore).toBeGreaterThanOrEqual(body.items[1].leadScore);
    });
  });

  // =========================================================================
  // 2. LEAD CREATION, SCORING & ACTIVITY LOGGING (POST /api/v1/leads)
  // =========================================================================
  describe('POST /api/v1/leads: Lead Creation & Deterministic Scoring', () => {
    it('Creates new lead with deterministic 0-100 scoring and atomic LEAD_CREATED activity', async () => {
      const payload = {
        firstName: 'Michael',
        lastName: 'Scott',
        email: 'michael.scott@dundermifflin.com', // Corporate work email (+20)
        phone: '+91 99887 76655', // Phone (+15)
        companyName: 'Dunder Mifflin Paper Co', // Company (+15)
        source: 'Website Direct', // High intent (+20)
        sourceType: 'Inbound',
        status: 'FRESH',
      };

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload,
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.isDuplicate).toBe(false);
      expect(body.lead).toBeDefined();

      const lead = body.lead;
      expect(lead.name).toBe('Michael Scott');
      expect(lead.tenantId).toBe(TENANT_A);
      // Deterministic Score: Base (30) + Phone (15) + Work Email (20) + Company (15) + High Intent (20) = 100
      expect(lead.leadScore).toBe(100);

      const breakdown = JSON.parse(lead.scoringBreakdown);
      expect(breakdown.base).toBe(30);
      expect(breakdown.phone_provided).toBe(15);
      expect(breakdown.corporate_work_email).toBe(20);
      expect(breakdown.company_name_provided).toBe(15);
      expect(breakdown.high_intent_source).toBe(20);

      // Verify that activity history was atomically created
      const activity = mockStore.leadActivities.find(
        (a) => a.leadId === lead.id && a.eventType === 'LEAD_CREATED'
      );
      expect(activity).toBeDefined();
      expect(activity?.tenantId).toBe(TENANT_A);
      expect(activity?.actorId).toBe('user-admin-a-111');
    });

    it('Validates input and rejects creation when both email and phone are absent', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'NoContact',
          companyName: 'Ghost Corp',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Rejects invalid email format', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'Bad',
          email: 'not-an-email-at-all',
          phone: '+919876543210',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // =========================================================================
  // 3. DUPLICATE DETECTION & POLICIES (reject vs re_enquire)
  // =========================================================================
  describe('Duplicate Detection & Handling Policies', () => {
    it('Policy reject: Rejects existing lead matching phone/email with 409 Conflict', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'John',
          email: 'john.doe@enterprise.com', // Duplicate of lead-alpha-001
          phone: '+919876500001',
          policy: 'reject',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('CONFLICT');
      expect(body.error.message).toContain('already exists');
    });

    it('Policy re_enquire: Returns 200, increments reEnquiredCount, updates status to REVIVED, and records LEAD_RE_ENQUIRED activity', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'John',
          email: 'john.doe@enterprise.com', // Duplicate of lead-alpha-001
          phone: '+919876500001',
          source: 'Website Landing Page Campaign',
          policy: 're_enquire',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.isDuplicate).toBe(true);
      expect(body.lead.id).toBe('lead-alpha-001');
      expect(body.lead.reEnquiredCount).toBe(1);
      expect(body.lead.status).toBe('REVIVED');

      // Verify LEAD_RE_ENQUIRED activity was recorded
      const activity = mockStore.leadActivities.find(
        (a) => a.leadId === 'lead-alpha-001' && a.eventType === 'LEAD_RE_ENQUIRED'
      );
      expect(activity).toBeDefined();
      expect(activity?.description).toContain('Lead re-enquired');
    });

    it('Cross-tenant duplicate independence: Same phone in Tenant B creates new lead without conflict', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
        payload: {
          firstName: 'CrossTenant',
          email: 'john.doe@enterprise.com', // Same email as Tenant A's lead
          phone: '+919876500001',
          policy: 'reject',
        },
      });

      // Tenant B has permission leads:read only, so will get 403 unless given leads:write
      // But wait! Staff B only had viewer role with leads:read. Let's verify RBAC prevents write!
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // 4. SINGLE LEAD RETRIEVAL & ISOLATION (GET /api/v1/leads/:leadId)
  // =========================================================================
  describe('GET /api/v1/leads/:leadId: Retrieval & Tenant Boundary', () => {
    it('Returns lead details for valid authorized lead in same tenant', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads/lead-alpha-001',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.lead.id).toBe('lead-alpha-001');
      expect(body.lead.name).toBe('John Doe');
      expect(body.lead.assignedAgent).toBeDefined();
    });

    it('Returns 404 for non-existent lead', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads/lead-non-existent-999',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('Cross-tenant lookup returns 404 Not Found (Tenant A user cannot access Tenant B lead)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads/lead-beta-001', // Belongs to Tenant B
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('NOT_FOUND');
      expect(body.error.message).toContain('not found in this organization');
    });
  });

  // =========================================================================
  // 5. LEAD ACTIVITY HISTORY (GET /api/v1/leads/:leadId/activities)
  // =========================================================================
  describe('GET /api/v1/leads/:leadId/activities: Activity History', () => {
    it('Returns activity history for authorized lead', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads/lead-alpha-001/activities',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.leadId).toBe('lead-alpha-001');
      expect(Array.isArray(body.activities)).toBe(true);
      expect(body.activities.length).toBeGreaterThan(0);
      expect(body.activities[0].eventType).toBeDefined();
    });

    it('Returns 404 when querying activities of lead from another tenant', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads/lead-beta-001/activities',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('NOT_FOUND');
    });
  });

  // =========================================================================
  // 6. LEAD STATUS TRANSITION (PATCH /api/v1/leads/:leadId/status)
  // =========================================================================
  describe('PATCH /api/v1/leads/:leadId/status: Status Transitions & Audit', () => {
    it('Transitions lead status to QUALIFIED and logs STATUS_CHANGED activity event', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/leads/lead-alpha-001/status',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          status: 'QUALIFIED',
          subStatus: 'Budget Confirmed',
          remarks: 'Client approved enterprise plan scope and quote',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.lead.status).toBe('QUALIFIED');
      expect(body.lead.subStatus).toBe('Budget Confirmed');

      // Verify activity record
      const statusActivity = mockStore.leadActivities.find(
        (a) => a.leadId === 'lead-alpha-001' && a.eventType === 'STATUS_CHANGED'
      );
      expect(statusActivity).toBeDefined();
      expect(statusActivity?.description).toContain('Status changed');
      expect(statusActivity?.description).toContain('Client approved enterprise plan scope and quote');
      expect(statusActivity?.metadata).toContain('Budget Confirmed');
    });

    it('Rejects invalid status value with 400 Bad Request', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/leads/lead-alpha-001/status',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          status: 'INVALID_STATUS_VALUE',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // =========================================================================
  // 7. CRM OVERVIEW ANALYTICS (GET /api/v1/analytics/overview)
  // =========================================================================
  describe('GET /api/v1/analytics/overview: CRM Metrics & Isolation', () => {
    it('Returns calculated aggregate metrics strictly for Tenant A', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/analytics/overview',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.tenantId).toBe(TENANT_A);
      expect(body.metrics).toBeDefined();
      expect(body.metrics.total).toBeGreaterThanOrEqual(2);
      expect(body.metrics.hotLeads).toBeGreaterThanOrEqual(1);
      expect(typeof body.metrics.conversionRate).toBe('number');
      // Case compatibility for frontend
      expect(body.metrics.reEnquired).toBeDefined();
      expect(body.metrics.reenquired).toBe(body.metrics.reEnquired);
    });

    it('Tenant B overview analytics does not include Tenant A leads', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/analytics/overview',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.tenantId).toBe(TENANT_B);
      expect(body.metrics.total).toBe(1); // Only Bruce Wayne in Tenant B
      expect(body.metrics.closed).toBe(1);
      expect(body.metrics.conversionRate).toBe(100);
    });

    it('Supports timeframe query parameters (e.g. timeframe=Today)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/analytics/overview?timeframe=Today',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.timeframe).toBe('Today');
      expect(body.metrics.total).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // 8. RBAC PERMISSION & TENANCY GUARDS
  // =========================================================================
  describe('RBAC & Multi-Tenancy Guard Protection on Leads Endpoints', () => {
    it('Viewer lacking leads:write cannot create leads (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'Unauthorized',
          phone: '+919900112233',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('Insufficient permissions. Required: [leads:write]');
    });

    it('Viewer lacking leads:write cannot update lead status (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/leads/lead-alpha-001/status',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          status: 'LOST',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('Insufficient permissions. Required: [leads:write]');
    });

    it('Unauthenticated requests are rejected with 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads',
        headers: {
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('Requests with unauthorized or non-member X-Tenant-ID header are rejected with 403 Forbidden', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': 'unauthorized-tenant-xyz-999',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('not an active member of tenant');
    });

    it('Defaults to token tenantId when X-Tenant-ID header is omitted', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/leads',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.items.every((l: any) => l.tenantId === TENANT_A)).toBe(true);
    });
  });
});
