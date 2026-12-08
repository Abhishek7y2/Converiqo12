import { FastifyRequest, FastifyReply } from 'fastify';
import { financeService } from './finance.service';
import {
  CreateInvoiceSchema,
  UpdateInvoiceStatusSchema,
  QueryInvoicesSchema,
} from './finance.schema';

export class InvoiceController {
  async listInvoices(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryInvoicesSchema.parse(req.query);
    const result = await financeService.getInvoices(tenantId, query);
    return reply.status(200).send({ success: true, ...result });
  }

  async getInvoiceById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { invoiceId } = req.params as { invoiceId: string };
    const result = await financeService.getInvoiceById(tenantId, invoiceId);
    return reply.status(200).send({ success: true, data: result });
  }

  async createInvoice(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateInvoiceSchema.parse(req.body);
    const result = await financeService.createInvoice(tenantId, input);
    return reply.status(201).send({ success: true, data: result });
  }

  async updateInvoiceStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { invoiceId } = req.params as { invoiceId: string };
    const input = UpdateInvoiceStatusSchema.parse(req.body);
    const result = await financeService.updateInvoiceStatus(tenantId, invoiceId, input.status);
    return reply.status(200).send({ success: true, data: result });
  }

  async generatePdf(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { invoiceId } = req.params as { invoiceId: string };
    const { pdfBuffer, filename, contentType } = await financeService.generateInvoicePdf(tenantId, invoiceId);

    return reply
      .header('Content-Type', contentType)
      .header('Content-Disposition', `attachment; filename="${filename}"`)
      .header('Content-Length', String(pdfBuffer.length))
      .status(200)
      .send(pdfBuffer);
  }
}

export const invoiceController = new InvoiceController();
