import { FastifyInstance } from 'fastify';
import { knowledgeController } from './knowledge.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function knowledgeRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. Upload Document
  app.post(
    '/',
    { preHandler: [requirePermission('knowledge:write')] },
    knowledgeController.uploadDocument.bind(knowledgeController)
  );
  app.post(
    '/upload',
    { preHandler: [requirePermission('knowledge:write')] },
    knowledgeController.uploadDocument.bind(knowledgeController)
  );

  // 2. List Documents
  app.get(
    '/',
    { preHandler: [requirePermission('knowledge:read')] },
    knowledgeController.listDocuments.bind(knowledgeController)
  );

  // 3. Get Document Detail & Status
  app.get(
    '/:documentId',
    { preHandler: [requirePermission('knowledge:read')] },
    knowledgeController.getDocumentById.bind(knowledgeController)
  );

  // 4. Delete Document
  app.delete(
    '/:documentId',
    { preHandler: [requirePermission('knowledge:delete')] },
    knowledgeController.deleteDocument.bind(knowledgeController)
  );

  // 5. Retry Failed Document Extraction
  app.post(
    '/:documentId/retry',
    { preHandler: [requirePermission('knowledge:write')] },
    knowledgeController.retryDocument.bind(knowledgeController)
  );

  // 6. Trigger Chunking & Vector Indexing (TSK-AI-08)
  app.post(
    '/:documentId/index',
    { preHandler: [requirePermission('knowledge:write')] },
    knowledgeController.indexDocument.bind(knowledgeController)
  );

  // 7. Semantic RAG Search (TSK-AI-08)
  app.post(
    '/search',
    { preHandler: [requirePermission('knowledge:read')] },
    knowledgeController.searchKnowledge.bind(knowledgeController)
  );

  // 8. Inspect Document Chunks (TSK-AI-08)
  app.get(
    '/:documentId/chunks',
    { preHandler: [requirePermission('knowledge:read')] },
    knowledgeController.listChunks.bind(knowledgeController)
  );

  // =========================================================================
  // TSK-AI-09: WEB CRAWLER & SITEMAP RE-INDEXING ROUTES
  // =========================================================================

  // 9. Enqueue Website/Sitemap Crawl Job
  app.post(
    '/crawl-url',
    { preHandler: [requirePermission('knowledge:write')] },
    knowledgeController.crawlUrl.bind(knowledgeController)
  );

  // 10. List Web Sources
  app.get(
    '/sources',
    { preHandler: [requirePermission('knowledge:read')] },
    knowledgeController.listWebSources.bind(knowledgeController)
  );

  // 11. Get Web Source Detail & Pages
  app.get(
    '/sources/:id',
    { preHandler: [requirePermission('knowledge:read')] },
    knowledgeController.getWebSource.bind(knowledgeController)
  );

  // 12. Trigger Re-indexing of Web Source
  app.post(
    '/sources/:id/reindex',
    { preHandler: [requirePermission('knowledge:write')] },
    knowledgeController.reindexWebSource.bind(knowledgeController)
  );

  // 13. Delete Web Source
  app.delete(
    '/sources/:id',
    { preHandler: [requirePermission('knowledge:delete')] },
    knowledgeController.deleteWebSource.bind(knowledgeController)
  );
}
