import { describe, it, expect, beforeEach, vi } from 'vitest';
import Fastify from 'fastify';

// In-memory mock stores (never touch real DB or real PSTN/Twilio)
const mockState = vi.hoisted(() => ({
  leads: new Map<string, any>(),
  followUps: new Map<string, any>(),
  appointments: new Map<string, any>(),
  tasks: new Map<string, any>(),
  journeyEvents: new Map<string, any>(),
  activities: [] as any[],
  simulateP2002Once: false,
  seq: 1,
}));

vi.mock('../src/config/database', () => ({
  prisma: {
    lead: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const item of mockState.leads.values()) {
          if (item.id === where.id && item.tenantId === where.tenantId) return item;
        }
        return null;
      }),
    },
    followUp: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const item of mockState.followUps.values()) {
          if (item.id === where.id && item.tenantId === where.tenantId) return item;
        }
        return null;
      }),
    },
    appointment: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const item of mockState.appointments.values()) {
          if (item.id === where.id && item.tenantId === where.tenantId) return item;
        }
        return null;
      }),
    },
    task: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const item of mockState.tasks.values()) {
          if (item.id === where.id && item.tenantId === where.tenantId) return item;
        }
        return null;
      }),
    },
    entityJourneyEvent: {
      findFirst: vi.fn(async ({ where }: any) => {
        for (const ev of mockState.journeyEvents.values()) {
          if (
            ev.tenantId === where.tenantId &&
            ev.entityType === where.entityType &&
            ev.entityId === where.entityId &&
            ev.idempotencyKey === where.idempotencyKey
          ) {
            return ev;
          }
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return Array.from(mockState.journeyEvents.values()).filter(
          (ev) => ev.tenantId === where.tenantId && ev.eventType === where.eventType
        );
      }),
      create: vi.fn(async ({ data }: any) => {
        if (mockState.simulateP2002Once) {
          mockState.simulateP2002Once = false;
          const err: any = new Error('Unique constraint failed');
          err.code = 'P2002';
          throw err;
        }
        const id = `je-${mockState.seq++}`;
        const record = { id, createdAt: new Date(), ...data };
        mockState.journeyEvents.set(id, record);
        return record;
      }),
    },
    leadActivity: {
      create: vi.fn(async ({ data }: any) => {
        const record = { id: `act-${mockState.seq++}`, ...data };
        mockState.activities.push(record);
        return record;
      }),
    },
  },
}));

vi.mock('../src/modules/crm/leads/lead.service', () => ({
  leadService: {
    createLead: vi.fn(async (tenantId: string, input: any) => {
      for (const existing of mockState.leads.values()) {
        if (existing.tenantId === tenantId && existing.phone && existing.phone === input.phone) {
          return { success: true, isDuplicate: true, lead: existing };
        }
      }
      const id = `lead-${mockState.seq++}`;
      const lead = {
        id,
        tenantId,
        name: input.name || null,
        phone: input.phone || null,
        email: input.email || null,
        status: 'FRESH',
      };
      mockState.leads.set(id, lead);
      return { success: true, isDuplicate: false, lead };
    }),
  },
}));

vi.mock('../src/modules/crm/operations/operations.service', () => ({
  operationsService: {
    createFollowUp: vi.fn(async (tenantId: string, input: any) => {
      const id = `fu-${mockState.seq++}`;
      const record = { id, tenantId, status: input.status || 'PLANNED', ...input };
      mockState.followUps.set(id, record);
      return record;
    }),
    createAppointment: vi.fn(async (tenantId: string, input: any) => {
      const id = `appt-${mockState.seq++}`;
      const record = { id, tenantId, status: input.status || 'SCHEDULED', ...input };
      mockState.appointments.set(id, record);
      return record;
    }),
    createTask: vi.fn(async (tenantId: string, input: any) => {
      const id = `task-${mockState.seq++}`;
      const record = { id, tenantId, status: input.status || 'TODO', ...input };
      mockState.tasks.set(id, record);
      return record;
    }),
  },
}));

vi.mock('../src/middleware/authMiddleware', () => ({
  authenticate: vi.fn(async (req: any, reply: any) => {
    const auth = req.headers['authorization'];
    if (!auth) {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
    req.user = { userId: req.headers['x-user-id'] || 'user-1', email: 'agent@converiqo.ai' };
  }),
}));

vi.mock('../src/middleware/tenantGuard', () => ({
  tenantGuard: vi.fn(async (req: any, reply: any) => {
    const tenantId = req.headers['x-tenant-id'];
    if (!tenantId) {
      return reply.status(403).send({ error: 'Tenant required' });
    }
    const perms = String(req.headers['x-permissions'] || 'followups:write,followups:read')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    req.tenant = { id: tenantId, permissions: perms };
  }),
}));

import {
  detectFollowUpIntent,
  parseFollowUpTime,
  followUpBookingService,
  followUpEventBridge,
  followUpReconciliationService,
  followUpSchedulerService,
  followUpSchedulerWorker,
  followUpExecutionService,
  computeBackoffWithJitterMs,
  isWithinBusinessHours,
  voiceFollowupRoutes,
  buildFollowUpIdempotencyKey,
} from '../src/modules/voice-followup';
import { voicePurchaseLeadBus } from '../src/modules/voice/voice-purchase-lead.service';

// Fixed reference time: 2026-12-07 14:00:00 +05:30 (Monday)
const REF_TIME = new Date('2026-12-07T14:00:00+05:30');

describe('Sprint 09.9.24 — Voice Follow-Up & Booking Engine', () => {
  beforeEach(() => {
    mockState.leads.clear();
    mockState.followUps.clear();
    mockState.appointments.clear();
    mockState.tasks.clear();
    mockState.journeyEvents.clear();
    mockState.activities = [];
    mockState.simulateP2002Once = false;
    mockState.seq = 1;
    followUpEventBridge.stop();
    followUpSchedulerService.clearInMemoryJobs();
    followUpExecutionService.setDialerAdapter(null);
  });

  // 1-10: Multilingual Intent Detection
  it('1. detects English callback request', () => {
    const res = detectFollowUpIntent('Schedule a callback tomorrow at 3 PM.');
    expect(res.intentType).toBe('CUSTOMER_CALLBACK');
    expect(res.requiresCustomerCallback).toBe(true);
  });

  it('2. detects Hindi callback request', () => {
    const res = detectFollowUpIntent('Kal subah 11 baje call kar lena.');
    expect(res.intentType).toBe('CUSTOMER_CALLBACK');
    expect(res.requiresCustomerCallback).toBe(true);
  });

  it('3. detects Hinglish callback & price follow-up requests', () => {
    const cb = detectFollowUpIntent('Tomorrow mujhe callback karna.');
    expect(cb.intentType).toBe('CUSTOMER_CALLBACK');

    const price = detectFollowUpIntent('Price confirm karke WhatsApp kar dena.');
    expect(price.intentType).toBe('PRICE_FOLLOWUP');
    expect(price.requiresCustomerCallback).toBe(true);
  });

  it('4. detects demo booking in Hinglish and English', () => {
    const hi = detectFollowUpIntent('Friday ko demo book kar do.');
    expect(hi.intentType).toBe('DEMO_BOOKING');
    expect(hi.requiresCustomerCallback).toBe(true);

    const en = detectFollowUpIntent('Book a demo on Friday at 11 AM.');
    expect(en.intentType).toBe('DEMO_BOOKING');
  });

  it('5. detects appointment booking', () => {
    const res = detectFollowUpIntent('Schedule an appointment tomorrow at 3 PM.');
    expect(res.intentType).toBe('APPOINTMENT_BOOKING');
    expect(res.requiresCustomerCallback).toBe(true);
  });

  it('6. handles negation ("Mujhe callback nahi chahiye") as NO_FOLLOWUP', () => {
    const hi = detectFollowUpIntent('Mujhe callback nahi chahiye.');
    expect(hi.intentType).toBe('NO_FOLLOWUP');
    expect(hi.isNegated).toBe(true);
    expect(hi.requiresCustomerCallback).toBe(false);

    const en = detectFollowUpIntent("Don't call me back.");
    expect(en.intentType).toBe('NO_FOLLOWUP');
    expect(en.isNegated).toBe(true);
  });

  it('7. handles hypothetical statements as NO_FOLLOWUP', () => {
    const res = detectFollowUpIntent('Suppose I wanted a callback tomorrow at 3 PM?');
    expect(res.intentType).toBe('NO_FOLLOWUP');
    expect(res.isHypothetical).toBe(true);
    expect(res.requiresCustomerCallback).toBe(false);
  });

  it('8. handles quoted speech as NO_FOLLOWUP', () => {
    const res = detectFollowUpIntent('He said "call me tomorrow at 11 AM"');
    expect(res.intentType).toBe('NO_FOLLOWUP');
    expect(res.isQuoted).toBe(true);
    expect(res.requiresCustomerCallback).toBe(false);
  });

  it('9. flags conditional requests without auto-scheduling unconditional callback', () => {
    const res = detectFollowUpIntent('Only if the discount is approved, call me tomorrow at 3 PM.');
    expect(res.isConditional).toBe(true);
    expect(res.requiresCustomerCallback).toBe(false);
  });

  it('10. separates PURCHASE_INTEREST from customer callback', () => {
    const res = detectFollowUpIntent('I want to buy this product.');
    expect(res.intentType).toBe('PURCHASE_INTEREST');
    expect(res.requiresCustomerCallback).toBe(false);
    expect(res.requiresInternalTask).toBe(true);
  });

  // 11-16: Timezone-Safe Time Parsing
  it('11. parses "Kal subah 11 baje" to next day 11:00 Asia/Kolkata', () => {
    const res = parseFollowUpTime('Kal subah 11 baje call kar lena.', 'CUSTOMER_CALLBACK', {
      referenceTime: REF_TIME,
      timezone: 'Asia/Kolkata',
    });
    expect(res.clarificationRequired).toBe(false);
    expect(res.scheduledAt).toBe('2026-12-08T11:00:00+05:30');
    expect(res.timezone).toBe('Asia/Kolkata');
  });

  it('12. parses "Aaj shaam 5 baje" to same day 17:00 Asia/Kolkata', () => {
    const res = parseFollowUpTime('Aaj shaam 5 baje phone karna.', 'CUSTOMER_CALLBACK', {
      referenceTime: REF_TIME,
      timezone: 'Asia/Kolkata',
    });
    expect(res.clarificationRequired).toBe(false);
    expect(res.scheduledAt).toBe('2026-12-07T17:00:00+05:30');
  });

  it('13. parses "Tomorrow at 3 PM" and "Friday at 11 AM" accurately', () => {
    const tom = parseFollowUpTime('Tomorrow at 3 PM', 'CUSTOMER_CALLBACK', {
      referenceTime: REF_TIME,
      timezone: 'Asia/Kolkata',
    });
    expect(tom.scheduledAt).toBe('2026-12-08T15:00:00+05:30');

    const fri = parseFollowUpTime('Friday at 11 AM', 'DEMO_BOOKING', {
      referenceTime: REF_TIME,
      timezone: 'Asia/Kolkata',
    });
    // Dec 7 2026 is Monday -> upcoming Friday is Dec 11 2026
    expect(fri.scheduledAt).toBe('2026-12-11T11:00:00+05:30');
  });

  it('14. marks "Baad mein" as UNCERTAIN_EXPRESSION requiring clarification', () => {
    const res = parseFollowUpTime('Mujhe baad mein baat karni hai.', 'CUSTOMER_CALLBACK', {
      referenceTime: REF_TIME,
    });
    expect(res.scheduledAt).toBeNull();
    expect(res.timeUncertain).toBe(true);
    expect(res.clarificationRequired).toBe(true);
    expect(res.clarificationReason).toBe('UNCERTAIN_EXPRESSION');
  });

  it('15. marks "Subah" without specific hour as TIME_NOT_SPECIFIED', () => {
    const res = parseFollowUpTime('Kal subah call karna.', 'CUSTOMER_CALLBACK', {
      referenceTime: REF_TIME,
    });
    expect(res.scheduledAt).toBeNull();
    expect(res.clarificationRequired).toBe(true);
    expect(res.clarificationReason).toBe('TIME_NOT_SPECIFIED');
  });

  it('16. marks ambiguous "5 o\'clock" without AM/PM as AM_PM_AMBIGUOUS', () => {
    const res = parseFollowUpTime("Call me tomorrow at 5 o'clock.", 'CUSTOMER_CALLBACK', {
      referenceTime: REF_TIME,
    });
    expect(res.scheduledAt).toBeNull();
    expect(res.clarificationRequired).toBe(true);
    expect(res.clarificationReason).toBe('AM_PM_AMBIGUOUS');
  });

  it('17. rejects past scheduling timestamps with PAST_TIME', () => {
    const eveningRef = new Date('2026-12-07T19:00:00+05:30');
    const res = parseFollowUpTime('Aaj shaam 5 baje phone karna.', 'CUSTOMER_CALLBACK', {
      referenceTime: eveningRef,
    });
    expect(res.scheduledAt).toBeNull();
    expect(res.clarificationRequired).toBe(true);
    expect(res.clarificationReason).toBe('PAST_TIME');
  });

  // 18-23: Booking Service, Idempotency, PII & Guardrails
  it('18. persists FollowUp for Hindi callback & returns Hinglish spoken confirmation', async () => {
    const result = await followUpBookingService.scheduleFromRequest({
      tenantId: 'tenant-1',
      callId: 'CA123',
      utterance: 'Kal subah 11 baje call kar lena.',
      referenceTime: REF_TIME.toISOString(),
      customer: { name: 'Rohan', phone: '+919876543210' },
      productSummary: 'Enterprise CRM Plan',
    });

    expect(result.success).toBe(true);
    expect(result.scheduled).toBe(true);
    expect(result.recordType).toBe('FOLLOW_UP');
    expect(result.followupId).toBeDefined();
    expect(result.scheduledAt).toBe('2026-12-08T11:00:00+05:30');
    expect(result.spokenConfirmation?.language).toBe('hinglish');
    expect(mockState.followUps.size).toBe(1);
    expect(mockState.activities.length).toBe(1);
  });

  it('19. persists Appointment for DEMO_BOOKING and never marks lead CONVERTED', async () => {
    const result = await followUpBookingService.scheduleFromRequest({
      tenantId: 'tenant-1',
      callId: 'CA124',
      utterance: 'Friday at 11 AM book a demo.',
      referenceTime: REF_TIME.toISOString(),
      customer: { name: 'Priya', phone: '+919811112222' },
    });

    expect(result.success).toBe(true);
    expect(result.recordType).toBe('APPOINTMENT');
    expect(result.appointmentId).toBeDefined();
    const lead = mockState.leads.get(result.leadId!);
    expect(lead.status).toBe('FRESH'); // Never CONVERTED
  });

  it('20. refuses callback when verified phone/lead identity is missing (never invents phone/name)', async () => {
    const result = await followUpBookingService.scheduleFromRequest({
      tenantId: 'tenant-1',
      callId: 'CA125',
      utterance: 'Kal subah 11 baje call kar lena.',
      referenceTime: REF_TIME.toISOString(),
      customer: {},
    });

    expect(result.success).toBe(false);
    expect(result.status).toBe('CLARIFICATION_REQUIRED');
    expect(result.clarificationReason).toBe('MISSING_CONTACT_IDENTITY');
    expect(mockState.leads.size).toBe(0);
    expect(mockState.followUps.size).toBe(0);
  });

  it('21. enforces deterministic SHA-256 idempotency replay without duplicate CRM writes', async () => {
    const req = {
      tenantId: 'tenant-1',
      callId: 'CA126',
      utterance: 'Tomorrow at 3 PM schedule a callback.',
      referenceTime: REF_TIME.toISOString(),
      customer: { name: 'Amit', phone: '+919800001111' },
    };

    const first = await followUpBookingService.scheduleFromRequest(req);
    const second = await followUpBookingService.scheduleFromRequest(req);

    expect(first.success).toBe(true);
    expect(first.idempotentReplay).toBe(false);
    expect(second.success).toBe(true);
    expect(second.idempotentReplay).toBe(true);
    expect(second.followupId).toBe(first.followupId);
    expect(mockState.followUps.size).toBe(1);
  });

  it('22. catches concurrent Prisma P2002 unique constraint conflict and returns existing record', async () => {
    const leadId = 'lead-existing-1';
    mockState.leads.set(leadId, {
      id: leadId,
      tenantId: 'tenant-1',
      name: 'Neha',
      phone: '+919999888877',
      status: 'FRESH',
    });

    const idempotencyKey = buildFollowUpIdempotencyKey(
      'tenant-1',
      'CA127',
      'CUSTOMER_CALLBACK',
      '2026-12-08T15:00+05:30'
    );

    mockState.simulateP2002Once = true;

    // Pre-insert the winning concurrent event in store so findFirst after P2002 finds it
    const origFindFirst = (await import('../src/config/database')).prisma.entityJourneyEvent
      .findFirst as any;
    let calls = 0;
    origFindFirst.mockImplementationOnce(async () => null); // pre-check misses due to race
    origFindFirst.mockImplementationOnce(async () => ({
      id: 'je-winner',
      idempotencyKey,
      metadata: JSON.stringify({
        recordType: 'FOLLOW_UP',
        followupId: 'fu-winner',
        scheduledAt: '2026-12-08T15:00:00+05:30',
        timezone: 'Asia/Kolkata',
      }),
    }));

    const res = await followUpBookingService.scheduleFromRequest({
      tenantId: 'tenant-1',
      callId: 'CA127',
      utterance: 'Tomorrow at 3 PM schedule a callback.',
      referenceTime: REF_TIME.toISOString(),
      customer: { leadId },
    });

    expect(res.success).toBe(true);
    expect(res.idempotentReplay).toBe(true);
    expect(res.followupId).toBe('fu-winner');
    void calls;
  });

  // 23-24: Event Bridge & Durable Reconciliation
  it('23. event bridge creates INTERNAL_SALES_FOLLOWUP task only on voicePurchaseLeadBus event', async () => {
    mockState.leads.set('lead-pi-1', {
      id: 'lead-pi-1',
      tenantId: 'tenant-1',
      name: 'Karan',
      phone: '+919822223333',
      status: 'FRESH',
    });

    followUpEventBridge.start();
    expect(followUpEventBridge.isSubscribed()).toBe(true);

    voicePurchaseLeadBus.emit('lead.purchase_intent.created', {
      eventType: 'VOICE_PURCHASE_LEAD_CREATED',
      tenantId: 'tenant-1',
      leadId: 'lead-pi-1',
      callId: 'CA-PI-1',
      sessionId: 'sess-1',
      purchaseIntentEventId: 'pie-1',
      assignedAgentId: 'agent-1',
      customerWhatsAppNumber: '+919822223333',
      productSummary: 'Converiqo Pro',
      consentStatus: 'GRANTED',
      verifiedQuoteReference: 'Q-100',
      createdAt: new Date().toISOString(),
    });

    await new Promise((r) => setTimeout(r, 25));
    expect(mockState.tasks.size).toBe(1);
    expect(mockState.followUps.size).toBe(0); // Never schedules customer callback from purchase intent
  });

  it('24. reconciliation service idempotently recovers missed purchase-intent journey events', async () => {
    mockState.leads.set('lead-rec-1', {
      id: 'lead-rec-1',
      tenantId: 'tenant-1',
      name: 'Sonia',
      phone: '+919833334444',
      status: 'FRESH',
    });
    mockState.journeyEvents.set('je-pi-1', {
      id: 'je-pi-1',
      tenantId: 'tenant-1',
      entityType: 'LEAD',
      entityId: 'lead-rec-1',
      eventType: 'VOICE_PURCHASE_LEAD_CREATED',
      metadata: JSON.stringify({ callId: 'CA-REC-1', productSummary: 'Annual Plan' }),
      createdAt: new Date(),
    });

    const firstRun = await followUpReconciliationService.reconcilePendingPurchaseEvents('tenant-1');
    const secondRun = await followUpReconciliationService.reconcilePendingPurchaseEvents('tenant-1');

    expect(firstRun.reconciledTasks).toBe(1);
    expect(secondRun.skippedDuplicates).toBe(1);
    expect(mockState.tasks.size).toBe(1);
  });

  // 25-27: Scheduler, Business Hours, Execution Revalidation & Dialer Adapter
  it('25. scheduler deduplicates jobs by idempotency key and computes bounded backoff with jitter', async () => {
    const jobPayload = {
      tenantId: 'tenant-1',
      leadId: 'lead-1',
      followupId: 'fu-1',
      intentType: 'CUSTOMER_CALLBACK' as const,
      scheduledAt: '2026-12-08T11:00:00+05:30',
      timezone: 'Asia/Kolkata',
      targetPhone: '+919876543210',
      idempotencyKey: 'idem-abc',
    };

    const j1 = await followUpSchedulerService.scheduleCallbackJob(jobPayload, REF_TIME.getTime());
    const j2 = await followUpSchedulerService.scheduleCallbackJob(jobPayload, REF_TIME.getTime());

    expect(j1.jobId).toBe(j2.jobId);
    expect(followUpSchedulerService.getInMemoryJobs().length).toBe(1);

    const backoff = computeBackoffWithJitterMs(2, 1000, 5000);
    expect(backoff).toBeGreaterThanOrEqual(2000);
    expect(backoff).toBeLessThanOrEqual(2500);
  });

  it('26. execution service blocks dialing outside IST business hours (09:00-20:00)', async () => {
    const lateNight = new Date('2026-12-07T22:30:00+05:30');
    expect(isWithinBusinessHours(lateNight, 'Asia/Kolkata').withinHours).toBe(false);

    const outcome = await followUpSchedulerWorker.processJob(
      {
        jobId: 'job-1',
        tenantId: 'tenant-1',
        leadId: 'lead-1',
        followupId: 'fu-1',
        intentType: 'CUSTOMER_CALLBACK',
        scheduledAt: lateNight.toISOString(),
        timezone: 'Asia/Kolkata',
        targetPhone: '+919876543210',
        idempotencyKey: 'idem-1',
      },
      lateNight
    );

    expect(outcome.executed).toBe(false);
    expect(outcome.skipped).toBe(true);
    expect(outcome.skipReason).toBe('OUTSIDE_BUSINESS_HOURS');
    expect(outcome.rescheduledTo).toBe('2026-12-08T09:00:00+05:30');
  });

  it('27. execution service skips cancelled/completed follow-ups and invokes mock dialer inside business hours', async () => {
    mockState.followUps.set('fu-cancelled', {
      id: 'fu-cancelled',
      tenantId: 'tenant-1',
      status: 'Cancelled',
    });

    const cancelledOutcome = await followUpExecutionService.executeScheduledFollowUp(
      {
        jobId: 'job-cancel',
        tenantId: 'tenant-1',
        leadId: 'lead-1',
        followupId: 'fu-cancelled',
        intentType: 'CUSTOMER_CALLBACK',
        scheduledAt: '2026-12-08T11:00:00+05:30',
        timezone: 'Asia/Kolkata',
        targetPhone: '+919876543210',
        idempotencyKey: 'idem-c',
      },
      new Date('2026-12-08T11:00:00+05:30')
    );
    expect(cancelledOutcome.skipReason).toBe('CANCELLED');

    mockState.followUps.set('fu-active', {
      id: 'fu-active',
      tenantId: 'tenant-1',
      status: 'PLANNED',
    });

    const dialMock = vi.fn(async () => ({ providerCallSid: 'CA-MOCK-OUTBOUND-99' }));
    followUpExecutionService.setDialerAdapter({ placeOutboundFollowUpCall: dialMock });

    const okOutcome = await followUpExecutionService.executeScheduledFollowUp(
      {
        jobId: 'job-ok',
        tenantId: 'tenant-1',
        leadId: 'lead-1',
        followupId: 'fu-active',
        intentType: 'CUSTOMER_CALLBACK',
        scheduledAt: '2026-12-08T11:00:00+05:30',
        timezone: 'Asia/Kolkata',
        targetPhone: '+919876543210',
        idempotencyKey: 'idem-ok',
      },
      new Date('2026-12-08T11:00:00+05:30')
    );

    expect(okOutcome.executed).toBe(true);
    expect(okOutcome.providerCallSid).toBe('CA-MOCK-OUTBOUND-99');
    expect(dialMock).toHaveBeenCalledTimes(1);
  });

  // 28-30: Fastify Routes, Auth, RBAC, Validation & Cross-Tenant Isolation
  it('28. POST /schedule enforces auth, RBAC, and Zod validation', async () => {
    const app = Fastify();
    await app.register(voiceFollowupRoutes, { prefix: '/api/v1/voice-followup' });

    const unauth = await app.inject({
      method: 'POST',
      url: '/api/v1/voice-followup/schedule',
      payload: {},
    });
    expect(unauth.statusCode).toBe(401);

    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/v1/voice-followup/schedule',
      headers: {
        authorization: 'Bearer token',
        'x-tenant-id': 'tenant-a',
        'x-permissions': 'followups:read',
      },
      payload: {},
    });
    expect(forbidden.statusCode).toBe(403);

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/v1/voice-followup/schedule',
      headers: {
        authorization: 'Bearer token',
        'x-tenant-id': 'tenant-a',
      },
      payload: { callId: '' },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it('29. POST /schedule and GET /status/:id enforce strict cross-tenant isolation', async () => {
    const app = Fastify();
    await app.register(voiceFollowupRoutes, { prefix: '/api/v1/voice-followup' });

    const createdRes = await app.inject({
      method: 'POST',
      url: '/api/v1/voice-followup/schedule',
      headers: {
        authorization: 'Bearer token',
        'x-tenant-id': 'tenant-a',
      },
      payload: {
        callId: 'CA-ROUTE-1',
        utterance: 'Kal subah 11 baje call kar lena.',
        referenceTime: REF_TIME.toISOString(),
        customer: { name: 'Vikram', phone: '+919844445555' },
      },
    });
    expect(createdRes.statusCode).toBe(200);
    const createdBody = createdRes.json();
    expect(createdBody.followupId).toBeDefined();

    // Same tenant can read status
    const ownerGet = await app.inject({
      method: 'GET',
      url: `/api/v1/voice-followup/status/${createdBody.followupId}`,
      headers: {
        authorization: 'Bearer token',
        'x-tenant-id': 'tenant-a',
      },
    });
    expect(ownerGet.statusCode).toBe(200);

    // Different tenant gets 404
    const crossTenantGet = await app.inject({
      method: 'GET',
      url: `/api/v1/voice-followup/status/${createdBody.followupId}`,
      headers: {
        authorization: 'Bearer token',
        'x-tenant-id': 'tenant-b',
      },
    });
    expect(crossTenantGet.statusCode).toBe(404);
  });

  it('30. redacts sensitive PII tokens inside persisted follow-up notes', async () => {
    const res = await followUpBookingService.scheduleFromRequest({
      tenantId: 'tenant-1',
      callId: 'CA-PII-1',
      utterance: 'Tomorrow at 3 PM schedule a callback.',
      referenceTime: REF_TIME.toISOString(),
      customer: { name: 'Asha', phone: '+919855556666' },
      notes: 'Customer email is asha@example.com and alt phone +919855556666',
    });

    expect(res.success).toBe(true);
    const saved = mockState.followUps.get(res.followupId!);
    expect(saved.notes).not.toContain('asha@example.com');
  });
});
