import { prisma } from '../../../config/database';

export class AnalyticsService {
  /**
   * Compute tenant-scoped CRM overview analytics based on persisted lead data.
   */
  async getOverviewAnalytics(tenantId: string, timeframe: string = 'All Time') {
    const now = new Date();
    let startDate: Date | undefined;

    if (timeframe === 'Today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (timeframe === 'Yesterday') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    } else if (timeframe === 'Last 7 Days') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeframe === 'This Month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (timeframe === 'Last 30 Days') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const where: any = {
      tenantId, // Strict multi-tenant scope
    };

    if (startDate) {
      where.createdAt = { gte: startDate };
    }

    // Execute aggregated group counts in parallel
    const [
      totalCount,
      freshCount,
      untouchedCount,
      contactedCount,
      interestedCount,
      qualifiedCount,
      convertedCount,
      lostCount,
      revivedCount,
      reEnquiredCount,
      highScoreCount,
    ] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.count({ where: { ...where, status: 'FRESH' } }),
      prisma.lead.count({ where: { ...where, status: 'UNTOUCHED' } }),
      prisma.lead.count({ where: { ...where, status: 'CONTACTED' } }),
      prisma.lead.count({ where: { ...where, status: 'INTERESTED' } }),
      prisma.lead.count({ where: { ...where, status: 'QUALIFIED' } }),
      prisma.lead.count({ where: { ...where, status: 'CONVERTED' } }),
      prisma.lead.count({ where: { ...where, status: 'LOST' } }),
      prisma.lead.count({ where: { ...where, status: 'REVIVED' } }),
      prisma.lead.count({ where: { ...where, reEnquiredCount: { gt: 0 } } }),
      prisma.lead.count({ where: { ...where, leadScore: { gte: 70 } } }),
    ]);

    const conversionRate = totalCount > 0 ? parseFloat(((convertedCount / totalCount) * 100).toFixed(1)) : 0;

    return {
      success: true,
      timeframe,
      tenantId,
      metrics: {
        total: totalCount,
        fresh: freshCount,
        untouched: untouchedCount,
        contacted: contactedCount,
        interested: interestedCount,
        qualified: qualifiedCount,
        closed: convertedCount,
        converted: convertedCount,
        lost: lostCount,
        revived: revivedCount,
        reEnquired: reEnquiredCount,
        reenquired: reEnquiredCount, // Match frontend casing
        hotLeads: highScoreCount,
        conversionRate,
      },
      computedAt: new Date().toISOString(),
    };
  }
}

export const analyticsService = new AnalyticsService();
