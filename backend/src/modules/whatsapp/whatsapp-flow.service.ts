import { prisma } from '../../config/database';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../utils/errors';
import { CreateFlowDraftInput } from './whatsapp.schema';
import { FlowJsonStructure } from './whatsapp.types';

const VALID_FLOW_COMPONENT_TYPES = new Set([
  'TextInput',
  'Dropdown',
  'RadioButtonsGroup',
  'CheckboxGroup',
  'DatePicker',
  'TextHeading',
  'TextSubheading',
  'TextBody',
  'TextCaption',
  'Footer',
  'OptIn',
  'Image',
]);

export class WhatsAppFlowService {
  /**
   * Validates Meta Flow JSON v3.0 syntax
   */
  public validateFlowJson(rawJson: unknown): FlowJsonStructure {
    let parsed: any;
    if (typeof rawJson === 'string') {
      try {
        parsed = JSON.parse(rawJson);
      } catch (err: any) {
        throw new BadRequestError(`Invalid Flow JSON syntax: ${err.message}`);
      }
    } else if (typeof rawJson === 'object' && rawJson !== null) {
      parsed = rawJson;
    } else {
      throw new BadRequestError('Flow JSON must be a valid JSON string or object');
    }

    if (!parsed.version) {
      throw new BadRequestError('Flow JSON must declare a "version" (e.g. "3.0")');
    }

    if (!Array.isArray(parsed.screens) || parsed.screens.length === 0) {
      throw new BadRequestError('Flow JSON must include at least one screen in "screens" array');
    }

    const screenIds = new Set<string>();

    for (const screen of parsed.screens) {
      if (!screen.id || typeof screen.id !== 'string') {
        throw new BadRequestError('Each screen in Flow JSON must have a unique string "id"');
      }

      if (screenIds.has(screen.id)) {
        throw new BadRequestError(`Duplicate screen id "${screen.id}" in Flow JSON`);
      }
      screenIds.add(screen.id);

      if (!screen.title || typeof screen.title !== 'string') {
        throw new BadRequestError(`Screen "${screen.id}" must have a non-empty string "title"`);
      }

      if (!screen.layout || screen.layout.type !== 'SingleColumnLayout') {
        throw new BadRequestError(
          `Screen "${screen.id}" layout must specify type "SingleColumnLayout"`
        );
      }

      if (!Array.isArray(screen.layout.children)) {
        throw new BadRequestError(
          `Screen "${screen.id}" layout must have an array of "children" components`
        );
      }

      for (const comp of screen.layout.children) {
        if (!comp.type || !VALID_FLOW_COMPONENT_TYPES.has(comp.type)) {
          throw new BadRequestError(
            `Unsupported or invalid component type "${comp.type}" on screen "${screen.id}". Supported types: ${Array.from(VALID_FLOW_COMPONENT_TYPES).join(', ')}`
          );
        }
      }
    }

    return parsed as FlowJsonStructure;
  }

  /**
   * Creates a draft WhatsApp Flow.
   */
  public async createFlowDraft(tenantId: string, input: CreateFlowDraftInput) {
    const existing = await prisma.whatsAppFlow.findFirst({
      where: { tenantId, name: input.name },
    });

    if (existing) {
      throw new ConflictError(
        `WhatsApp Flow with name "${input.name}" already exists in this tenant`
      );
    }

    const validatedStructure = this.validateFlowJson(input.flowJson);

    const flow = await prisma.whatsAppFlow.create({
      data: {
        tenantId,
        name: input.name,
        status: 'DRAFT',
        categories: input.categories || 'LEAD_GENERATION',
        flowJson: JSON.stringify(validatedStructure),
        screensJson: JSON.stringify(validatedStructure.screens),
        dataApiVersion: input.dataApiVersion || '3.0',
      },
    });

    return {
      ...flow,
      flowJson: validatedStructure,
      screens: validatedStructure.screens,
    };
  }

  /**
   * Lists WhatsApp Flows for a tenant.
   */
  public async listFlows(
    tenantId: string,
    query: { page?: number; limit?: number; search?: string }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenantId };
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const [total, flows] = await Promise.all([
      prisma.whatsAppFlow.count({ where }),
      prisma.whatsAppFlow.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const items = flows.map((f) => ({
      ...f,
      screens: f.screensJson ? JSON.parse(f.screensJson) : [],
    }));

    return {
      flows: items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves single Flow detail.
   */
  public async getFlow(tenantId: string, id: string) {
    const flow = await prisma.whatsAppFlow.findFirst({
      where: { id, tenantId },
    });

    if (!flow) {
      throw new NotFoundError('WhatsApp Flow not found');
    }

    return {
      ...flow,
      flowJson: flow.flowJson ? JSON.parse(flow.flowJson) : null,
      screens: flow.screensJson ? JSON.parse(flow.screensJson) : [],
    };
  }

  /**
   * Publishes Flow to Meta Cloud API.
   * Gated: fails closed because Shared Credential Vault is absent.
   */
  public async publishFlowToMeta(tenantId: string, id: string) {
    const flow = await prisma.whatsAppFlow.findFirst({
      where: { id, tenantId },
    });

    if (!flow) {
      throw new NotFoundError('WhatsApp Flow not found');
    }

    throw new AppError(
      'Meta Cloud API Flow publishing is unavailable: Shared Credential Vault (TSK-AI-11) is required to authenticate with Meta Graph API',
      503,
      'PROVIDER_DEPENDENCY_UNAVAILABLE',
      {
        missingDependency: 'SHARED_CREDENTIAL_VAULT',
        task: 'TSK-AI-11',
        target: 'Meta Graph API /flows',
        flowId: id,
      }
    );
  }

  /**
   * Syncs Flows from Meta Cloud API.
   * Gated: fails closed because Shared Credential Vault is absent.
   */
  public async syncFlowsFromMeta(tenantId: string) {
    throw new AppError(
      'Meta Cloud API Flow synchronization is unavailable: Shared Credential Vault (TSK-AI-11) is required to authenticate with Meta Graph API',
      503,
      'PROVIDER_DEPENDENCY_UNAVAILABLE',
      {
        missingDependency: 'SHARED_CREDENTIAL_VAULT',
        task: 'TSK-AI-11',
        target: 'Meta Graph API /flows',
      }
    );
  }
}

export const whatsAppFlowService = new WhatsAppFlowService();
