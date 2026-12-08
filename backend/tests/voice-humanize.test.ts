import { describe, it, expect } from 'vitest';
import {
  FILLER_PHRASES,
  FillerAudioCache,
  buildVoicePersonaInstructions,
  chunkForTts,
  detectCallerInHurry,
  normalizeSpeechForTts,
  shouldPlayFiller,
} from '../src/modules/voice/humanize/voice-humanize';

describe('Prompt 7: Human-Like Voice (Filler Cache, Normalizer, Chunker, Hurry Signal)', () => {
  it('normalizes currency, dates, times, phones, URLs, and abbreviations without altering meaning', () => {
    const raw =
      'Dr. Sharma, aapka order Rs. 1,500 ka 12/05/2026 ko 10:30 AM par aayega. Call +91 9876543210 or visit https://converiqo.tech/help **now**!';
    const norm = normalizeSpeechForTts(raw);

    expect(norm).toContain('Doctor Sharma');
    expect(norm).toContain('1500 rupees');
    expect(norm).toContain('12 May 2026');
    expect(norm).toContain('10 30 A M');
    expect(norm).toContain('plus 9 1 9 8 7 6 5, 4 3 2 1 0');
    expect(norm).toContain('converiqo dot tech');
    expect(norm).not.toContain('**');
  });

  it('chunks first clause 20-40 chars, later chunks 80-150 chars (hard max 200), and respects protected dots/quotes/danda', () => {
    const sample =
      'Ji bilkul, main check karti hoon। Dr. Verma ke clinic ka fee Rs. 500 hai aur rating 4.5 star hai, timing 10:30 a.m. se 6:00 p.m. tak rehti hai। Unhone kaha "kal subah 9 baje aa jana, sab ready rahega." Aap apna slot abhi confirm karna chahenge?';

    const chunks = chunkForTts(sample);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0].length).toBeGreaterThanOrEqual(20);
    expect(chunks[0].length).toBeLessThanOrEqual(40);
    expect(chunks[0]).toBe('Ji bilkul, main check karti hoon।');

    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(200);
    }

    // Must not split inside "Dr.", "Rs.", "4.5", "a.m.", "p.m.", or inside quotes
    expect(chunks.some((c) => c.endsWith('Dr.'))).toBe(false);
    expect(chunks.some((c) => c.endsWith('Rs.'))).toBe(false);
    expect(chunks.some((c) => c.endsWith('4.'))).toBe(false);
    expect(chunks.some((c) => c.endsWith('a.'))).toBe(false);
    expect(chunks.some((c) => c.includes('"kal subah 9 baje aa jana, sab ready rahega."'))).toBe(true);
  });

  it('gates filler playback strictly (>500ms RAG, max once per turn, never back-to-back)', async () => {
    expect(
      shouldPlayFiller({ ragLatencyMs: 300, fillerUsedInTurn: false, previousTurnEndedWithFiller: false })
    ).toBe(false);
    expect(
      shouldPlayFiller({ ragLatencyMs: 650, fillerUsedInTurn: false, previousTurnEndedWithFiller: false })
    ).toBe(true);
    expect(
      shouldPlayFiller({ ragLatencyMs: 650, fillerUsedInTurn: true, previousTurnEndedWithFiller: false })
    ).toBe(false);
    expect(
      shouldPlayFiller({ ragLatencyMs: 650, fillerUsedInTurn: false, previousTurnEndedWithFiller: true })
    ).toBe(false);

    const cache = new FillerAudioCache();
    const warmed = await cache.prewarmAgentFillers('agent-1', 'priya', async (phrase) =>
      Buffer.from(phrase, 'utf8')
    );
    expect(warmed).toBe(FILLER_PHRASES.length);
    const picked = await cache.pickRandomFiller('agent-1', 'priya');
    expect(picked).not.toBeNull();
    expect(picked!.length).toBeGreaterThan(0);
  });

  it('detects caller-in-a-hurry signal and injects concise voice persona instructions', () => {
    const hurry = detectCallerInHurry({ transcript: 'Bhai jaldi batao order kab aayega', audioDurationMs: 1500 });
    expect(hurry.inHurry).toBe(true);

    const calm = detectCallerInHurry({ transcript: 'Namaste mujhe details chahiye', audioDurationMs: 3000 });
    expect(calm.inHurry).toBe(false);

    const prompt = buildVoicePersonaInstructions({ basePrompt: 'You are Priya.', inHurry: true });
    expect(prompt).toContain('1 to 2 short spoken sentences max');
    expect(prompt).toContain('one question per turn'.toUpperCase().replace('ONE QUESTION PER TURN', 'ONE question per turn'));
    expect(prompt).toContain('CALLER IN A HURRY');
  });
});
