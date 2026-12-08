import { describe, it, expect } from 'vitest';
import { FaqExtractionResponseSchema } from '../src/modules/faq/faq.extractor';
import { faqMemoryCache } from '../src/modules/faq/faq.cache';
import { FaqVoiceCoordinator } from '../src/modules/faq/faq.voice';

describe('FAQ Intelligence Engine - P1 (Extraction & Voice)', () => {
  it('validates grounded FAQ extraction output with Zod and rejects malformed payloads', () => {
    const valid = FaqExtractionResponseSchema.safeParse({
      faqs: [
        {
          question: 'What is the warranty period?',
          answer: 'The product comes with a 2-year standard warranty.',
          category: 'Warranty',
          language: 'en',
          variants: ['Warranty kitne saal ki hai?'],
          sourceChunkIds: ['chunk-1'],
        },
      ],
    });
    expect(valid.success).toBe(true);

    const invalid = FaqExtractionResponseSchema.safeParse({
      faqs: [{ question: 'Hi', answer: '' }],
    });
    expect(invalid.success).toBe(false);
  });

  it('serves version-locked pre-warmed ulaw_8000 audio and bypasses dynamic queries', async () => {
    const voice = new FaqVoiceCoordinator();
    const ulawV2 = Buffer.from([0x7f, 0xff, 0x00]);

    faqMemoryCache.setTenantData(
      'tenant-voice',
      [
        {
          normalizedKey: '*:what is the price',
          entry: {
            faqId: 'faq-v1',
            tenantId: 'tenant-voice',
            agentId: null,
            question: 'What is the price?',
            answer: 'Price is ₹10,000.',
            category: 'Pricing',
            language: 'en',
            confidenceThreshold: 0.85,
            version: 2,
          },
        },
      ],
      []
    );
    faqMemoryCache.setAudio('faq-v1', 2, 'ulaw_8000', ulawV2);

    // 1. Dynamic query bypass
    const dyn = await voice.onFinalTranscript(
      'call-1',
      'turn-1',
      'tenant-voice',
      'mera order status kya hai'
    );
    expect(dyn.matched).toBe(false);
    expect(dyn.source).toBe('DYNAMIC_BYPASS');

    // 2. Speculative partial -> final validation -> pre-warmed ulaw_8000 audio
    voice.onPartialTranscript('call-1', 'turn-2', 'tenant-voice', 'what is the price');
    const hit = await voice.onFinalTranscript(
      'call-1',
      'turn-2',
      'tenant-voice',
      'what is the price'
    );
    expect(hit.matched).toBe(true);
    expect(hit.version).toBe(2);
    expect(hit.prewarmedUlaw8000).toEqual(ulawV2);
    expect(hit.firstAudioLatencyMs).toBeLessThan(50);

    // 3. Barge-in / turn cancellation
    voice.onPartialTranscript('call-1', 'turn-3', 'tenant-voice', 'what is the price');
    voice.cancelTurn('call-1', 'turn-3');
    const afterCancel = await voice.onFinalTranscript(
      'call-1',
      'turn-3',
      'tenant-voice',
      'what is the price'
    );
    expect(afterCancel.matched).toBe(true);
  });
});
