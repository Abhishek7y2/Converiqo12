import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../../../config/database';
import { leadService } from './lead.service';
import { createLeadSchema, queryLeadsSchema, updateLeadStatusSchema, updateLeadSchema } from './lead.schema';

export class LeadController {
  async getLeads(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const validatedQuery = queryLeadsSchema.parse(req.query || {});

    const result = await leadService.listLeads(tenantId, validatedQuery);
    return reply.status(200).send(result);
  }

  async getLead(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { leadId } = req.params as { leadId: string };

    const result = await leadService.getLeadById(tenantId, leadId);
    return reply.status(200).send(result);
  }

  async createLead(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const validatedBody = createLeadSchema.parse(req.body);

    const actor = {
      id: req.user?.userId,
      name: req.user?.email,
    };

    const result = await leadService.createLead(tenantId, validatedBody, actor);
    const statusCode = result.isDuplicate ? 200 : 201;

    return reply.status(statusCode).send(result);
  }

  async getLeadActivities(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { leadId } = req.params as { leadId: string };

    const result = await leadService.getLeadActivities(tenantId, leadId);
    return reply.status(200).send(result);
  }

  async updateLeadStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { leadId } = req.params as { leadId: string };
    const validatedBody = updateLeadStatusSchema.parse(req.body);

    const actor = {
      id: req.user?.userId,
      name: req.user?.email,
    };

    const result = await leadService.updateLeadStatus(
      tenantId,
      leadId,
      validatedBody.status,
      validatedBody.subStatus,
      validatedBody.remarks,
      actor
    );

    return reply.status(200).send(result);
  }

  async updateLead(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { leadId } = req.params as { leadId: string };
    const validatedBody = updateLeadSchema.parse(req.body);

    const actor = {
      id: req.user?.userId,
      name: req.user?.email,
    };

    const result = await leadService.updateLead(tenantId, leadId, validatedBody, actor);
    return reply.status(200).send(result);
  }

  async deleteLead(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { leadId } = req.params as { leadId: string };

    const actor = {
      id: req.user?.userId,
      name: req.user?.email,
    };

    const result = await leadService.deleteLead(tenantId, leadId, actor);
    return reply.status(200).send(result);
  }

  async getAccelerationKpis(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const [totalLeads, enrichedLeads, highIntentLeads, convertedLeads, deals] = await Promise.all([
      prisma.lead.count({ where: { tenantId } }),
      prisma.lead.count({
        where: {
          tenantId,
          OR: [{ email: { not: null } }, { phone: { not: null } }],
        },
      }),
      prisma.lead.count({
        where: {
          tenantId,
          leadScore: { gte: 70 },
        },
      }),
      prisma.lead.count({
        where: {
          tenantId,
          status: { in: ['CONVERTED', 'QUALIFIED'] },
        },
      }),
      prisma.deal.findMany({
        where: { tenantId },
        select: { wonReason: true, lostReason: true, createdAt: true, updatedAt: true },
        take: 200,
      }),
    ]);

    const wonDeals = deals.filter((d) => Boolean(d.wonReason)).length;
    const closedDeals = deals.filter((d) => Boolean(d.wonReason || d.lostReason)).length;

    const enrichmentMatchRate = totalLeads > 0 ? Math.round((enrichedLeads / totalLeads) * 1000) / 10 : 0;
    const aiCoverageRate = totalLeads > 0 ? Math.round(((highIntentLeads + convertedLeads) / Math.max(1, totalLeads)) * 1000) / 10 : 0;
    const winRateAccuracy = closedDeals > 0 ? Math.round((wonDeals / closedDeals) * 1000) / 10 : null;

    let velocityHours: number | null = null;
    if (deals.length > 0) {
      const avgMs =
        deals.reduce((acc, d) => acc + Math.max(0, d.updatedAt.getTime() - d.createdAt.getTime()), 0) /
        deals.length;
      velocityHours = Math.round((avgMs / 3600000) * 10) / 10;
    }

    return reply.status(200).send({
      success: true,
      data: {
        enrichment_match_rate: enrichmentMatchRate,
        enrichment_coverage_rate: enrichmentMatchRate,
        lead_to_opp_velocity_hours: velocityHours,
        ai_coverage_rate: Math.min(100, aiCoverageRate),
        win_rate_accuracy: winRateAccuracy,
        high_intent_count: highIntentLeads,
        high_intent_won: wonDeals,
        converted_count: convertedLeads,
        total_leads: totalLeads,
        targets: {
          enrichment_match_rate: 85,
          win_rate_accuracy: 90,
          sdr_research_hours_target: 2,
        },
      },
    });
  }

  async bulkUploadLeads(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const file = await (req as any).file?.();
    if (!file) {
      return reply.status(400).send({ success: false, message: 'No file uploaded' });
    }

    const buf = await file.toBuffer();
    const filename = String(file.filename || '').toLowerCase();
    let rows: Array<Record<string, string>> = [];

    const parseCsvLine = (line: string): string[] => {
      const cols: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cols.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cols.push(cur.trim());
      return cols;
    };

    if (filename.endsWith('.csv') || String(file.mimetype || '').includes('csv')) {
      const text = buf.toString('utf8').replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/).map((l: string) => l.trim()).filter(Boolean);
      if (lines.length >= 2) {
        const headers = parseCsvLine(lines[0]).map((h: string) => h.toLowerCase());
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          const row: Record<string, string> = {};
          headers.forEach((h: string, idx: number) => {
            row[h] = cols[idx] || '';
          });
          rows.push(row);
        }
      }
    } else {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const XLSX = require('xlsx');
        const wb = XLSX.read(buf, { type: 'buffer' });
        const firstSheet = wb.SheetNames[0];
        if (firstSheet) {
          const jsonRows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' }) as Array<Record<string, unknown>>;
          rows = jsonRows.map((r) => {
            const normalized: Record<string, string> = {};
            for (const [k, v] of Object.entries(r)) {
              normalized[k.trim().toLowerCase()] = String(v ?? '').trim();
            }
            return normalized;
          });
        }
      } catch {
        return reply.status(400).send({
          success: false,
          message: 'Binary Excel (.xlsx/.xls) parser is unavailable; please upload a .csv file.',
        });
      }
    }

    const actor = { id: req.user?.userId, name: req.user?.email };
    let created = 0;
    let skipped = 0;

    for (const r of rows.slice(0, 500)) {
      const name = r.name || r['full name'] || r['lead name'] || r.customer || '';
      const phone = r.phone || r['phone number'] || r.mobile || r.contact || '';
      const email = r.email || r['email address'] || '';
      if (!name && !phone && !email) {
        skipped++;
        continue;
      }
      try {
        const displayName = (name || phone || email).trim();
        const parts = displayName.split(/\s+/).filter(Boolean);
        const firstName = r.firstname || r['first name'] || parts[0] || 'Lead';
        const lastName = r.lastname || r['last name'] || parts.slice(1).join(' ') || undefined;
        await leadService.createLead(
          tenantId,
          {
            firstName,
            ...(lastName ? { lastName } : {}),
            name: displayName,
            ...(phone ? { phone } : {}),
            ...(email ? { email } : {}),
            source: r.source || 'BULK_UPLOAD',
          } as any,
          actor
        );
        created++;
      } catch {
        skipped++;
      }
    }

    return reply.status(200).send({
      success: true,
      data: { totalRows: rows.length, created, skipped },
      message: `Imported ${created} leads (${skipped} skipped).`,
    });
  }
}

export const leadController = new LeadController();
