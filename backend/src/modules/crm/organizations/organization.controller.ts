import { FastifyRequest, FastifyReply } from 'fastify';
import { organizationService } from './organization.service';
import {
  queryOrganizationsSchema,
  createOrganizationSchema,
  updateOrganizationSchema,
} from './organization.schema';

export class OrganizationController {
  async listOrganizations(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = queryOrganizationsSchema.parse(req.query);
    const result = await organizationService.listOrganizations(tenantId, query);
    return reply.status(200).send(result);
  }

  async getOrganizationById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await organizationService.getOrganizationById(tenantId, id);
    return reply.status(200).send(result);
  }

  async getOrganization360(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await organizationService.getOrganization360(tenantId, id);
    return reply.status(200).send(result);
  }

  async createOrganization(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = createOrganizationSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await organizationService.createOrganization(tenantId, input, actor);
    return reply.status(201).send(result);
  }

  async updateOrganization(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const input = updateOrganizationSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await organizationService.updateOrganization(tenantId, id, input, actor);
    return reply.status(200).send(result);
  }

  async deleteOrganization(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await organizationService.deleteOrganization(tenantId, id, actor);
    return reply.status(200).send(result);
  }
}

export const organizationController = new OrganizationController();
