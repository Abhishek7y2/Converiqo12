import { FaqStatus } from '@prisma/client';
import { FastifyReply, FastifyRequest } from 'fastify';
import { faqService } from './faq.service';
import { faqMetrics } from './faq.metrics';
import { faqExtractor } from './faq.extractor';

function getTenantId(request: FastifyRequest): string {
  const tenantId =
    request.tenant?.id ?? (request as any).tenantId ?? (request as any).user?.tenantId;
  if (!tenantId) {
    throw new Error('Tenant context missing from request.');
  }
  return tenantId;
}

export class FaqController {
  public async list(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const query = (request.query || {}) as Record<string, string | undefined>;
    const faqs = await faqService.listFaqs(tenantId, {
      status: query.status as FaqStatus | undefined,
      category: query.category,
      language: query.language,
      agentId: query.agentId,
      documentId: query.documentId,
      search: query.search,
    });
    return reply.send({ success: true, data: faqs });
  }

  public async create(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const userId = (request as any).user?.userId || (request as any).user?.id;
    const body = request.body as any;

    if (!body?.question?.trim() || !body?.answer?.trim()) {
      return reply.status(400).send({
        success: false,
        message: 'Both question and answer are required.',
      });
    }

    const faq = await faqService.createFaq({
      tenantId,
      agentId: body.agentId ?? null,
      documentId: body.documentId ?? null,
      question: body.question,
      answer: body.answer,
      category: body.category,
      language: body.language,
      confidenceThreshold: body.confidenceThreshold,
      variants: Array.isArray(body.variants) ? body.variants : [],
      status: body.status ?? FaqStatus.PUBLISHED,
      createdById: userId ?? null,
    });

    return reply.status(201).send({ success: true, data: faq });
  }

  public async update(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const { id } = request.params as { id: string };
    const body = request.body as any;

    const updated = await faqService.updateFaq(tenantId, id, {
      question: body.question,
      answer: body.answer,
      category: body.category,
      language: body.language,
      confidenceThreshold: body.confidenceThreshold,
      agentId: body.agentId,
      status: body.status,
      variants: Array.isArray(body.variants) ? body.variants : undefined,
    });

    if (!updated) {
      return reply.status(404).send({ success: false, message: 'FAQ not found.' });
    }
    return reply.send({ success: true, data: updated });
  }

  public async approve(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const userId = (request as any).user?.userId || (request as any).user?.id;
    const { id } = request.params as { id: string };

    const approved = await faqService.approveFaq(tenantId, id, userId ?? null);
    if (!approved) {
      return reply.status(404).send({ success: false, message: 'FAQ not found.' });
    }
    return reply.send({ success: true, data: approved });
  }

  public async remove(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const { id } = request.params as { id: string };

    const deleted = await faqService.deleteFaq(tenantId, id);
    if (!deleted) {
      return reply.status(404).send({ success: false, message: 'FAQ not found.' });
    }
    return reply.send({ success: true, message: 'FAQ deleted.' });
  }

  public async bulkImport(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const userId = (request as any).user?.userId || (request as any).user?.id;
    const body = request.body as any;

    if (!Array.isArray(body?.items)) {
      return reply.status(400).send({
        success: false,
        message: 'Expected { items: [...] } array for bulk import.',
      });
    }

    const result = await faqService.bulkImportFaqs(tenantId, body.items, userId ?? null);
    return reply.status(201).send({ success: true, data: result });
  }

  public async testMatch(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const body = request.body as { query?: string; agentId?: string };
    if (!body?.query?.trim()) {
      return reply.status(400).send({ success: false, message: 'query is required.' });
    }

    const match = await faqService.matchFaq(tenantId, body.query, body.agentId ?? null);
    return reply.send({ success: true, data: match });
  }

  public async metrics(request: FastifyRequest, reply: FastifyReply) {
    const accept = request.headers.accept || '';
    if (accept.includes('text/plain')) {
      return reply.type('text/plain; version=0.0.4').send(faqMetrics.toPrometheusText());
    }
    return reply.send({ success: true, data: faqMetrics.getSnapshot() });
  }

  public async evidence(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const { id } = request.params as { id: string };
    const data = await faqService.getFaqEvidence(tenantId, id);
    if (!data) {
      return reply.status(404).send({ success: false, message: 'FAQ not found.' });
    }
    return reply.send({ success: true, data });
  }

  public async extractFromDocument(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = getTenantId(request);
    const { documentId } = request.params as { documentId: string };
    const result = await faqExtractor.extractFromDocument(tenantId, documentId);
    if (result.error) {
      return reply.status(422).send({ success: false, message: result.error, data: result });
    }
    return reply.send({ success: true, data: result });
  }
}

export const faqController = new FaqController();
