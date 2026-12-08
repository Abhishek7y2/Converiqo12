import { FastifyInstance } from 'fastify';
import { whatsAppController } from './whatsapp.controller';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

export async function whatsappRoutes(app: FastifyInstance) {
  // 1. Meta Cloud API Webhook Verification & Inbound Ingestion (Public, Signature-Verified)
  app.get('/webhook', whatsAppController.handleWebhookChallenge.bind(whatsAppController));
  app.post('/webhook', whatsAppController.handleWebhookEvent.bind(whatsAppController));

  // 2. Protected WhatsApp Management & Shared Inbox Endpoints
  app.get(
    '/status',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.getStatus.bind(whatsAppController)
  );

  // Dashboard Metrics (TSK-WA-01)
  app.get(
    '/dashboard',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.getDashboard.bind(whatsAppController)
  );

  // Shared Team Inbox - List Conversations (TSK-WA-10)
  app.get(
    '/conversations',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.listConversations.bind(whatsAppController)
  );

  // Start or Resume a WhatsApp Conversation
  app.post(
    '/conversations',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.startConversation.bind(whatsAppController)
  );

  // Single Conversation Detail & Messages (TSK-WA-10, TSK-WA-19)
  app.get(
    '/conversations/:id',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.getConversation.bind(whatsAppController)
  );

  // Update Conversation Status or Assignee (TSK-WA-10, TSK-WA-12)
  app.patch(
    '/conversations/:id',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.updateConversation.bind(whatsAppController)
  );

  // Send WhatsApp Message - 24-hour Service Window Enforced (TSK-WA-11)
  app.post(
    '/conversations/:id/messages',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.sendMessage.bind(whatsAppController)
  );

  // Inbox Quick Actions: Resolve, Reopen, Archive, Block, Assign (TSK-WA-12)
  app.post(
    '/conversations/:id/quick-action',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.executeQuickAction.bind(whatsAppController)
  );

  // 3. Message Template Management Endpoints (TSK-WA-03)
  app.post(
    '/templates',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.createTemplateDraft.bind(whatsAppController)
  );

  app.get(
    '/templates',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.listTemplates.bind(whatsAppController)
  );

  app.get(
    '/templates/:id',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.getTemplate.bind(whatsAppController)
  );

  app.patch(
    '/templates/:id',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.updateTemplateDraft.bind(whatsAppController)
  );

  app.delete(
    '/templates/:id',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.deleteTemplate.bind(whatsAppController)
  );

  app.post(
    '/templates/:id/submit',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.submitTemplateToMeta.bind(whatsAppController)
  );

  app.post(
    '/templates/sync',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.syncTemplatesFromMeta.bind(whatsAppController)
  );

  // 4. Broadcast Campaigns & Audience Validation Endpoints (TSK-WA-04, TSK-WA-05)
  app.post(
    '/campaigns',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.createCampaignDraft.bind(whatsAppController)
  );

  app.get(
    '/campaigns',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.listCampaigns.bind(whatsAppController)
  );

  app.get(
    '/campaigns/:id',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.getCampaign.bind(whatsAppController)
  );

  app.post(
    '/campaigns/:id/validate-audience',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.validateAudience.bind(whatsAppController)
  );

  app.post(
    '/campaigns/:id/validate-audience-csv',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.validateAudienceCsv.bind(whatsAppController)
  );

  app.get(
    '/campaigns/:id/rejected-recipients/export',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.exportRejectedRecipients.bind(whatsAppController)
  );

  app.post(
    '/campaigns/:id/dispatch',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.dispatchCampaign.bind(whatsAppController)
  );

  // 5. Tenant Suppression List Endpoints
  app.post(
    '/suppressions',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.addSuppression.bind(whatsAppController)
  );

  app.get(
    '/suppressions',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.listSuppressions.bind(whatsAppController)
  );

  app.delete(
    '/suppressions/:phone',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.removeSuppression.bind(whatsAppController)
  );

  // 6. Interactive WhatsApp Flows Endpoints (TSK-WA-06)
  app.post(
    '/flows',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.createFlowDraft.bind(whatsAppController)
  );

  app.get(
    '/flows',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.listFlows.bind(whatsAppController)
  );

  app.get(
    '/flows/:id',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.getFlow.bind(whatsAppController)
  );

  app.post(
    '/flows/:id/publish',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.publishFlowToMeta.bind(whatsAppController)
  );

  app.post(
    '/flows/sync',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.syncFlowsFromMeta.bind(whatsAppController)
  );

  // 7. Tenant WhatsApp AI Auto-Reply Configuration
  app.get(
    '/ai-config',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:read')] },
    whatsAppController.getAiConfig.bind(whatsAppController)
  );

  app.patch(
    '/ai-config',
    { preHandler: [authenticate, tenantGuard, requirePermission('whatsapp:write')] },
    whatsAppController.updateAiConfig.bind(whatsAppController)
  );
}
