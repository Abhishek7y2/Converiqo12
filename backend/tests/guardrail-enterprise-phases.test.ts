import { describe, it, expect } from 'vitest';
import {
  verifyNumericGrounding,
  verifyOrderConfirmationAllowed,
} from '../src/modules/ai-orchestrator/citation-validator';
import { ShadowMemoryService } from '../src/modules/ai-orchestrator/shadow-memory.service';
import { guardrailService, redactPiiForStorage } from '../src/modules/guardrails/guardrail.service';

describe('Enterprise Guardrails Phases 1, 2, 3', () => {
  it('Phase 1: redacts Aadhaar/PAN/Card/OTP before transcript/trace storage', () => {
    const cleaned = redactPiiForStorage('Mera Aadhaar 1234 5678 9012 aur PAN ABCDE1234F hai, OTP: 9876');
    expect(cleaned).toContain('[REDACTED_AADHAAR]');
    expect(cleaned).toContain('[REDACTED_PAN]');
    expect(cleaned).toContain('OTP [REDACTED]');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('9876');
  });

  it('Phase 2: Numeric Grounding Rail flags ungrounded prices and allows grounded prices', () => {
    const evidence = ['Dal Tadka price is Rs 199 and Jeera Rice is ₹119.'];
    expect(verifyNumericGrounding('Dal Tadka ki kimat Rs 199 hai.', evidence)).toEqual({
      grounded: true,
      ungroundedPrices: [],
    });
    const bad = verifyNumericGrounding('Dal Tadka sirf Rs 49 mein milegi.', evidence);
    expect(bad.grounded).toBe(false);
    expect(bad.ungroundedPrices).toEqual(['Rs 49']);
  });

  it('Phase 2: ShadowMemory detects repetition loops after 2 consecutive identical replies', async () => {
    const shadow = new ShadowMemoryService();
    const tid = 't-loop';
    const sid = 's-loop';
    await shadow.updateShadowAsync({
      tenantId: tid,
      sessionKey: sid,
      userMessage: 'hello',
      assistantReply: 'Kripya apna sawal spasht karein.',
    });
    expect(await shadow.isRepetitionLoop(tid, sid)).toBe(false);

    await shadow.updateShadowAsync({
      tenantId: tid,
      sessionKey: sid,
      userMessage: 'kya?',
      assistantReply: 'Kripya apna sawal spasht karein.',
    });
    await shadow.updateShadowAsync({
      tenantId: tid,
      sessionKey: sid,
      userMessage: 'bolo',
      assistantReply: 'Kripya apna sawal spasht karein.',
    });
    expect(await shadow.isRepetitionLoop(tid, sid)).toBe(true);
  });

  it('Phase 3: Deterministic Order Gate blocks premature order confirmation without items/address', () => {
    expect(
      verifyOrderConfirmationAllowed('Aapka order confirm ho gaya hai!', {
        items: [],
        address: null,
        confirmed: false,
      })
    ).toEqual({ allowed: false, missingSlot: 'items' });

    expect(
      verifyOrderConfirmationAllowed('Your order is confirmed!', {
        items: ['Samosa'],
        address: null,
        confirmed: false,
      })
    ).toEqual({ allowed: false, missingSlot: 'address' });

    expect(
      verifyOrderConfirmationAllowed('Your order is confirmed!', {
        items: ['Samosa'],
        address: 'Okhla Phase 1 Delhi',
        confirmed: true,
      })
    ).toEqual({ allowed: true });
  });

  it('Phase 3: Per-tenant guardrail policy enforces strict profanity, custom denied topics, and maxCallTurns', () => {
    const strictRes = guardrailService.evaluateUserInput('ye bakwas hai', {
      language: 'hindi',
      policy: { profanityMode: 'strict' },
    });
    expect(strictRes.allowed).toBe(false);
    expect(strictRes.blockedReason).toBe('ABUSE');

    const topicRes = guardrailService.evaluateUserInput('Tell me about competitor Zomato', {
      language: 'english',
      policy: { customDeniedTopics: ['zomato'] },
    });
    expect(topicRes.allowed).toBe(false);
    expect(topicRes.blockedReason).toBe('DENIED_TOPIC');

    const turnLimitRes = guardrailService.evaluateUserInput('one more question', {
      language: 'english',
      turnCount: 21,
      policy: { maxCallTurns: 20 },
    });
    expect(turnLimitRes.allowed).toBe(false);
    expect(turnLimitRes.blockedReason).toBe('TURN_LIMIT');
    expect(turnLimitRes.shouldTerminate).toBe(true);
  });
});
