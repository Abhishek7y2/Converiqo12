import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { DocumentFormat, DocumentStatus } from '@prisma/client';

describe('Sprint 7: Knowledge Base Ingestion & Document Extraction', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let staffTokenB: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  // Real test fixture paths
  const pdfFixturePath = path.resolve(__dirname, '../node_modules/pdf-parse/test/data/01-valid.pdf');
  const docxFixturePath = path.resolve(__dirname, '../node_modules/mammoth/test/test-data/single-paragraph.docx');

  let validPdfBuffer: Buffer;
  let validDocxBuffer: Buffer;

  beforeAll(async () => {
    mockStore = await createInitialMockData();
    validPdfBuffer = fs.readFileSync(pdfFixturePath);
    validDocxBuffer = fs.readFileSync(docxFixturePath);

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
      const user = mockStore.users.find((u) => u.id === m.userId);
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

    (prisma.knowledgeDocument.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      let filtered = mockStore.knowledgeDocuments.filter((d) => {
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        if (where.fileFormat && d.fileFormat !== where.fileFormat) return false;
        if (where.status && d.status !== where.status) return false;
        if (where.category && d.category !== where.category) return false;
        if (where.fileName?.contains) {
          const search = where.fileName.contains.toLowerCase();
          if (!d.fileName.toLowerCase().includes(search)) return false;
        }
        return true;
      });

      if (args.skip !== undefined) {
        filtered = filtered.slice(args.skip);
      }
      if (args.take !== undefined) {
        filtered = filtered.slice(0, args.take);
      }

      return filtered;
    };

    (prisma.knowledgeDocument.count as any) = async (args: any) => {
      const where = args?.where || {};
      const filtered = mockStore.knowledgeDocuments.filter((d) => {
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        if (where.fileFormat && d.fileFormat !== where.fileFormat) return false;
        if (where.status && d.status !== where.status) return false;
        if (where.category && d.category !== where.category) return false;
        if (where.fileName?.contains) {
          const search = where.fileName.contains.toLowerCase();
          if (!d.fileName.toLowerCase().includes(search)) return false;
        }
        return true;
      });
      return filtered.length;
    };

    (prisma.knowledgeDocument.update as any) = async (args: any) => {
      const id = args?.where?.id;
      const doc = mockStore.knowledgeDocuments.find((d) => d.id === id);
      if (doc && args.data) {
        Object.assign(doc, args.data, { updatedAt: new Date() });
      }
      return doc;
    };

    (prisma.knowledgeDocument.delete as any) = async (args: any) => {
      const id = args?.where?.id;
      const idx = mockStore.knowledgeDocuments.findIndex((d) => d.id === id);
      if (idx !== -1) {
        const [deleted] = mockStore.knowledgeDocuments.splice(idx, 1);
        return deleted;
      }
      return null;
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
  // 1. AUTHENTICATION & RBAC BOUNDARY TESTS
  // =========================================================================
  describe('1. Authentication & RBAC Boundaries', () => {
    it('1.1 Should reject document upload without Authorization header (401)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: { 'x-tenant-id': TENANT_A },
        payload: { fileName: 'test.txt', content: 'Sample text' },
      });
      expect(res.statusCode).toBe(401);
    });

    it('1.2 Should reject document upload if user lacks knowledge:write (403)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: { fileName: 'test.txt', content: 'Sample text' },
      });
      expect(res.statusCode).toBe(403);
      const msg = res.json().error?.message || res.json().message;
      expect(msg).toContain('Insufficient permissions');
    });

    it('1.3 Should reject cross-tenant spoofing when tenant header does not belong to user (403)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_B, // Admin A is not a member of Tenant B
        },
        payload: { fileName: 'test.txt', content: 'Sample text' },
      });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // 2. FILE VALIDATION & MAGIC-BYTE MIME SNIFFING
  // =========================================================================
  describe('2. File Validation & Magic-Byte MIME Sniffing', () => {
    it('2.1 Should reject unsupported file extension (e.g. .exe) (400)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'malicious.exe',
          content: 'MZ900000',
        },
      });
      expect(res.statusCode).toBe(400);
      const msg = res.json().error?.message || res.json().message;
      expect(msg).toContain('Unsupported file extension');
    });

    it('2.2 Should reject spoofed PDF missing %PDF- signature (400)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'fake-report.pdf',
          content: 'NOT_A_REAL_PDF_STREAM_WITHOUT_MAGIC_BYTES',
        },
      });
      expect(res.statusCode).toBe(400);
      const msg = res.json().error?.message || res.json().message;
      expect(msg).toContain('%PDF-');
    });

    it('2.3 Should reject spoofed DOCX missing PK archive signature (400)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'fake-contract.docx',
          content: 'CORRUPTED_NON_ZIP_BYTES',
        },
      });
      expect(res.statusCode).toBe(400);
      const msg = res.json().error?.message || res.json().message;
      expect(msg).toContain('PK archive signature');
    });

    it('2.4 Should reject CSV containing binary null bytes (400)', async () => {
      const binaryWithNull = Buffer.from('ColA,ColB\nValA,\x00ValB').toString('base64');
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'corrupt.csv',
          contentBase64: binaryWithNull,
        },
      });
      expect(res.statusCode).toBe(400);
      const msg = res.json().error?.message || res.json().message;
      expect(msg).toContain('null bytes');
    });

    it('2.5 Should reject empty file with 0 bytes (400)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'empty.txt',
          content: '',
        },
      });
      expect(res.statusCode).toBe(400);
      const msg = res.json().error?.message || res.json().message;
      expect(msg).toContain('empty');
    });

    it('2.6 Should reject file exceeding maximum allowed size (400 or 413)', async () => {
      // 21 MB exceeds default 20MB limit
      const oversizedBuffer = Buffer.alloc(21 * 1024 * 1024, 0x41);
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'oversized.txt',
          contentBase64: oversizedBuffer.toString('base64'),
        },
      });
      expect([400, 413]).toContain(res.statusCode);
      const msg = res.json().error?.message || res.json().message;
      expect(msg.length).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // 3. TENANT-SCOPED SHA-256 DEDUPLICATION
  // =========================================================================
  describe('3. Tenant-Scoped SHA-256 Deduplication', () => {
    const uniqueText = `Policy Document v1.0 - Generated at ${Date.now()}`;

    it('3.1 Should successfully upload unique text document for Tenant A', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'company_policy.txt',
          content: uniqueText,
          category: 'Policies',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.fileName).toBe('company_policy.txt');
      expect(body.data.checksumSha256).toBe(
        crypto.createHash('sha256').update(Buffer.from(uniqueText)).digest('hex')
      );
      expect(body.data.status).toBe(DocumentStatus.EXTRACTED);
      expect(body.data.stage).toBe('EXTRACTION_COMPLETE');
    });

    it('3.2 Should reject duplicate upload in Tenant A with 409 Conflict', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'company_policy_duplicate.txt',
          content: uniqueText, // Exact same content
        },
      });

      expect(res.statusCode).toBe(409);
      const msg = res.json().error?.message || res.json().message;
      expect(msg).toContain('Duplicate document detected');
    });

    it('3.3 Should allow different tenant (Tenant B) to upload identical file content', async () => {
      // In mockStore, staff.beta@converiqo.com has viewerRole, let's grant knowledge:write for this test or use admin
      // Check if staff has write permission; if not, grant it to staff's membership or role
      const staffMem = mockStore.tenantMemberships.find((m) => m.userId === 'user-staff-b-222');
      if (staffMem) {
        (staffMem as any).membershipRoles[0].role.rolePermissions.push({
          id: 'rp-b-know-w',
          roleId: staffMem.membershipRoles[0].roleId,
          permissionId: 'perm-know-write',
          permission: { code: 'knowledge:write' },
        });
      }

      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
        payload: {
          fileName: 'company_policy_tenant_b.txt',
          content: uniqueText, // Exact same content, different tenant
        },
      });

      expect(res.statusCode).toBe(201);
      expect(res.json().data.tenantId).toBe(TENANT_B);
    });
  });

  // =========================================================================
  // 4. FORMAT EXTRACTION ENGINES & SECTION PRESERVATION
  // =========================================================================
  describe('4. Format Extraction Engines & Section Preservation', () => {
    it('4.1 Plain Text Extraction: Should compute word count and paragraph sections', async () => {
      const textContent = 'First paragraph of introduction.\n\nSecond paragraph detailing requirements and guidelines.\n\nThird concluding paragraph.';
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'guidelines.txt',
          content: textContent,
        },
      });

      expect(res.statusCode).toBe(201);
      const doc = res.json().data;
      expect(doc.fileFormat).toBe(DocumentFormat.TXT);
      expect(doc.status).toBe(DocumentStatus.EXTRACTED);
      expect(doc.wordCount).toBeGreaterThan(10);
      expect(doc.extractedMetadata.sections.length).toBe(3);
    });

    it('4.2 Markdown Extraction: Should preserve # headings into structured sections', async () => {
      const mdContent = `# User Guide\nWelcome to Converiqo.\n\n## Authentication\nUse JWT tokens for all calls.\n\n## Endpoints\nDetailed endpoint specifications here.`;
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'docs.md',
          content: mdContent,
        },
      });

      expect(res.statusCode).toBe(201);
      const doc = res.json().data;
      expect(doc.fileFormat).toBe(DocumentFormat.MARKDOWN);
      expect(doc.status).toBe(DocumentStatus.EXTRACTED);
      const sections = doc.extractedMetadata.sections;
      expect(sections.length).toBe(3);
      expect(sections[0].heading).toBe('User Guide');
      expect(sections[1].heading).toBe('Authentication');
      expect(sections[2].heading).toBe('Endpoints');
    });

    it('4.3 CSV Extraction: Should preserve complete rows, headers, and format semantic key-value lines', async () => {
      const csvContent = 'Customer,Plan,MonthlyFee\nAcme Corp,Enterprise,"1,500"\nBeta Ltd,Growth,500\nGamma Inc,Starter,100';
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'customers.csv',
          content: csvContent,
        },
      });

      expect(res.statusCode).toBe(201);
      const doc = res.json().data;
      expect(doc.fileFormat).toBe(DocumentFormat.CSV);
      expect(doc.status).toBe(DocumentStatus.EXTRACTED);
      expect(doc.extractedMetadata.metadata.rowCount).toBe(3);
      expect(doc.extractedMetadata.metadata.headers).toEqual(['Customer', 'Plan', 'MonthlyFee']);

      // Ensure table rows are fully preserved
      const tableData = doc.extractedMetadata.sections[0].tables[0];
      expect(tableData.headers).toEqual(['Customer', 'Plan', 'MonthlyFee']);
      expect(tableData.rows.length).toBe(3);

      // Verify row-aware semantic formatting so column values are never detached from headers
      expect(doc.extractedText).toContain('[Row 1] Customer: Acme Corp | Plan: Enterprise | MonthlyFee: 1,500');
      expect(doc.extractedText).toContain('[Row 2] Customer: Beta Ltd | Plan: Growth | MonthlyFee: 500');
    });

    it('4.4 PDF Extraction: Should parse valid PDF and extract text and pageCount', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'whitepaper.pdf',
          contentBase64: validPdfBuffer.toString('base64'),
        },
      });

      expect(res.statusCode).toBe(201);
      const doc = res.json().data;
      expect(doc.fileFormat).toBe(DocumentFormat.PDF);
      expect(doc.status).toBe(DocumentStatus.EXTRACTED);
      expect(doc.pageCount).toBe(14); // Verified from fixture
      expect(doc.wordCount).toBeGreaterThan(100);
      expect(doc.extractedText).toContain('Specialization');
    });

    it('4.5 DOCX Extraction: Should parse valid DOCX and extract paragraphs and word count', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'notes.docx',
          contentBase64: validDocxBuffer.toString('base64'),
        },
      });

      expect(res.statusCode).toBe(201);
      const doc = res.json().data;
      expect(doc.fileFormat).toBe(DocumentFormat.DOCX);
      expect(doc.status).toBe(DocumentStatus.EXTRACTED);
      expect(doc.extractedText).toContain('Walking on imported air');
    });
  });

  // =========================================================================
  // 5. TERMINAL STATE & SCOPE VERIFICATION
  // =========================================================================
  describe('5. Scope Termination at EXTRACTED (Strictly No INDEXED Claim)', () => {
    it('5.1 Verified that successful extraction reaches terminal status EXTRACTED', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'scope_check.txt',
          content: 'This document tests terminal state verification.',
        },
      });

      const doc = res.json().data;
      expect(doc.status).toBe(DocumentStatus.EXTRACTED);
      // Strictly verify status is NOT INDEXED, chunking and vector embeddings are out of scope
      expect(doc.status).not.toBe('INDEXED');
      expect(doc.stage).toBe('EXTRACTION_COMPLETE');
    });
  });

  // =========================================================================
  // 6. MULTI-TENANT ISOLATION
  // =========================================================================
  describe('6. Multi-Tenant Data Isolation', () => {
    let tenantADocId: string;

    beforeAll(async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'confidential_alpha.txt',
          content: 'Confidential tenant A intellectual property.',
        },
      });
      tenantADocId = res.json().data.id;
    });

    it('6.1 Tenant B list endpoint must never return Tenant A documents', async () => {
      // Grant knowledge:read to staff B
      const staffMem = mockStore.tenantMemberships.find((m) => m.userId === 'user-staff-b-222');
      if (staffMem) {
        (staffMem as any).membershipRoles[0].role.rolePermissions.push({
          id: 'rp-b-know-r',
          roleId: staffMem.membershipRoles[0].roleId,
          permissionId: 'perm-know-read',
          permission: { code: 'knowledge:read' },
        });
      }

      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/documents',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });

      expect(res.statusCode).toBe(200);
      const list = res.json().data;
      const foundTenantADoc = list.find((d: any) => d.id === tenantADocId);
      expect(foundTenantADoc).toBeUndefined();
    });

    it('6.2 Tenant B cannot read Tenant A document details by ID (404)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/knowledge/documents/${tenantADocId}`,
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });
      expect(res.statusCode).toBe(404);
    });

    it('6.3 Tenant B cannot delete Tenant A document (404)', async () => {
      // Grant knowledge:delete to staff B
      const staffMem = mockStore.tenantMemberships.find((m) => m.userId === 'user-staff-b-222');
      if (staffMem) {
        (staffMem as any).membershipRoles[0].role.rolePermissions.push({
          id: 'rp-b-know-d',
          roleId: staffMem.membershipRoles[0].roleId,
          permissionId: 'perm-know-del',
          permission: { code: 'knowledge:delete' },
        });
      }

      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/knowledge/documents/${tenantADocId}`,
        headers: {
          authorization: `Bearer ${staffTokenB}`,
          'x-tenant-id': TENANT_B,
        },
      });
      expect(res.statusCode).toBe(404);
    });
  });

  // =========================================================================
  // 7. OBSERVABLE STATUS, LISTING, FILTERING & PAGINATION
  // =========================================================================
  describe('7. Document Listing, Filtering, and Pagination', () => {
    it('7.1 Should fetch document details with observable status and sections', async () => {
      const listRes = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/documents',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });
      const firstDoc = listRes.json().data[0];

      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/knowledge/documents/${firstDoc.id}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const detail = res.json().data;
      expect(detail.id).toBe(firstDoc.id);
      expect(detail.status).toBeDefined();
      expect(detail.stage).toBeDefined();
      expect(detail.extractedMetadata).toBeDefined();
    });

    it('7.2 Should filter documents by format (CSV)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/documents?format=CSV',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const list = res.json().data;
      expect(list.length).toBeGreaterThan(0);
      list.forEach((doc: any) => {
        expect(doc.fileFormat).toBe(DocumentFormat.CSV);
      });
    });

    it('7.3 Should filter documents by search keyword', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/documents?search=customers',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const list = res.json().data;
      expect(list.length).toBe(1);
      expect(list[0].fileName).toBe('customers.csv');
    });

    it('7.4 Should paginate documents with page and pageSize', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/documents?page=1&pageSize=2',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data.length).toBeLessThanOrEqual(2);
      expect(body.pagination.page).toBe(1);
      expect(body.pagination.pageSize).toBe(2);
      expect(body.pagination.totalCount).toBeGreaterThan(2);
    });
  });

  // =========================================================================
  // 8. ERROR REPORTING & RETRY FLOW
  // =========================================================================
  describe('8. Extraction Failure & Retry Flow', () => {
    let failedDocId: string;

    it('8.1 Malformed/corrupted file extraction should record FAILED status and error message', async () => {
      // Valid PDF signature %PDF- but corrupted content that fails parser
      const corruptedPdf = Buffer.from('%PDF-1.4\nCorrupted binary payload that causes parser failure %%EOF');
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'corrupted_file.pdf',
          contentBase64: corruptedPdf.toString('base64'),
        },
      });

      expect(res.statusCode).toBe(201);
      const doc = res.json().data;
      expect(doc.status).toBe(DocumentStatus.FAILED);
      expect(doc.stage).toBe('EXTRACTION_FAILED');
      expect(doc.errorMessage).toBeDefined();
      failedDocId = doc.id;
    });

    it('8.2 Should retry extraction on failed document via retry endpoint', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/knowledge/documents/${failedDocId}/retry`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.success).toBe(true);
      expect(body.data.id).toBe(failedDocId);
    });
  });

  // =========================================================================
  // 9. DOCUMENT DELETION FLOW
  // =========================================================================
  describe('9. Document Deletion Flow', () => {
    let docToDeleteId: string;

    beforeAll(async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/documents/upload',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
        payload: {
          fileName: 'file_to_delete.txt',
          content: 'This temporary file will be deleted.',
        },
      });
      docToDeleteId = res.json().data.id;
    });

    it('9.1 Should successfully delete document from tenant storage and database', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/api/v1/knowledge/documents/${docToDeleteId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().success).toBe(true);
    });

    it('9.2 Subsequent fetch of deleted document must return 404', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/knowledge/documents/${docToDeleteId}`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
          'x-tenant-id': TENANT_A,
        },
      });

      expect(res.statusCode).toBe(404);
    });
  });
});
