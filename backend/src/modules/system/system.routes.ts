import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../../config/database';
import { authenticate } from '../../middleware/authMiddleware';
import { tenantGuard } from '../../middleware/tenantGuard';
import { requirePermission } from '../../middleware/rbacGuard';

/**
 * System Management & Directory Routes
 * Strictly authenticated and tenant-isolated.
 */
export async function systemRoutes(app: FastifyInstance) {
  const adminGuard = [authenticate, tenantGuard, requirePermission('admin:access')];
  const leadsReadGuard = [authenticate, tenantGuard, requirePermission('leads:read')];

  // 1. Roles Directory (GET /api/v1/roles)
  app.get('/roles', { preHandler: adminGuard }, async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const dbRoles = await prisma.role.findMany({
      where: {
        OR: [{ tenantId }, { tenantId: null }],
      },
      take: 50,
      orderBy: { name: 'asc' },
    });

    return reply.status(200).send(
      dbRoles.map((r) => ({
        id: r.id,
        name: r.name,
        role_name: r.name,
        description: r.description || `Enterprise ${r.name} access`,
      }))
    );
  });

  // 2. Users Directory (GET /api/v1/users) — strictly scoped to active tenant memberships
  app.get('/users', { preHandler: adminGuard }, async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const memberships = await prisma.tenantMembership.findMany({
      where: { tenantId, status: 'ACTIVE' },
      take: 50,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            isActive: true,
          },
        },
        membershipRoles: {
          take: 1,
          include: { role: true },
        },
      },
    });

    return reply.status(200).send(
      memberships.map((m) => {
        const roleName = m.membershipRoles[0]?.role.name || 'Team Member';
        const fullName = `${m.user.firstName} ${m.user.lastName || ''}`.trim();
        return {
          id: m.user.id,
          name: fullName,
          email: m.user.email,
          role: roleName,
          is_online: m.user.isActive,
        };
      })
    );
  });

  // 3. Employees Directory (GET /api/v1/employees) — strictly scoped to active tenant memberships
  app.get('/employees', { preHandler: adminGuard }, async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const memberships = await prisma.tenantMembership.findMany({
      where: { tenantId, status: 'ACTIVE' },
      take: 100,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            isActive: true,
          },
        },
        membershipRoles: {
          include: {
            role: { select: { name: true } },
          },
        },
      },
    });

    const items = memberships.map((m) => ({
      id: m.user.id,
      name: `${m.user.firstName} ${m.user.lastName || ''}`.trim(),
      email: m.user.email,
      department: m.membershipRoles?.[0]?.role?.name || 'Operations',
      status: m.user.isActive ? 'Active' : 'Inactive',
    }));

    return reply.status(200).send({
      items,
      total: items.length,
      page: 1,
      size: 100,
    });
  });

  // 4. Lead Options (GET /api/v1/leads/options)
  app.get('/leads/options', { preHandler: leadsReadGuard }, async (_req: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({
      statuses: ['New Lead', 'Attempted Contact', 'Contacted', 'Qualified Prospect', 'Meeting Scheduled', 'Opportunity Won', 'Lost'],
      sources: ['Enterprise Web Portal', 'Google Ads Premier', 'Inbound WhatsApp', 'Telephony Inbound', 'Partner Referral'],
      priorities: ['Urgent', 'High Priority', 'Standard', 'Low'],
    });
  });

  // 5. Lead Assignment Profiles (GET /api/v1/lead-assignment/agent-profiles) — tenant-scoped
  app.get('/lead-assignment/agent-profiles', { preHandler: leadsReadGuard }, async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const memberships = await prisma.tenantMembership.findMany({
      where: { tenantId, status: 'ACTIVE' },
      take: 50,
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    const userIds = memberships.map((m) => m.user.id);
    const leadStats = new Map<string, { active: number; total: number; converted: number }>();
    if (userIds.length > 0 && typeof (prisma as any)?.lead?.findMany === 'function') {
      const assignedLeads = await prisma.lead.findMany({
        where: { tenantId, assignedAgentId: { in: userIds } },
        select: { assignedAgentId: true, status: true },
      }).catch(() => []);
      for (const l of assignedLeads) {
        if (!l.assignedAgentId) continue;
        const curr = leadStats.get(l.assignedAgentId) || { active: 0, total: 0, converted: 0 };
        curr.total += 1;
        if (String(l.status) === 'CONVERTED' || String(l.status) === 'WON') {
          curr.converted += 1;
        } else if (String(l.status) !== 'LOST' && String(l.status) !== 'DEAD') {
          curr.active += 1;
        }
        leadStats.set(l.assignedAgentId, curr);
      }
    }

    return reply.status(200).send(
      memberships.map((m) => {
        const st = leadStats.get(m.user.id) || { active: 0, total: 0, converted: 0 };
        const convRate = st.total > 0 ? Number(((st.converted / st.total) * 100).toFixed(1)) : 0;
        return {
          id: m.user.id,
          name: `${m.user.firstName} ${m.user.lastName || ''}`.trim(),
          email: m.user.email,
          capacity: 25,
          active_leads: st.active,
          conversion_rate: convRate,
        };
      })
    );
  });

  // 6. Leads Integration Sync (GET & POST /api/v1/leads-integration)
  app.get('/leads-integration', { preHandler: leadsReadGuard }, async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const leads = await prisma.lead.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return reply.status(200).send({
      leads,
      total: leads.length,
      timestamp: Date.now(),
      status: 'success',
    });
  });

  app.post(
    '/leads-integration',
    { preHandler: [authenticate, tenantGuard, requirePermission('leads:write')] },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const tenantId = req.tenant!.id;
      const body = (req.body || {}) as {
        name?: string;
        email?: string;
        phone?: string;
        source?: string;
        companyName?: string;
      };
      if (!body.name && !body.phone && !body.email) {
        return reply.status(400).send({ success: false, message: 'Lead name, phone, or email is required.' });
      }
      const displayName = body.name || body.phone || 'Synced Lead';
      const lead = await prisma.lead.create({
        data: {
          tenantId,
          firstName: displayName.split(' ')[0],
          name: displayName,
          email: body.email || null,
          phone: body.phone || null,
          source: body.source || 'Integration',
          companyName: body.companyName || null,
        },
      });
      return reply.status(201).send({
        success: true,
        lead,
        message: 'Lead synchronized successfully',
      });
    }
  );

  // 7. Lead Scores (GET /api/v1/leads/wk-lead-scores) — strictly tenant-scoped
  app.get('/leads/wk-lead-scores', { preHandler: leadsReadGuard }, async (req: FastifyRequest, reply: FastifyReply) => {
    const tenantId = req.tenant!.id;
    const dbLeads = await prisma.lead.findMany({
      where: { tenantId },
      take: 20,
      orderBy: { leadScore: 'desc' },
      select: { id: true, leadScore: true },
    });

    const lead_scores = dbLeads.map((l) => {
      const score = l.leadScore ?? 50;
      const tier = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B+' : 'B';
      return { lead_id: l.id, score, tier };
    });
    const avg =
      lead_scores.length > 0
        ? lead_scores.reduce((acc, curr) => acc + curr.score, 0) / lead_scores.length
        : 0;

    return reply.status(200).send({
      lead_scores,
      average_score: Math.round(avg * 10) / 10,
    });
  });
}
