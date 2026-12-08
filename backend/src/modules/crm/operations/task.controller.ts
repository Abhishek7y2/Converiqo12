import { FastifyRequest, FastifyReply } from 'fastify';
import { operationsService } from './operations.service';
import {
  CreateTaskSchema,
  UpdateTaskSchema,
  CompleteTaskSchema,
  QueryTasksSchema,
} from './operations.schema';

export class TaskController {
  async listTasks(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = QueryTasksSchema.parse(req.query);
    const result = await operationsService.getTasks(tenantId, query);
    return reply.status(200).send(result);
  }

  async getTaskById(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { taskId } = req.params as { taskId: string };
    const result = await operationsService.getTaskById(tenantId, taskId);
    return reply.status(200).send(result);
  }

  async createTask(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const input = CreateTaskSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.createTask(tenantId, input, actor);
    return reply.status(201).send(result);
  }

  async updateTask(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { taskId } = req.params as { taskId: string };
    const input = UpdateTaskSchema.parse(req.body);
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.updateTask(tenantId, taskId, input, actor);
    return reply.status(200).send(result);
  }

  async completeTask(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { taskId } = req.params as { taskId: string };
    const input = CompleteTaskSchema.parse(req.body || {});
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.completeTask(tenantId, taskId, input, actor);
    return reply.status(200).send(result);
  }

  async deleteTask(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { taskId } = req.params as { taskId: string };
    const actor = {
      id: req.user?.userId,
      name: req.user?.email || undefined,
    };
    const result = await operationsService.deleteTask(tenantId, taskId, actor);
    return reply.status(200).send(result);
  }
}

export const taskController = new TaskController();
