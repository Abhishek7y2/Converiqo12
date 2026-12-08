import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import {
  urlSecurityValidator,
  SSRFValidationError,
} from '../src/modules/knowledge/crawler/url-validator';
import { SafeFetcher } from '../src/modules/knowledge/crawler/safe-fetcher';
import { RobotsTxtParser } from '../src/modules/knowledge/crawler/robots-parser';
import { sitemapParser } from '../src/modules/knowledge/crawler/sitemap-parser';
import { htmlCleaner } from '../src/modules/knowledge/crawler/html-cleaner';
import { CrawlerService } from '../src/modules/knowledge/crawler/crawler.service';
import { DocumentFormat, DocumentStatus } from '@prisma/client';

describe('TSK-AI-09: Web URL Crawler & Continuous Document Re-indexing', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let adminTokenB: string;
  let staffTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';
  const mockIndexJobs: any[] = [];

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // Give Tenant B an Admin user/membership for tenant-boundary tests
    const adminUserB = {
      id: 'user-admin-b-222',
      email: 'admin.beta@converiqo.com',
      passwordHash: mockStore.users[0].passwordHash,
      firstName: 'Beta',
      lastName: 'Admin',
      phone: '+919876543299',
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const adminRoleB = {
      id: 'role-admin-b-id',
      tenantId: TENANT_B,
      name: 'Admin',
      description: 'Tenant Beta Administrator',
      isSystem: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      rolePermissions: [
        { id: 'rpb-1', roleId: 'role-admin-b-id', permissionId: 'perm-admin-id', permission: { code: 'admin:access' } },
        { id: 'rpb-2', roleId: 'role-admin-b-id', permissionId: 'perm-know-write', permission: { code: 'knowledge:write' } },
        { id: 'rpb-3', roleId: 'role-admin-b-id', permissionId: 'perm-know-del', permission: { code: 'knowledge:delete' } },
        { id: 'rpb-4', roleId: 'role-admin-b-id', permissionId: 'perm-know-read', permission: { code: 'knowledge:read' } },
      ],
    };

    const membershipAdminB = {
      id: 'mem-admin-b',
      tenantId: TENANT_B,
      userId: adminUserB.id,
      status: 'ACTIVE',
      isOwner: true,
      joinedAt: new Date(),
      updatedAt: new Date(),
      tenant: mockStore.tenants.find((t) => t.id === TENANT_B),
      membershipRoles: [{ id: 'mrb-1', membershipId: 'mem-admin-b', roleId: adminRoleB.id, role: adminRoleB }],
    };

    (adminUserB as any).memberships = [membershipAdminB];
    mockStore.users.push(adminUserB);
    mockStore.tenantMemberships.push(membershipAdminB);

    // Mock prisma.$transaction
    (prisma.$transaction as any) = async (callback: any) => {
      if (typeof callback === 'function') {
        return callback(prisma);
      }
      return Promise.all(callback);
    };

    // Mock prisma.user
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

    // Mock prisma.tenant
    (prisma.tenant.findUnique as any) = async (args: any) => {
      const id = args?.where?.id;
      return mockStore.tenants.find((t) => t.id === id) || null;
    };

    // Mock prisma.tenantMembership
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
      const user = mockStore.users.find((u) => u.id === mem.userId);
      return { ...m, user };
    };

    // Mock prisma.refreshTokenSession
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

    // Mock prisma.knowledgeDocument
    (prisma.knowledgeDocument.create as any) = async (args: any) => {
      const doc = {
        id: args.data.id || `doc-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.knowledgeDocuments.push(doc);
      return doc;
    };

    (prisma.knowledgeDocument.findUnique as any) = async (args: any) => {
      const where = args?.where || {};
      if (where.tenantId_checksumSha256) {
        const { tenantId, checksumSha256 } = where.tenantId_checksumSha256;
        return (
          mockStore.knowledgeDocuments.find(
            (d) => d.tenantId === tenantId && d.checksumSha256 === checksumSha256
          ) || null
        );
      }
      if (where.id) {
        return mockStore.knowledgeDocuments.find((d) => d.id === where.id) || null;
      }
      return null;
    };

    (prisma.knowledgeDocument.findFirst as any) = async (args: any) => {
      const where = args?.where || {};
      return (
        mockStore.knowledgeDocuments.find((d) => {
          if (where.id && d.id !== where.id) return false;
          if (where.tenantId && d.tenantId !== where.tenantId) return false;
          return true;
        }) || null
      );
    };

    (prisma.knowledgeDocument.update as any) = async (args: any) => {
      const id = args?.where?.id;
      const doc = mockStore.knowledgeDocuments.find((d) => d.id === id);
      if (doc && args?.data) {
        Object.assign(doc, args.data, { updatedAt: new Date() });
      }
      return doc;
    };

    (prisma.knowledgeDocument.updateMany as any) = async (args: any) => {
      const where = args?.where || {};
      let updatedCount = 0;
      mockStore.knowledgeDocuments.forEach((doc) => {
        if (where.id && doc.id !== where.id) return;
        if (where.tenantId && doc.tenantId !== where.tenantId) return;
        if (where.status?.in && !where.status.in.includes(doc.status)) return;
        Object.assign(doc, args.data, { updatedAt: new Date() });
        updatedCount++;
      });
      return { count: updatedCount };
    };

    (prisma.knowledgeDocument.deleteMany as any) = async (args: any) => {
      const where = args?.where || {};
      const beforeCount = mockStore.knowledgeDocuments.length;
      mockStore.knowledgeDocuments = mockStore.knowledgeDocuments.filter((d) => {
        if (where.tenantId && d.tenantId !== where.tenantId) return true;
        if (where.id?.in && where.id.in.includes(d.id)) return false;
        return true;
      });
      return { count: beforeCount - mockStore.knowledgeDocuments.length };
    };

    // Mock prisma.knowledgeIndexJob
    (prisma as any).knowledgeIndexJob = {
      findUnique: async (args: any) => {
        const where = args?.where || {};
        return mockIndexJobs.find((j) => (where.id && j.id === where.id) || (where.documentId && j.documentId === where.documentId)) || null;
      },
      create: async (args: any) => {
        const item = { id: `ijob-${Date.now()}-${Math.random()}`, ...args.data, createdAt: new Date(), updatedAt: new Date() };
        mockIndexJobs.push(item);
        return item;
      },
      update: async (args: any) => {
        const item = mockIndexJobs.find((j) => j.id === args?.where?.id);
        if (item && args?.data) Object.assign(item, args.data, { updatedAt: new Date() });
        return item;
      },
      updateMany: async (args: any) => {
        return { count: 1 };
      },
    };

    // Mock prisma.knowledgeWebSource
    (prisma as any).knowledgeWebSource = {
      create: async (args: any) => {
        const item = {
          id: args.data.id || `src-${Date.now()}-${Math.random().toString(36).substring(7)}`,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockStore.knowledgeWebSources.push(item);
        return item;
      },
      findUnique: async (args: any) => {
        const id = args?.where?.id;
        return mockStore.knowledgeWebSources.find((s) => s.id === id) || null;
      },
      findFirst: async (args: any) => {
        const where = args?.where || {};
        return (
          mockStore.knowledgeWebSources.find((s) => {
            if (where.id && s.id !== where.id) return false;
            if (where.tenantId && s.tenantId !== where.tenantId) return false;
            return true;
          }) || null
        );
      },
      findMany: async (args: any) => {
        const where = args?.where || {};
        return mockStore.knowledgeWebSources.filter((s) => {
          if (where.tenantId && s.tenantId !== where.tenantId) return false;
          return true;
        });
      },
      update: async (args: any) => {
        const id = args?.where?.id;
        const source = mockStore.knowledgeWebSources.find((s) => s.id === id);
        if (source && args?.data) {
          Object.assign(source, args.data, { updatedAt: new Date() });
        }
        return source;
      },
      delete: async (args: any) => {
        const id = args?.where?.id;
        const idx = mockStore.knowledgeWebSources.findIndex((s) => s.id === id);
        if (idx !== -1) {
          const [removed] = mockStore.knowledgeWebSources.splice(idx, 1);
          return removed;
        }
        return null;
      },
    };

    // Mock prisma.knowledgeCrawlJob
    (prisma as any).knowledgeCrawlJob = {
      create: async (args: any) => {
        const item = {
          id: args.data.id || `cjob-${Date.now()}-${Math.random().toString(36).substring(7)}`,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockStore.knowledgeCrawlJobs.push(item);
        return item;
      },
      findUnique: async (args: any) => {
        return mockStore.knowledgeCrawlJobs.find((j) => j.id === args?.where?.id) || null;
      },
      findFirst: async (args: any) => {
        const where = args?.where || {};
        if (where.OR) {
          return (
            mockStore.knowledgeCrawlJobs.find(
              (j) => j.status === 'PENDING' || j.status === 'RUNNING'
            ) || null
          );
        }
        return (
          mockStore.knowledgeCrawlJobs.find((j) => {
            if (where.id && j.id !== where.id) return false;
            if (where.tenantId && j.tenantId !== where.tenantId) return false;
            if (where.sourceId && j.sourceId !== where.sourceId) return false;
            return true;
          }) || null
        );
      },
      findMany: async (args: any) => {
        const where = args?.where || {};
        return mockStore.knowledgeCrawlJobs.filter((j) => {
          if (where.tenantId && j.tenantId !== where.tenantId) return false;
          if (where.sourceId && j.sourceId !== where.sourceId) return false;
          return true;
        });
      },
      update: async (args: any) => {
        const id = args?.where?.id;
        const job = mockStore.knowledgeCrawlJobs.find((j) => j.id === id);
        if (job && args?.data) {
          Object.assign(job, args.data, { updatedAt: new Date() });
        }
        return job;
      },
    };

    // Mock prisma.knowledgeCrawledPage
    (prisma as any).knowledgeCrawledPage = {
      create: async (args: any) => {
        const item = {
          id: args.data.id || `cpage-${Date.now()}-${Math.random().toString(36).substring(7)}`,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockStore.knowledgeCrawledPages.push(item);
        return item;
      },
      findUnique: async (args: any) => {
        const where = args?.where || {};
        if (where.tenantId_url) {
          return (
            mockStore.knowledgeCrawledPages.find(
              (p) => p.tenantId === where.tenantId_url.tenantId && p.url === where.tenantId_url.url
            ) || null
          );
        }
        return mockStore.knowledgeCrawledPages.find((p) => p.id === where.id) || null;
      },
      findFirst: async (args: any) => {
        const where = args?.where || {};
        return (
          mockStore.knowledgeCrawledPages.find((p) => {
            if (where.id && p.id !== where.id) return false;
            if (where.tenantId && p.tenantId !== where.tenantId) return false;
            if (where.url && p.url !== where.url) return false;
            return true;
          }) || null
        );
      },
      findMany: async (args: any) => {
        const where = args?.where || {};
        return mockStore.knowledgeCrawledPages.filter((p) => {
          if (where.tenantId && p.tenantId !== where.tenantId) return false;
          if (where.sourceId && p.sourceId !== where.sourceId) return false;
          return true;
        });
      },
      update: async (args: any) => {
        const id = args?.where?.id;
        const page = mockStore.knowledgeCrawledPages.find((p) => p.id === id);
        if (page && args?.data) {
          Object.assign(page, args.data, { updatedAt: new Date() });
        }
        return page;
      },
      deleteMany: async (args: any) => {
        const where = args?.where || {};
        const before = mockStore.knowledgeCrawledPages.length;
        mockStore.knowledgeCrawledPages = mockStore.knowledgeCrawledPages.filter((p) => {
          if (where.tenantId && p.tenantId !== where.tenantId) return true;
          if (where.sourceId && p.sourceId === where.sourceId) return false;
          return true;
        });
        return { count: before - mockStore.knowledgeCrawledPages.length };
      },
    };

    // Build App
    app = buildApp();
    await app.ready();

    // Authenticate Admin A
    const loginResA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.alpha@converiqo.com', password: 'Password123!' },
    });
    const bodyA = loginResA.json();
    adminTokenA = bodyA.access_token || bodyA.tokens?.accessToken;

    // Authenticate Viewer A
    const loginResViewerA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'viewer.alpha@converiqo.com', password: 'Password123!' },
    });
    const bodyViewerA = loginResViewerA.json();
    viewerTokenA = bodyViewerA.access_token || bodyViewerA.tokens?.accessToken;

    // Authenticate Admin B
    const loginResAdminB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin.beta@converiqo.com', password: 'Password123!' },
    });
    const bodyAdminB = loginResAdminB.json();
    adminTokenB = bodyAdminB.access_token || bodyAdminB.tokens?.accessToken;

    // Authenticate Staff B
    const loginResB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'staff.beta@converiqo.com', password: 'Password123!' },
    });
    const bodyB = loginResB.json();
    staffTokenB = bodyB.access_token || bodyB.tokens?.accessToken;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // =========================================================================
  // 1. SSRF URL VALIDATOR & SECURITY BOUNDARY TESTS
  // =========================================================================
  describe('1. SSRF URL Security Validation', () => {
    it('1.1 Should accept valid public HTTPS URL', async () => {
      const result = await urlSecurityValidator.validateUrl('https://docs.example.com/api/v1');
      expect(result.isValid).toBe(true);
      expect(result.hostname).toBe('docs.example.com');
      expect(result.isSitemap).toBe(false);
    });

    it('1.2 Should detect sitemap XML URLs automatically', async () => {
      const result = await urlSecurityValidator.validateUrl('https://example.com/sitemap.xml');
      expect(result.isValid).toBe(true);
      expect(result.isSitemap).toBe(true);
    });

    it('1.3 Should reject non-HTTP schemes (ftp:, file:, javascript:, data:)', async () => {
      await expect(urlSecurityValidator.validateUrl('ftp://example.com/files')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(urlSecurityValidator.validateUrl('file:///etc/passwd')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(
        urlSecurityValidator.validateUrl('javascript:alert(document.cookie)')
      ).rejects.toThrow(SSRFValidationError);
      await expect(urlSecurityValidator.validateUrl('data:text/html,<h1>test</h1>')).rejects.toThrow(
        SSRFValidationError
      );
    });

    it('1.4 Should reject URLs with embedded user credentials', async () => {
      await expect(
        urlSecurityValidator.validateUrl('https://admin:secret123@example.com/portal')
      ).rejects.toThrow(/credentials/i);
    });

    it('1.5 Should reject loopback IPv4 addresses (127.0.0.1, 127.0.0.2)', async () => {
      await expect(urlSecurityValidator.validateUrl('http://127.0.0.1:8080/admin')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(urlSecurityValidator.validateUrl('http://127.0.0.2/')).rejects.toThrow(
        SSRFValidationError
      );
    });

    it('1.6 Should reject RFC 1918 private IPv4 ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)', async () => {
      await expect(urlSecurityValidator.validateUrl('http://10.0.0.1/internal-status')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(urlSecurityValidator.validateUrl('http://172.16.5.10/dashboard')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(urlSecurityValidator.validateUrl('http://192.168.1.1/router')).rejects.toThrow(
        SSRFValidationError
      );
    });

    it('1.7 Should reject cloud metadata IPv4 addresses (169.254.169.254)', async () => {
      await expect(
        urlSecurityValidator.validateUrl('http://169.254.169.254/latest/meta-data/')
      ).rejects.toThrow(SSRFValidationError);
    });

    it('1.8 Should reject IPv6 loopback and private ranges (::1, fe80::, fc00::)', async () => {
      await expect(urlSecurityValidator.validateUrl('http://[::1]:3000/')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(urlSecurityValidator.validateUrl('http://[fe80::1]/')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(urlSecurityValidator.validateUrl('http://[fc00::1]/')).rejects.toThrow(
        SSRFValidationError
      );
    });

    it('1.9 Should reject reserved internal hostnames (localhost, metadata.google.internal)', async () => {
      await expect(urlSecurityValidator.validateUrl('http://localhost:3000/')).rejects.toThrow(
        SSRFValidationError
      );
      await expect(
        urlSecurityValidator.validateUrl('http://metadata.google.internal/computeMetadata/v1/')
      ).rejects.toThrow(SSRFValidationError);
    });

    it('1.10 Should enforce same-domain boundary when allowedRootDomain is specified', async () => {
      await expect(
        urlSecurityValidator.validateUrl('https://attacker.com/page', {
          allowedRootDomain: 'example.com',
        })
      ).rejects.toThrow(/domain boundary/i);

      const validBoundary = await urlSecurityValidator.validateUrl('https://sub.example.com/page', {
        allowedRootDomain: 'example.com',
      });
      expect(validBoundary.isValid).toBe(true);
    });

    it('1.11 Should reject hostnames whose DNS resolution returns a private IP (DNS rebinding / internal target)', async () => {
      await expect(
        urlSecurityValidator.validateUrl('https://evil-rebind.com/probe', {
          dnsResolver: async () => ['10.200.1.5'],
        })
      ).rejects.toThrow(/prohibited private IP address/i);
    });

    it('1.12 Should fail closed when DNS resolution fails or returns no IP addresses', async () => {
      await expect(
        urlSecurityValidator.validateUrl('https://non-existent-domain-xyz123.com/page', {
          dnsResolver: async () => [],
        })
      ).rejects.toThrow(/did not resolve to any accessible IP address/i);
    });
  });

  // =========================================================================
  // 2. SAFE FETCHER TESTS (REDIRECTS, TIMEOUTS, SIZE LIMITS)
  // =========================================================================
  describe('2. Safe HTTP Fetcher', () => {
    it('2.1 Should fetch public HTML safely with custom User-Agent and no cookies', async () => {
      let capturedHeaders: any = null;
      const mockFetch = async (url: string, init: any) => {
        capturedHeaders = init?.headers || {};
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
          text: async () => '<html><head><title>Test Doc</title></head><body><h1>Hello World</h1></body></html>',
        } as any;
      };

      const fetcher = new SafeFetcher(mockFetch as any);
      const res = await fetcher.fetchUrl('https://example.com/welcome');

      expect(res.statusCode).toBe(200);
      expect(res.body).toContain('<h1>Hello World</h1>');
      expect(capturedHeaders['User-Agent']).toContain('ConveriqoBot');
      expect(capturedHeaders['Cookie']).toBeUndefined();
    });

    it('2.2 Should block open redirects pointing to private or metadata IP addresses', async () => {
      let callCount = 0;
      const mockFetch = async (url: string) => {
        callCount++;
        if (callCount === 1) {
          // First call: Redirects to cloud metadata service
          return {
            status: 302,
            headers: new Headers({ location: 'http://169.254.169.254/secret-keys' }),
          } as any;
        }
        return { ok: true, status: 200, text: async () => 'stolen-data' } as any;
      };

      const fetcher = new SafeFetcher(mockFetch as any);
      await expect(fetcher.fetchUrl('https://example.com/redirect-test')).rejects.toThrow(
        /SSRF|prohibited/i
      );
    });

    it('2.3 Should reject responses exceeding maximum payload size (5MB)', async () => {
      const mockFetch = async () => {
        return {
          status: 200,
          headers: new Headers({
            'content-type': 'text/html',
            'content-length': String(6 * 1024 * 1024), // 6 MB
          }),
          text: async () => 'massive payload',
        } as any;
      };

      const fetcher = new SafeFetcher(mockFetch as any);
      await expect(fetcher.fetchUrl('https://example.com/huge-file')).rejects.toThrow(
        /exceeds limit/i
      );
    });
  });

  // =========================================================================
  // 3. ROBOTS.TXT & SITEMAP PARSER TESTS
  // =========================================================================
  describe('3. Robots.txt and Sitemap Parsers', () => {
    it('3.1 Should parse robots.txt disallow rules correctly', () => {
      const robotsTxt = `
        User-agent: *
        Disallow: /admin
        Disallow: /private/
        Allow: /private/public-preview
      `;
      const parser = new RobotsTxtParser(robotsTxt);

      expect(parser.isAllowed('/public/docs')).toBe(true);
      expect(parser.isAllowed('/admin/login')).toBe(false);
      expect(parser.isAllowed('/private/secret')).toBe(false);
      expect(parser.isAllowed('/private/public-preview')).toBe(true);
    });

    it('3.2 Should parse standard XML sitemaps and extract <loc> URLs', () => {
      const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
        <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          <url>
            <loc>https://example.com/page-1</loc>
            <lastmod>2026-11-20</lastmod>
          </url>
          <url>
            <loc>https://example.com/page-2</loc>
          </url>
        </urlset>`;

      const result = sitemapParser.parse(sitemapXml);
      expect(result.urls).toEqual([
        'https://example.com/page-1',
        'https://example.com/page-2',
      ]);
    });

    it('3.3 Should parse sitemap index files containing nested sitemaps', () => {
      const indexXml = `<?xml version="1.0" encoding="UTF-8"?>
        <sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          <sitemap>
            <loc>https://example.com/sitemaps/products.xml</loc>
          </sitemap>
          <sitemap>
            <loc>https://example.com/sitemaps/blog.xml</loc>
          </sitemap>
        </sitemapindex>`;

      const result = sitemapParser.parse(indexXml);
      expect(result.urls).toEqual([
        'https://example.com/sitemaps/products.xml',
        'https://example.com/sitemaps/blog.xml',
      ]);
    });
  });

  // =========================================================================
  // 4. HTML CLEANER & CONTENT HASHING TESTS
  // =========================================================================
  describe('4. HTML Sanitization and Content Hashing', () => {
    it('4.1 Should strip boilerplate tags (nav, header, footer, scripts, cookies)', () => {
      const rawHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Enterprise Security Guide</title>
            <link rel="canonical" href="https://example.com/guide" />
            <script>alert("malicious script");</script>
            <style>body { color: red; }</style>
          </head>
          <body>
            <nav><a href="/home">Home</a><a href="/login">Login</a></nav>
            <header><h1>Company Brand Header</h1></header>
            <div class="cookie-banner">Please accept cookies to proceed</div>
            <main>
              <h2>Authentication Protocol</h2>
              <p>Converiqo enforces multi-factor JWT authentication and tenant isolation.</p>
              <a href="/docs/tokens">Token Spec</a>
              <a href="https://external-site.com/link">External Link</a>
            </main>
            <footer><p>© 2026 Converiqo All Rights Reserved</p></footer>
          </body>
        </html>
      `;

      const cleaned = htmlCleaner.clean(rawHtml, 'https://example.com/guide');

      expect(cleaned.title).toBe('Enterprise Security Guide');
      expect(cleaned.canonicalUrl).toBe('https://example.com/guide');
      expect(cleaned.cleanedText).toContain('## Authentication Protocol');
      expect(cleaned.cleanedText).toContain('multi-factor JWT authentication');
      expect(cleaned.cleanedText).not.toContain('malicious script');
      expect(cleaned.cleanedText).not.toContain('Please accept cookies');
      expect(cleaned.cleanedText).not.toContain('Company Brand Header');
      expect(cleaned.cleanedText).not.toContain('All Rights Reserved');
      expect(cleaned.discoveredLinks).toContain('https://example.com/docs/tokens');
      expect(cleaned.contentHash).toMatch(/^[a-f0-9]{64}$/);
    });

    it('4.2 Should produce identical contentHash for identical meaningful content', () => {
      const html1 = '<html><body><h1>Feature Overview</h1><p>Active directory sync.</p></body></html>';
      const html2 = '<html><nav>Changed Nav</nav><body><h1>Feature Overview</h1><p>Active directory sync.</p></body></html>';

      const res1 = htmlCleaner.clean(html1, 'https://example.com/p1');
      const res2 = htmlCleaner.clean(html2, 'https://example.com/p1');

      expect(res1.contentHash).toBe(res2.contentHash);
    });
  });

  // =========================================================================
  // 5. CRAWLER SERVICE & CHANGE DETECTION / RE-INDEXING TESTS
  // =========================================================================
  describe('5. Crawler Service & Change Detection Pipeline', () => {
    it('5.1 Should register a web source and queue an initial crawl job', async () => {
      const mockFetch = async () => ({
        status: 200,
        headers: new Headers({ 'content-type': 'text/html' }),
        text: async () => '<html><body><h1>Docs Home</h1></body></html>',
      });
      const crawler = new CrawlerService(new SafeFetcher(mockFetch as any));
      const created = await crawler.createWebSource(TENANT_A, 'user-admin-a-111', {
        url: 'https://docs.converiqo.com',
        depth: 2,
        category: 'Product Docs',
      });

      expect(created.source.rootDomain).toBe('docs.converiqo.com');
      expect(created.source.crawlDepth).toBe(2);
      expect(created.job.status).toBe('PENDING');
      expect(created.job.sourceId).toBe(created.source.id);

      await crawler.processNextCrawlJob();
    });

    it('5.2 Should crawl pages at depth 1 and index into Knowledge Base', async () => {
      const mockFetch = async (url: string) => {
        if (url.includes('robots.txt')) {
          return {
            status: 200,
            headers: new Headers({ 'content-type': 'text/plain' }),
            text: async () => 'User-agent: *\nAllow: /',
          } as any;
        }
        return {
          status: 200,
          headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
          text: async () =>
            '<html><head><title>Getting Started</title></head><body><h1>Welcome to Converiqo</h1><p>Full-stack AI CRM platform.</p></body></html>',
        } as any;
      };

      const customFetcher = new SafeFetcher(mockFetch as any);
      const crawler = new CrawlerService(customFetcher);

      await crawler.createWebSource(TENANT_A, 'user-admin-a-111', {
        url: 'https://docs.converiqo.com/start',
        depth: 1,
      });

      const result = await crawler.processNextCrawlJob();
      expect(result.processed).toBe(true);
      expect(result.pagesProcessed).toBe(1);

      // Verify knowledge document was created
      const doc = mockStore.knowledgeDocuments.find(
        (d) => d.tenantId === TENANT_A && d.extractedMetadata?.pageUrl === 'https://docs.converiqo.com/start'
      );
      expect(doc).toBeDefined();
      expect(doc.fileFormat).toBe(DocumentFormat.MARKDOWN);
      expect([DocumentStatus.EXTRACTED, DocumentStatus.CHUNKING, DocumentStatus.INDEXED]).toContain(doc.status);
      expect(doc.extractedText).toContain('Welcome to Converiqo');
    });

    it('5.3 Should detect unchanged content on re-crawl and avoid duplicate indexing', async () => {
      const pageBody = '<html><head><title>Pricing Plan</title></head><body><h1>Enterprise Tier</h1><p>$499/mo</p></body></html>';
      const mockFetch = async (url: string) => {
        if (url.includes('robots.txt')) {
          return {
            status: 200,
            headers: new Headers({ 'content-type': 'text/plain' }),
            text: async () => 'User-agent: *\nAllow: /',
          } as any;
        }
        return {
          status: 200,
          headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
          text: async () => pageBody,
        } as any;
      };

      const crawler = new CrawlerService(new SafeFetcher(mockFetch as any));

      // First Crawl
      const sourceRes = await crawler.createWebSource(TENANT_A, 'user-admin-a-111', {
        url: 'https://docs.converiqo.com/pricing',
        depth: 1,
      });
      await crawler.processNextCrawlJob();

      const docCountBefore = mockStore.knowledgeDocuments.length;

      // Re-index request
      await crawler.reindexWebSource(TENANT_A, sourceRes.source.id);
      await crawler.processNextCrawlJob();

      const docCountAfter = mockStore.knowledgeDocuments.length;
      expect(docCountAfter).toBe(docCountBefore); // No new documents added

      const crawledPage = mockStore.knowledgeCrawledPages.find(
        (p) => p.url === 'https://docs.converiqo.com/pricing'
      );
      expect(crawledPage?.status).toBe('UNCHANGED');
    });

    it('5.4 Should update document and re-index when content has changed', async () => {
      let pageContent = '<html><body><h1>API v1.0</h1><p>Original Documentation</p></body></html>';
      const mockFetch = async (url: string) => {
        if (url.includes('robots.txt')) {
          return {
            status: 200,
            headers: new Headers({ 'content-type': 'text/plain' }),
            text: async () => 'User-agent: *\nAllow: /',
          } as any;
        }
        return {
          status: 200,
          headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
          text: async () => pageContent,
        } as any;
      };

      const crawler = new CrawlerService(new SafeFetcher(mockFetch as any));

      const sourceRes = await crawler.createWebSource(TENANT_A, 'user-admin-a-111', {
        url: 'https://docs.converiqo.com/api-spec',
        depth: 1,
      });
      await crawler.processNextCrawlJob();

      // Content changes on origin
      pageContent = '<html><body><h1>API v2.0</h1><p>Updated Realtime Webhook Documentation</p></body></html>';

      await crawler.reindexWebSource(TENANT_A, sourceRes.source.id);
      await crawler.processNextCrawlJob();

      const crawledPage = mockStore.knowledgeCrawledPages.find(
        (p) => p.url === 'https://docs.converiqo.com/api-spec'
      );
      expect(crawledPage?.status).toBe('INDEXED');

      const doc = mockStore.knowledgeDocuments.find((d) => d.id === crawledPage?.documentId);
      expect(doc?.extractedText).toContain('API v2.0');
    });
  });

  // =========================================================================
  // 6. TENANT ISOLATION & RBAC ACCESS TESTS
  // =========================================================================
  describe('6. Multi-Tenant Isolation & RBAC', () => {
    let sourceIdA: string;

    beforeAll(async () => {
      const crawler = new CrawlerService();
      const res = await crawler.createWebSource(TENANT_A, 'user-admin-a-111', {
        url: 'https://tenant-a-internal-wiki.com',
        depth: 1,
      });
      sourceIdA = res.source.id;
    });

    it('6.1 Tenant B cannot view Tenant A web source (404)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/knowledge/sources/${sourceIdA}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('6.2 Tenant B cannot trigger re-indexing of Tenant A web source (404)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/knowledge/sources/${sourceIdA}/reindex`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('6.3 Tenant B cannot delete Tenant A web source (404)', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/knowledge/sources/${sourceIdA}`,
        headers: {
          authorization: `Bearer ${adminTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(404);
    });

    it('6.4 Viewer role without write permissions cannot crawl a new URL (403)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/crawl-url',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          url: 'https://example.com/unauthorized-crawl',
        },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // 7. FASTIFY ROUTE CONTRACT TESTS
  // =========================================================================
  describe('7. Crawler Fastify HTTP Endpoints', () => {
    it('7.1 POST /api/v1/knowledge/crawl-url should reject invalid / missing URL (400)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/crawl-url',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          url: 'not-a-valid-url',
        },
      });

      expect(res.statusCode).toBe(400);
    });

    it('7.2 POST /api/v1/knowledge/crawl-url should block private IP SSRF submissions (400)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/crawl-url',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          url: 'http://169.254.169.254/latest/meta-data',
        },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toMatch(/SSRF|private/i);
    });

    it('7.3 POST /api/v1/knowledge/crawl-url should accept valid public URL and return 202', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/crawl-url',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          url: 'https://help.converiqo.com',
          depth: 2,
          name: 'Knowledge Base Help Portal',
        },
      });

      expect(res.statusCode).toBe(202);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.source).toBeDefined();
      expect(body.data.source.rootDomain).toBe('help.converiqo.com');
      expect(body.data.job.status).toBe('PENDING');
    });

    it('7.4 GET /api/v1/knowledge/sources should return list of tenant web sources', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/sources',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data.length).toBeGreaterThan(0);
    });

    it('7.5 GET /api/v1/knowledge/sources/:id should return single source details', async () => {
      const listRes = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/sources',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      const firstSource = listRes.json().data[0];

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/knowledge/sources/${firstSource.id}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data.source.id).toBe(firstSource.id);
      expect(Array.isArray(body.data.pages)).toBe(true);
    });

    it('7.6 POST /api/v1/knowledge/sources/:id/reindex should queue re-crawl job (202)', async () => {
      const listRes = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/sources',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      const firstSource = listRes.json().data[0];

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/knowledge/sources/${firstSource.id}/reindex`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(202);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.job.status).toBe('PENDING');
    });

    it('7.7 DELETE /api/v1/knowledge/sources/:id should remove source and return 200', async () => {
      const listRes = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/sources',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      const firstSource = listRes.json().data[0];

      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/knowledge/sources/${firstSource.id}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().success).toBe(true);

      // Verify deletion
      const checkRes = await app.inject({
        method: 'GET',
        url: `/api/v1/knowledge/sources/${firstSource.id}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      expect(checkRes.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // 8. STAGE 1 REGRESSION TESTS (SITEMAP BFS & STORAGE PATH)
  // =========================================================================
  describe('8. Stage 1 Regression Guards', () => {
    it('8.1 Sitemap crawl indexes child HTML pages instead of treating them as XML sitemaps', async () => {
      const { SafeFetcher } = await import('../src/modules/knowledge/crawler/safe-fetcher');
      const { CrawlerService } = await import('../src/modules/knowledge/crawler/crawler.service');
      const { HtmlCleaner } = await import('../src/modules/knowledge/crawler/html-cleaner');
      const { SitemapParser } = await import('../src/modules/knowledge/crawler/sitemap-parser');

      const mockFetch = async (url: string) => {
        if (url.endsWith('/robots.txt')) {
          return { status: 404, headers: new Headers(), text: async () => '' } as any;
        }
        if (url.endsWith('/sitemap.xml')) {
          return {
            status: 200,
            headers: new Headers({ 'content-type': 'application/xml' }),
            text: async () => '<urlset><url><loc>https://example.com/pricing</loc></url></urlset>',
          } as any;
        }
        return {
          status: 200,
          headers: new Headers({ 'content-type': 'text/html' }),
          text: async () => '<html><head><title>Pricing</title></head><body><h1>Pricing Plan</h1><p>Enterprise tier costs $99 per month with full support.</p></body></html>',
        } as any;
      };

      const mockKnowledge: any = {
        indexDocument: vi.fn(async () => ({})),
      };
      const crawler = new CrawlerService(
        new SafeFetcher(mockFetch as any),
        new HtmlCleaner(),
        new SitemapParser(),
        mockKnowledge
      );

      // Drain any leftover pending jobs from earlier describe blocks
      let drain = await crawler.processNextCrawlJob();
      while (drain.processed) {
        drain = await crawler.processNextCrawlJob();
      }
      mockKnowledge.indexDocument.mockClear();

      const created = await crawler.createWebSource(TENANT_A, 'user-admin-a', {
        url: 'https://example.com/sitemap.xml',
        maxDepth: 1,
        category: 'Docs',
      });

      const result = await crawler.processNextCrawlJob();
      expect(result.processed).toBe(true);
      expect(result.sourceId).toBe(created.source.id);
      expect(mockKnowledge.indexDocument).toHaveBeenCalledTimes(1);
    });

    it('8.2 LocalStorageAdapter rejects sibling directory prefix traversal', async () => {
      const { LocalStorageAdapter } = await import('../src/modules/knowledge/storage/storage.adapter');
      const path = await import('path');
      const baseDir = path.resolve(process.cwd(), 'uploads-test-base');
      const adapter = new LocalStorageAdapter(baseDir);

      await expect(adapter.get('../uploads-test-base-other/secret.txt')).rejects.toThrow(
        /Path traversal detected/i
      );
    });
  });
});
