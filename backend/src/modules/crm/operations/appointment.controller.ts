import { FastifyRequest, FastifyReply } from 'fastify';
import { operationsService } from './operations.service';
import {
  CreateAppointmentSchema,
  UpdateAppointmentSchema,
  QueryAppointmentsSchema,
} from './operations.schema';

export class AppointmentController {
  async listAppointments(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryAppointmentsSchema.parse(req.query);
    const result = await operationsService.getAppointments(tenantId, query);
    return reply.status(200).send(result);
  }

  async getAppointmentById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { appointmentId } = req.params as { appointmentId: string };
    const result = await operationsService.getAppointmentById(tenantId, appointmentId);
    return reply.status(200).send(result);
  }

  async createAppointment(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateAppointmentSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.createAppointment(tenantId, input, actor);
    return reply.status(201).send(result);
  }

  async updateAppointment(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { appointmentId } = req.params as { appointmentId: string };
    const input = UpdateAppointmentSchema.parse(req.body);
    const result = await operationsService.updateAppointment(tenantId, appointmentId, input);
    return reply.status(200).send(result);
  }

  async deleteAppointment(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { appointmentId } = req.params as { appointmentId: string };
    const result = await operationsService.deleteAppointment(tenantId, appointmentId);
    return reply.status(200).send(result);
  }
}

export const appointmentController = new AppointmentController();
