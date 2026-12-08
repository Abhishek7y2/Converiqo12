import { FastifyRequest, FastifyReply } from 'fastify';
import { financeService } from './finance.service';
import {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  QueryOrdersSchema,
} from './finance.schema';

export class OrderController {
  async listOrders(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryOrdersSchema.parse(req.query);
    const result = await financeService.getOrders(tenantId, query);
    return reply.status(200).send({ success: true, ...result });
  }

  async getOrderById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { orderId } = req.params as { orderId: string };
    const result = await financeService.getOrderById(tenantId, orderId);
    return reply.status(200).send({ success: true, data: result });
  }

  async createOrder(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateOrderSchema.parse(req.body);
    const result = await financeService.createOrder(tenantId, input);
    return reply.status(201).send({ success: true, data: result });
  }

  async updateOrderStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { orderId } = req.params as { orderId: string };
    const input = UpdateOrderStatusSchema.parse(req.body);
    const result = await financeService.updateOrderStatus(tenantId, orderId, input);
    return reply.status(200).send({ success: true, data: result });
  }
}

export const orderController = new OrderController();
