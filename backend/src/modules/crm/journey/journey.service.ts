import { prisma } from '../../../config/database';
import { CreateJourneyEventInput, GetJourneyQuery } from './journey.schema';
import { NotFoundError, BadRequestError } from '../../../utils/errors';

export interface JourneyActor {
  id?: string;
  name?: string;
}

export class JourneyService {
  /**
   * Appends an immutable event to an entity's journey audit trail.
   */
  async recordEvent(
    tenantId: string,
    input: CreateJourneyEventInput,
    actor?: JourneyActor,
    tx?: any
  ) {
    const client = tx || prisma;

    const metadataStr =
      typeof input.metadata === 'object'
        ? JSON.stringify(input.metadata)
        : input.metadata;

    return await client.entityJourneyEvent.create({
      data: {
        tenantId,
        entityType: input.entityType.toLowerCase(),
        entityId: input.entityId,
        eventType: input.eventType,
        previousState: input.previousState || null,
        newState: input.newState || null,
        actorId: actor?.id || null,
        actorName: actor?.name || 'System',
        description: input.description,
        metadata: metadataStr || null,
      },
    });
  }

  /**
   * Retrieves paginated chronological journey events for an entity.
   */
  async getEntityJourney(
    tenantId: string,
    entityType: string,
    entityId: string,
    query: GetJourneyQuery
  ) {
    const normType = entityType.toLowerCase();

    // Verify entity exists within this tenant
    let entityExists = false;
    if (normType === 'lead') {
      const lead = await prisma.lead.findFirst({ where: { id: entityId, tenantId } });
      entityExists = !!lead;
    } else if (normType === 'deal') {
      const deal = await prisma.deal.findFirst({ where: { id: entityId, tenantId, deletedAt: null } });
      entityExists = !!deal;
    } else if (normType === 'contact') {
      const contact = await prisma.contact.findFirst({ where: { id: entityId, tenantId, deletedAt: null } });
      entityExists = !!contact;
    } else if (normType === 'organization' || normType === 'account') {
      const org = await prisma.organization.findFirst({ where: { id: entityId, tenantId, deletedAt: null } });
      entityExists = !!org;
    } else {
      throw new BadRequestError(`Unsupported entity type: ${entityType}`);
    }

    if (!entityExists) {
      throw new NotFoundError(`${entityType} with ID ${entityId} not found in this tenant`);
    }

    const { page = 1, limit = 50, order = 'desc' } = query;
    const skip = (page - 1) * limit;

    const [events, total] = await Promise.all([
      prisma.entityJourneyEvent.findMany({
        where: {
          tenantId,
          entityType: normType,
          entityId,
        },
        orderBy: {
          createdAt: order,
        },
        skip,
        take: limit,
      }),
      prisma.entityJourneyEvent.count({
        where: {
          tenantId,
          entityType: normType,
          entityId,
        },
      }),
    ]);

    const parsedEvents = events.map((evt: any) => ({
      ...evt,
      metadata: evt.metadata ? (() => {
        try {
          return JSON.parse(evt.metadata);
        } catch {
          return evt.metadata;
        }
      })() : null,
    }));

    return {
      events: parsedEvents,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export const journeyService = new JourneyService();
