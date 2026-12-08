import { FastifyInstance } from 'fastify';
import { taskController } from './task.controller';
import { authenticate } from '../../../middleware/authMiddleware';
import { tenantGuard } from '../../../middleware/tenantGuard';
import { requirePermission } from '../../../middleware/rbacGuard';

export async function taskRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. List Tasks
  app.get(
    '/',
    { preHandler: [requirePermission('tasks:read')] },
    taskController.listTasks.bind(taskController)
  );

  // 2. Create Task
  app.post(
    '/',
    { preHandler: [requirePermission('tasks:write')] },
    taskController.createTask.bind(taskController)
  );

  // 3. Get Task Detail
  app.get(
    '/:taskId',
    { preHandler: [requirePermission('tasks:read')] },
    taskController.getTaskById.bind(taskController)
  );

  // 4. Update Task
  app.patch(
    '/:taskId',
    { preHandler: [requirePermission('tasks:write')] },
    taskController.updateTask.bind(taskController)
  );

  // 5. Complete Task
  app.post(
    '/:taskId/complete',
    { preHandler: [requirePermission('tasks:write')] },
    taskController.completeTask.bind(taskController)
  );

  // 6. Delete Task
  app.delete(
    '/:taskId',
    { preHandler: [requirePermission('tasks:write')] },
    taskController.deleteTask.bind(taskController)
  );
}
