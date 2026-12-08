import crypto from 'crypto';
import { prisma } from '../../config/database';
import { leadService } from '../crm/leads/lead.service';
import { operationsService } from '../crm/operations/operations.service';
import { redactPiiForStorage, sanitizeErrorMessage } from '../guardrails/guardrail.service';
import { detectFollowUpIntent } from './followup-intent.detector';
import { crmEventBus } from '../crm/events/crm-event-bus';
import { parseFollowUpTime } from './followup-time.parser';
import {
  BookingScheduleRequest,
  BookingScheduleResult,
  FollowUpIntentType,
  SpokenConfirmation,
} from './followup.types';

export function buildFollowUpIdempotencyKey(
  tenantId: string,
  callId: string,
  intentType: FollowUpIntentType,
  normalizedSlot: string
): string {
  return crypto
    .createHash('sha256')
    .update(`${tenantId}:${callId}:${intentType}:${normalizedSlot}`)
    .digest('hex');
}

function isPrismaUniqueError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'P2002'
  );
}

function buildSpokenConfirmation(
  intentType: FollowUpIntentType,
  scheduledAt: string | null,
  timezone: string,
  utterance?: string
): SpokenConfirmation | undefined {
  if (!scheduledAt) return undefined;
  const isHindiOrHinglish = Boolean(
    utterance && /\b(?:kal|aaj|subah|shaam|baje|kar|chahiye|mujhe|book\s+kar)\b/i.test(utterance)
  );
  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(scheduledAt));

  if (isHindiOrHinglish) {
    const label =
      intentType === 'DEMO_BOOKING'
        ? 'demo'
        : intentType === 'APPOINTMENT_BOOKING'
          ? 'appointment'
          : 'callback';
    return {
      language: 'hinglish',
      scheduledAtDisplay: formatted,
      text: `Maine aapka ${label} ${formatted} (${timezone}) ke liye schedule kar diya hai.`,
    };
  }

  const label =
    intentType === 'DEMO_BOOKING'
      ? 'demo'
      : intentType === 'APPOINTMENT_BOOKING'
        ? 'appointment'
        : 'follow-up callback';
  return {
    language: 'en',
    scheduledAtDisplay: formatted,
    text: `I have scheduled your ${label} for ${formatted} (${timezone}).`,
  };
}

export class FollowUpBookingService {
  /**
   * Resolves a tenant-scoped lead without ever fabricating missing customer names or phone numbers.
   */
  private async resolveVerifiedLead(request: BookingScheduleRequest): Promise<{
    leadId: string;
    contactName: string | null;
    contactPhone: string | null;
    contactEmail: string | null;
  } | null> {
    const { tenantId, customer } = request;
    const rawPhone = customer.phone?.trim() || customer.whatsappNumber?.trim() || null;

    if (customer.leadId) {
      const existing = await prisma.lead.findFirst({
        where: { id: customer.leadId, tenantId },
      });
      if (existing) {
        return {
          leadId: existing.id,
          contactName: existing.name ?? customer.name ?? null,
          contactPhone: existing.phone ?? rawPhone,
          contactEmail: existing.email ?? customer.email ?? null,
        };
      }
    }

    // Never create a customer-facing callback without an identifiable contact method
    if (!rawPhone && !customer.email) {
      return null;
    }

    const created = await leadService.createLead(
      tenantId,
      {
        name: customer.name?.trim() || undefined,
        phone: rawPhone || undefined,
        email: customer.email?.trim() || undefined,
        source: 'VOICE_BOT',
        policy: 're-enquire',
        notes: request.productSummary
          ? redactPiiForStorage(`Product interest: ${request.productSummary}`)
          : undefined,
      } as any,
      {
        id: request.actorId || 'voice-followup-engine',
        name: 'Voice Follow-Up Engine',
      }
    );

    const lead = created.lead;
    return {
      leadId: lead.id,
      contactName: lead.name ?? customer.name ?? null,
      contactPhone: lead.phone ?? rawPhone,
      contactEmail: lead.email ?? customer.email ?? null,
    };
  }

  async scheduleFromRequest(request: BookingScheduleRequest): Promise<BookingScheduleResult> {
    const timezone = request.timezone || 'Asia/Kolkata';

    // 1. Detect intent
    let intentType: FollowUpIntentType = request.intentType || 'NO_FOLLOWUP';
    if (request.utterance && !request.intentType) {
      const detected = detectFollowUpIntent(request.utterance, {
        callId: request.callId,
        sessionId: request.sessionId,
      });
      intentType = detected.intentType;

      if (detected.isNegated || detected.isHypothetical || detected.isQuoted || intentType === 'NO_FOLLOWUP') {
        return {
          success: false,
          scheduled: false,
          idempotentReplay: false,
          intentType: 'NO_FOLLOWUP',
          recordType: 'NONE',
          scheduledAt: null,
          timezone,
          status: 'REJECTED_NO_FOLLOWUP',
          errorCode: 'NO_FOLLOWUP_REQUESTED',
          errorMessage: 'Utterance did not express an actionable follow-up or booking request.',
        };
      }
    }

    if (intentType === 'NO_FOLLOWUP') {
      return {
        success: false,
        scheduled: false,
        idempotentReplay: false,
        intentType: 'NO_FOLLOWUP',
        recordType: 'NONE',
        scheduledAt: null,
        timezone,
        status: 'REJECTED_NO_FOLLOWUP',
      };
    }

    const isInternalTask =
      intentType === 'PURCHASE_INTEREST' || intentType === 'INTERNAL_SALES_FOLLOWUP';

    // 2. Parse or validate timestamp for customer-facing bookings
    let scheduledAt: string | null = request.scheduledAt ?? null;
    let normalizedSlot = scheduledAt ? scheduledAt.slice(0, 16) : 'INTERNAL_IMMEDIATE';

    if (!isInternalTask && !scheduledAt) {
      const parsed = parseFollowUpTime(request.utterance || '', intentType, {
        referenceTime: request.referenceTime ? new Date(request.referenceTime) : new Date(),
        timezone,
      });

      if (parsed.clarificationRequired || !parsed.scheduledAt) {
        return {
          success: false,
          scheduled: false,
          idempotentReplay: false,
          intentType,
          recordType: 'NONE',
          scheduledAt: null,
          timezone,
          status: 'CLARIFICATION_REQUIRED',
          clarificationRequired: true,
          clarificationReason: parsed.clarificationReason,
        };
      }

      scheduledAt = parsed.scheduledAt;
      normalizedSlot = parsed.normalizedSlot || scheduledAt.slice(0, 16);
    }

    // 3. Resolve verified tenant-scoped lead
    const resolvedLead = await this.resolveVerifiedLead(request);
    if (!resolvedLead) {
      return {
        success: false,
        scheduled: false,
        idempotentReplay: false,
        intentType,
        recordType: 'NONE',
        scheduledAt: null,
        timezone,
        status: 'CLARIFICATION_REQUIRED',
        clarificationRequired: true,
        clarificationReason: 'MISSING_CONTACT_IDENTITY',
        errorCode: 'MISSING_CONTACT_IDENTITY',
        errorMessage: 'Cannot schedule customer callback without verified phone or lead identity.',
      };
    }

    // 4. Deterministic SHA-256 idempotency check + P2002 race protection
    const idempotencyKey = buildFollowUpIdempotencyKey(
      request.tenantId,
      request.callId,
      intentType,
      normalizedSlot
    );

    const existingEvent = await prisma.entityJourneyEvent.findFirst({
      where: {
        tenantId: request.tenantId,
        entityType: 'LEAD',
        entityId: resolvedLead.leadId,
        idempotencyKey,
      },
    });

    if (existingEvent) {
      return this.buildReplayResult(existingEvent, intentType, scheduledAt, timezone, resolvedLead.leadId);
    }

    const safeNotes = redactPiiForStorage(
      [
        request.notes,
        request.productSummary ? `Product: ${request.productSummary}` : null,
        request.utterance ? `Utterance: ${request.utterance}` : null,
      ]
        .filter(Boolean)
        .join(' | ')
    );

    const actor = {
      id: request.actorId || 'voice-followup-engine',
      name: 'Voice Follow-Up Engine',
    };

    try {
      let recordType: BookingScheduleResult['recordType'] = 'FOLLOW_UP';
      let followupId: string | undefined;
      let taskId: string | undefined;
      let appointmentId: string | undefined;

      if (isInternalTask) {
        recordType = 'TASK';
        const task = await operationsService.createTask(
          request.tenantId,
          {
            title:
              intentType === 'PURCHASE_INTEREST'
                ? 'Voice Purchase Interest — Internal Sales Review'
                : 'Internal Sales Follow-Up Review',
            description: safeNotes || 'Customer expressed purchase interest on voice call.',
            priority: 'HIGH',
            status: 'TODO',
            linkedRecordType: 'lead',
            linkedRecordId: resolvedLead.leadId,
            leadId: resolvedLead.leadId,
          } as any,
          actor
        );
        taskId = task.id;
      } else if (intentType === 'APPOINTMENT_BOOKING' || intentType === 'DEMO_BOOKING') {
        recordType = 'APPOINTMENT';
        const dt = new Date(scheduledAt!);
        const startTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
        const appointment = await operationsService.createAppointment(
          request.tenantId,
          {
            contactName: resolvedLead.contactName || 'Verified Voice Caller',
            contactPhone: resolvedLead.contactPhone || undefined,
            contactEmail: resolvedLead.contactEmail || undefined,
            scheduledDate: dt,
            startTime,
            durationMinutes: 30,
            status: 'SCHEDULED',
            notes: safeNotes || `${intentType} booked via voice bot`,
            linkedRecordType: 'lead',
            linkedRecordId: resolvedLead.leadId,
            leadId: resolvedLead.leadId,
          } as any,
          actor
        );
        appointmentId = appointment.id;
      } else {
        recordType = 'FOLLOW_UP';
        const followUp = await operationsService.createFollowUp(
          request.tenantId,
          {
            title:
              intentType === 'PRICE_FOLLOWUP'
                ? 'Voice Price Confirmation Callback'
                : 'Voice Requested Customer Callback',
            type: 'CALL',
            status: 'PLANNED',
            scheduledAt: new Date(scheduledAt!),
            notes: safeNotes || `${intentType} scheduled via voice bot`,
            reason: intentType,
            contactName: resolvedLead.contactName || undefined,
            contactPhone: resolvedLead.contactPhone || undefined,
            contactEmail: resolvedLead.contactEmail || undefined,
            linkedRecordType: 'lead',
            linkedRecordId: resolvedLead.leadId,
            leadId: resolvedLead.leadId,
          } as any,
          actor
        );
        followupId = followUp.id;
      }

      const journeyEvent = await prisma.entityJourneyEvent.create({
        data: {
          tenantId: request.tenantId,
          entityType: 'LEAD',
          entityId: resolvedLead.leadId,
          eventType: isInternalTask ? 'VOICE_INTERNAL_SALES_TASK_CREATED' : 'VOICE_FOLLOWUP_SCHEDULED',
          newState: isInternalTask ? 'TASK_CREATED' : 'SCHEDULED',
          actorId: actor.id,
          actorName: actor.name,
          description: `${intentType} persisted (${recordType})`,
          idempotencyKey,
          metadata: JSON.stringify({
            callId: request.callId,
            sessionId: request.sessionId,
            intentType,
            recordType,
            followupId,
            taskId,
            appointmentId,
            scheduledAt,
            timezone,
          }),
        },
      });

      await prisma.leadActivity.create({
        data: {
          tenantId: request.tenantId,
          leadId: resolvedLead.leadId,
          actorId: actor.id,
          actorName: actor.name,
          eventType: isInternalTask ? 'VOICE_PURCHASE_TASK' : 'VOICE_FOLLOWUP_BOOKED',
          description: isInternalTask
            ? 'Created internal sales follow-up task (no customer callback scheduled).'
            : `Scheduled ${intentType} for ${scheduledAt} (${timezone}).`,
          metadata: JSON.stringify({
            idempotencyKey,
            followupId,
            taskId,
            appointmentId,
          }),
        },
      });

      crmEventBus.publish({
        tenantId: request.tenantId,
        event: isInternalTask
          ? 'crm.task.created'
          : recordType === 'APPOINTMENT'
            ? 'crm.appointment.scheduled'
            : 'crm.followup.scheduled',
        entityId: (taskId || appointmentId || followupId || resolvedLead.leadId)!,
        entityType: isInternalTask
          ? 'task'
          : recordType === 'APPOINTMENT'
            ? 'appointment'
            : 'followup',
        dedupeKey: idempotencyKey,
        data: {
          leadId: resolvedLead.leadId,
          intentType,
          recordType,
          scheduledAt,
          timezone,
        },
      });

      return {
        success: true,
        scheduled: !isInternalTask,
        idempotentReplay: false,
        intentType,
        recordType,
        followupId,
        taskId,
        appointmentId,
        leadId: resolvedLead.leadId,
        journeyEventId: journeyEvent.id,
        idempotencyKey,
        scheduledAt,
        timezone,
        status: isInternalTask ? 'TASK_CREATED' : 'SCHEDULED',
        spokenConfirmation: isInternalTask
          ? undefined
          : buildSpokenConfirmation(intentType, scheduledAt, timezone, request.utterance),
      };
    } catch (err) {
      if (isPrismaUniqueError(err)) {
        const concurrentEvent = await prisma.entityJourneyEvent.findFirst({
          where: {
            tenantId: request.tenantId,
            entityType: 'LEAD',
            entityId: resolvedLead.leadId,
            idempotencyKey,
          },
        });
        if (concurrentEvent) {
          return this.buildReplayResult(
            concurrentEvent,
            intentType,
            scheduledAt,
            timezone,
            resolvedLead.leadId
          );
        }
      }

      return {
        success: false,
        scheduled: false,
        idempotentReplay: false,
        intentType,
        recordType: 'NONE',
        scheduledAt: null,
        timezone,
        status: 'FAILED',
        errorCode: 'BOOKING_PERSISTENCE_FAILED',
        errorMessage: sanitizeErrorMessage(err),
      };
    }
  }

  private buildReplayResult(
    event: { id: string; metadata?: string | null; idempotencyKey?: string | null },
    intentType: FollowUpIntentType,
    scheduledAt: string | null,
    timezone: string,
    leadId: string
  ): BookingScheduleResult {
    let meta: Record<string, unknown> = {};
    if (event.metadata) {
      try {
        meta = JSON.parse(event.metadata);
      } catch {
        meta = {};
      }
    }

    const recordType = (meta.recordType as BookingScheduleResult['recordType']) || 'FOLLOW_UP';
    const isInternalTask = recordType === 'TASK';

    return {
      success: true,
      scheduled: !isInternalTask,
      idempotentReplay: true,
      intentType,
      recordType,
      followupId: typeof meta.followupId === 'string' ? meta.followupId : undefined,
      taskId: typeof meta.taskId === 'string' ? meta.taskId : undefined,
      appointmentId: typeof meta.appointmentId === 'string' ? meta.appointmentId : undefined,
      leadId,
      journeyEventId: event.id,
      idempotencyKey: event.idempotencyKey || undefined,
      scheduledAt: typeof meta.scheduledAt === 'string' ? meta.scheduledAt : scheduledAt,
      timezone: typeof meta.timezone === 'string' ? meta.timezone : timezone,
      status: isInternalTask ? 'TASK_CREATED' : 'SCHEDULED',
    };
  }
}

export const followUpBookingService = new FollowUpBookingService();
