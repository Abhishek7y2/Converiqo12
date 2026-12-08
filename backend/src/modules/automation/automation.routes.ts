import { FastifyInstance } from 'fastify';
import { automationController } from './automation.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function automationRoutes(app: FastifyInstance): Promise<void> {
  const readGuard = [authenticate, tenantGuard, requirePermission('automations:read')];
  const writeGuard = [authenticate, tenantGuard, requirePermission('automations:write')];

  // -------------------------------------------------------------------------
  // Milestone 14.1: Workflow Configuration CRUD & DAG Validation
  // -------------------------------------------------------------------------
  app.get('/', { preHandler: readGuard }, automationController.listWorkflows.bind(automationController));
  app.post('/', { preHandler: writeGuard }, automationController.createWorkflow.bind(automationController));
  app.get('/:id', { preHandler: readGuard }, automationController.getWorkflow.bind(automationController));
  app.patch('/:id', { preHandler: writeGuard }, automationController.updateWorkflow.bind(automationController));
  app.delete('/:id', { preHandler: writeGuard }, automationController.deleteWorkflow.bind(automationController));

  // -------------------------------------------------------------------------
  // Milestone 14.2: Execution Engine, Activation & Event Trigger Endpoints
  // -------------------------------------------------------------------------
  app.post('/:id/activate', { preHandler: writeGuard }, automationController.activateWorkflow.bind(automationController));
  app.post('/:id/deactivate', { preHandler: writeGuard }, automationController.deactivateWorkflow.bind(automationController));
  app.get('/:id/executions', { preHandler: readGuard }, automationController.getWorkflowExecutions.bind(automationController));
  app.get('/executions/:executionId', { preHandler: readGuard }, automationController.getExecution.bind(automationController));
  app.post('/events', { preHandler: writeGuard }, automationController.publishEvent.bind(automationController));
}
