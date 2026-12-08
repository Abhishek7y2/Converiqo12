import { FastifyRequest, FastifyReply } from 'fastify';
import { knowledgeService } from './knowledge.service';
import {
  ListDocumentsQuerySchema,
  DocumentIdParamSchema,
  SearchKnowledgeSchema,
  ListChunksQuerySchema,
  ChunkOptionsSchema,
  CrawlUrlSchema,
  SourceIdParamSchema,
} from './knowledge.schema';
import { crawlerService } from './crawler';
import { ValidationError } from '../../utils/errors';

export class KnowledgeController {
  public async uploadDocument(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const userId = req.user!.userId;

    let fileName = '';
    let buffer: Buffer;
    let category: string | undefined;
    let tags: string[] | undefined;

    if (req.isMultipart()) {
      const data = await req.file();
      if (!data) {
        throw new ValidationError('No file was uploaded in multipart request');
      }

      fileName = data.filename;
      buffer = await data.toBuffer();

      // Extract form fields if present
      if (data.fields) {
        const catField = (data.fields as any).category;
        if (catField) {
          category = typeof catField.value === 'string' ? catField.value : String(catField);
        }
        const tagsField = (data.fields as any).tags;
        if (tagsField) {
          const rawTags = typeof tagsField.value === 'string' ? tagsField.value : String(tagsField);
          try {
            tags = JSON.parse(rawTags);
          } catch {
            tags = rawTags.split(',').map((t: string) => t.trim()).filter(Boolean);
          }
        }
      }
    } else {
      // JSON body fallback (useful for automated testing and server-to-server calls)
      const body = req.body as any;
      if (!body || !body.fileName || (body.content === undefined && body.contentBase64 === undefined)) {
        throw new ValidationError(
          'Invalid upload request: must be multipart/form-data with file, or JSON with fileName and content/contentBase64'
        );
      }

      fileName = body.fileName;
      if (body.contentBase64) {
        buffer = Buffer.from(body.contentBase64, 'base64');
      } else if (typeof body.content === 'string') {
        buffer = Buffer.from(body.content, 'utf-8');
      } else {
        throw new ValidationError('Invalid file content format');
      }

      category = body.category;
      tags = body.tags;
    }

    const document = await knowledgeService.uploadDocument({
      tenantId,
      userId,
      fileName,
      buffer,
      category,
      tags,
    });

    return reply.status(201).send({
      success: true,
      message: `Document "${document.fileName}" uploaded and processed`,
      data: document,
    });
  }

  public async listDocuments(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = ListDocumentsQuerySchema.parse(req.query);

    const result = await knowledgeService.listDocuments(tenantId, query);
    return reply.status(200).send(result);
  }

  public async getDocumentById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { documentId } = DocumentIdParamSchema.parse(req.params);

    const document = await knowledgeService.getDocumentById(tenantId, documentId);
    return reply.status(200).send({
      success: true,
      data: document,
    });
  }

  public async deleteDocument(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { documentId } = DocumentIdParamSchema.parse(req.params);

    const result = await knowledgeService.deleteDocument(tenantId, documentId);
    return reply.status(200).send(result);
  }

  public async retryDocument(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { documentId } = DocumentIdParamSchema.parse(req.params);

    const updatedDocument = await knowledgeService.retryDocument(tenantId, documentId);
    return reply.status(200).send({
      success: true,
      message: `Extraction retry completed with status ${updatedDocument.status}`,
      data: updatedDocument,
    });
  }

  public async indexDocument(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { documentId } = DocumentIdParamSchema.parse(req.params);
    const chunkOptions = ChunkOptionsSchema.parse(req.body ?? {});

    const queuedDocument = await knowledgeService.indexDocument(tenantId, documentId, chunkOptions);
    return reply.status(202).send({
      success: true,
      message: `Indexing queued for "${queuedDocument.fileName}"`,
      data: queuedDocument,
    });
  }

  public async searchKnowledge(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = SearchKnowledgeSchema.parse(req.body);

    const result = await knowledgeService.searchKnowledge(tenantId, query);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  public async listChunks(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { documentId } = DocumentIdParamSchema.parse(req.params);
    const query = ListChunksQuerySchema.parse(req.query);

    const result = await knowledgeService.listChunks(tenantId, documentId, query);
    return reply.status(200).send(result);
  }

  // =========================================================================
  // TSK-AI-09: WEB CRAWLER & SITEMAP RE-INDEXING ENDPOINTS
  // =========================================================================

  public async crawlUrl(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const userId = req.user!.userId;
    const input = CrawlUrlSchema.parse(req.body);

    const result = await crawlerService.createWebSource(tenantId, userId, input);
    return reply.status(202).send({
      success: true,
      message: 'Website crawl job enqueued successfully.',
      data: result,
    });
  }

  public async listWebSources(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const result = await crawlerService.listWebSources(tenantId);
    return reply.status(200).send({
      success: true,
      data: result.data,
    });
  }

  public async getWebSource(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = SourceIdParamSchema.parse(req.params);

    const result = await crawlerService.getWebSource(tenantId, id);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  public async reindexWebSource(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = SourceIdParamSchema.parse(req.params);

    const job = await crawlerService.reindexWebSource(tenantId, id);
    return reply.status(202).send({
      success: true,
      message: 'Re-crawl job enqueued successfully.',
      data: { job },
    });
  }

  public async deleteWebSource(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = SourceIdParamSchema.parse(req.params);

    await crawlerService.deleteWebSource(tenantId, id);
    return reply.status(200).send({
      success: true,
      message: 'Web source and associated pages removed successfully.',
    });
  }
}

export const knowledgeController = new KnowledgeController();
