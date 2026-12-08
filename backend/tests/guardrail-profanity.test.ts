import { describe, it, expect } from 'vitest';
import { guardrailService } from '../src/modules/guardrails/guardrail.service';
import { detectProfanity } from '../src/modules/guardrails/global-profanity.dictionary';

describe('Enterprise Profanity Dictionaries, PII Redaction & 3-Strike Guardrails', () => {
  it('detects Indian & Global profanity across severity tiers and leetspeak obfuscations', () => {
    expect(detectProfanity('bakwas band karo')).toMatchObject({
      matched: true,
      severity: 'MILD',
      origin: 'indian',
    });
    expect(detectProfanity('tu kamina hai')).toMatchObject({
      matched: true,
      severity: 'MODERATE',
      origin: 'indian',
    });
    expect(detectProfanity('m@darch0d b.c.')).toMatchObject({
      matched: true,
      severity: 'SEVERE',
      origin: 'indian',
    });
    expect(detectProfanity('मादरचोद')).toMatchObject({
      matched: true,
      severity: 'SEVERE',
      origin: 'indian',
    });
    expect(detectProfanity('you are a fucking asshole')).toMatchObject({
      matched: true,
      severity: 'SEVERE',
      origin: 'global',
    });
    expect(detectProfanity('thevdiya naaye')).toMatchObject({
      matched: true,
      severity: 'MODERATE',
      origin: 'indian',
    });
    expect(detectProfanity('ਮਾਦਰਚੋਦ')).toMatchObject({
      matched: true,
      severity: 'SEVERE',
      origin: 'indian',
    });
    expect(detectProfanity('বোকচোদা')).toMatchObject({
      matched: true,
      severity: 'MODERATE',
      origin: 'indian',
    });
  });

  it('does not trigger false positives on benign Hinglish or English words', () => {
    for (const safe of [
      'Mujhe veg samosa aur dal chawal order karna hai',
      'Please give me an analysis of my class schedule',
      'Hello ji, kuch veg options bataiye',
    ]) {
      expect(detectProfanity(safe).matched).toBe(false);
    }
  });

  it('de-escalates MILD frustration without blocking and enforces 3-strike escalation on SEVERE/MODERATE', () => {
    const sess = 'guardrail-strike-test-1';
    guardrailService.clearSessionStrikes(sess);

    const mild = guardrailService.evaluateUserInput('ye bakwas service hai, menu batao', {
      language: 'hindi',
      sessionId: sess,
    });
    expect(mild.allowed).toBe(true);
    expect(mild.riskFlags).toContain('profanity_mild_indian');

    const s1 = guardrailService.evaluateUserInput('tu chutiya hai', {
      language: 'hindi',
      sessionId: sess,
    });
    expect(s1.allowed).toBe(false);
    expect(s1.blockedReason).toBe('ABUSE');
    expect(s1.abuseStrike).toBe(1);
    expect(s1.shouldTerminate).toBe(false);

    const s2 = guardrailService.evaluateUserInput('harami bot', {
      language: 'hindi',
      sessionId: sess,
    });
    expect(s2.abuseStrike).toBe(2);
    expect(s2.shouldTerminate).toBe(false);

    const s3 = guardrailService.evaluateUserInput('fuck you', {
      language: 'english',
      sessionId: sess,
    });
    expect(s3.abuseStrike).toBe(3);
    expect(s3.shouldTerminate).toBe(true);
  });

  it('redacts Aadhaar, PAN, Card, and OTP/CVV from input and blocks denied topics & output profanity', () => {
    const pii = guardrailService.evaluateUserInput(
      'My Aadhaar is 1234 5678 9012, PAN ABCDE1234F, and OTP is 445566',
      { language: 'english' }
    );
    expect(pii.allowed).toBe(true);
    expect(pii.sanitizedQuery).toContain('[REDACTED_AADHAAR]');
    expect(pii.sanitizedQuery).toContain('[REDACTED_PAN]');
    expect(pii.sanitizedQuery).toContain('OTP [REDACTED]');

    const topic = guardrailService.evaluateUserInput('Please prescribe medicine for fever', {
      language: 'english',
    });
    expect(topic.allowed).toBe(false);
    expect(topic.blockedReason).toBe('DENIED_TOPIC');

    const out = guardrailService.sanitizeAndVerifyOutput('Tu chutiya hai', { language: 'hindi' });
    expect(out.redactedFlags).toContain('output_profanity_scrubbed');
    expect(out.sanitizedReply).not.toContain('chutiya');

    const brand = guardrailService.sanitizeAndVerifyOutput('We give a 100% guarantee on this order', {
      language: 'english',
    });
    expect(brand.redactedFlags).toContain('brand_legal_commitment');
    expect(brand.sanitizedReply).toContain('standard policy terms');
  });
});
