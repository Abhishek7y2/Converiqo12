import { prisma } from '../../../config/database';
import {
  CreateOrganizationInput,
  QueryOrganizationsInput,
  UpdateOrganizationInput,
} from './organization.schema';
import { NotFoundError, ConflictError } from '../../../utils/errors';
import { normalizeEmail, normalizePhone } from '../leads/lead.normalization';

export class OrganizationService {
  /**
   * Search, filter, and paginate organizations strictly within tenant boundary.
   */
  async listOrganizations(tenantId: string, query: QueryOrganizationsInput) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId, // Multi-tenant isolation
      deletedAt: null, // Exclude soft-deleted/archived
    };

    // Filter by Industry
    if (query.industry && query.industry !== 'Industry' && query.industry !== 'All') {
      where.industry = query.industry;
    }

    // Filter by Status
    if (query.status && query.status !== 'Status' && query.status !== 'All') {
      where.status = query.status;
    }

    // Filter by Category
    if (query.category && query.category !== 'Category' && query.category !== 'All') {
      where.category = query.category;
    }

    // Filter by Account Owner
    if (query.accountOwner && query.accountOwner !== 'Account Owner' && query.accountOwner !== 'All') {
      where.accountOwner = query.accountOwner;
    }

    // Filter by Location
    if (query.location && query.location !== 'Location' && query.location !== 'All') {
      where.OR = [
        { city: { contains: query.location, mode: 'insensitive' } },
        { state: { contains: query.location, mode: 'insensitive' } },
      ];
    }

    // Search query
    if (query.q && query.q.trim().length > 0) {
      const q = query.q.trim();
      const field = query.searchField || 'All';

      if (field === 'Name') {
        where.name = { contains: q, mode: 'insensitive' };
      } else if (field === 'Industry') {
        where.industry = { contains: q, mode: 'insensitive' };
      } else if (field === 'Owner') {
        where.accountOwner = { contains: q, mode: 'insensitive' };
      } else if (field === 'Location') {
        where.OR = [
          { city: { contains: q, mode: 'insensitive' } },
          { state: { contains: q, mode: 'insensitive' } },
        ];
      } else {
        where.OR = [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          { industry: { contains: q, mode: 'insensitive' } },
          { accountOwner: { contains: q, mode: 'insensitive' } },
          { city: { contains: q, mode: 'insensitive' } },
        ];
      }
    }

    // Sort order
    let orderBy: any = { createdAt: 'desc' };
    if (query.sortBy === 'oldest') {
      orderBy = { createdAt: 'asc' };
    } else if (query.sortBy === 'name') {
      orderBy = { name: query.sortOrder === 'desc' ? 'desc' : 'asc' };
    } else if (query.sortBy === 'revenue') {
      orderBy = { totalRevenue: query.sortOrder === 'asc' ? 'asc' : 'desc' };
    }

    const [totalCount, orgs] = await Promise.all([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          _count: {
            select: { contacts: true, leads: true },
          },
        },
      }),
    ]);

    const items = orgs.map((org: any) => ({
      id: org.id,
      name: org.name,
      email: org.email || '',
      phone: org.phone || '',
      industry: org.industry || 'General',
      category: org.category || 'Standard',
      status: org.status,
      subStatus: org.subStatus,
      accountOwner: org.accountOwner || 'Unassigned',
      employeeCount: org.employeeCount || '10-50',
      hqAddress: org.hqAddress || '',
      country: org.country || 'India',
      state: org.state || '',
      city: org.city || '',
      taxNumber: org.taxNumber,
      gstin: org.gstin,
      website: org.website,
      linkedin: org.linkedin,
      instagram: org.instagram,
      facebook: org.facebook,
      fax: org.fax,
      totalRevenue: Number(org.totalRevenue || 0),
      contactsCount: org._count?.contacts || 0,
      leadsCount: org._count?.leads || 0,
      onboardedOn: org.onboardedOn ? new Date(org.onboardedOn).toLocaleDateString('en-GB') : '',
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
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
   * Get single organization by ID within tenant boundary.
   */
  async getOrganizationById(tenantId: string, id: string) {
    const org = await prisma.organization.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        _count: {
          select: { contacts: true, leads: true },
        },
      },
    });

    if (!org) {
      throw new NotFoundError(`Organization with ID ${id} not found in this organization`);
    }

    return {
      success: true,
      organization: {
        ...org,
        totalRevenue: Number(org.totalRevenue || 0),
        contactsCount: org._count?.contacts || 0,
        leadsCount: org._count?.leads || 0,
      },
    };
  }

  /**
   * Organization 360 Detail: Complete 360-degree overview including linked contacts, leads, and activity timeline.
   */
  async getOrganization360(tenantId: string, id: string) {
    const org = await prisma.organization.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        contacts: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            name: true,
            firstName: true,
            lastName: true,
            role: true,
            department: true,
            phone: true,
            email: true,
            status: true,
            totalDealValue: true,
            createdAt: true,
          },
        },
        leads: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            name: true,
            status: true,
            leadScore: true,
            source: true,
            createdAt: true,
          },
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 25,
          select: {
            id: true,
            eventType: true,
            description: true,
            actorName: true,
            metadata: true,
            createdAt: true,
          },
        },
        _count: {
          select: { contacts: true, leads: true },
        },
      },
    });

    if (!org) {
      throw new NotFoundError(`Organization with ID ${id} not found in this organization`);
    }

    return {
      success: true,
      organization: {
        ...org,
        totalRevenue: Number(org.totalRevenue || 0),
        contactsCount: org._count?.contacts || org.contacts.length,
        leadsCount: org._count?.leads || org.leads.length,
      },
    };
  }

  /**
   * Create new organization with duplicate checking and audit logging in an atomic transaction.
   */
  async createOrganization(
    tenantId: string,
    input: CreateOrganizationInput,
    actor?: { id?: string; name?: string }
  ) {
    const trimmedName = input.name.trim();

    // Duplicate detection within tenant: same name
    const existing = await prisma.organization.findFirst({
      where: {
        tenantId,
        name: { equals: trimmedName, mode: 'insensitive' },
        deletedAt: null,
      },
    });

    if (existing) {
      throw new ConflictError(
        `An organization with the name "${trimmedName}" already exists in your workspace`
      );
    }

    const normEmail = input.email ? normalizeEmail(input.email) : null;
    const normPhone = input.phone ? normalizePhone(input.phone) : null;

    const newOrg = await prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          tenantId,
          name: trimmedName,
          email: input.email?.trim() || null,
          normalizedEmail: normEmail,
          phone: input.phone?.trim() || null,
          normalizedPhone: normPhone,
          industry: input.industry || 'General',
          category: input.category || 'Standard',
          status: input.status || 'Active',
          subStatus: input.subStatus,
          accountOwner: input.accountOwner || actor?.name || 'Unassigned',
          employeeCount: input.employeeCount || '10-50',
          hqAddress: input.hqAddress,
          city: input.city,
          state: input.state,
          country: input.country || 'India',
          taxNumber: input.taxNumber,
          gstin: input.gstin,
          website: input.website,
          linkedin: input.linkedin,
          instagram: input.instagram,
          facebook: input.facebook,
          fax: input.fax,
          totalRevenue: input.totalRevenue || 0,
          metadata: input.metadata ? JSON.stringify(input.metadata) : null,
        },
      });

      await tx.organizationActivity.create({
        data: {
          tenantId,
          organizationId: created.id,
          actorId: actor?.id,
          actorName: actor?.name || 'System / Agent',
          eventType: 'ORGANIZATION_CREATED',
          description: `Organization "${created.name}" created under ${created.industry} industry`,
          metadata: JSON.stringify({
            status: created.status,
            accountOwner: created.accountOwner,
          }),
        },
      });

      return created;
    });

    return {
      success: true,
      organization: {
        ...newOrg,
        totalRevenue: Number(newOrg.totalRevenue || 0),
        contactsCount: 0,
        leadsCount: 0,
      },
      message: 'Organization created successfully',
    };
  }

  /**
   * Update existing organization.
   */
  async updateOrganization(
    tenantId: string,
    id: string,
    input: UpdateOrganizationInput,
    actor?: { id?: string; name?: string }
  ) {
    const existing = await prisma.organization.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError(`Organization with ID ${id} not found in this organization`);
    }

    if (input.name && input.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const nameConflict = await prisma.organization.findFirst({
        where: {
          tenantId,
          name: { equals: input.name.trim(), mode: 'insensitive' },
          id: { not: id },
          deletedAt: null,
        },
      });
      if (nameConflict) {
        throw new ConflictError(
          `Another organization with the name "${input.name.trim()}" already exists`
        );
      }
    }

    const normEmail = input.email !== undefined ? (input.email ? normalizeEmail(input.email) : null) : undefined;
    const normPhone = input.phone !== undefined ? (input.phone ? normalizePhone(input.phone) : null) : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id },
        data: {
          name: input.name ? input.name.trim() : undefined,
          email: input.email !== undefined ? input.email?.trim() || null : undefined,
          normalizedEmail: normEmail,
          phone: input.phone !== undefined ? input.phone?.trim() || null : undefined,
          normalizedPhone: normPhone,
          industry: input.industry,
          category: input.category,
          status: input.status,
          subStatus: input.subStatus,
          accountOwner: input.accountOwner,
          employeeCount: input.employeeCount,
          hqAddress: input.hqAddress,
          city: input.city,
          state: input.state,
          country: input.country,
          taxNumber: input.taxNumber,
          gstin: input.gstin,
          website: input.website,
          linkedin: input.linkedin,
          instagram: input.instagram,
          facebook: input.facebook,
          fax: input.fax,
          totalRevenue: input.totalRevenue !== undefined ? input.totalRevenue : undefined,
          metadata: input.metadata ? JSON.stringify(input.metadata) : undefined,
        },
      });

      await tx.organizationActivity.create({
        data: {
          tenantId,
          organizationId: id,
          actorId: actor?.id,
          actorName: actor?.name || 'Agent',
          eventType: 'ORGANIZATION_UPDATED',
          description: `Organization profile updated`,
          metadata: JSON.stringify(input),
        },
      });

      return org;
    });

    return {
      success: true,
      organization: {
        ...updated,
        totalRevenue: Number(updated.totalRevenue || 0),
      },
      message: 'Organization updated successfully',
    };
  }

  /**
   * Soft delete / archive an organization.
   */
  async deleteOrganization(
    tenantId: string,
    id: string,
    actor?: { id?: string; name?: string }
  ) {
    const existing = await prisma.organization.findFirst({
      where: { id, tenantId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError(`Organization with ID ${id} not found in this organization`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          status: 'Archived',
        },
      });

      await tx.organizationActivity.create({
        data: {
          tenantId,
          organizationId: id,
          actorId: actor?.id,
          actorName: actor?.name || 'Agent',
          eventType: 'ORGANIZATION_ARCHIVED',
          description: `Organization archived`,
          metadata: JSON.stringify({ archivedAt: new Date().toISOString() }),
        },
      });
    });

    return {
      success: true,
      message: 'Organization archived successfully',
    };
  }
}

export const organizationService = new OrganizationService();
