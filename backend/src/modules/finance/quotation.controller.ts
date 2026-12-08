import { FastifyRequest, FastifyReply } from 'fastify';
import { financeService } from './finance.service';
import {
  CreateQuotationSchema,
  UpdateQuotationStatusSchema,
  QueryQuotationsSchema,
} from './finance.schema';

export class QuotationController {
  async listQuotations(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryQuotationsSchema.parse(req.query);
    const result = await financeService.getQuotations(tenantId, query);
    return reply.status(200).send({ success: true, ...result });
  }

  async getQuotationById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { quotationId } = req.params as { quotationId: string };
    const result = await financeService.getQuotationById(tenantId, quotationId);
    return reply.status(200).send({ success: true, data: result });
  }

  async createQuotation(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateQuotationSchema.parse(req.body);
    const result = await financeService.createQuotation(tenantId, input);
    return reply.status(201).send({ success: true, data: result });
  }

  async updateQuotationStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { quotationId } = req.params as { quotationId: string };
    const input = UpdateQuotationStatusSchema.parse(req.body);
    const result = await financeService.updateQuotationStatus(tenantId, quotationId, input.status);
    return reply.status(200).send({ success: true, data: result });
  }

  async convertToInvoice(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { quotationId } = req.params as { quotationId: string };
    const result = await financeService.convertQuotationToInvoice(tenantId, quotationId);
    return reply.status(201).send({ success: true, data: result });
  }
}

export const quotationController = new QuotationController();
