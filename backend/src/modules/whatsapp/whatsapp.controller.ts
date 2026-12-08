import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { vaultService } from '../vault/vault.service';
import { whatsAppWebhookService } from './whatsapp-webhook.service';
import { whatsAppService } from './whatsapp.service';
import { whatsAppTemplateService } from './whatsapp-template.service';
import { whatsAppCampaignService } from './whatsapp-campaign.service';
import { whatsAppFlowService } from './whatsapp-flow.service';
import {
  webhookChallengeSchema,
  listConversationsQuerySchema,
  updateConversationSchema,
  sendMessageSchema,
  quickActionSchema,
  createTemplateDraftSchema,
  updateTemplateDraftSchema,
  listTemplatesQuerySchema,
  createCampaignDraftSchema,
  validateAudienceSchema,
  validateAudienceCsvSchema,
  listCampaignsQuerySchema,
  createFlowDraftSchema,
} from './whatsapp.schema';
import { ValidationError } from '../../utils/errors';
import { z } from 'zod';

export class WhatsAppController {
  /**
   * WhatsApp Service & Meta Cloud API Status (GET /status)
   */
  public async getStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id;
    let activeAccounts = 0;
    try {
      activeAccounts = await prisma.whatsAppAccount.count({
        where: tenantId ? { tenantId } : undefined,
      });
    } catch {
      activeAccounts = 0;
    }

    const configured = Boolean(
      (env as any).WHATSAPP_ACCESS_TOKEN || activeAccounts > 0
    );

    return reply.status(200).send({
      success: true,
      data: {
        provider: 'Meta Cloud API',
        configured,
        status: configured ? 'ACTIVE' : 'UNCONFIGURED',
        activeAccounts,
      },
    });
  }

  /**
   * Meta Webhook Verification (GET /webhook)
   */
  public async handleWebhookChallenge(req: FastifyRequest, reply: FastifyReply) {
    const parseResult = webhookChallengeSchema.safeParse(req.query);
    if (!parseResult.success) {
      throw new ValidationError('Invalid webhook challenge query parameters', parseResult.error.format());
    }

    const challenge = whatsAppWebhookService.verifyWebhookChallenge(parseResult.data);
    return reply.status(200).type('text/plain').send(challenge);
  }

  /**
   * Meta Inbound Webhook Processing (POST /webhook)
   */
  public async handleWebhookEvent(req: FastifyRequest, reply: FastifyReply) {
    const signatureHeader = req.headers['x-hub-signature-256'] as string | undefined;
    const rawBody = (req as any).rawBody as Buffer | undefined;

    // 1. Raw-byte HMAC signature verification
    whatsAppWebhookService.verifyWebhookSignature(rawBody, signatureHeader);

    // 2. Ingest payload idempotently
    const result = await whatsAppWebhookService.processWebhook(
      rawBody!,
      req.body as any,
      signatureHeader
    );

    // Meta strictly requires 200 OK acknowledgment
    return reply.status(200).send({
      status: 'success',
      ...result,
    });
  }

  /**
   * WhatsApp Dashboard Metrics (GET /dashboard)
   */
  public async getDashboard(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const metrics = await whatsAppService.getDashboard(tenantId);
    return reply.status(200).send({
      success: true,
      metrics,
    });
  }

  /**
   * Shared Inbox Conversations List (GET /conversations)
   */
  public async listConversations(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parseResult = listConversationsQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      throw new ValidationError('Invalid query parameters', parseResult.error.format());
    }

    const result = await whatsAppService.listConversations(tenantId, parseResult.data);
    return reply.status(200).send(result);
  }

  /**
   * Start or Resume a WhatsApp Conversation (POST /conversations)
   */
  public async startConversation(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const body = (req.body || {}) as {
      customerPhone?: string;
      customerName?: string;
      contactId?: string;
      leadId?: string;
      assignedUserId?: string;
    };
    const conversation = await whatsAppService.startConversation(tenantId, body);
    return reply.status(200).send({ conversation });
  }

  /**
   * Conversation Detail & Timeline (GET /conversations/:id)
   */
  public async getConversation(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppService.getConversation(tenantId, id);
    return reply.status(200).send(result);
  }

  /**
   * Update Conversation (PATCH /conversations/:id)
   */
  public async updateConversation(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const parseResult = updateConversationSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid conversation update payload', parseResult.error.format());
    }

    const result = await whatsAppService.updateConversation(tenantId, id, parseResult.data);
    return reply.status(200).send(result);
  }

  /**
   * Send WhatsApp Message (POST /conversations/:id/messages)
   * Enforces 24-hour customer service window on the server side
   */
  public async sendMessage(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const parseResult = sendMessageSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid message payload', parseResult.error.format());
    }

    const result = await whatsAppService.sendMessage(tenantId, id, parseResult.data);
    return reply.status(201).send(result);
  }

  /**
   * Execute Inbox Quick Action (POST /conversations/:id/quick-action)
   */
  public async executeQuickAction(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const parseResult = quickActionSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid quick action payload', parseResult.error.format());
    }

    const result = await whatsAppService.executeQuickAction(tenantId, id, parseResult.data);
    return reply.status(200).send(result);
  }

  // =========================================================================
  // Sprint 11: Templates Controllers (TSK-WA-03)
  // =========================================================================

  public async createTemplateDraft(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parseResult = createTemplateDraftSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid template draft payload', parseResult.error.format());
    }

    const result = await whatsAppTemplateService.createTemplateDraft(tenantId, parseResult.data);
    return reply.status(201).send(result);
  }

  public async listTemplates(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parseResult = listTemplatesQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      throw new ValidationError('Invalid template query parameters', parseResult.error.format());
    }

    const result = await whatsAppTemplateService.listTemplates(tenantId, parseResult.data);
    return reply.status(200).send(result);
  }

  public async getTemplate(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppTemplateService.getTemplate(tenantId, id);
    return reply.status(200).send(result);
  }

  public async updateTemplateDraft(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const parseResult = updateTemplateDraftSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid template update payload', parseResult.error.format());
    }

    const result = await whatsAppTemplateService.updateTemplateDraft(tenantId, id, parseResult.data);
    return reply.status(200).send(result);
  }

  public async deleteTemplate(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppTemplateService.deleteTemplate(tenantId, id);
    return reply.status(200).send(result);
  }

  public async submitTemplateToMeta(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppTemplateService.submitTemplateToMeta(tenantId, id);
    return reply.status(200).send(result);
  }

  public async syncTemplatesFromMeta(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const result = await whatsAppTemplateService.syncTemplatesFromMeta(tenantId);
    return reply.status(200).send(result);
  }

  // =========================================================================
  // Sprint 11: Campaigns & Audience Controllers (TSK-WA-04, TSK-WA-05)
  // =========================================================================

  public async createCampaignDraft(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const userId = req.user?.userId;
    const parseResult = createCampaignDraftSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid campaign draft payload', parseResult.error.format());
    }

    const result = await whatsAppCampaignService.createCampaignDraft(tenantId, parseResult.data, userId);
    return reply.status(201).send(result);
  }

  public async validateAudience(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const parseResult = validateAudienceSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid audience payload', parseResult.error.format());
    }

    const result = await whatsAppCampaignService.validateAudience(tenantId, id, parseResult.data.recipients);
    return reply.status(200).send(result);
  }

  public async validateAudienceCsv(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const parseResult = validateAudienceCsvSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid CSV audience payload', parseResult.error.format());
    }

    const { csvContent, maxRows } = parseResult.data;
    const result = await whatsAppCampaignService.validateAudienceCsv(tenantId, id, csvContent, maxRows);
    return reply.status(200).send(result);
  }

  public async listCampaigns(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parseResult = listCampaignsQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      throw new ValidationError('Invalid campaign query parameters', parseResult.error.format());
    }

    const result = await whatsAppCampaignService.listCampaigns(tenantId, parseResult.data);
    return reply.status(200).send(result);
  }

  public async getCampaign(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppCampaignService.getCampaign(tenantId, id);
    return reply.status(200).send(result);
  }

  public async exportRejectedRecipients(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const csv = await whatsAppCampaignService.exportRejectedRecipientsCsv(tenantId, id);
    return reply
      .status(200)
      .type('text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="campaign_${id}_rejected_recipients.csv"`)
      .send(csv);
  }

  public async dispatchCampaign(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppCampaignService.dispatchCampaign(tenantId, id);
    return reply.status(200).send(result);
  }

  // Suppressions
  public async addSuppression(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const schema = z.object({
      phone: z.string().min(7).max(30),
      reason: z.string().default('OPT_OUT'),
    });
    const parseResult = schema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid suppression payload', parseResult.error.format());
    }

    const result = await whatsAppCampaignService.addSuppression(tenantId, parseResult.data.phone, parseResult.data.reason);
    return reply.status(201).send(result);
  }

  public async removeSuppression(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const userId = req.user?.userId;
    const { phone } = req.params as { phone: string };
    req.log.info(
      { tenantId, actorUserId: userId },
      'Authorized operator removing phone from suppression list'
    );
    const result = await whatsAppCampaignService.removeSuppression(tenantId, phone);
    return reply.status(200).send(result);
  }

  public async listSuppressions(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = req.query as any;
    const page = query?.page ? parseInt(query.page, 10) : 1;
    const limit = query?.limit ? parseInt(query.limit, 10) : 50;
    const result = await whatsAppCampaignService.listSuppressions(tenantId, page, limit);
    return reply.status(200).send(result);
  }

  // =========================================================================
  // Sprint 11: Flows Controllers (TSK-WA-06)
  // =========================================================================

  public async createFlowDraft(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parseResult = createFlowDraftSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError('Invalid Flow draft payload', parseResult.error.format());
    }

    const result = await whatsAppFlowService.createFlowDraft(tenantId, parseResult.data);
    return reply.status(201).send(result);
  }

  public async listFlows(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const query = req.query as any;
    const result = await whatsAppFlowService.listFlows(tenantId, {
      page: query?.page ? parseInt(query.page, 10) : 1,
      limit: query?.limit ? parseInt(query.limit, 10) : 20,
      search: query?.search,
    });
    return reply.status(200).send(result);
  }

  public async getFlow(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppFlowService.getFlow(tenantId, id);
    return reply.status(200).send(result);
  }

  public async publishFlowToMeta(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    const result = await whatsAppFlowService.publishFlowToMeta(tenantId, id);
    return reply.status(200).send(result);
  }

  public async syncFlowsFromMeta(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const result = await whatsAppFlowService.syncFlowsFromMeta(tenantId);
    return reply.status(200).send(result);
  }

  public async getAiConfig(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    let aiEnabled = true;
    let vaultConfigured = false;
    try {
      const secret = await vaultService.getDecryptedSecretForProvider(tenantId, 'WHATSAPP_META');
      if (secret) {
        vaultConfigured = Boolean(secret.accessToken || secret.apiKey);
        if (secret.aiEnabled === 'false') aiEnabled = false;
      }
    } catch {
      vaultConfigured = false;
    }
    return reply.status(200).send({
      success: true,
      data: { aiEnabled, vaultConfigured },
    });
  }

  public async updateAiConfig(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const actorId = req.user?.userId || null;
    const body = (req.body as { aiEnabled?: boolean }) || {};
    const aiEnabled = Boolean(body.aiEnabled);

    const existingList = await vaultService.listCredentials(tenantId, 'WHATSAPP_META');
    if (existingList.length > 0) {
      const current = await vaultService.getDecryptedSecretForProvider(tenantId, 'WHATSAPP_META').catch(() => ({}));
      await vaultService.updateCredential(
        tenantId,
        existingList[0].id,
        {
          secret: {
            ...(current || {}),
            aiEnabled: aiEnabled ? 'true' : 'false',
          },
        },
        actorId
      );
    } else {
      await vaultService.createCredential(
        tenantId,
        {
          provider: 'WHATSAPP_META',
          label: 'default-ai-config',
          secret: { aiEnabled: aiEnabled ? 'true' : 'false' },
        },
        actorId
      );
    }

    return reply.status(200).send({
      success: true,
      data: { aiEnabled },
    });
  }
}

export const whatsAppController = new WhatsAppController();
