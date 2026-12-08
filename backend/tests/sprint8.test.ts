import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { createInitialMockData, MockDataStore } from './mockDb';
import { DocumentFormat, DocumentStatus, KnowledgeIndexJobStatus } from '@prisma/client';
import { generateChunks, ProseChunker, CsvChunker } from '../src/modules/knowledge/chunking';
import { MockEmbeddingAdapter } from '../src/modules/knowledge/embeddings';
import { knowledgeService } from '../src/modules/knowledge/knowledge.service';
import { CsvExtractor } from '../src/modules/knowledge/extractors';

describe('Sprint 8: Knowledge RAG Indexing & Retrieval (TSK-AI-08)', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;
  let staffTokenB: string;
  let indexJobs: any[] = [];

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();
    indexJobs = [];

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

    // 2. Mock prisma.tenant
    (prisma.tenant.findUnique as any) = async (args: any) => {
      const id = args?.where?.id;
      return mockStore.tenants.find((t) => t.id === id) || null;
    };

    // 3. Mock prisma.tenantMembership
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

    // 4. Mock prisma.refreshTokenSession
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

    // 5. Mock prisma.knowledgeDocument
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
      return mockStore.knowledgeDocuments.filter((d) => {
        if (where.tenantId && d.tenantId !== where.tenantId) return false;
        if (where.fileFormat && d.fileFormat !== where.fileFormat) return false;
        if (where.status && d.status !== where.status) return false;
        return true;
      });
    };

    (prisma.knowledgeDocument.update as any) = async (args: any) => {
      const id = args?.where?.id;
      const doc = mockStore.knowledgeDocuments.find((d) => d.id === id);
      if (doc && args.data) {
        Object.assign(doc, args.data, { updatedAt: new Date() });
      }
      return doc;
    };

    (prisma.knowledgeDocument.updateMany as any) = async (args: any) => {
      const where = args?.where || {};
      const docs = mockStore.knowledgeDocuments.filter((doc: any) => {
        if (where.id && doc.id !== where.id) return false;
        if (where.tenantId && doc.tenantId !== where.tenantId) return false;
        if (where.status?.in && !where.status.in.includes(doc.status)) return false;
        if (where.status && typeof where.status === 'string' && doc.status !== where.status) return false;
        return true;
      });
      for (const doc of docs) Object.assign(doc, args.data, { updatedAt: new Date() });
      return { count: docs.length };
    };

    // 6. Mock prisma.knowledgeChunk
    (prisma.knowledgeChunk.create as any) = async (args: any) => {
      const chunk = {
        id: args.data.id || `chunk-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockStore.knowledgeChunks.push(chunk);
      return chunk;
    };

    (prisma.knowledgeChunk.findMany as any) = async (args: any) => {
      const where = args?.where || {};
      const chunks = mockStore.knowledgeChunks.filter((c) => {
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        if (where.documentId && c.documentId !== where.documentId) return false;
        return true;
      });

      // Join document if include.document is requested
      if (args?.include?.document) {
        return chunks.map((c) => ({
          ...c,
          document: mockStore.knowledgeDocuments.find((d) => d.id === c.documentId),
        }));
      }

      return chunks;
    };

    (prisma.knowledgeChunk.deleteMany as any) = async (args: any) => {
      const where = args?.where || {};
      const beforeCount = mockStore.knowledgeChunks.length;
      mockStore.knowledgeChunks = mockStore.knowledgeChunks.filter((c) => {
        if (where.tenantId && c.tenantId === where.tenantId) {
          if (where.documentId && c.documentId === where.documentId) return false;
        }
        return true;
      });
      return { count: beforeCount - mockStore.knowledgeChunks.length };
    };

    (prisma.knowledgeChunk.count as any) = async (args: any) => {
      const where = args?.where || {};
      return mockStore.knowledgeChunks.filter((c) => {
        if (where.tenantId && c.tenantId !== where.tenantId) return false;
        if (where.documentId && c.documentId !== where.documentId) return false;
        return true;
      }).length;
    };

    // 7. Mock raw query operations for tests
    (prisma.$executeRawUnsafe as any) = async (sql: string, ...params: any[]) => {
      if (sql.includes('INSERT INTO "knowledge_chunks"')) {
        const [
          id,
          tenantId,
          documentId,
          chunkIndex,
          content,
          tokenCount,
          charCount,
          heading,
          pageNumber,
          metadataJson,
          vectorStr,
        ] = params;

        let embedding: number[] = [];
        try {
          embedding = typeof vectorStr === 'string' ? JSON.parse(vectorStr) : vectorStr;
        } catch {
          embedding = [];
        }

        let metadata: any = {};
        try {
          metadata = typeof metadataJson === 'string' ? JSON.parse(metadataJson) : metadataJson;
        } catch {
          metadata = {};
        }

        mockStore.knowledgeChunks.push({
          id,
          tenantId,
          documentId,
          chunkIndex,
          content,
          tokenCount,
          charCount,
          heading: heading || null,
          pageNumber: pageNumber || null,
          metadata,
          embedding,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        return 1;
      }

      if (sql.includes('DELETE FROM "knowledge_chunks"')) {
        const [tenantId, documentId] = params;
        mockStore.knowledgeChunks = mockStore.knowledgeChunks.filter(
          (c) => !(c.tenantId === tenantId && c.documentId === documentId)
        );
        return 1;
      }

      return 1;
    };

    (prisma.knowledgeIndexJob.findUnique as any) = async (args: any) => {
      const where = args?.where || {};
      return indexJobs.find((job) => (where.id && job.id === where.id) || (where.documentId && job.documentId === where.documentId)) || null;
    };
    (prisma.knowledgeIndexJob.create as any) = async (args: any) => {
      const job = { id: `job-${args.data.documentId}`, ...args.data, createdAt: new Date(), updatedAt: new Date() };
      indexJobs.push(job);
      return job;
    };
    (prisma.knowledgeIndexJob.update as any) = async (args: any) => {
      const job = indexJobs.find((item) => item.id === args.where.id);
      if (job) Object.assign(job, args.data, { updatedAt: new Date() });
      return job;
    };
    (prisma.knowledgeIndexJob.updateMany as any) = async (args: any) => {
      const where = args?.where || {};
      const jobs = indexJobs.filter((job) => {
        if (where.id && job.id !== where.id) return false;
        if (where.status && job.status !== where.status) return false;
        if (where.leaseToken && job.leaseToken !== where.leaseToken) return false;
        if (where.leaseExpiresAt?.gt && (!job.leaseExpiresAt || job.leaseExpiresAt <= where.leaseExpiresAt.gt)) return false;
        return true;
      });
      for (const job of jobs) Object.assign(job, args.data, { updatedAt: new Date() });
      return { count: jobs.length };
    };

    (prisma.$transaction as any) = async (callback: any) => callback(prisma);
    (prisma.$queryRawUnsafe as any) = async (sql: string, ...params: any[]) => {
      if (!sql.includes('WITH candidate AS')) throw new Error('Unexpected raw query in mock test');
      expect(sql).toContain('FOR UPDATE SKIP LOCKED');
      const now = new Date();
      const job = indexJobs
        .filter((item) =>
          (item.status === KnowledgeIndexJobStatus.PENDING && item.availableAt <= now) ||
          (item.status === KnowledgeIndexJobStatus.RUNNING && item.leaseExpiresAt <= now)
        )
        .sort((a, b) => a.availableAt.getTime() - b.availableAt.getTime())[0];
      if (!job) return [];
      Object.assign(job, {
        status: KnowledgeIndexJobStatus.RUNNING,
        attemptCount: job.attemptCount + 1,
        leaseToken: params[0],
        leaseExpiresAt: new Date(Date.now() + Number(params[1])),
      });
      return [{ ...job }];
    };

    knowledgeService.setVectorStoreAdapter({
      persistDocumentIndex: async (input) => {
        const job = indexJobs.find((item) => item.id === input.jobId);
        if (!job || job.status !== KnowledgeIndexJobStatus.RUNNING || job.leaseToken !== input.leaseToken) {
          throw new Error('stale job claim');
        }
        mockStore.knowledgeChunks = mockStore.knowledgeChunks.filter(
          (chunk: any) => !(chunk.tenantId === input.tenantId && chunk.documentId === input.documentId)
        );
        input.chunks.forEach((chunk, index) => {
          mockStore.knowledgeChunks.push({
            id: `chunk-${input.documentId}-${index}`,
            tenantId: input.tenantId,
            documentId: input.documentId,
            chunkIndex: chunk.chunkIndex,
            content: chunk.content,
            tokenCount: chunk.tokenCount,
            charCount: chunk.charCount,
            heading: chunk.heading ?? null,
            pageNumber: chunk.pageNumber ?? null,
            metadata: {
              ...chunk.metadata,
              embeddingProvider: input.embeddingProvider,
              embeddingModel: input.embeddingModel,
              embeddingDimension: input.embeddingDimension,
            },
            embedding: chunk.embedding,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        });
        const document = mockStore.knowledgeDocuments.find((item: any) => item.id === input.documentId);
        expect(document.status).toBe(DocumentStatus.EMBEDDING);
        Object.assign(document, { status: DocumentStatus.INDEXED, stage: 'INDEXING_COMPLETE', errorMessage: null });
        Object.assign(job, { status: KnowledgeIndexJobStatus.COMPLETED, leaseToken: null, leaseExpiresAt: null });
      },
      search: async (input) => {
        const cosine = (left: number[], right: number[]) => {
          let dot = 0;
          let leftNorm = 0;
          let rightNorm = 0;
          for (let i = 0; i < left.length; i++) {
            dot += left[i] * right[i];
            leftNorm += left[i] ** 2;
            rightNorm += right[i] ** 2;
          }
          const denominator = Math.sqrt(leftNorm * rightNorm);
          return denominator ? dot / denominator : 0;
        };
        const documentById = new Map(mockStore.knowledgeDocuments.map((document: any) => [document.id, document]));
        return mockStore.knowledgeChunks
          .filter((chunk: any) => {
            const document: any = documentById.get(chunk.documentId);
            return chunk.tenantId === input.tenantId && document?.tenantId === input.tenantId &&
              document.status === DocumentStatus.INDEXED &&
              chunk.metadata?.embeddingProvider === input.embeddingProvider &&
              chunk.metadata?.embeddingModel === input.embeddingModel &&
              (!input.category || document.category === input.category) &&
              (!input.fileFormat || document.fileFormat === input.fileFormat);
          })
          .map((chunk: any) => {
            const document: any = documentById.get(chunk.documentId);
            return {
              id: chunk.id,
              documentId: chunk.documentId,
              chunkIndex: chunk.chunkIndex,
              content: chunk.content,
              heading: chunk.heading,
              pageNumber: chunk.pageNumber,
              metadata: chunk.metadata,
              tokenCount: chunk.tokenCount,
              fileName: document.fileName,
              fileFormat: document.fileFormat,
              category: document.category,
              similarity: cosine(input.queryVector, chunk.embedding || []),
            };
          })
          .filter((row: any) => input.minSimilarity === undefined || row.similarity >= input.minSimilarity)
          .sort((left: any, right: any) => right.similarity - left.similarity)
          .slice(0, input.limit);
      },
    });

    app = await buildApp();
    await app.ready();

    // Authenticate Admin A (Alpha Enterprise)
    const loginResA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'admin.alpha@converiqo.com',
        password: 'Password123!',
      },
    });
    const bodyA = loginResA.json();
    adminTokenA = bodyA.access_token || bodyA.tokens?.accessToken;

    // Authenticate Viewer A (Alpha Enterprise - Read Only)
    const loginViewerA = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'viewer.alpha@converiqo.com',
        password: 'Password123!',
      },
    });
    const bodyViewerA = loginViewerA.json();
    viewerTokenA = bodyViewerA.access_token || bodyViewerA.tokens?.accessToken;

    // Authenticate Staff B (Beta Industries)
    const loginResB = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        email: 'staff.beta@converiqo.com',
        password: 'Password123!',
      },
    });
    const bodyB = loginResB.json();
    staffTokenB = bodyB.access_token || bodyB.tokens?.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  // ============================================================================
  // 1. Source-Aware Chunking Unit Tests
  // ============================================================================
  describe('1. Source-Aware Chunking Strategies', () => {
    it('1.1 Prose chunker should preserve headings and structure in Markdown/prose', () => {
      const prose = `# Section 1: Overview
This is the enterprise overview paragraph providing background on Converiqo.

# Section 2: Architecture
The architecture is structured around Fastify, PostgreSQL with pgvector, and multi-tenant isolation.
Each tenant receives an isolated namespace for documents, embeddings, and database rows.`;

      const chunker = new ProseChunker(DocumentFormat.MARKDOWN);
      const chunks = chunker.chunk(prose, null, 'architecture.md', { maxTokensPerChunk: 100 });

      expect(chunks.length).toBeGreaterThanOrEqual(2);
      expect(chunks[0].heading).toBe('Section 1: Overview');
      expect(chunks[0].content).toContain('[Heading: Section 1: Overview]');
      expect(chunks[0].content).toContain('enterprise overview paragraph');

      expect(chunks[1].heading).toBe('Section 2: Architecture');
      expect(chunks[1].content).toContain('[Heading: Section 2: Architecture]');
      expect(chunks[1].content).toContain('pgvector');
    });

    it('1.2 CSV chunker must preserve headers on every chunk and maintain complete rows', () => {
      const headers = 'SKU,Product Name,Category,Price,Stock';
      const rows = [
        'SKU-001,Enterprise Cloud Server,Infrastructure,12000,50',
        'SKU-002,Business Analytics Suite,Software,8500,100',
        'SKU-003,Voice AI Agent Gateway,AI Services,15000,30',
        'SKU-004,Database Backup Storage,Storage,4500,200',
        'SKU-005,Dedicated Support Plan,Support,3000,150',
      ];
      const csvText = `${headers}\n${rows.join('\n')}`;

      const chunker = new CsvChunker();
      // Use low maxTokens to force multiple chunks
      const chunks = chunker.chunk(csvText, null, 'inventory.csv', { maxTokensPerChunk: 35 });

      expect(chunks.length).toBeGreaterThanOrEqual(2);
      for (const chunk of chunks) {
        // Every chunk must contain the exact header line
        expect(chunk.content.startsWith(headers)).toBe(true);
        expect(chunk.metadata.strategy).toBe('TABLE');
        expect(chunk.metadata.headers).toEqual(['SKU', 'Product Name', 'Category', 'Price', 'Stock']);
        expect(chunk.metadata.startRow).toBeGreaterThanOrEqual(1);
        expect(chunk.metadata.endRow).toBeGreaterThanOrEqual(chunk.metadata.startRow);
        // Ensure no row is split half-way
        const lines = chunk.content.split('\n');
        expect(lines.length).toBeGreaterThanOrEqual(2);
        for (const line of lines) {
          expect(line.split(',').length).toBe(5);
        }
      }
    });

    it('1.2a CSV extraction provenance keeps quoted commas/newlines with the complete header-bound row', async () => {
      const rawCsv = 'Name,Notes,Price\r\nWidget,"line one, with comma\nand line two",1200\r\nOther,"  preserve spaces  ",5';
      const extracted = await new CsvExtractor().extract(Buffer.from(rawCsv), 'quoted.csv');
      const chunks = generateChunks(DocumentFormat.CSV, extracted.text, {
        sections: extracted.sections,
        metadata: extracted.metadata,
      }, 'quoted.csv', { maxTokensPerChunk: 32 });

      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks.every((chunk) => chunk.content.startsWith('Name,Notes,Price'))).toBe(true);
      expect(chunks.map((chunk) => chunk.content).join('\n')).toContain('"line one, with comma\nand line two"');
      expect(chunks.map((chunk) => chunk.content).join('\n')).toContain('  preserve spaces  ');
      expect(chunks.every((chunk) => chunk.metadata.headers?.length === 3)).toBe(true);
      expect(chunks.every((chunk) => chunk.metadata.sourceFileName === 'quoted.csv')).toBe(true);
    });

    it('1.2b Prose chunker consumes extracted content/page fields and respects deterministic boundaries', () => {
      const sectionBody = `${'A source-aware paragraph with enough words to cross the configured chunk boundary. '.repeat(12)}`;
      const extractedMetadata = {
        sections: [{ heading: 'Extracted Heading', content: sectionBody, pageNumber: 7 }],
      };
      const options = { maxTokensPerChunk: 64, chunkOverlap: 8, minChunkSize: 1 };
      const first = generateChunks(DocumentFormat.PDF, sectionBody, extractedMetadata, 'manual.pdf', options);
      const second = generateChunks(DocumentFormat.PDF, sectionBody, extractedMetadata, 'manual.pdf', options);

      expect(first.length).toBeGreaterThan(1);
      expect(first).toEqual(second);
      for (const chunk of first) {
        expect(chunk.heading).toBe('Extracted Heading');
        expect(chunk.pageNumber).toBe(7);
        expect(chunk.content).toContain('[Heading: Extracted Heading]');
        expect(chunk.content.length).toBeLessThanOrEqual(64 * 4);
        expect(chunk.metadata.sourceFileName).toBe('manual.pdf');
      }
    });

    it('1.3 Chunking must be deterministic across repeated runs', () => {
      const sampleText = `# Return Policy
Goods may be returned within 30 days of invoice generation.
Refunds are issued directly to the customer credit wallet balance.`;

      const run1 = generateChunks(DocumentFormat.MARKDOWN, sampleText, null, 'policy.md');
      const run2 = generateChunks(DocumentFormat.MARKDOWN, sampleText, null, 'policy.md');

      expect(run1.length).toBe(run2.length);
      expect(run1[0].content).toBe(run2[0].content);
      expect(run1[0].tokenCount).toBe(run2[0].tokenCount);
      expect(run1[0].charCount).toBe(run2[0].charCount);
    });
  });

  // ============================================================================
  // 2. Embedding Adapter Unit Tests
  // ============================================================================
  describe('2. Provider-Agnostic Embedding Adapter', () => {
    it('2.1 Mock embedding adapter should produce 768-dimensional unit-normalized vectors', async () => {
      const adapter = new MockEmbeddingAdapter(768);
      expect(adapter.getDimension()).toBe(768);
      expect(adapter.getProviderName()).toBe('mock');

      const vec = await adapter.generateEmbedding('Converiqo Enterprise AI Voice Bot');
      expect(vec.length).toBe(768);

      // Verify unit norm: ||v|| = 1.0 (within precision tolerance)
      let sumSq = 0;
      for (const val of vec) sumSq += val * val;
      const norm = Math.sqrt(sumSq);
      expect(norm).toBeCloseTo(1.0, 3);
    });

    it('2.2 Mock embedding adapter should be strictly deterministic for identical text', async () => {
      const adapter = new MockEmbeddingAdapter(768);
      const text = 'Multi-tenant database schema with pgvector HNSW indexing';

      const vec1 = await adapter.generateEmbedding(text);
      const vec2 = await adapter.generateEmbedding(text);

      expect(vec1).toEqual(vec2);
    });

    it('2.3 Mock embedding adapter should produce distinct vectors for distinct text', async () => {
      const adapter = new MockEmbeddingAdapter(768);
      const vec1 = await adapter.generateEmbedding('Payment gateway refund terms');
      const vec2 = await adapter.generateEmbedding('Inventory warehouse stock replenishment');

      expect(vec1).not.toEqual(vec2);
    });

    it('2.4 Batch embedding generation should maintain 1-to-1 order matching', async () => {
      const adapter = new MockEmbeddingAdapter(768);
      const inputs = ['Chunk one', 'Chunk two', 'Chunk three'];

      const batch = await adapter.generateBatchEmbeddings(inputs);
      expect(batch.length).toBe(3);

      const single1 = await adapter.generateEmbedding(inputs[0]);
      expect(batch[0]).toEqual(single1);
    });
  });

  // ============================================================================
  // 3. Document Indexing Lifecycle & Retry Flow
  // ============================================================================
  describe('3. Document Indexing Lifecycle (EXTRACTED -> CHUNKING -> EMBEDDING -> INDEXED)', () => {
    let testDocId: string;

    beforeAll(async () => {
      // Seed an EXTRACTED document in Tenant A
      const doc = await prisma.knowledgeDocument.create({
        data: {
          id: `doc-test-index-${Date.now()}`,
          tenantId: TENANT_A,
          fileName: 'cloud_sla_terms.md',
          fileFormat: DocumentFormat.MARKDOWN,
          fileSizeBytes: 1024,
          checksumSha256: 'a1b2c3d4e5f60000111122223333444455556666777788889999aaaabbbbcccc',
          storageKey: 'tenants/tenant-a/cloud_sla_terms.md',
          status: DocumentStatus.EXTRACTED,
          stage: 'EXTRACTION_COMPLETE',
          extractedText: `# SLA & Availability
Converiqo guarantees 99.95% system uptime for Enterprise tier clients.
Uptime is monitored continuously via automated heartbeat health probes.

# Escalation Tiers
Critical Priority: 15-minute response SLA.
High Priority: 1-hour response SLA.
Normal Priority: 4-hour response SLA.`,
          extractedMetadata: {
            sections: [
              { heading: 'SLA & Availability', text: 'Converiqo guarantees 99.95% system uptime.' },
              { heading: 'Escalation Tiers', text: 'Critical Priority: 15-minute response SLA.' },
            ],
          },
          wordCount: 45,
          pageCount: 1,
          category: 'SLA Terms',
        },
      });
      testDocId = doc.id;
    });

    it('3.1 Should successfully chunk, embed, and transition document to INDEXED', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/knowledge/${testDocId}/index`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
      });

      expect(res.statusCode).toBe(202);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.data.status).toBe(DocumentStatus.CHUNKING);
      expect(body.data.stage).toBe('QUEUED_FOR_INDEXING');
      const duplicateRequest = await app.inject({
        method: 'POST',
        url: `/api/v1/knowledge/${testDocId}/index`,
        headers: { authorization: `Bearer ${adminTokenA}` },
      });
      expect(duplicateRequest.statusCode).toBe(202);
      expect(indexJobs.filter((job) => job.documentId === testDocId)).toHaveLength(1);
      await knowledgeService.processNextIndexJob();
      const indexed = await prisma.knowledgeDocument.findUnique({ where: { id: testDocId } });
      expect(indexed?.status).toBe(DocumentStatus.INDEXED);
      expect(indexed?.stage).toBe('INDEXING_COMPLETE');

      // Verify chunks were persisted
      const chunks = await prisma.knowledgeChunk.findMany({
        where: { tenantId: TENANT_A, documentId: testDocId },
      });
      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks[0].tenantId).toBe(TENANT_A);
      expect(chunks[0].documentId).toBe(testDocId);
    });

    it('3.2 Re-indexing should be idempotent and purge stale chunks without duplication', async () => {
      const initialChunks = await prisma.knowledgeChunk.findMany({
        where: { tenantId: TENANT_A, documentId: testDocId },
      });

      // Re-trigger indexing on already indexed document
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/knowledge/${testDocId}/index`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
      });

      expect(res.statusCode).toBe(202);
      await knowledgeService.processNextIndexJob();
      const afterChunks = await prisma.knowledgeChunk.findMany({
        where: { tenantId: TENANT_A, documentId: testDocId },
      });
      expect(afterChunks.map((chunk: any) => [chunk.id, chunk.content])).toEqual(
        initialChunks.map((chunk: any) => [chunk.id, chunk.content])
      );
    });

    it('3.3 Indexing attempt on non-extracted/empty document should fail cleanly', async () => {
      // Create empty document in UPLOADING status
      const emptyDoc = await prisma.knowledgeDocument.create({
        data: {
          id: `doc-empty-${Date.now()}`,
          tenantId: TENANT_A,
          fileName: 'empty_doc.txt',
          fileFormat: DocumentFormat.TXT,
          fileSizeBytes: 0,
          checksumSha256: 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
          storageKey: 'tenants/tenant-a/empty.txt',
          status: DocumentStatus.UPLOADING,
          stage: 'QUEUED',
          extractedText: null,
          wordCount: 0,
          pageCount: 0,
        },
      });

      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/knowledge/${emptyDoc.id}/index`,
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.payload);
      const errMsg = body.error?.message || body.msg || body.message;
      expect(errMsg).toContain('still being extracted');
    });

    it('3.4 Embedding failure is retried durably and only reaches FAILED after the retry limit', async () => {
      const failDoc = await prisma.knowledgeDocument.create({
        data: {
          id: `doc-fail-embed-${Date.now()}`,
          tenantId: TENANT_A,
          fileName: 'corrupt_doc.txt',
          fileFormat: DocumentFormat.TXT,
          fileSizeBytes: 500,
          checksumSha256: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
          storageKey: 'tenants/tenant-a/corrupt.txt',
          status: DocumentStatus.EXTRACTED,
          stage: 'EXTRACTION_COMPLETE',
          extractedText: 'Some valid text that will encounter an intentional embedding failure simulation.',
          wordCount: 12,
          pageCount: 1,
        },
      });

      // Establish a previously valid index; a failed rebuild must hide it rather
      // than leave the document falsely marked INDEXED or searchable.
      await knowledgeService.indexDocument(TENANT_A, failDoc.id);
      await knowledgeService.processNextIndexJob();
      expect((await prisma.knowledgeDocument.findUnique({ where: { id: failDoc.id } }))?.status)
        .toBe(DocumentStatus.INDEXED);
      const previousChunks = await prisma.knowledgeChunk.findMany({ where: { tenantId: TENANT_A, documentId: failDoc.id } });

      // Inject a failing embedding adapter temporarily
      const failingAdapter = {
        getDimension: () => 768,
        getProviderName: () => 'mock-failing',
        getModelName: () => 'mock-failing-v1',
        generateEmbedding: async () => {
          throw new Error('Simulated upstream embedding provider rate limit quota exceeded');
        },
        generateBatchEmbeddings: async () => {
          expect((await prisma.knowledgeDocument.findUnique({ where: { id: failDoc.id } }))?.status)
            .toBe(DocumentStatus.EMBEDDING);
          throw new Error('Simulated upstream embedding provider rate limit quota exceeded');
        },
      };

      knowledgeService.setEmbeddingAdapter(failingAdapter);

      try {
        const res = await app.inject({
          method: 'POST',
          url: `/api/v1/knowledge/${failDoc.id}/index`,
          headers: {
            authorization: `Bearer ${adminTokenA}`,
          },
        });

        expect(res.statusCode).toBe(202);
        expect(JSON.parse(res.payload).data.status).toBe(DocumentStatus.CHUNKING);

        for (let attempt = 0; attempt < 5; attempt++) {
          const job = indexJobs.find((item) => item.documentId === failDoc.id);
          job.availableAt = new Date(0);
          await knowledgeService.processNextIndexJob();
          if (attempt < 4) {
            const retrying = await prisma.knowledgeDocument.findUnique({ where: { id: failDoc.id } });
            expect(retrying?.status).toBe(DocumentStatus.CHUNKING);
          }
        }

        const updated = await prisma.knowledgeDocument.findUnique({ where: { id: failDoc.id } });
        expect(updated?.status).toBe(DocumentStatus.FAILED);
        expect(updated?.stage).toBe('INDEXING_FAILED');
        expect(updated?.errorMessage).toContain('Indexing attempt failed');
        expect((await prisma.knowledgeChunk.findMany({ where: { tenantId: TENANT_A, documentId: failDoc.id } })).length)
          .toBe(previousChunks.length);
      } finally {
        // Restore healthy mock adapter
        knowledgeService.setEmbeddingAdapter(new MockEmbeddingAdapter(768));
      }

      const hiddenFromSearch = await knowledgeService.searchKnowledge(TENANT_A, {
        query: 'Some valid text that will encounter an intentional embedding failure simulation.',
        limit: 20,
      });
      expect(hiddenFromSearch.results.some((result) => result.documentId === failDoc.id)).toBe(false);

      await knowledgeService.indexDocument(TENANT_A, failDoc.id);
      await knowledgeService.processNextIndexJob();
      expect((await prisma.knowledgeDocument.findUnique({ where: { id: failDoc.id } }))?.status)
        .toBe(DocumentStatus.INDEXED);
    });
  });

  // ============================================================================
  // 4. Tenant-Scoped Semantic Search & RBAC
  // ============================================================================
  describe('4. Tenant-Authorized Semantic Vector Search', () => {
    beforeAll(async () => {
      // Seed Tenant A document & chunks
      const docA = await prisma.knowledgeDocument.create({
        data: {
          id: 'doc-tenant-a-product',
          tenantId: TENANT_A,
          fileName: 'alpha_product_guide.txt',
          fileFormat: DocumentFormat.TXT,
          fileSizeBytes: 500,
          checksumSha256: '1111111111111111111111111111111111111111111111111111111111111111',
          storageKey: 'tenants/tenant-a/alpha.txt',
          status: DocumentStatus.INDEXED,
          stage: 'INDEXING_COMPLETE',
          extractedText: 'Alpha Enterprise AI features include automated lead qualification and quotation generation.',
          wordCount: 14,
          pageCount: 1,
          category: 'Products',
        },
      });

      await knowledgeService.indexDocument(TENANT_A, docA.id);
      await knowledgeService.processNextIndexJob();

      // Seed Tenant B document & chunks
      const docB = await prisma.knowledgeDocument.create({
        data: {
          id: 'doc-tenant-b-confidential',
          tenantId: TENANT_B,
          fileName: 'beta_secret_pricing.txt',
          fileFormat: DocumentFormat.TXT,
          fileSizeBytes: 600,
          checksumSha256: '2222222222222222222222222222222222222222222222222222222222222222',
          storageKey: 'tenants/tenant-b/beta.txt',
          status: DocumentStatus.INDEXED,
          stage: 'INDEXING_COMPLETE',
          extractedText: 'Beta Confidential Strategy: Competitor acquisition plan and secret price discount margins.',
          wordCount: 13,
          pageCount: 1,
          category: 'Strategy',
        },
      });

      await knowledgeService.indexDocument(TENANT_B, docB.id);
      await knowledgeService.processNextIndexJob();
    });

    it('4.1 Search should return tenant-scoped results with provenance and similarity ranking', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/search',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
        payload: {
          query: 'automated lead qualification and quotation',
          limit: 5,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.success).toBe(true);
      expect(body.data.query).toBe('automated lead qualification and quotation');
      expect(body.data.results.length).toBeGreaterThan(0);

      const topResult = body.data.results[0];
      expect(topResult.fileName).toBe('alpha_product_guide.txt');
      expect(topResult.category).toBe('Products');
      expect(topResult.similarity).toBeGreaterThan(0);
      expect(topResult.content).toContain('automated lead qualification');
      expect(body.data.results.map((result: any) => result.similarity)).toEqual(
        [...body.data.results.map((result: any) => result.similarity)].sort((left: number, right: number) => right - left)
      );
    });

    it('4.2 Strict Tenant Isolation: Tenant A search must NEVER return Tenant B chunks', async () => {
      // Query specifically asking for Tenant B content while authenticated as Tenant A
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/search',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
        payload: {
          query: 'Competitor acquisition plan and secret price discount margins',
          limit: 10,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);

      // Verify none of the results belong to Tenant B
      for (const result of body.data.results) {
        expect(result.documentId).not.toBe('doc-tenant-b-confidential');
        expect(result.fileName).not.toBe('beta_secret_pricing.txt');
      }
    });

    it('4.3 Attacker attempting to pass tenantId in payload must be ignored (server-derived context)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/search',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
        payload: {
          tenantId: TENANT_B, // Malicious spoof attempt
          query: 'Beta Confidential Strategy',
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      // Results must still only be from Tenant A
      for (const result of body.data.results) {
        expect(result.documentId).not.toBe('doc-tenant-b-confidential');
      }
    });

    it('4.4 Search without authorization header should be rejected (401 Unauthorized)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/search',
        payload: {
          query: 'test query',
        },
      });

      expect(res.statusCode).toBe(401);
    });

    it('4.5 Read-only viewer with knowledge:read should be permitted to search', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/knowledge/search',
        headers: {
          authorization: `Bearer ${viewerTokenA}`,
        },
        payload: {
          query: 'lead qualification',
        },
      });

      expect(res.statusCode).toBe(200);
    });
  });

  // ============================================================================
  // 5. Chunk Inspection API
  // ============================================================================
  describe('5. Chunk Inspection API', () => {
    it('5.1 Should retrieve paginated chunks for an indexed document in tenant', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/doc-tenant-a-product/chunks?page=1&pageSize=10',
        headers: {
          authorization: `Bearer ${adminTokenA}`,
        },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.data.length).toBeGreaterThan(0);
      expect(body.pagination.page).toBe(1);
      expect(body.data[0].chunkIndex).toBe(0);
      expect(body.data[0].content).toBeDefined();
    });

    it('5.2 Tenant cross-boundary check: Tenant B staff cannot inspect Tenant A chunks', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/knowledge/doc-tenant-a-product/chunks',
        headers: {
          authorization: `Bearer ${staffTokenB}`,
        },
      });

      expect(res.statusCode).toBe(404);
    });
  });

  // ============================================================================
  // 6. Labeled Evaluation Benchmark Set
  // ============================================================================
  describe('6. Labeled Retrieval Evaluation Benchmark', () => {
    const labeledBenchmarkCorpus = [
      {
        id: 'bench-policy-doc',
        title: 'Company Expense & Refund Policy',
        format: DocumentFormat.TXT,
        category: 'Finance Policies',
        content: `# Travel Expense & Reimbursement
Employees may claim travel expenses up to ₹5,000 per day for domestic transit.
Receipts must be submitted within 7 business days via the finance portal.
Meals during travel are reimbursed on actuals up to ₹1,500 daily.`,
        queries: [
          'What is the daily travel expense limit for employees?',
          'Within how many business days must expense receipts be submitted?',
        ],
      },
      {
        id: 'bench-pricing-csv',
        title: 'Cloud Enterprise Pricing Tiers',
        format: DocumentFormat.CSV,
        category: 'Pricing',
        content: `Tier,Monthly INR,Storage GB,Dedicated Support,Max Users
Starter,2999,50,Email Only,5
Professional,7999,250,Priority 24/7,25
Enterprise,19999,1000,Dedicated Account Manager,Unlimited`,
        queries: [
          'How much does the Professional tier cost per month?',
          'Which tier provides a dedicated account manager?',
        ],
      },
      {
        id: 'bench-security-md',
        title: 'Security & Access Control Specifications',
        format: DocumentFormat.MARKDOWN,
        category: 'Security',
        content: `# Cryptographic Token Specifications
Converiqo uses 384-bit cryptographically secure keys for JWT generation.
Refresh tokens are rotated on every invocation with automated reuse detection.
Database connections enforce SSL and channel binding requirements.`,
        queries: [
          'What key length is used for JWT token generation?',
          'What happens when refresh token reuse is detected?',
        ],
      },
    ];

    beforeAll(async () => {
      for (const item of labeledBenchmarkCorpus) {
        await prisma.knowledgeDocument.create({
          data: {
            id: item.id,
            tenantId: TENANT_A,
            fileName: `${item.id}.${item.format.toLowerCase()}`,
            fileFormat: item.format,
            fileSizeBytes: item.content.length,
            checksumSha256: `hash-${item.id}-${Date.now()}`,
            storageKey: `tenants/tenant-a/${item.id}`,
            status: DocumentStatus.INDEXED,
            stage: 'INDEXING_COMPLETE',
            extractedText: item.content,
            wordCount: item.content.split(/\s+/).length,
            pageCount: 1,
            category: item.category,
          },
        });

      await knowledgeService.indexDocument(TENANT_A, item.id);
      await knowledgeService.processNextIndexJob();
      }
    });

    it('6.1 Reports measured Top-3 retrieval on the labeled mock corpus without asserting quality', async () => {
      let totalQueries = 0;
      let top3Hits = 0;

      for (const item of labeledBenchmarkCorpus) {
        for (const query of item.queries) {
          totalQueries++;
          const searchRes = await knowledgeService.searchKnowledge(TENANT_A, {
            query,
            limit: 3,
          });

          // Check if the expected document is in Top 3
          const match = searchRes.results.some((r) => r.documentId === item.id);
          if (match) {
            top3Hits++;
          }
        }
      }

      const recallScore = top3Hits / totalQueries;
      console.info(`Mock-only labeled retrieval evaluation: Top-3 ${top3Hits}/${totalQueries} (${(recallScore * 100).toFixed(1)}%); not provider-quality evidence.`);
      expect(totalQueries).toBe(labeledBenchmarkCorpus.reduce((total, item) => total + item.queries.length, 0));
      expect(recallScore).toBeGreaterThanOrEqual(0);
      expect(recallScore).toBeLessThanOrEqual(1);
    });
  });
});
