import { FastifyRequest, FastifyReply } from 'fastify';
import { financeService } from './finance.service';
import {
  CreateWarehouseSchema,
  RecordStockMovementSchema,
  QueryInventorySchema,
} from './finance.schema';

export class InventoryController {
  async listWarehouses(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const result = await financeService.getWarehouses(tenantId);
    return reply.status(200).send({ success: true, data: result });
  }

  async createWarehouse(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateWarehouseSchema.parse(req.body);
    const result = await financeService.createWarehouse(tenantId, input);
    return reply.status(201).send({ success: true, data: result });
  }

  async listInventory(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryInventorySchema.parse(req.query);
    const result = await financeService.getInventory(tenantId, query);
    return reply.status(200).send({ success: true, ...result });
  }

  async recordStockMovement(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = RecordStockMovementSchema.parse(req.body);
    const result = await financeService.recordStockMovement(tenantId, input);
    return reply.status(201).send({ success: true, data: result });
  }
}

export const inventoryController = new InventoryController();
