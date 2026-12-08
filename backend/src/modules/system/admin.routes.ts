import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/database';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';
import { voiceQueues } from '../voice/queues/voice-queues';
import { tenantIsolation } from '../voice/tenancy/tenant-isolation';
import { publishCacheInvalidation } from '../voice/session/cache-store';

let adminConfigTableReady = false;

async function ensureAdminConfigsTable() {
  if (adminConfigTableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS admin_configs (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      namespace TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '[]',
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, namespace)
    )
  `);
  adminConfigTableReady = true;
}

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate);
  app.addHook('preHandler', tenantGuard);

  // 1. Roles Management (GET / POST /api/v1/admin/roles)
  app.get(
    '/roles',
    { preHandler: [requirePermission('users:read')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const roles = await prisma.role.findMany({
      where: { OR: [{ tenantId }, { tenantId: null }] },
      include: {
        rolePermissions: { include: { permission: true } },
        _count: { select: { membershipRoles: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return reply.status(200).send({
      success: true,
      items: roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description || '',
        isSystem: r.isSystem,
        usersCount: r._count.membershipRoles,
        permissions: r.rolePermissions.map((rp) => rp.permission.code),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      })),
    });
  });

  app.post(
    '/roles',
    { preHandler: [requirePermission('users:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const tenantId = req.tenant!.id;
      const body = (req.body || {}) as { name?: string; description?: string };
      if (!body.name?.trim()) {
        return reply.status(400).send({ success: false, message: 'Role name is required.' });
      }
      const role = await prisma.role.create({
        data: {
          tenantId,
          name: body.name.trim(),
          description: body.description?.trim() || null,
          isSystem: false,
        },
      });
      return reply.status(201).send({ success: true, role });
    }
  );

  // 2. Users Management (GET / POST /api/v1/admin/users)
  app.get(
    '/users',
    { preHandler: [requirePermission('users:read')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const memberships = await prisma.tenantMembership.findMany({
      where: { tenantId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        membershipRoles: { include: { role: true } },
      },
      orderBy: { joinedAt: 'desc' },
    });

    return reply.status(200).send({
      success: true,
      items: memberships.map((m) => ({
        id: m.user.id,
        membershipId: m.id,
        email: m.user.email,
        firstName: m.user.firstName,
        lastName: m.user.lastName || '',
        name: [m.user.firstName, m.user.lastName].filter(Boolean).join(' ').trim() || m.user.email,
        phone: m.user.phone || '',
        status: m.user.isActive && m.status === 'ACTIVE' ? 'Active' : 'Inactive',
        isOwner: m.isOwner,
        roles: m.membershipRoles.map((mr) => mr.role.name),
        role: m.membershipRoles[0]?.role.name || (m.isOwner ? 'Owner' : 'Member'),
        createdAt: m.user.createdAt,
        updatedAt: m.user.updatedAt,
      })),
    });
  });

  app.post(
    '/users',
    { preHandler: [requirePermission('users:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const tenantId = req.tenant!.id;
      const createUserSchema = z.object({
        email: z.string().email('Valid email is required.'),
        firstName: z.string().max(100).optional(),
        lastName: z.string().max(100).optional(),
        phone: z.string().max(50).optional(),
        password: z.string().min(8).max(128).optional(),
        roleName: z.string().max(100).optional(),
      });
      const parsedBody = createUserSchema.safeParse(req.body || {});
      if (!parsedBody.success) {
        return reply.status(400).send({
          success: false,
          message: parsedBody.error.errors[0]?.message || 'Invalid user payload.',
        });
      }
      const body = parsedBody.data;
      const email = body.email.trim().toLowerCase();
      const rawPassword = body.password?.trim() || crypto.randomBytes(24).toString('base64url');
      const passwordHash = await bcrypt.hash(rawPassword, 12);
      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await prisma.user.create({
          data: {
            email,
            firstName: body.firstName?.trim() || email.split('@')[0],
            lastName: body.lastName?.trim() || null,
            phone: body.phone?.trim() || null,
            passwordHash,
            isActive: true,
          },
        });
      } else {
        const existingMember = await prisma.tenantMembership.findUnique({
          where: { tenantId_userId: { tenantId, userId: user.id } },
        });
        if (!existingMember) {
          return reply.status(409).send({
            success: false,
            message: 'User already exists in another workspace; use an invitation flow to add them.',
          });
        }
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            firstName: body.firstName?.trim() || undefined,
            lastName: body.lastName?.trim() || undefined,
            phone: body.phone?.trim() || undefined,
            isActive: true,
          },
        });
      }

      const membership = await prisma.tenantMembership.upsert({
        where: { tenantId_userId: { tenantId, userId: user.id } },
        update: { status: 'ACTIVE' },
        create: { tenantId, userId: user.id, status: 'ACTIVE' },
      });

      if (body.roleName) {
        const role = await prisma.role.findFirst({
          where: {
            name: body.roleName,
            OR: [{ tenantId }, { tenantId: null }],
          },
        });
        if (role) {
          await prisma.membershipRole.upsert({
            where: { membershipId_roleId: { membershipId: membership.id, roleId: role.id } },
            update: {},
            create: { membershipId: membership.id, roleId: role.id },
          });
        }
      }

      return reply.status(201).send({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
      });
    }
  );

  // 3. Lead Sources Management (GET / POST / DELETE /api/v1/admin/sources)
  app.get(
    '/sources',
    { preHandler: [requirePermission('leads:read')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const sources = await prisma.leadSource.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return reply.status(200).send({ success: true, items: sources });
  });

  app.post(
    '/sources',
    { preHandler: [requirePermission('leads:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const body = (req.body || {}) as {
      name?: string;
      channel?: string;
      utmSource?: string;
      utmMedium?: string;
      utmCampaign?: string;
    };
    if (!body.name?.trim()) {
      return reply.status(400).send({ success: false, message: 'Source name is required.' });
    }
    const source = await prisma.leadSource.create({
      data: {
        tenantId,
        name: body.name.trim(),
        channel: body.channel?.trim() || 'Direct',
        utmSource: body.utmSource?.trim() || null,
        utmMedium: body.utmMedium?.trim() || null,
        utmCampaign: body.utmCampaign?.trim() || null,
      },
    });
    return reply.status(201).send({ success: true, source });
  });

  app.delete(
    '/sources/:id',
    { preHandler: [requirePermission('leads:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    await prisma.leadSource.deleteMany({ where: { id, tenantId } });
    return reply.status(200).send({ success: true });
  });

  // 4. Tenant-scoped Config Store (GET / PUT /api/v1/admin/config/:namespace)
  app.get(
    '/config/:namespace',
    { preHandler: [requirePermission('manage_roles')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
    await ensureAdminConfigsTable();
    const tenantId = req.tenant!.id;
    const { namespace } = req.params as { namespace: string };
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT payload_json, updated_at FROM admin_configs WHERE tenant_id = $1 AND namespace = $2 LIMIT 1`,
      tenantId,
      namespace
    )) as any[];
    let data: any = [];
    if (rows.length > 0) {
      try {
        data = JSON.parse(rows[0].payload_json);
      } catch {
        data = [];
      }
    }
    return reply.status(200).send({
      success: true,
      namespace,
      data,
      updatedAt: rows[0]?.updated_at || null,
    });
  });

  app.put(
    '/config/:namespace',
    { preHandler: [requirePermission('manage_roles')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
    await ensureAdminConfigsTable();
    const tenantId = req.tenant!.id;
    const { namespace } = req.params as { namespace: string };
    const body = (req.body || {}) as { data?: any };
    const payloadJson = JSON.stringify(body.data ?? []);
    const id = `${tenantId}:${namespace}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO admin_configs (id, tenant_id, namespace, payload_json, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (tenant_id, namespace)
       DO UPDATE SET payload_json = EXCLUDED.payload_json, updated_at = NOW()`,
      id,
      tenantId,
      namespace,
      payloadJson
    );
    publishCacheInvalidation(tenantId);
    return reply.status(200).send({ success: true, namespace, data: body.data ?? [] });
  });

  app.get(
    '/queues/health',
    { preHandler: requirePermission('manage_roles') },
    async (_req: FastifyRequest, reply: FastifyReply) => {
      const health = await voiceQueues.getHealth();
      return reply.status(200).send({ success: true, data: health });
    }
  );

  app.post(
    '/queues/dlq/replay',
    { preHandler: requirePermission('manage_roles') },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const body = (req.body || {}) as { jobId?: string };
      const result = await voiceQueues.replayDlq(body.jobId);
      return reply.status(200).send({ success: true, data: result });
    }
  );

  app.get(
    '/voice/usage',
    { preHandler: requirePermission('manage_roles') },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const targetTenant = req.tenant!.id;
      const report = await tenantIsolation.getUsageReport(targetTenant);
      return reply.status(200).send({
        success: true,
        data: { ...report, costBasis: 'estimate' },
      });
    }
  );
}
