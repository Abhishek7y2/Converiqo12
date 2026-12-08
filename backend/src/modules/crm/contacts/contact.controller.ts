import { FastifyRequest, FastifyReply } from 'fastify';
import { contactService } from './contact.service';
import {
  queryContactsSchema,
  createContactSchema,
  updateContactSchema,
  shareContactsSchema,
} from './contact.schema';

export class ContactController {
  async listContacts(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = queryContactsSchema.parse(req.query);
    const result = await contactService.listContacts(tenantId, query);
    return reply.status(200).send(result);
  }

  async getContactById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await contactService.getContactById(tenantId, id);
    return reply.status(200).send(result);
  }

  async createContact(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = createContactSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await contactService.createContact(tenantId, input, actor);
    return reply.status(201).send(result);
  }

  async updateContact(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const input = updateContactSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await contactService.updateContact(tenantId, id, input, actor);
    return reply.status(200).send(result);
  }

  async deleteContact(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await contactService.deleteContact(tenantId, id, actor);
    return reply.status(200).send(result);
  }

  async downloadVCard(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await contactService.exportVCard(tenantId, id, actor);

    return reply
      .header('Content-Type', 'text/vcard; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="${result.filename}"`)
      .status(200)
      .send(result.vcard);
  }

  async shareContacts(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { ids } = shareContactsSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await contactService.exportMultiVCard(tenantId, ids, actor);

    return reply
      .header('Content-Type', 'text/vcard; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="${result.filename}"`)
      .status(200)
      .send(result.vcard);
  }
}

export const contactController = new ContactController();
