import crypto from 'crypto';
import { EventEmitter } from 'events';
import { prisma } from '../../config/database';
import { leadService } from '../crm/leads/lead.service';
import { redactPiiForStorage } from '../guardrails/guardrail.service';
import type { ShadowCallState } from '../ai-orchestrator/shadow-memory.service';

export interface VoicePurchaseDetails {
  tenantId: string;
  callId: string | null;
  sessionId: string;
  callerPhone?: string | null;
  verifiedWhatsAppNumber?: string | null;
  customerName?: string | null;
  assignedAgentId?: string | null;
  productId?: string | null;
  productName?: string | null;
  quantity?: number | null;
  verifiedUnitPrice?: number | null;
  currency?: 'INR';
  confidence: number;
  requirementSummary: string;
  consentStatus?: 'UNKNOWN' | 'GRANTED' | 'DENIED';
}

export interface VoicePurchaseLeadEvent {
  eventType: 'VOICE_PURCHASE_LEAD_CREATED';
  tenantId: string;
  leadId: string;
  callId: string | null;
  sessionId: string;
  purchaseIntentEventId: string;
  assignedAgentId: string | null;
  customerWhatsAppNumber: string | null;
  productSummary: string;
  consentStatus: 'UNKNOWN' | 'GRANTED' | 'DENIED';
  verifiedQuoteReference: string | null;
  createdAt: string;
}

export interface VoicePurchaseLeadResult {
  success: boolean;
  leadCreated: boolean;
  isDuplicate: boolean;
  deduplicated: boolean;
  leadId?: string;
  reason?: string;
  event?: VoicePurchaseLeadEvent;
}

export const voicePurchaseLeadBus = new EventEmitter();

function isGenericOrMissingName(name?: string | null): boolean {
  const trimmed = String(name || '').trim();
  if (!trimmed || trimmed.length < 2) return true;
  return /^(caller|customer|user|guest|unknown|voice caller|outbound caller)$/i.test(trimmed);
}

function splitCustomerName(name?: string | null): {
  firstName: string;
  lastName: string | null;
  captured: boolean;
} {
  if (isGenericOrMissingName(name)) {
    return { firstName: 'Voice', lastName: 'Caller', captured: false };
  }
  const parts = String(name).trim().split(/\s+/);
  return {
    firstName: parts[0].slice(0, 100),
    lastName: parts.length > 1 ? parts.slice(1).join(' ').slice(0, 100) : null,
    captured: true,
  };
}

function normalizeCallerPhoneForLead(phone?: string | null): string | null {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

function parseJsonMetadata(raw: unknown): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'object') return { ...(raw as Record<string, any>) };
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function appendUnique<T>(arr: unknown, val: T | null | undefined): T[] {
  const existing = Array.isArray(arr) ? [...(arr as T[])] : [];
  if (val !== null && val !== undefined && val !== '' && !existing.includes(val)) {
    existing.push(val);
  }
  return existing;
}

export class VoicePurchaseLeadService {
  public extractDetailsFromContext(params: {
    tenantId: string;
    callId?: string | null;
    sessionId: string;
    callerPhone?: string | null;
    verifiedWhatsAppNumber?: string | null;
    customerName?: string | null;
    assignedAgentId?: string | null;
    confidence: number;
    utterance: string;
    shadowState?: ShadowCallState | null;
  }): VoicePurchaseDetails {
    const activeCartItem =
      params.shadowState?.cart && params.shadowState.cart.length > 0
        ? params.shadowState.cart[params.shadowState.cart.length - 1]
        : null;
    const priceQuery = params.shadowState?.pendingPriceQuery;

    const productId =
      activeCartItem?.productId ||
      params.shadowState?.productId ||
      priceQuery?.productId ||
      null;
    const productName =
      activeCartItem?.productName ||
      activeCartItem?.itemKey ||
      params.shadowState?.productName ||
      priceQuery?.productName ||
      null;
    const quantity =
      activeCartItem?.quantity ??
      params.shadowState?.quantityAmount ??
      null;
    const rawUnitPrice =
      activeCartItem?.verifiedUnitPrice ??
      params.shadowState?.verifiedUnitPrice ??
      (priceQuery?.resolved ? priceQuery.unitPrice : null) ??
      null;
    const verifiedUnitPrice =
      rawUnitPrice !== null && Number.isFinite(rawUnitPrice) && rawUnitPrice > 0
        ? rawUnitPrice
        : null;

    return {
      tenantId: params.tenantId,
      callId: params.callId ?? null,
      sessionId: params.sessionId,
      callerPhone: normalizeCallerPhoneForLead(params.callerPhone),
      verifiedWhatsAppNumber: normalizeCallerPhoneForLead(params.verifiedWhatsAppNumber),
      customerName: params.customerName ?? null,
      assignedAgentId: params.assignedAgentId ?? null,
      productId,
      productName,
      quantity,
      verifiedUnitPrice,
      currency: 'INR',
      confidence: params.confidence,
      requirementSummary: redactPiiForStorage(params.utterance).slice(0, 240),
      consentStatus: 'UNKNOWN',
    };
  }

  public async handlePurchaseIntent(
    details: VoicePurchaseDetails
  ): Promise<VoicePurchaseLeadResult> {
    if (!details.tenantId) {
      return {
        success: false,
        leadCreated: false,
        isDuplicate: false,
        deduplicated: false,
        reason: 'MISSING_TENANT',
      };
    }

    const normalizedPhone = normalizeCallerPhoneForLead(details.callerPhone);
    if (!normalizedPhone) {
      return {
        success: false,
        leadCreated: false,
        isDuplicate: false,
        deduplicated: false,
        reason: 'MISSING_CONTACT_METHOD',
      };
    }

    const productKey = (details.productId || details.productName || 'general').toLowerCase();
    const callOrSession = details.callId || details.sessionId;
    const idempotencyKey = crypto
      .createHash('sha256')
      .update(`${details.tenantId}:${callOrSession}:${productKey}:PURCHASE_INTENT`)
      .digest('hex');

    try {
      const existingJourney = await prisma.entityJourneyEvent
        .findFirst({
          where: {
            tenantId: details.tenantId,
            idempotencyKey,
          },
          select: { id: true, entityId: true },
        })
        .catch(() => null);

      if (existingJourney) {
        return {
          success: true,
          leadCreated: false,
          isDuplicate: true,
          deduplicated: true,
          leadId: existingJourney.entityId,
          reason: 'ALREADY_RECORDED_FOR_SESSION',
        };
      }

      const nameParts = splitCustomerName(details.customerName);
      const verifiedQuoteReference =
        details.verifiedUnitPrice !== null && details.productId
          ? `QUOTE:${details.productId}:INR:${details.verifiedUnitPrice}`
          : null;

      const initialMeta: Record<string, any> = {
        intentType: 'PURCHASE_INTENT',
        productInterests: details.productName ? [details.productName] : [],
        productIds: details.productId ? [details.productId] : [],
        requestedQuantities:
          details.quantity && details.productName
            ? [{ product: details.productName, quantity: details.quantity }]
            : [],
        verifiedQuoteReference,
        verifiedQuoteReferences: verifiedQuoteReference ? [verifiedQuoteReference] : [],
        voiceCallId: details.callId,
        voiceCallIds: details.callId ? [details.callId] : [],
        conversationSessionId: details.sessionId,
        sessionIds: [details.sessionId],
        intentConfidence: details.confidence,
        customerNameCaptured: nameParts.captured,
        requirementSummary: details.requirementSummary,
      };

      const leadResult = await leadService.createLead(
        details.tenantId,
        {
          firstName: nameParts.firstName,
          lastName: nameParts.lastName,
          phone: normalizedPhone,
          source: 'VOICE_AI',
          sourceType: 'Inbound',
          status: 'INTERESTED',
          assignedAgentId: details.assignedAgentId ?? null,
          policy: 're_enquire',
          metadata: initialMeta,
        },
        { name: 'Voice AI Purchase Capture' }
      );

      const lead = leadResult.lead;

      // On re-enquiry, explicitly merge product interests without overwriting earlier metadata
      if (leadResult.isDuplicate) {
        const prevMeta = parseJsonMetadata((lead as any).metadata);
        const mergedQuantities = Array.isArray(prevMeta.requestedQuantities)
          ? [...prevMeta.requestedQuantities]
          : [];
        if (details.quantity && details.productName) {
          mergedQuantities.push({
            product: details.productName,
            quantity: details.quantity,
            sessionId: details.sessionId,
          });
        }
        const mergedMeta = {
          ...prevMeta,
          intentType: 'PURCHASE_INTENT',
          productInterests: appendUnique(prevMeta.productInterests, details.productName),
          productIds: appendUnique(prevMeta.productIds, details.productId),
          requestedQuantities: mergedQuantities,
          verifiedQuoteReference: verifiedQuoteReference || prevMeta.verifiedQuoteReference || null,
          verifiedQuoteReferences: appendUnique(
            prevMeta.verifiedQuoteReferences,
            verifiedQuoteReference
          ),
          voiceCallId: details.callId || prevMeta.voiceCallId || null,
          voiceCallIds: appendUnique(prevMeta.voiceCallIds, details.callId),
          conversationSessionId: details.sessionId,
          sessionIds: appendUnique(prevMeta.sessionIds, details.sessionId),
          intentConfidence: details.confidence,
          customerNameCaptured: Boolean(prevMeta.customerNameCaptured || nameParts.captured),
          requirementSummary: details.requirementSummary,
        };
        await prisma.lead.update({
          where: { id: lead.id },
          data: { metadata: JSON.stringify(mergedMeta) },
        });
      }

      await prisma.leadActivity.create({
        data: {
          tenantId: details.tenantId,
          leadId: lead.id,
          actorName: 'Voice AI',
          eventType: 'VOICE_PURCHASE_INTENT_DETECTED',
          description: `Voice purchase intent detected${details.productName ? ` for ${details.productName}` : ''}`,
          metadata: JSON.stringify({
            productId: details.productId ?? null,
            productName: details.productName ?? null,
            quantity: details.quantity ?? null,
            verifiedUnitPrice: details.verifiedUnitPrice ?? null,
            currency: details.currency || 'INR',
            verifiedQuoteReference,
            voiceCallId: details.callId,
            sessionId: details.sessionId,
            confidence: details.confidence,
          }),
        },
      });

      const payloadHash = crypto
        .createHash('sha256')
        .update(JSON.stringify({ leadId: lead.id, productKey, callOrSession }))
        .digest('hex');

      const journeyEvent = await prisma.entityJourneyEvent.create({
        data: {
          tenantId: details.tenantId,
          entityType: 'LEAD',
          entityId: lead.id,
          eventType: 'VOICE_PURCHASE_INTENT_DETECTED',
          previousState: leadResult.isDuplicate ? lead.status : null,
          newState: lead.status,
          actorName: 'Voice AI',
          description: `Purchase intent recorded from Voice AI (${details.productName || 'product enquiry'})`,
          idempotencyKey,
          payloadHash,
          metadata: JSON.stringify({
            callId: details.callId,
            sessionId: details.sessionId,
            productId: details.productId ?? null,
            productName: details.productName ?? null,
            verifiedQuoteReference,
          }),
        },
      });

      const productSummary = details.productName
        ? `${details.productName}${details.quantity ? ` x${details.quantity}` : ''}${details.verifiedUnitPrice ? ` @ ₹${details.verifiedUnitPrice}` : ''}`
        : 'Product purchase enquiry';

      const event: VoicePurchaseLeadEvent = {
        eventType: 'VOICE_PURCHASE_LEAD_CREATED',
        tenantId: details.tenantId,
        leadId: lead.id,
        callId: details.callId,
        sessionId: details.sessionId,
        purchaseIntentEventId: journeyEvent.id,
        assignedAgentId: details.assignedAgentId ?? (lead as any).assignedAgentId ?? null,
        customerWhatsAppNumber: details.verifiedWhatsAppNumber ?? null,
        productSummary,
        consentStatus: details.consentStatus || 'UNKNOWN',
        verifiedQuoteReference,
        createdAt: new Date().toISOString(),
      };

      voicePurchaseLeadBus.emit('lead.purchase_intent.created', event);

      return {
        success: true,
        leadCreated: !leadResult.isDuplicate,
        isDuplicate: leadResult.isDuplicate,
        deduplicated: false,
        leadId: lead.id,
        event,
      };
    } catch (err: any) {
      return {
        success: false,
        leadCreated: false,
        isDuplicate: false,
        deduplicated: false,
        reason: err?.message || 'CRM_LEAD_CREATE_FAILED',
      };
    }
  }
}

export const voicePurchaseLeadService = new VoicePurchaseLeadService();
