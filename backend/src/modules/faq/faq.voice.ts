import { faqMemoryCache } from './faq.cache';
import { faqMetrics } from './faq.metrics';
import { isDynamicCustomerQuery, normalizeFaqText } from './faq.normalizer';
import { FaqMatchResult, faqService } from './faq.service';

interface SpeculativeEntry {
  turnId: string;
  normalizedPartial: string;
  promise: Promise<FaqMatchResult>;
  cancelled: boolean;
}

export interface VoiceFaqDispatchResult {
  matched: boolean;
  source: FaqMatchResult['source'] | 'DYNAMIC_BYPASS' | 'CANCELLED';
  answerText?: string;
  prewarmedUlaw8000?: Buffer | null;
  faqId?: string;
  version?: number;
  firstAudioLatencyMs: number;
}

/**
 * Voice-edge FAQ coordinator for TwilioStreamGateway:
 * - Speculative lookup on partial STT transcripts
 * - Turn-ID cancellation for barge-in / changed transcripts
 * - Pre-warmed ulaw_8000 audio dispatch (version-locked)
 */
export class FaqVoiceCoordinator {
  private speculativeByCall = new Map<string, SpeculativeEntry>();

  public cancelTurn(callSid: string, turnId?: string): void {
    const existing = this.speculativeByCall.get(callSid);
    if (!existing) return;
    if (!turnId || existing.turnId === turnId) {
      existing.cancelled = true;
      this.speculativeByCall.delete(callSid);
    }
  }

  /**
   * Starts a non-blocking speculative FAQ lookup when a partial STT transcript arrives.
   */
  public onPartialTranscript(
    callSid: string,
    turnId: string,
    tenantId: string,
    partialTranscript: string,
    agentId?: string | null
  ): void {
    const normalized = normalizeFaqText(partialTranscript);
    if (!normalized || normalized.length < 6 || isDynamicCustomerQuery(partialTranscript)) {
      return;
    }

    const existing = this.speculativeByCall.get(callSid);
    if (
      existing &&
      existing.turnId === turnId &&
      existing.normalizedPartial === normalized
    ) {
      return; // Debounce identical partial
    }

    if (existing) {
      existing.cancelled = true;
    }

    const entry: SpeculativeEntry = {
      turnId,
      normalizedPartial: normalized,
      cancelled: false,
      promise: faqService.matchFaq(tenantId, partialTranscript, agentId),
    };
    this.speculativeByCall.set(callSid, entry);
  }

  /**
   * Validates final transcript against speculative result (or runs fresh lookup)
   * and returns pre-warmed ulaw_8000 audio if available.
   */
  public async onFinalTranscript(
    callSid: string,
    turnId: string,
    tenantId: string,
    finalTranscript: string,
    agentId?: string | null
  ): Promise<VoiceFaqDispatchResult> {
    const t0 = performance.now();

    if (isDynamicCustomerQuery(finalTranscript)) {
      this.cancelTurn(callSid, turnId);
      return {
        matched: false,
        source: 'DYNAMIC_BYPASS',
        firstAudioLatencyMs: Number((performance.now() - t0).toFixed(2)),
      };
    }

    const normalizedFinal = normalizeFaqText(finalTranscript);
    const spec = this.speculativeByCall.get(callSid);
    let match: FaqMatchResult;

    if (
      spec &&
      !spec.cancelled &&
      spec.turnId === turnId &&
      spec.normalizedPartial === normalizedFinal
    ) {
      match = await spec.promise;
      if (spec.cancelled) {
        return {
          matched: false,
          source: 'CANCELLED',
          firstAudioLatencyMs: Number((performance.now() - t0).toFixed(2)),
        };
      }
    } else {
      if (spec) spec.cancelled = true;
      match = await faqService.matchFaq(tenantId, finalTranscript, agentId);
    }

    this.speculativeByCall.delete(callSid);

    if (!match.matched || !match.faq) {
      return {
        matched: false,
        source: 'NONE',
        firstAudioLatencyMs: Number((performance.now() - t0).toFixed(2)),
      };
    }

    const prewarmedUlaw8000 = faqMemoryCache.getAudio(
      match.faq.faqId,
      match.faq.version,
      'ulaw_8000'
    );
    const dispatchMs = Number((performance.now() - t0).toFixed(2));
    if (prewarmedUlaw8000) {
      faqMetrics.inc('faq_audio_cache_hits_total');
    }
    faqMetrics.observeSeconds('faq_voice_first_audio_dispatch_seconds', dispatchMs / 1000);

    return {
      matched: true,
      source: match.source,
      answerText: match.faq.answer,
      prewarmedUlaw8000,
      faqId: match.faq.faqId,
      version: match.faq.version,
      firstAudioLatencyMs: dispatchMs,
    };
  }
}

export const faqVoiceCoordinator = new FaqVoiceCoordinator();
