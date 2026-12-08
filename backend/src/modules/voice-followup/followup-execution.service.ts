import { prisma } from '../../config/database';
import { tenantIsolation } from '../voice/tenancy/tenant-isolation';
import { FollowUpExecutionOutcome, ScheduledFollowUpJobPayload } from './followup.types';

export interface OutboundDialerAdapter {
  placeOutboundFollowUpCall(params: {
    tenantId: string;
    toPhone: string;
    leadId: string;
    followupId?: string;
    appointmentId?: string;
    idempotencyKey: string;
  }): Promise<{ providerCallSid: string }>;
}

const BUSINESS_HOUR_START = 9; // 09:00 IST
const BUSINESS_HOUR_END = 20; // 20:00 IST

export function isWithinBusinessHours(
  date: Date,
  timeZone = 'Asia/Kolkata'
): { withinHours: boolean; localHour: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hour12: false,
  });
  let hour = Number(formatter.format(date));
  if (hour === 24) hour = 0;
  return {
    withinHours: hour >= BUSINESS_HOUR_START && hour < BUSINESS_HOUR_END,
    localHour: hour,
  };
}

export function computeNextBusinessWindowIso(
  date: Date,
  timeZone = 'Asia/Kolkata'
): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });
  const parts: Record<string, string> = {};
  for (const p of formatter.formatToParts(date)) {
    parts[p.type] = p.value;
  }
  let hour = Number(parts.hour);
  if (hour === 24) hour = 0;
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);

  const deltaDays = hour >= BUSINESS_HOUR_END ? 1 : 0;
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}T09:00:00+05:30`;
}

export class FollowUpExecutionService {
  private dialerAdapter: OutboundDialerAdapter | null = null;

  setDialerAdapter(adapter: OutboundDialerAdapter | null): void {
    this.dialerAdapter = adapter;
  }

  async executeScheduledFollowUp(
    payload: ScheduledFollowUpJobPayload,
    now = new Date()
  ): Promise<FollowUpExecutionOutcome> {
    const timezone = payload.timezone || 'Asia/Kolkata';

    // 1. Enforce business-hours guard
    const { withinHours } = isWithinBusinessHours(now, timezone);
    if (!withinHours) {
      return {
        executed: false,
        skipped: true,
        skipReason: 'OUTSIDE_BUSINESS_HOURS',
        rescheduledTo: computeNextBusinessWindowIso(now, timezone),
        executedAt: now.toISOString(),
      };
    }

    // 2. Revalidate persisted CRM status before dialing
    if (payload.followupId) {
      const followUp = await prisma.followUp.findFirst({
        where: { id: payload.followupId, tenantId: payload.tenantId },
      });
      const statusUpper = followUp ? String(followUp.status).toUpperCase() : '';
      if (!followUp || statusUpper === 'CANCELLED') {
        return {
          executed: false,
          skipped: true,
          skipReason: 'CANCELLED',
          executedAt: now.toISOString(),
        };
      }
      if (statusUpper === 'DONE' || statusUpper === 'COMPLETED') {
        return {
          executed: false,
          skipped: true,
          skipReason: 'ALREADY_COMPLETED',
          executedAt: now.toISOString(),
        };
      }
    }

    if (payload.appointmentId) {
      const appt = await prisma.appointment.findFirst({
        where: { id: payload.appointmentId, tenantId: payload.tenantId },
      });
      if (!appt || appt.status.toUpperCase() === 'CANCELLED') {
        return {
          executed: false,
          skipped: true,
          skipReason: 'CANCELLED',
          executedAt: now.toISOString(),
        };
      }
      if (appt.status.toUpperCase() === 'COMPLETED') {
        return {
          executed: false,
          skipped: true,
          skipReason: 'ALREADY_COMPLETED',
          executedAt: now.toISOString(),
        };
      }
    }

    if (!payload.targetPhone) {
      return {
        executed: false,
        skipped: true,
        skipReason: 'MISSING_CONTACT',
        executedAt: now.toISOString(),
      };
    }

    // 3. Enforce tenant concurrency control
    const slot = await tenantIsolation.acquireCallSlot(payload.tenantId, payload.jobId);
    if (!slot.allowed) {
      return {
        executed: false,
        skipped: true,
        skipReason: 'CONCURRENCY_LIMIT',
        executedAt: now.toISOString(),
      };
    }

    try {
      // 4. Safe test/no-live-dialer guard: never place real PSTN calls unless explicitly enabled
      if (!this.dialerAdapter) {
        return {
          executed: false,
          skipped: true,
          skipReason: 'TEST_SAFE_MODE',
          executedAt: now.toISOString(),
        };
      }

      const dialResult = await this.dialerAdapter.placeOutboundFollowUpCall({
        tenantId: payload.tenantId,
        toPhone: payload.targetPhone,
        leadId: payload.leadId,
        followupId: payload.followupId,
        appointmentId: payload.appointmentId,
        idempotencyKey: payload.idempotencyKey,
      });

      return {
        executed: true,
        skipped: false,
        providerCallSid: dialResult.providerCallSid,
        executedAt: now.toISOString(),
      };
    } finally {
      await tenantIsolation.releaseCallSlot(payload.tenantId, payload.jobId);
    }
  }
}

export const followUpExecutionService = new FollowUpExecutionService();
