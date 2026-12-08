import { prisma } from '../../../config/database';
import { crmEventBus } from '../events/crm-event-bus';
import { crmOutboxService } from '../events/crm-outbox.service';
import {
  CreateContactInput,
  QueryContactsInput,
  UpdateContactInput,
} from './contact.schema';
import { NotFoundError, ConflictError, ValidationError } from '../../../utils/errors';
import { normalizeEmail, normalizePhone } from '../leads/lead.normalization';
import {
  serializeSingleVCard,
  serializeMultiVCard,
  sanitizeFilename,
  VCardContactInput,
} from '../../../utils/vcard';

export class ContactService {
  /**
   * Search, filter, and paginate contacts strictly within tenant boundary.
   */
  async listContacts(tenantId: string, query: QueryContactsInput) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      deletedAt: null,
    };

    if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.accountName && query.accountName !== 'Account' && query.accountName !== 'All') {
      where.accountName = query.accountName;
    }

    if (query.department && query.department !== 'Department' && query.department !== 'All') {
      where.department = query.department;
    }

    if (query.role && query.role !== 'Role' && query.role !== 'All') {
      where.role = query.role;
    }

    if (query.assignee && query.assignee !== 'Assignee' && query.assignee !== 'All') {
      where.assignee = query.assignee;
    }

    if (query.status && query.status !== 'Status' && query.status !== 'All') {
      where.status = query.status;
    }

    // Search query
    if (query.q && query.q.trim().length > 0) {
      const q = query.q.trim();
      const field = query.searchField || 'All';

      if (field === 'Name') {
        where.name = { contains: q, mode: 'insensitive' };
      } else if (field === 'Account') {
        where.accountName = { contains: q, mode: 'insensitive' };
      } else if (field === 'Department') {
        where.department = { contains: q, mode: 'insensitive' };
      } else if (field === 'Role') {
        where.role = { contains: q, mode: 'insensitive' };
      } else if (field === 'Phone') {
        where.phone = { contains: q };
      } else if (field === 'Email') {
        where.email = { contains: q, mode: 'insensitive' };
      } else {
        where.OR = [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { businessEmail: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          { accountName: { contains: q, mode: 'insensitive' } },
          { department: { contains: q, mode: 'insensitive' } },
          { role: { contains: q, mode: 'insensitive' } },
        ];
      }
    }

    // Sorting
    let orderBy: any = { createdAt: 'desc' };
    if (query.sortBy === 'oldest') {
      orderBy = { createdAt: 'asc' };
    } else if (query.sortBy === 'name') {
      orderBy = { name: query.sortOrder === 'desc' ? 'desc' : 'asc' };
    }

    const [totalCount, contacts] = await Promise.all([
      prisma.contact.count({ where }),
      prisma.contact.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          organization: {
            select: {
              id: true,
              name: true,
              industry: true,
            },
          },
        },
      }),
    ]);

    const items = contacts.map((c: any) => ({
      id: c.id,
      name: c.name,
      firstName: c.firstName,
      lastName: c.lastName || '',
      phone: c.phone || '',
      email: c.email || '',
      businessEmail: c.businessEmail || c.email || '',
      accountName: c.accountName || c.organization?.name || '',
      accountId: c.organizationId,
      organizationId: c.organizationId,
      role: c.role || 'Member',
      department: c.department || 'General',
      status: c.status,
      subStatus: c.subStatus,
      assignee: c.assignee || 'Unassigned',
      address: c.address || '',
      city: c.city || '',
      state: c.state || '',
      country: c.country || 'India',
      notes: c.notes || '',
      createdOn: c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-GB') : '',
      dealsCount: c.dealsCount || 0,
      totalDealValue: Number(c.totalDealValue || 0),
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    const totalPages = Math.ceil(totalCount / limit) || 1;

    return {
      success: true,
      items,
      pagination: {
        page,
        limit,
        pageSize: limit,
        totalCount,
        totalItems: totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Get single contact by ID within tenant boundary.
   */
  async getContactById(tenantId: string, id: string) {
    const contact = await prisma.contact.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        organization: true,
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!contact) {
      throw new NotFoundError(`Contact with ID ${id} not found in this organization`);
    }

    return {
      success: true,
      contact: {
        ...contact,
        accountId: contact.organizationId,
        totalDealValue: Number(contact.totalDealValue || 0),
      },
    };
  }

  /**
   * Create contact with strict tenant-safe organization validation, deduplication & audit trail.
   */
  async createContact(
    tenantId: string,
    input: CreateContactInput,
    actor?: { id?: string; name?: string }
  ) {
    const normPhone = normalizePhone(input.phone);
    const primaryEmail = input.businessEmail || input.email;
    const normEmail = primaryEmail ? normalizeEmail(primaryEmail) : null;

    if (!normPhone && !normEmail) {
      throw new ValidationError('A valid phone number or email is required');
    }

    // 1. Strict Tenant-Safe Organization Validation
    let orgName = input.accountName;
    if (input.organizationId) {
      const org = await prisma.organization.findFirst({
        where: {
          id: input.organizationId,
          tenantId, // Must belong to same tenant!
          deletedAt: null,
        },
      });

      if (!org) {
        throw new ValidationError('The selected organization does not exist in your workspace');
      }
      orgName = org.name;
    } else if (input.accountName && input.accountName.trim().length > 0) {
      // Auto-link to existing org if exact name matches in this tenant
      const org = await prisma.organization.findFirst({
        where: {
          tenantId,
          name: { equals: input.accountName.trim(), mode: 'insensitive' },
          deletedAt: null,
        },
      });
      if (org) {
        input.organizationId = org.id;
        orgName = org.name;
      }
    }

    // 2. Duplicate Detection
    const dupConditions: any[] = [];
    if (normPhone) dupConditions.push({ normalizedPhone: normPhone });
    if (normEmail) dupConditions.push({ normalizedEmail: normEmail });

    const existingDup = await prisma.contact.findFirst({
      where: {
        tenantId,
        OR: dupConditions,
        deletedAt: null,
      },
    });

    if (existingDup) {
      if (input.policy === 'reject') {
        throw new ConflictError(
          `A contact with matching phone (${input.phone}) or email (${primaryEmail || ''}) already exists`
        );
      }
      return {
        success: true,
        isDuplicate: true,
        contact: existingDup,
        message: 'Existing contact matched in directory',
      };
    }

    const derivedFullName =
      input.name ||
      `${input.firstName.trim()} ${(input.lastName || '').trim()}`.trim();

    // 3. Atomic creation
    const { created: newContact, outbox } = await prisma.$transaction(async (tx) => {
      const created = await tx.contact.create({
        data: {
          tenantId,
          organizationId: input.organizationId || null,
          firstName: input.firstName.trim(),
          lastName: input.lastName?.trim() || null,
          name: derivedFullName,
          phone: input.phone.trim(),
          normalizedPhone: normPhone,
          email: input.email?.trim() || null,
          businessEmail: input.businessEmail?.trim() || input.email?.trim() || null,
          normalizedEmail: normEmail,
          accountName: orgName || 'Individual',
          role: input.role || 'Member',
          department: input.department || 'General',
          status: input.status || 'New',
          subStatus: input.subStatus,
          assignee: input.assignee || actor?.name || 'Unassigned',
          assignedUserId: input.assignedUserId,
          address: input.address,
          city: input.city,
          state: input.state,
          country: input.country || 'India',
          notes: input.notes,
          website: input.website,
          relatedPerson: input.relatedPerson,
          type: input.type,
          emails: input.emails ? JSON.stringify(input.emails) : null,
          phones: input.phones ? JSON.stringify(input.phones) : null,
          metadata: input.metadata ? JSON.stringify(input.metadata) : null,
        },
      });

      await tx.contactActivity.create({
        data: {
          tenantId,
          contactId: created.id,
          actorId: actor?.id,
          actorName: actor?.name || 'System / Agent',
          eventType: 'CONTACT_CREATED',
          description: `Contact "${created.name}" created at ${created.accountName}`,
          metadata: JSON.stringify({
            organizationId: created.organizationId,
            role: created.role,
            status: created.status,
          }),
        },
      });

      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.contact.updated',
        entityId: created.id,
        entityType: 'contact',
        data: {
          action: 'created',
          status: created.status,
        },
      });

      return { created, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.contact.updated',
      entityId: newContact.id,
      entityType: 'contact',
      data: {
        action: 'created',
        status: newContact.status,
      },
    });

    return {
      success: true,
      isDuplicate: false,
      contact: {
        ...newContact,
        accountId: newContact.organizationId,
        totalDealValue: Number(newContact.totalDealValue || 0),
      },
      message: 'Contact created successfully',
    };
  }

  /**
   * Update existing contact.
   */
  async updateContact(
    tenantId: string,
    id: string,
    input: UpdateContactInput,
    actor?: { id?: string; name?: string }
  ) {
    const existing = await prisma.contact.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError(`Contact with ID ${id} not found in this organization`);
    }

    // Verify organization if changed
    if (input.organizationId && input.organizationId !== existing.organizationId) {
      const org = await prisma.organization.findFirst({
        where: { id: input.organizationId, tenantId, deletedAt: null },
      });
      if (!org) {
        throw new ValidationError('The specified organization does not exist in your tenant');
      }
      input.accountName = org.name;
    }

    const normPhone = input.phone ? normalizePhone(input.phone) : undefined;
    const normEmail = input.email || input.businessEmail
      ? normalizeEmail(input.businessEmail || input.email!)
      : undefined;

    const updatedFullName =
      input.name ||
      (input.firstName || input.lastName
        ? `${input.firstName || existing.firstName} ${input.lastName !== undefined ? input.lastName : existing.lastName || ''}`.trim()
        : undefined);

    const { contact: updated, outbox } = await prisma.$transaction(async (tx) => {
      const contact = await tx.contact.update({
        where: { id },
        data: {
          firstName: input.firstName?.trim(),
          lastName: input.lastName !== undefined ? input.lastName?.trim() || null : undefined,
          name: updatedFullName,
          phone: input.phone?.trim(),
          normalizedPhone: normPhone,
          email: input.email !== undefined ? input.email?.trim() || null : undefined,
          businessEmail: input.businessEmail !== undefined ? input.businessEmail?.trim() || null : undefined,
          normalizedEmail: normEmail,
          organizationId: input.organizationId !== undefined ? input.organizationId || null : undefined,
          accountName: input.accountName,
          role: input.role,
          department: input.department,
          status: input.status,
          subStatus: input.subStatus,
          assignee: input.assignee,
          assignedUserId: input.assignedUserId,
          address: input.address,
          city: input.city,
          state: input.state,
          country: input.country,
          notes: input.notes,
          website: input.website,
          relatedPerson: input.relatedPerson,
          type: input.type,
          metadata: input.metadata ? JSON.stringify(input.metadata) : undefined,
        },
      });

      await tx.contactActivity.create({
        data: {
          tenantId,
          contactId: id,
          actorId: actor?.id,
          actorName: actor?.name || 'Agent',
          eventType: 'CONTACT_UPDATED',
          description: `Contact profile updated`,
          metadata: JSON.stringify(input),
        },
      });

      const outbox = await crmOutboxService.recordInTransaction(tx, {
        tenantId,
        event: 'crm.contact.updated',
        entityId: contact.id,
        entityType: 'contact',
        data: {
          action: 'updated',
          status: contact.status,
        },
      });

      return { contact, outbox };
    });

    crmOutboxService.publishNow(outbox, {
      tenantId,
      event: 'crm.contact.updated',
      entityId: updated.id,
      entityType: 'contact',
      data: {
        action: 'updated',
        status: updated.status,
      },
    });

    return {
      success: true,
      contact: {
        ...updated,
        accountId: updated.organizationId,
        totalDealValue: Number(updated.totalDealValue || 0),
      },
      message: 'Contact updated successfully',
    };
  }

  /**
   * Soft delete / archive a contact.
   */
  async deleteContact(
    tenantId: string,
    id: string,
    actor?: { id?: string; name?: string }
  ) {
    const existing = await prisma.contact.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError(`Contact with ID ${id} not found in this organization`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.contact.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          status: 'Archived',
        },
      });

      await tx.contactActivity.create({
        data: {
          tenantId,
          contactId: id,
          actorId: actor?.id,
          actorName: actor?.name || 'Agent',
          eventType: 'CONTACT_ARCHIVED',
          description: `Contact archived`,
          metadata: JSON.stringify({ archivedAt: new Date().toISOString() }),
        },
      });
    });

    return {
      success: true,
      message: 'Contact archived successfully',
    };
  }

  /**
   * Export single contact as RFC 2426 / RFC 6350 vCard (.vcf).
   */
  async exportVCard(
    tenantId: string,
    id: string,
    actor?: { id?: string; name?: string }
  ) {
    const contact = await prisma.contact.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { organization: true },
    });

    if (!contact) {
      throw new NotFoundError(`Contact with ID ${id} not found in this organization`);
    }

    const vcardInput: VCardContactInput = {
      id: contact.id,
      firstName: contact.firstName,
      lastName: contact.lastName,
      name: contact.name,
      organizationName: contact.organization?.name || contact.accountName,
      role: contact.role,
      phone: contact.phone,
      email: contact.email,
      businessEmail: contact.businessEmail,
      address: contact.address,
      city: contact.city,
      state: contact.state,
      country: contact.country,
      website: contact.website,
      notes: contact.notes,
      updatedAt: contact.updatedAt,
    };

    const vcard = serializeSingleVCard(vcardInput);
    const filename = sanitizeFilename(contact.name || 'contact');

    // Audit log export event
    await prisma.contactActivity.create({
      data: {
        tenantId,
        contactId: id,
        actorId: actor?.id,
        actorName: actor?.name || 'User',
        eventType: 'VCARD_EXPORTED',
        description: `vCard downloaded for ${contact.name}`,
      },
    }).catch(() => {});

    return {
      vcard,
      filename,
    };
  }

  /**
   * Export multiple contacts as combined RFC 2426 / RFC 6350 vCard stream.
   */
  async exportMultiVCard(
    tenantId: string,
    ids: string[],
    actor?: { id?: string; name?: string }
  ) {
    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: ids },
        tenantId, // Multi-tenant guarantee
        deletedAt: null,
      },
      include: { organization: true },
    });

    if (contacts.length === 0) {
      throw new NotFoundError('No matching contacts found in this organization');
    }

    const vcardInputs: VCardContactInput[] = contacts.map((c: any) => ({
      id: c.id,
      firstName: c.firstName,
      lastName: c.lastName,
      name: c.name,
      organizationName: c.organization?.name || c.accountName,
      role: c.role,
      phone: c.phone,
      email: c.email,
      businessEmail: c.businessEmail,
      address: c.address,
      city: c.city,
      state: c.state,
      country: c.country,
      website: c.website,
      notes: c.notes,
      updatedAt: c.updatedAt,
    }));

    const vcard = serializeMultiVCard(vcardInputs);
    const filename = sanitizeFilename(`contacts_${contacts.length}`);

    return {
      vcard,
      filename,
      count: contacts.length,
    };
  }
}

export const contactService = new ContactService();
