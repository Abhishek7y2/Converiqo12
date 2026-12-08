import { FastifyRequest, FastifyReply } from 'fastify';
import { vaultService } from './vault.service';
import {
  CreateCredentialSchema,
  RotateCredentialSchema,
  UpdateCredentialSchema,
} from './vault.schema';

export class VaultController {
  async listCredentials(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { provider } = (req.query as { provider?: string }) || {};
    const credentials = await vaultService.listCredentials(tenantId, provider);
    return reply.status(200).send({
      success: true,
      data: credentials,
    });
  }

  async createCredential(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const input = CreateCredentialSchema.parse(req.body);
    const created = await vaultService.createCredential(tenantId, input, actorId);
    return reply.status(201).send({
      success: true,
      data: created,
    });
  }

  async updateCredential(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const { id } = req.params as { id: string };
    const input = UpdateCredentialSchema.parse(req.body);
    const updated = await vaultService.updateCredential(tenantId, id, input, actorId);
    return reply.status(200).send({
      success: true,
      data: updated,
    });
  }

  async rotateCredential(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const { id } = req.params as { id: string };
    const input = RotateCredentialSchema.parse(req.body);
    const rotated = await vaultService.rotateCredential(tenantId, id, input, actorId);
    return reply.status(200).send({
      success: true,
      data: rotated,
    });
  }

  async validateCredential(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await vaultService.validateCredential(tenantId, id);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  async disableCredential(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const { id } = req.params as { id: string };
    const disabled = await vaultService.disableCredential(tenantId, id, actorId);
    return reply.status(200).send({
      success: true,
      data: disabled,
    });
  }

  async deleteCredential(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const { id } = req.params as { id: string };
    const result = await vaultService.deleteCredential(tenantId, id, actorId);
    return reply.status(200).send({
      success: true,
      data: result,
    });
  }
}

export const vaultController = new VaultController();
