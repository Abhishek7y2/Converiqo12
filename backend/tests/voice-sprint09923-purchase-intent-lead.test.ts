import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.hoisted(async () => {
  const fs = await import('fs');
  const path = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = path.resolve(process.cwd(), '.env.staging');
  if (fs.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
});

import { prisma } from '../src/config/database';
import { classifyPurchaseIntent } from '../src/modules/ai-orchestrator/query-classifier';
import {
  voicePurchaseLeadService,
  voicePurchaseLeadBus,
  type VoicePurchaseLeadEvent,
} from '../src/modules/voice/voice-purchase-lead.service';
import { leadService } from '../src/modules/crm/leads/lead.service';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator';
import { financeService } from '../src/modules/finance/finance.service';

describe('Sprint 09.9.23 — Voice AI Purchase Intent Detection & Automatic CRM Lead Creation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    voicePurchaseLeadBus.removeAllListeners('lead.purchase_intent.created');
  });

  it('1. Explicit English purchase intent creates a VOICE_AI INTERESTED lead', async () => {
    for (const phrase of [
      'I want to buy this product.',
      'I want to purchase this.',
      'Please register my purchase enquiry.',
      'I am ready to buy.',
    ]) {
      expect(classifyPurchaseIntent(phrase).level).toBe('PURCHASE_INTENT');
    }

    vi.spyOn(prisma.entityJourneyEvent, 'findFirst').mockResolvedValue(null);
    const createLeadSpy = vi.spyOn(leadService, 'createLead').mockResolvedValue({
      success: true,
      isDuplicate: false,
      lead: { id: 'lead-en-1', status: 'INTERESTED', assignedAgentId: 'agent-1' } as any,
      message: 'Lead created successfully',
    });
    const actSpy = vi.spyOn(prisma.leadActivity, 'create').mockResolvedValue({ id: 'act-1' } as any);
    const journeySpy = vi.spyOn(prisma.entityJourneyEvent, 'create').mockResolvedValue({ id: 'jrn-1' } as any);

    const emitted: VoicePurchaseLeadEvent[] = [];
    voicePurchaseLeadBus.on('lead.purchase_intent.created', (ev) => emitted.push(ev));

    const details = voicePurchaseLeadService.extractDetailsFromContext({
      tenantId: 'tenant-1',
      callId: 'CA-EN-1',
      sessionId: 'sess-en-1',
      callerPhone: '9876543210',
      customerName: 'Rahul Sharma',
      assignedAgentId: 'agent-1',
      confidence: 0.92,
      utterance: 'I want to buy this product.',
    });

    const res = await voicePurchaseLeadService.handlePurchaseIntent({
      ...details,
      productId: 'prod-1',
      productName: 'Chicken Thali',
      verifiedUnitPrice: 250,
    });

    expect(res.success).toBe(true);
    expect(res.leadCreated).toBe(true);
    expect(createLeadSpy).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({
        firstName: 'Rahul',
        lastName: 'Sharma',
        phone: '+919876543210',
        source: 'VOICE_AI',
        sourceType: 'Inbound',
        status: 'INTERESTED',
      }),
      expect.any(Object)
    );
    expect(actSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ eventType: 'VOICE_PURCHASE_INTENT_DETECTED' }),
      })
    );
    expect(journeySpy).toHaveBeenCalledTimes(1);
    expect(emitted).toHaveLength(1);
    expect(emitted[0]).toMatchObject({
      eventType: 'VOICE_PURCHASE_LEAD_CREATED',
      tenantId: 'tenant-1',
      leadId: 'lead-en-1',
      verifiedQuoteReference: 'QUOTE:prod-1:INR:250',
      customerWhatsAppNumber: null,
    });
  });

  it('2. Explicit Hindi purchase intent classifies as PURCHASE_INTENT', () => {
    for (const phrase of [
      'Mujhe ye product kharidna hai.',
      'Main ye product lena chahta hoon.',
      'Mujhe iski purchase karni hai.',
    ]) {
      expect(classifyPurchaseIntent(phrase).level).toBe('PURCHASE_INTENT');
    }
  });

  it('3. Hinglish purchase intent classifies as PURCHASE_INTENT', () => {
    for (const phrase of [
      'I want to buy ye product.',
      'Main isko purchase karna chahta hoon.',
      'Mujhe ye order karna hai.',
    ]) {
      expect(classifyPurchaseIntent(phrase).level).toBe('PURCHASE_INTENT');
    }
  });

  it('4. Informational product questions do not trigger purchase lead creation', () => {
    for (const phrase of [
      'Chicken thali ka price kya hai?',
      'What are the ingredients in Chicken Thali?',
      'Aap kis type ke services provide karte ho?',
    ]) {
      expect(classifyPurchaseIntent(phrase).level).toBe('INFORMATIONAL');
    }
  });

  it('5. Consideration intent is classified as CONSIDERATION, not PURCHASE_INTENT', () => {
    for (const phrase of [
      'I am comparing Veg Thali and Chicken Thali.',
      'Main abhi sirf soch raha hoon lene ka.',
      'I might buy it later.',
    ]) {
      expect(classifyPurchaseIntent(phrase).level).toBe('CONSIDERATION');
    }
  });

  it('6. Negated, hypothetical, and quoted purchase statements create no lead', () => {
    for (const phrase of [
      'I do not want to buy this right now.',
      'Mujhe ye product kharidna nahi hai.',
      'If I buy this later, what is the warranty?',
      'Someone said "I want to buy this" yesterday.',
    ]) {
      expect(classifyPurchaseIntent(phrase).level).toBe('INFORMATIONAL');
    }
  });

  it('7. Same call/session intent does not create duplicate leads or activities', async () => {
    vi.spyOn(prisma.entityJourneyEvent, 'findFirst').mockResolvedValue({
      id: 'jrn-existing',
      entityId: 'lead-existing-1',
    } as any);
    const createLeadSpy = vi.spyOn(leadService, 'createLead');

    const res = await voicePurchaseLeadService.handlePurchaseIntent({
      tenantId: 'tenant-1',
      callId: 'CA-DUP-1',
      sessionId: 'sess-dup-1',
      callerPhone: '+919876543210',
      productId: 'prod-1',
      productName: 'Chicken Thali',
      confidence: 0.92,
      requirementSummary: 'I want to buy Chicken Thali',
    });

    expect(res.success).toBe(true);
    expect(res.deduplicated).toBe(true);
    expect(res.leadCreated).toBe(false);
    expect(res.leadId).toBe('lead-existing-1');
    expect(createLeadSpy).not.toHaveBeenCalled();
  });

  it('8 & 9. Existing customer lead is re-enquired safely and preserves previous product interests', async () => {
    vi.spyOn(prisma.entityJourneyEvent, 'findFirst').mockResolvedValue(null);
    vi.spyOn(leadService, 'createLead').mockResolvedValue({
      success: true,
      isDuplicate: true,
      lead: {
        id: 'lead-reenq-1',
        status: 'REVIVED',
        metadata: JSON.stringify({
          productInterests: ['Chicken Thali'],
          productIds: ['prod-1'],
          requestedQuantities: [{ product: 'Chicken Thali', quantity: 1 }],
          voiceCallIds: ['CA-OLD'],
        }),
      } as any,
      message: 'Existing lead matched and recorded as re-enquiry',
    });
    const updateLeadSpy = vi.spyOn(prisma.lead, 'update').mockResolvedValue({ id: 'lead-reenq-1' } as any);
    vi.spyOn(prisma.leadActivity, 'create').mockResolvedValue({ id: 'act-2' } as any);
    vi.spyOn(prisma.entityJourneyEvent, 'create').mockResolvedValue({ id: 'jrn-2' } as any);

    const res = await voicePurchaseLeadService.handlePurchaseIntent({
      tenantId: 'tenant-1',
      callId: 'CA-NEW',
      sessionId: 'sess-new',
      callerPhone: '+919876543210',
      productId: 'prod-2',
      productName: 'Veg Biryani',
      quantity: 2,
      verifiedUnitPrice: 180,
      confidence: 0.92,
      requirementSummary: 'Main Veg Biryani purchase karna chahta hoon',
    });

    expect(res.success).toBe(true);
    expect(res.isDuplicate).toBe(true);
    expect(updateLeadSpy).toHaveBeenCalledTimes(1);
    const updatedMeta = JSON.parse(updateLeadSpy.mock.calls[0][0].data.metadata as string);
    expect(updatedMeta.productInterests).toEqual(['Chicken Thali', 'Veg Biryani']);
    expect(updatedMeta.productIds).toEqual(['prod-1', 'prod-2']);
    expect(updatedMeta.voiceCallIds).toEqual(['CA-OLD', 'CA-NEW']);
  });

  it('10. Caller phone 10-digit Indian format is normalized to E.164', () => {
    const details = voicePurchaseLeadService.extractDetailsFromContext({
      tenantId: 'tenant-1',
      sessionId: 'sess-phone',
      callerPhone: '9876543210',
      confidence: 0.9,
      utterance: 'I want to buy this',
    });
    expect(details.callerPhone).toBe('+919876543210');
  });

  it('11. Missing caller phone is handled safely without fabricating fake contact info', async () => {
    const createLeadSpy = vi.spyOn(leadService, 'createLead');
    const res = await voicePurchaseLeadService.handlePurchaseIntent({
      tenantId: 'tenant-1',
      callId: 'CA-NOPHONE',
      sessionId: 'sess-nophone',
      callerPhone: null,
      confidence: 0.92,
      requirementSummary: 'I want to buy this',
    });

    expect(res.success).toBe(false);
    expect(res.leadCreated).toBe(false);
    expect(res.reason).toBe('MISSING_CONTACT_METHOD');
    expect(createLeadSpy).not.toHaveBeenCalled();
  });

  it('12. Missing customer name uses non-personal fallback and sets customerNameCaptured=false', async () => {
    vi.spyOn(prisma.entityJourneyEvent, 'findFirst').mockResolvedValue(null);
    const createLeadSpy = vi.spyOn(leadService, 'createLead').mockResolvedValue({
      success: true,
      isDuplicate: false,
      lead: { id: 'lead-noname', status: 'INTERESTED' } as any,
      message: 'ok',
    });
    vi.spyOn(prisma.leadActivity, 'create').mockResolvedValue({ id: 'act-3' } as any);
    vi.spyOn(prisma.entityJourneyEvent, 'create').mockResolvedValue({ id: 'jrn-3' } as any);

    await voicePurchaseLeadService.handlePurchaseIntent({
      tenantId: 'tenant-1',
      callId: 'CA-NONAME',
      sessionId: 'sess-noname',
      callerPhone: '+919876543210',
      customerName: 'Caller',
      confidence: 0.92,
      requirementSummary: 'I want to buy',
    });

    expect(createLeadSpy).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({
        firstName: 'Voice',
        lastName: 'Caller',
        metadata: expect.objectContaining({ customerNameCaptured: false }),
      }),
      expect.any(Object)
    );
  });

  it('13. Multi-tenant lead isolation scopes all lookups and creations by tenantId', async () => {
    const findFirstSpy = vi.spyOn(prisma.entityJourneyEvent, 'findFirst').mockResolvedValue(null);
    const createLeadSpy = vi.spyOn(leadService, 'createLead').mockResolvedValue({
      success: true,
      isDuplicate: false,
      lead: { id: 'lead-tB', status: 'INTERESTED' } as any,
      message: 'ok',
    });
    vi.spyOn(prisma.leadActivity, 'create').mockResolvedValue({ id: 'act-tB' } as any);
    vi.spyOn(prisma.entityJourneyEvent, 'create').mockResolvedValue({ id: 'jrn-tB' } as any);

    await voicePurchaseLeadService.handlePurchaseIntent({
      tenantId: 'tenant-B',
      callId: 'CA-1',
      sessionId: 'sess-1',
      callerPhone: '+919876543210',
      confidence: 0.92,
      requirementSummary: 'I want to buy',
    });

    expect(findFirstSpy).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-B' }) })
    );
    expect(createLeadSpy).toHaveBeenCalledWith('tenant-B', expect.any(Object), expect.any(Object));
  });

  it('14 & 15. Failed CRM creation does not announce success in orchestrator prompt', async () => {
    vi.spyOn(prisma.entityJourneyEvent, 'findFirst').mockResolvedValue(null);
    vi.spyOn(leadService, 'createLead').mockRejectedValue(new Error('DB connection failed'));

    const ctx = await knowledgeOrchestrator.prepareVoiceTurnContext({
      tenantId: 'tenant-fail-crm',
      sessionId: `sess-fail-${Date.now()}`,
      agentName: 'Neha',
      callerPhone: '+919876543210',
      query: 'I want to buy this product.',
      channel: 'VOICE',
      history: [],
    });

    expect(ctx.systemPrompt).toContain('<purchase_enquiry status="not_registered">');
    expect(ctx.systemPrompt).not.toContain('<purchase_enquiry status="registered">');
  });

  it('16. Purchase intent never creates a paid order or reserves inventory', async () => {
    const orderSpy = vi.spyOn(financeService, 'createAtomicOrder');
    const prodUpdateSpy = vi.spyOn(prisma.product, 'update');
    vi.spyOn(prisma.entityJourneyEvent, 'findFirst').mockResolvedValue(null);
    vi.spyOn(leadService, 'createLead').mockResolvedValue({
      success: true,
      isDuplicate: false,
      lead: { id: 'lead-no-order', status: 'INTERESTED' } as any,
      message: 'ok',
    });
    vi.spyOn(prisma.leadActivity, 'create').mockResolvedValue({ id: 'act-4' } as any);
    vi.spyOn(prisma.entityJourneyEvent, 'create').mockResolvedValue({ id: 'jrn-4' } as any);

    await voicePurchaseLeadService.handlePurchaseIntent({
      tenantId: 'tenant-1',
      callId: 'CA-NOORD',
      sessionId: 'sess-noord',
      callerPhone: '+919876543210',
      productId: 'prod-1',
      productName: 'Chicken Thali',
      verifiedUnitPrice: 250,
      confidence: 0.92,
      requirementSummary: 'I want to buy Chicken Thali',
    });

    expect(orderSpy).not.toHaveBeenCalled();
    expect(prodUpdateSpy).not.toHaveBeenCalled();
  });
});
