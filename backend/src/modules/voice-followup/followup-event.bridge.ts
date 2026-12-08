import { voicePurchaseLeadBus, VoicePurchaseLeadEvent } from '../voice/voice-purchase-lead.service';
import { followUpBookingService } from './followup-booking.service';
import { BookingScheduleResult } from './followup.types';

export class FollowUpEventBridge {
  private subscribed = false;
  private boundHandler: ((event: VoicePurchaseLeadEvent) => void) | null = null;

  /**
   * Subscribes to Sprint 09.9.23's voicePurchaseLeadBus without modifying it.
   * Purchase intent events create an INTERNAL_SALES_FOLLOWUP task only — never a customer callback.
   */
  start(): void {
    if (this.subscribed) return;
    this.boundHandler = (event: VoicePurchaseLeadEvent) => {
      void this.handlePurchaseLeadEvent(event);
    };
    voicePurchaseLeadBus.on('lead.purchase_intent.created', this.boundHandler);
    this.subscribed = true;
  }

  stop(): void {
    if (!this.subscribed || !this.boundHandler) return;
    voicePurchaseLeadBus.off('lead.purchase_intent.created', this.boundHandler);
    this.boundHandler = null;
    this.subscribed = false;
  }

  isSubscribed(): boolean {
    return this.subscribed;
  }

  async handlePurchaseLeadEvent(event: VoicePurchaseLeadEvent): Promise<BookingScheduleResult> {
    return followUpBookingService.scheduleFromRequest({
      tenantId: event.tenantId,
      callId: event.callId || event.purchaseIntentEventId,
      sessionId: event.sessionId,
      actorId: event.assignedAgentId || 'voice-purchase-bridge',
      intentType: 'INTERNAL_SALES_FOLLOWUP',
      customer: {
        leadId: event.leadId,
        whatsappNumber: event.customerWhatsAppNumber,
      },
      productSummary: event.productSummary,
      notes: `Reconciled from VOICE_PURCHASE_LEAD_CREATED (${event.purchaseIntentEventId})`,
      metadata: {
        purchaseIntentEventId: event.purchaseIntentEventId,
        consentStatus: event.consentStatus,
        verifiedQuoteReference: event.verifiedQuoteReference,
      },
    });
  }
}

export const followUpEventBridge = new FollowUpEventBridge();
