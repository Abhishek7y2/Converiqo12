import { prisma } from '../../config/database';
import { followUpBookingService } from './followup-booking.service';
import { ReconciliationSummary } from './followup.types';

/**
 * Durable reconciliation service that scans persisted EntityJourneyEvent records
 * so missed in-memory purchase-intent events after process restarts are safely converted
 * into idempotent internal sales-review tasks.
 */
export class FollowUpReconciliationService {
  async reconcilePendingPurchaseEvents(
    tenantId: string,
    limit = 100
  ): Promise<ReconciliationSummary> {
    const events = await prisma.entityJourneyEvent.findMany({
      where: {
        tenantId,
        eventType: 'VOICE_PURCHASE_LEAD_CREATED',
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    const summary: ReconciliationSummary = {
      scannedEvents: events.length,
      reconciledTasks: 0,
      skippedDuplicates: 0,
      failedEvents: 0,
    };

    for (const ev of events) {
      let meta: Record<string, unknown> = {};
      if (ev.metadata) {
        try {
          meta = JSON.parse(ev.metadata);
        } catch {
          meta = {};
        }
      }

      const callId =
        typeof meta.callId === 'string' && meta.callId.length > 0
          ? meta.callId
          : ev.id;

      const result = await followUpBookingService.scheduleFromRequest({
        tenantId,
        callId,
        sessionId: typeof meta.sessionId === 'string' ? meta.sessionId : undefined,
        intentType: 'INTERNAL_SALES_FOLLOWUP',
        customer: {
          leadId: ev.entityId,
        },
        productSummary: typeof meta.productSummary === 'string' ? meta.productSummary : undefined,
        notes: `Reconciled journey event ${ev.id}`,
      });

      if (!result.success) {
        summary.failedEvents += 1;
      } else if (result.idempotentReplay) {
        summary.skippedDuplicates += 1;
      } else {
        summary.reconciledTasks += 1;
      }
    }

    return summary;
  }
}

export const followUpReconciliationService = new FollowUpReconciliationService();
