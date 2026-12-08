import { FastifyRequest, FastifyReply } from 'fastify';
import { financeService } from './finance.service';
import {
  CreateProductSchema,
  UpdateProductSchema,
  QueryProductsSchema,
} from './finance.schema';

export class ProductController {
  async listProducts(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryProductsSchema.parse(req.query);
    const result = await financeService.getProducts(tenantId, query);
    return reply.status(200).send({ success: true, ...result });
  }

  async getProductById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { productId } = req.params as { productId: string };
    const result = await financeService.getProductById(tenantId, productId);
    return reply.status(200).send({ success: true, data: result });
  }

  async createProduct(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateProductSchema.parse(req.body);
    const result = await financeService.createProduct(tenantId, input);
    return reply.status(201).send({ success: true, data: result });
  }

  async updateProduct(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { productId } = req.params as { productId: string };
    const input = UpdateProductSchema.parse(req.body);
    const result = await financeService.updateProduct(tenantId, productId, input);
    return reply.status(200).send({ success: true, data: result });
  }

  async deleteProduct(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { productId } = req.params as { productId: string };
    const result = await financeService.deleteProduct(tenantId, productId);
    return reply.status(200).send(result);
  }
}

export const productController = new ProductController();
