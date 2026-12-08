import { FastifyRequest, FastifyReply } from 'fastify';
import { financeService } from './finance.service';
import {
  WalletTopUpSchema,
  WalletDebitSchema,
  QueryWalletTransactionsSchema,
} from './finance.schema';

export class WalletController {
  async getOverview(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const result = await financeService.getWalletOverview(tenantId);
    return reply.status(200).send({ success: true, data: result });
  }

  async topUp(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const input = WalletTopUpSchema.parse(req.body);
    const result = await financeService.topUpWallet(tenantId, input, actorId);
    return reply.status(201).send({ success: true, data: result });
  }

  async debit(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const input = WalletDebitSchema.parse(req.body);
    const result = await financeService.debitWallet(tenantId, input, actorId);
    return reply.status(201).send({ success: true, data: result });
  }

  async listTransactions(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryWalletTransactionsSchema.parse(req.query);
    const result = await financeService.getWalletTransactions(tenantId, query);
    return reply.status(200).send({ success: true, ...result });
  }
}

export const walletController = new WalletController();
