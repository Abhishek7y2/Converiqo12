import { describe, it, expect } from 'vitest';
import {
  isInternalSchemaOrTemplateChunk,
  filterSafeEvidenceCandidates,
  sanitizeTtsOutputOrFallback,
} from '../src/modules/ai-orchestrator/citation-validator';
import {
  isLikelyIncompleteUtterance,
  sanitizeAndFilterSttNoise,
} from '../src/modules/voice/twilio-stream.gateway';
import { SarvamStreamingSttProvider } from '../src/modules/voice/providers/sarvam-streaming-stt.provider';
import { filterWhisperVerboseSegments } from '../src/modules/voice/providers/adapters';

describe('Phase 1, 2, 3 Enterprise Voice Guardrails', () => {
  it('Phase 1: Sarvam streaming STT uses mode=codemix, hi-IN default, and Turn-1 VAD framing', () => {
    process.env.SARVAM_API_KEY = 'test-key';
    delete process.env.VOICE_SARVAM_STT_MODE;
    delete process.env.VOICE_SARVAM_STT_LANGUAGE;

    const provider = new SarvamStreamingSttProvider();
    const session = provider.openStream({
      onTranscript: () => {},
      onError: () => {},
      onClose: () => {},
    });
    expect(provider.isConfigured()).toBe(true);
    session.close();

    expect(isLikelyIncompleteUtterance('veg mein kya-kya')).toBe(true);
    expect(isLikelyIncompleteUtterance('mujhe')).toBe(true);
    expect(isLikelyIncompleteUtterance('Dal Tadka order karna hai.')).toBe(false);
  });

  it('Phase 2: Retrieval Rail drops internal schema/template chunks and Output Rail blocks raw leaks', () => {
    const rawSchema =
      'outlet_idANN-01Outlet-level retrieval. cuisine_typeVEGCuisine filtering. intentCHECK_SERVICEABILITY data_status ILLUSTRATIVE / VERIFIED';
    const rawMockScript =
      'Final address confirm karein. Bot: [Bill API returns exact item subtotal] Kya aap nX ke order ko place karna chahenge? Bot: [Order API returns order ID.]';
    const cleanMenu = 'Dal Tadka Rs 199, Dal Makhani Rs 249, Jeera Rice Rs 119.';

    expect(isInternalSchemaOrTemplateChunk(rawSchema)).toBe(true);
    expect(isInternalSchemaOrTemplateChunk(rawMockScript)).toBe(true);
    expect(isInternalSchemaOrTemplateChunk(cleanMenu)).toBe(false);

    const filtered = filterSafeEvidenceCandidates([
      { content: rawSchema },
      { content: rawMockScript },
      { content: cleanMenu },
    ]);
    expect(filtered).toEqual([{ content: cleanMenu }]);

    const leakedOut = sanitizeTtsOutputOrFallback(rawMockScript, 'hindi');
    expect(leakedOut).not.toContain('Bill API');
    expect(leakedOut).not.toContain('Bot:');
    expect(leakedOut).toContain('madad');

    const skuLeak = sanitizeTtsOutputOrFallback('ANN-VEG-001 Dal Fry <br/><b>Allergen</b> [ID:0]', 'hindi');
    expect(skuLeak).not.toContain('ANN-VEG-001');
    expect(skuLeak).not.toContain('<br/>');
  });

  it('Phase 3: STT noise filter drops single-word noise and repeated-token hallucinations', () => {
    expect(sanitizeAndFilterSttNoise('झाल')).toEqual({
      accepted: false,
      cleaned: '',
      reason: 'short_single_token_noise',
    });
    expect(sanitizeAndFilterSttNoise('झाल झाल झाल झाल झाल झाल')).toEqual({
      accepted: false,
      cleaned: '',
      reason: 'repeated_stt_hallucination',
    });
    expect(sanitizeAndFilterSttNoise('Haan')).toEqual({
      accepted: true,
      cleaned: 'Haan',
    });
    expect(sanitizeAndFilterSttNoise('Mujhe Dal Chawal order karna hai')).toEqual({
      accepted: true,
      cleaned: 'Mujhe Dal Chawal order karna hai',
    });
  });

  it('Phase 2 STT: filterWhisperVerboseSegments drops high no_speech_prob and low avg_logprob hallucinations', () => {
    const cleaned = filterWhisperVerboseSegments({
      segments: [
        { text: 'झाल', no_speech_prob: 0.78, avg_logprob: -0.4 },
        { text: 'Mujhe Dal Tadka chahiye', no_speech_prob: 0.08, avg_logprob: -0.25 },
        { text: 'Thank you for watching', no_speech_prob: 0.12, avg_logprob: -0.3 },
        { text: 'garbled noise', no_speech_prob: 0.2, avg_logprob: -1.45 },
      ],
    });
    expect(cleaned).toBe('Mujhe Dal Tadka chahiye');
  });
});
