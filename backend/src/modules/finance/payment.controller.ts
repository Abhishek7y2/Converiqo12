import { FastifyRequest, FastifyReply } from 'fastify';
import { financeService } from './finance.service';
import {
  CreatePaymentSchema,
  ProcessPaymentWebhookSchema,
  QueryPaymentsSchema,
} from './finance.schema';

export class PaymentController {
  async listPayments(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryPaymentsSchema.parse(req.query);
    const result = await financeService.getPayments(tenantId, query);
    return reply.status(200).send({ success: true, ...result });
  }

  async recordPayment(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreatePaymentSchema.parse(req.body);
    const result = await financeService.recordPayment(tenantId, input);
    return reply.status(201).send({ success: true, data: result });
  }

  async processWebhook(req: FastifyRequest, reply: FastifyReply) {
    const signature = (req.headers['x-razorpay-signature'] as string) || '';
    const providerEventId = (req.headers['x-razorpay-event-id'] as string) || '';
    const rawBody = (req as any).rawBody as Buffer | string | undefined;
    const input = ProcessPaymentWebhookSchema.parse(req.body);
    const result = await financeService.processWebhook(input, signature, rawBody, providerEventId);
    return reply.status(200).send(result);
  }
}

export const paymentController = new PaymentController();
