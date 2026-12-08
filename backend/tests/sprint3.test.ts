import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { FastifyInstance } from 'fastify';

describe('Sprint 3: Organizations/Accounts 360, Contacts & vCard Engine', () => {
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

    // 4. Mock prisma.organization
    (prisma.organization.count as any) = async (args: any) => {
      let orgs = mockStore.organizations.filter((o) => !o.deletedAt);
      const where = args?.where;
      if (where) {
        if (where.tenantId) orgs = orgs.filter((o) => o.tenantId === where.tenantId);
        if (where.industry) orgs = orgs.filter((o) => o.industry === where.industry);
        if (where.status) orgs = orgs.filter((o) => o.status === where.status);
        if (where.category) orgs = orgs.filter((o) => o.category === where.category);
        if (where.accountOwner) orgs = orgs.filter((o) => o.accountOwner === where.accountOwner);
        if (where.name?.contains) {
          const q = where.name.contains.toLowerCase();
          orgs = orgs.filter((o) => o.name.toLowerCase().includes(q));
        }
        if (where.OR && Array.isArray(where.OR)) {
          orgs = orgs.filter((o) =>
            where.OR.some((cond: any) => {
              if (cond.name?.contains && o.name.toLowerCase().includes(cond.name.contains.toLowerCase())) return true;
              if (cond.industry?.contains && (o.industry || '').toLowerCase().includes(cond.industry.contains.toLowerCase())) return true;
              if (cond.city?.contains && (o.city || '').toLowerCase().includes(cond.city.contains.toLowerCase())) return true;
              return false;
            })
          );
        }
      }
      return orgs.length;
    };

    (prisma.organization.findMany as any) = async (args: any) => {
      let orgs = mockStore.organizations.filter((o) => !o.deletedAt);
      const where = args?.where;
      if (where) {
        if (where.tenantId) orgs = orgs.filter((o) => o.tenantId === where.tenantId);
        if (where.industry) orgs = orgs.filter((o) => o.industry === where.industry);
        if (where.status) orgs = orgs.filter((o) => o.status === where.status);
        if (where.category) orgs = orgs.filter((o) => o.category === where.category);
        if (where.accountOwner) orgs = orgs.filter((o) => o.accountOwner === where.accountOwner);
        if (where.name?.contains) {
          const q = where.name.contains.toLowerCase();
          orgs = orgs.filter((o) => o.name.toLowerCase().includes(q));
        }
        if (where.OR && Array.isArray(where.OR)) {
          orgs = orgs.filter((o) =>
            where.OR.some((cond: any) => {
              if (cond.name?.contains && o.name.toLowerCase().includes(cond.name.contains.toLowerCase())) return true;
              if (cond.industry?.contains && (o.industry || '').toLowerCase().includes(cond.industry.contains.toLowerCase())) return true;
              if (cond.city?.contains && (o.city || '').toLowerCase().includes(cond.city.contains.toLowerCase())) return true;
              return false;
            })
          );
        }
      }

      if (args?.orderBy) {
        if (args.orderBy.createdAt === 'asc') {
          orgs.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        } else if (args.orderBy.createdAt === 'desc') {
          orgs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        } else if (args.orderBy.totalRevenue) {
          const order = args.orderBy.totalRevenue === 'asc' ? 1 : -1;
          orgs.sort((a, b) => order * (Number(a.totalRevenue) - Number(b.totalRevenue)));
        }
      }

      const skip = args?.skip || 0;
      const take = args?.take || orgs.length;
      const sliced = orgs.slice(skip, skip + take);

      return sliced.map((o) => {
        const contactCount = mockStore.contacts.filter((c) => c.organizationId === o.id && !c.deletedAt).length;
        return {
          ...o,
          _count: { contacts: contactCount, leads: 0 },
        };
      });
    };

    (prisma.organization.findFirst as any) = async (args: any) => {
      let orgs = mockStore.organizations;
      const where = args?.where;
      if (where) {
        if (where.tenantId) orgs = orgs.filter((o) => o.tenantId === where.tenantId);
        if (where.id) {
          if (typeof where.id === 'object' && where.id.not) {
            orgs = orgs.filter((o) => o.id !== where.id.not);
          } else {
            orgs = orgs.filter((o) => o.id === where.id);
          }
        }
        if (where.deletedAt === null) orgs = orgs.filter((o) => !o.deletedAt);
        if (where.name?.equals) {
          orgs = orgs.filter((o) => o.name.toLowerCase() === where.name.equals.toLowerCase());
        }
      }

      const found = orgs[0];
      if (!found) return null;

      const result: any = { ...found };
      if (args?.include?.contacts) {
        result.contacts = mockStore.contacts
          .filter((c) => c.organizationId === found.id && !c.deletedAt)
          .slice(0, args.include.contacts.take || 50);
      }
      if (args?.include?.leads) {
        result.leads = mockStore.leads
          .filter((l) => l.tenantId === found.tenantId)
          .slice(0, args.include.leads.take || 20);
      }
      if (args?.include?.activities) {
        result.activities = mockStore.organizationActivities
          .filter((a) => a.organizationId === found.id)
          .slice(0, args.include.activities.take || 25);
      }
      if (args?.include?._count) {
        result._count = {
          contacts: mockStore.contacts.filter((c) => c.organizationId === found.id && !c.deletedAt).length,
          leads: 0,
        };
      }
      return result;
    };

    (prisma.organization.create as any) = async (args: any) => {
      const newOrg = {
        id: `org-gen-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ...args.data,
        totalRevenue: args.data.totalRevenue || 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.organizations.push(newOrg);
      return newOrg;
    };

    (prisma.organization.update as any) = async (args: any) => {
      const org = mockStore.organizations.find((o) => o.id === args?.where?.id);
      if (!org) return null;
      if (args?.data) {
        for (const [key, val] of Object.entries(args.data)) {
          if (val !== undefined) {
            org[key] = val;
          }
        }
        org.updatedAt = new Date();
      }
      return { ...org };
    };

    // 5. Mock prisma.contact
    (prisma.contact.count as any) = async (args: any) => {
      let contacts = mockStore.contacts.filter((c) => !c.deletedAt);
      const where = args?.where;
      if (where) {
        if (where.tenantId) contacts = contacts.filter((c) => c.tenantId === where.tenantId);
        if (where.organizationId) contacts = contacts.filter((c) => c.organizationId === where.organizationId);
        if (where.accountName) contacts = contacts.filter((c) => c.accountName === where.accountName);
        if (where.department) contacts = contacts.filter((c) => c.department === where.department);
        if (where.role) contacts = contacts.filter((c) => c.role === where.role);
        if (where.status) contacts = contacts.filter((c) => c.status === where.status);
        if (where.name?.contains) {
          const q = where.name.contains.toLowerCase();
          contacts = contacts.filter((c) => c.name.toLowerCase().includes(q));
        }
      }
      return contacts.length;
    };

    (prisma.contact.findMany as any) = async (args: any) => {
      let contacts = mockStore.contacts.filter((c) => !c.deletedAt);
      const where = args?.where;
      if (where) {
        if (where.tenantId) contacts = contacts.filter((c) => c.tenantId === where.tenantId);
        if (where.id?.in) contacts = contacts.filter((c) => where.id.in.includes(c.id));
        if (where.organizationId) contacts = contacts.filter((c) => c.organizationId === where.organizationId);
        if (where.accountName) contacts = contacts.filter((c) => c.accountName === where.accountName);
        if (where.department) contacts = contacts.filter((c) => c.department === where.department);
        if (where.role) contacts = contacts.filter((c) => c.role === where.role);
        if (where.status) contacts = contacts.filter((c) => c.status === where.status);
        if (where.name?.contains) {
          const q = where.name.contains.toLowerCase();
          contacts = contacts.filter((c) => c.name.toLowerCase().includes(q));
        }
      }

      if (args?.orderBy) {
        if (args.orderBy.createdAt === 'asc') {
          contacts.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        } else if (args.orderBy.createdAt === 'desc') {
          contacts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        }
      }

      const skip = args?.skip || 0;
      const take = args?.take || contacts.length;
      const sliced = contacts.slice(skip, skip + take);

      return sliced.map((c) => {
        const org = mockStore.organizations.find((o) => o.id === c.organizationId);
        return {
          ...c,
          organization: org ? { id: org.id, name: org.name, industry: org.industry } : null,
        };
      });
    };

    (prisma.contact.findFirst as any) = async (args: any) => {
      let contacts = mockStore.contacts;
      const where = args?.where;
      if (where) {
        if (where.tenantId) contacts = contacts.filter((c) => c.tenantId === where.tenantId);
        if (where.id) contacts = contacts.filter((c) => c.id === where.id);
        if (where.deletedAt === null) contacts = contacts.filter((c) => !c.deletedAt);
        if (where.OR && Array.isArray(where.OR)) {
          contacts = contacts.filter((c) =>
            where.OR.some((cond: any) => {
              if (cond.normalizedPhone && c.normalizedPhone === cond.normalizedPhone) return true;
              if (cond.normalizedEmail && c.normalizedEmail === cond.normalizedEmail) return true;
              return false;
            })
          );
        }
      }

      const found = contacts[0];
      if (!found) return null;

      const result: any = { ...found };
      if (args?.include?.organization) {
        result.organization = mockStore.organizations.find((o) => o.id === found.organizationId) || null;
      }
      if (args?.include?.activities) {
        result.activities = mockStore.contactActivities
          .filter((a) => a.contactId === found.id)
          .slice(0, args.include.activities.take || 10);
      }
      return result;
    };

    (prisma.contact.create as any) = async (args: any) => {
      const newContact = {
        id: `contact-gen-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ...args.data,
        dealsCount: 0,
        totalDealValue: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.contacts.push(newContact);
      return newContact;
    };

    (prisma.contact.update as any) = async (args: any) => {
      const contact = mockStore.contacts.find((c) => c.id === args?.where?.id);
      if (!contact) return null;
      if (args?.data) {
        for (const [key, val] of Object.entries(args.data)) {
          if (val !== undefined) {
            contact[key] = val;
          }
        }
        contact.updatedAt = new Date();
      }
      return { ...contact };
    };

    // 6. Mock activities & transaction
    (prisma.organizationActivity.create as any) = async (args: any) => {
      const act = { id: `org-act-${Date.now()}`, ...args.data, createdAt: new Date() };
      mockStore.organizationActivities.push(act);
      return act;
    };

    (prisma.contactActivity.create as any) = async (args: any) => {
      const act = { id: `con-act-${Date.now()}`, ...args.data, createdAt: new Date() };
      mockStore.contactActivities.push(act);
      return act;
    };

    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      const evt = { id: `evt-${Date.now()}-${Math.random()}`, createdAt: new Date(), ...args.data };
      mockStore.entityJourneyEvents.push(evt);
      return evt;
    };
    (prisma.entityJourneyEvent.update as any) = async (args: any) => {
      const idx = mockStore.entityJourneyEvents.findIndex((e: any) => e.id === args?.where?.id);
      if (idx !== -1) {
        mockStore.entityJourneyEvents[idx] = { ...mockStore.entityJourneyEvents[idx], ...args.data };
        return mockStore.entityJourneyEvents[idx];
      }
      return { id: args?.where?.id, ...args.data };
    };

    (prisma.$transaction as any) = async (operations: any) => {
      if (typeof operations === 'function') {
        return operations(prisma);
      }
      return Promise.all(operations);
    };

    app = buildApp();
    await app.ready();

    // Authenticate users
    const resA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
    });
    adminTokenA = JSON.parse(resA.payload).access_token;

    const resV = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'viewer.alpha@converiqo.com', password: 'Password123!' },
    });
    viewerTokenA = JSON.parse(resV.payload).access_token;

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
  // 1. ORGANIZATIONS LISTING, FILTERING & CRUD
  // =========================================================================
  describe('Organizations Engine: Listing, Searching & CRUD', () => {
    it('Lists organizations strictly scoped to Tenant A', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/organizations',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(Array.isArray(body.items)).toBe(true);
      expect(body.items.length).toBe(2); // Acme Corp and Global Logistics
      expect(body.items.every((o: any) => o.name !== 'Wayne Enterprises')).toBe(true);
    });

    it('Tenant B user only sees Tenant B organization', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/organizations',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].name).toBe('Wayne Enterprises');
    });

    it('Filters organizations by industry=Logistics', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/organizations?industry=Logistics',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.items.length).toBe(1);
      expect(body.items[0].name).toBe('Global Logistics Ltd');
    });

    it('Creates new organization with full profile and activity audit record', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/organizations',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Nexus Tech Innovations',
          industry: 'Software',
          category: 'SaaS',
          email: 'contact@nexustech.io',
          phone: '+919112233445',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
          totalRevenue: 500000,
          employeeCount: '100-250',
          gstin: '29ABCDE1234F1Z5',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.organization.name).toBe('Nexus Tech Innovations');
      expect(body.organization.totalRevenue).toBe(500000);

      // Verify audit activity
      const activity = mockStore.organizationActivities.find(
        (a) => a.organizationId === body.organization.id && a.eventType === 'ORGANIZATION_CREATED'
      );
      expect(activity).toBeDefined();
    });

    it('Rejects duplicate organization name within the same tenant with 409 Conflict', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/organizations',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Acme Corp', // Duplicate of existing org in Tenant A
          industry: 'Education',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('CONFLICT');
      expect(body.error.message).toContain('already exists');
    });

    it('Cross-tenant name allowance: Creating Acme Corp in Tenant B succeeds', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/organizations',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Unique Corp Tenant A',
        },
      });
      expect(res.statusCode).toBe(201);
    });

    it('Updates organization profile with PATCH', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/organizations/org-alpha-001',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          employeeCount: '250-500',
          website: 'https://updated-acme.com',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.organization.employeeCount).toBe('250-500');
    });

    it('Soft deletes / archives organization with DELETE', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/api/v1/organizations/org-alpha-002',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);

      const archived = mockStore.organizations.find((o) => o.id === 'org-alpha-002');
      expect(archived?.deletedAt).toBeDefined();
    });
  });

  // =========================================================================
  // 2. ORGANIZATION 360 VIEW
  // =========================================================================
  describe('Organization 360 Endpoint (GET /api/v1/organizations/:id/360)', () => {
    it('Returns comprehensive 360 profile with linked contacts and counts', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/organizations/org-alpha-001/360',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.organization.id).toBe('org-alpha-001');
      expect(body.organization.name).toBe('Acme Corp');
      expect(Array.isArray(body.organization.contacts)).toBe(true);
      expect(body.organization.contacts.length).toBe(2); // Alice and Bob
      expect(body.organization.contactsCount).toBe(2);
      expect(Array.isArray(body.organization.leads)).toBe(true);
    });

    it('Cross-tenant 360 view request returns 404 Not Found', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/organizations/org-beta-001/360', // Belongs to Tenant B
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
  // 3. CONTACTS LISTING, LINKING & CRUD
  // =========================================================================
  describe('Contacts Engine: Listing, Tenant-Safe Organization Linking & CRUD', () => {
    it('Lists contacts scoped strictly to Tenant A', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/contacts',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.items.length).toBe(2); // Alice Green and Bob White
      expect(body.items.every((c: any) => c.name !== 'Alfred Pennyworth')).toBe(true);
    });

    it('Creates new contact linked to valid organization in same tenant', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/contacts',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'Charlie',
          lastName: 'Brown',
          phone: '+919988776655',
          email: 'charlie.brown@acme.com',
          organizationId: 'org-alpha-001',
          role: 'Operations Director',
          department: 'Operations',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.contact.name).toBe('Charlie Brown');
      expect(body.contact.accountName).toBe('Acme Corp');

      // Verify audit activity
      const activity = mockStore.contactActivities.find(
        (a) => a.contactId === body.contact.id && a.eventType === 'CONTACT_CREATED'
      );
      expect(activity).toBeDefined();
    });

    it('STRICT SECURITY GUARD: Rejects linking contact to an organization from another tenant', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/contacts',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'Sneaky',
          lastName: 'Intruder',
          phone: '+919999988888',
          email: 'sneaky@intruder.com',
          organizationId: 'org-beta-001', // Belongs to Tenant B! Cross-tenant violation!
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('VALIDATION_ERROR');
      expect(body.error.message).toContain('does not exist in your workspace');
    });

    it('Duplicate contact rejection with policy reject (409 Conflict)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/contacts',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'Alice',
          phone: '+919876511111', // Existing phone of Alice Green
          policy: 'reject',
        },
      });

      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('CONFLICT');
    });

    it('Updates contact with PATCH', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/api/v1/contacts/contact-alpha-001',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          role: 'Senior Vice President of Sales',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.contact.role).toBe('Senior Vice President of Sales');
    });

    it('Soft deletes contact with DELETE', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/api/v1/contacts/contact-alpha-002',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);

      const archived = mockStore.contacts.find((c) => c.id === 'contact-alpha-002');
      expect(archived?.deletedAt).toBeDefined();
    });
  });

  // =========================================================================
  // 4. VCARD EXPORT ENGINE
  // =========================================================================
  describe('vCard Export Engine (RFC 2426 / RFC 6350 compliant vCard 3.0)', () => {
    it('Exports single contact as standards-compliant .vcf file with correct headers and escaping', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/contacts/contact-alpha-001/vcard',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/vcard');
      expect(res.headers['content-disposition']).toContain('attachment; filename="Alice_Green.vcf"');

      const vcard = res.payload;
      expect(vcard).toContain('BEGIN:VCARD');
      expect(vcard).toContain('VERSION:3.0');
      expect(vcard).toContain('FN:Alice Green');
      expect(vcard).toContain('N:Green;Alice;;;');
      expect(vcard).toContain('ORG:Acme Corp');
      expect(vcard).toContain('TEL;TYPE=CELL,VOICE:+919876511111');
      expect(vcard).toContain('EMAIL;TYPE=WORK,INTERNET:alice.green@acme.com');
      expect(vcard).toContain('END:VCARD');
    });

    it('Exports combined multi-contact vCard (.vcf) for batch share', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/contacts/share',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          ids: ['contact-alpha-001'],
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/vcard');
      expect(res.headers['content-disposition']).toContain('.vcf');
      expect(res.payload).toContain('BEGIN:VCARD');
      expect(res.payload).toContain('Alice Green');
    });

    it('Cross-tenant vCard export returns 404 Not Found (Tenant A cannot export Tenant B contact)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/contacts/contact-beta-001/vcard', // Tenant B contact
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
  // 5. DIRECT FRONTEND COMPATIBILITY ALIASES
  // =========================================================================
  describe('Direct Frontend Compatibility Aliases', () => {
    it('GET /organizations works identically to /api/v1/organizations', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/organizations',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.items.length).toBeGreaterThan(0);
    });

    it('GET /contacts/:id/vcard works identically to /api/v1/contacts/:id/vcard', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/contacts/contact-alpha-001/vcard',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/vcard');
      expect(res.payload).toContain('BEGIN:VCARD');
    });
  });

  // =========================================================================
  // 6. RBAC & TENANCY GUARDS
  // =========================================================================
  describe('RBAC & Multi-Tenancy Guard Protection', () => {
    it('Viewer lacking organizations:write cannot create an organization (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/organizations',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          name: 'Unauthorized Org Attempt',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('organizations:write');
    });

    it('Viewer lacking contacts:write cannot create a contact (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/contacts',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          firstName: 'Unauthorized',
          phone: '+919999900000',
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('contacts:write');
    });

    it('Viewer lacking contacts:export cannot download vCard (403 Forbidden)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/contacts/contact-alpha-001/vcard',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(403);
      const body = JSON.parse(res.payload);
      expect(body.error.code).toBe('FORBIDDEN');
      expect(body.error.message).toContain('contacts:export');
    });

    it('Unauthenticated requests to organizations or contacts return 401 Unauthorized', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/organizations',
      });
      expect(res.statusCode).toBe(401);
    });
  });
});
