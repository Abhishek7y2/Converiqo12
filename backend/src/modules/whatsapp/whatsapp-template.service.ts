import { prisma } from '../../config/database';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../utils/errors';
import {
  CreateTemplateDraftInput,
  ListTemplatesQuery,
} from './whatsapp.schema';

export class WhatsAppTemplateService {
  /**
   * Creates a local WhatsApp template draft.
   * Template remains in DRAFT status until submitted to Meta.
   */
  public async createTemplateDraft(tenantId: string, input: CreateTemplateDraftInput) {
    const existing = await prisma.whatsAppTemplate.findFirst({
      where: {
        tenantId,
        name: input.name,
        language: input.language || 'en_US',
      },
    });

    if (existing) {
      throw new ConflictError(
        `WhatsApp template with name "${input.name}" and language "${input.language || 'en_US'}" already exists in this tenant`
      );
    }

    const template = await prisma.whatsAppTemplate.create({
      data: {
        tenantId,
        name: input.name,
        category: input.category,
        language: input.language || 'en_US',
        status: 'DRAFT',
        headerType: input.headerType || 'NONE',
        headerText: input.headerText || null,
        bodyText: input.bodyText,
        footerText: input.footerText || null,
        buttonsJson: input.buttons ? JSON.stringify(input.buttons) : null,
        variableSampleJson: input.variableSamples ? JSON.stringify(input.variableSamples) : null,
      },
    });

    return {
      ...template,
      buttons: input.buttons || [],
      variableSamples: input.variableSamples || {},
    };
  }

  /**
   * Lists templates for a tenant with pagination and filters.
   */
  public async listTemplates(tenantId: string, query: ListTemplatesQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };

    if (query.category && query.category !== 'ALL') {
      where.category = query.category;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { bodyText: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [total, templates] = await Promise.all([
      prisma.whatsAppTemplate.count({ where }),
      prisma.whatsAppTemplate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const items = templates.map((t) => ({
      ...t,
      buttons: t.buttonsJson ? JSON.parse(t.buttonsJson) : [],
      variableSamples: t.variableSampleJson ? JSON.parse(t.variableSampleJson) : {},
    }));

    return {
      templates: items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves single template detail.
   */
  public async getTemplate(tenantId: string, id: string) {
    const template = await prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId },
    });

    if (!template) {
      throw new NotFoundError('WhatsApp template not found');
    }

    return {
      ...template,
      buttons: template.buttonsJson ? JSON.parse(template.buttonsJson) : [],
      variableSamples: template.variableSampleJson ? JSON.parse(template.variableSampleJson) : {},
    };
  }

  /**
   * Updates a local draft template (only allowed for DRAFT or META_REJECTED).
   */
  public async updateTemplateDraft(
    tenantId: string,
    id: string,
    input: Partial<CreateTemplateDraftInput>
  ) {
    const template = await prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId },
    });

    if (!template) {
      throw new NotFoundError('WhatsApp template not found');
    }

    if (template.status !== 'DRAFT' && template.status !== 'META_REJECTED') {
      throw new BadRequestError(
        `Only DRAFT or META_REJECTED templates can be modified. Current status: ${template.status}`
      );
    }

    const updated = await prisma.whatsAppTemplate.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.category ? { category: input.category } : {}),
        ...(input.language ? { language: input.language } : {}),
        ...(input.headerType !== undefined ? { headerType: input.headerType } : {}),
        ...(input.headerText !== undefined ? { headerText: input.headerText } : {}),
        ...(input.bodyText ? { bodyText: input.bodyText } : {}),
        ...(input.footerText !== undefined ? { footerText: input.footerText } : {}),
        ...(input.buttons !== undefined ? { buttonsJson: JSON.stringify(input.buttons) } : {}),
        ...(input.variableSamples !== undefined
          ? { variableSampleJson: JSON.stringify(input.variableSamples) }
          : {}),
      },
    });

    return {
      ...updated,
      buttons: updated.buttonsJson ? JSON.parse(updated.buttonsJson) : [],
      variableSamples: updated.variableSampleJson ? JSON.parse(updated.variableSampleJson) : {},
    };
  }

  /**
   * Deletes a template draft (forbidden if linked to existing campaigns).
   */
  public async deleteTemplate(tenantId: string, id: string) {
    const template = await prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId },
      include: {
        campaigns: { select: { id: true }, take: 1 },
      },
    });

    if (!template) {
      throw new NotFoundError('WhatsApp template not found');
    }

    if (template.campaigns && template.campaigns.length > 0) {
      throw new BadRequestError('Cannot delete template that is referenced by campaigns');
    }

    await prisma.whatsAppTemplate.delete({
      where: { id },
    });

    return { success: true, id };
  }

  /**
   * Submits template draft to Meta Cloud API for review.
   * Gated: fails closed because Shared Credential Vault is absent.
   */
  public async submitTemplateToMeta(tenantId: string, id: string) {
    const template = await prisma.whatsAppTemplate.findFirst({
      where: { id, tenantId },
    });

    if (!template) {
      throw new NotFoundError('WhatsApp template not found');
    }

    throw new AppError(
      'Meta Cloud API template submission is unavailable: Shared Credential Vault (TSK-AI-11) is required to authenticate with Meta Graph API',
      503,
      'PROVIDER_DEPENDENCY_UNAVAILABLE',
      {
        missingDependency: 'SHARED_CREDENTIAL_VAULT',
        task: 'TSK-AI-11',
        target: 'Meta Graph API /message_templates',
        templateId: id,
      }
    );
  }

  /**
   * Syncs template review statuses from Meta Cloud API.
   * Gated: fails closed because Shared Credential Vault is absent.
   */
  public async syncTemplatesFromMeta(tenantId: string) {
    throw new AppError(
      'Meta Cloud API template synchronization is unavailable: Shared Credential Vault (TSK-AI-11) is required to authenticate with Meta Graph API',
      503,
      'PROVIDER_DEPENDENCY_UNAVAILABLE',
      {
        missingDependency: 'SHARED_CREDENTIAL_VAULT',
        task: 'TSK-AI-11',
        target: 'Meta Graph API /message_templates',
      }
    );
  }
}

export const whatsAppTemplateService = new WhatsAppTemplateService();
