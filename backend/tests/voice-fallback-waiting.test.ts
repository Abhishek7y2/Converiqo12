import { describe, it, expect, vi } from 'vitest';
import {
  generateTypingAmbienceMulaw,
  generateSoftHoldChimeMulaw,
  startWaitingAudioLoop,
} from '../src/modules/voice/humanize/hold-audio';
import {
  classifyFillerContext,
  isHumanHandoffRequested,
  FillerAudioCache,
  CONTEXTUAL_FILLER_PHRASES,
} from '../src/modules/voice/humanize/voice-humanize';

describe('Voice Customer-Care Fallback & Waiting Audio', () => {
  it('generates valid 8kHz mu-law typing ambience and soft hold chime buffers aligned to 160-byte frames', () => {
    const typingBuf = generateTypingAmbienceMulaw(2000);
    const holdBuf = generateSoftHoldChimeMulaw(3000);

    expect(typingBuf.length).toBe(16000);
    expect(typingBuf.length % 160).toBe(0);
    expect(holdBuf.length).toBe(24000);
    expect(holdBuf.length % 160).toBe(0);

    // Ensure non-uniform audio energy (not all 0xFF silence)
    const uniqueTypingBytes = new Set(typingBuf.subarray(0, 3200));
    const uniqueHoldBytes = new Set(holdBuf.subarray(0, 4800));
    expect(uniqueTypingBytes.size).toBeGreaterThan(5);
    expect(uniqueHoldBytes.size).toBeGreaterThan(5);
  });

  it('classifies caller queries into the right customer-care waiting context', () => {
    expect(classifyFillerContext('Mera order status kya hai aur invoice bhejo')).toBe('LOOKUP_ACCOUNT');
    expect(classifyFillerContext('Aapke enterprise plan ki pricing aur EMI kitni hai?')).toBe('LOOKUP_PRICING_PLANS');
    expect(classifyFillerContext('Twilio se call nahi chal raha aur error aa raha hai')).toBe('TECHNICAL_TROUBLESHOOT');
    expect(classifyFillerContext('Hello namaste, aapka office kahan hai?')).toBe('GENERAL_WAIT');
  });

  it('detects explicit human-agent handoff requests in Hinglish and English', () => {
    expect(isHumanHandoffRequested('Mujhe kisi senior executive se baat karni hai')).toBe(true);
    expect(isHumanHandoffRequested('Please transfer me to a human agent')).toBe(true);
    expect(isHumanHandoffRequested('Aap mujhe plan ka price bataiye')).toBe(false);
  });

  it('prewarms and picks contextual fillers with fallback to random filler', async () => {
    const cache = new FillerAudioCache();
    const synthMock = vi.fn(async (phrase: string) => Buffer.from(`mulaw:${phrase}`));

    const warmed = await cache.prewarmContextualFillers('agent-1', 'priya', synthMock);
    expect(warmed).toBeGreaterThanOrEqual(CONTEXTUAL_FILLER_PHRASES.LOOKUP_ACCOUNT.length);

    const picked = await cache.pickContextualFiller('agent-1', 'priya', 'LOOKUP_ACCOUNT');
    expect(picked).not.toBeNull();
    expect(
      CONTEXTUAL_FILLER_PHRASES.LOOKUP_ACCOUNT.some((p) => picked!.toString() === `mulaw:${p}`)
    ).toBe(true);
  });

  it('stops waiting audio loop immediately when aborted or stopped', async () => {
    const ac = new AbortController();
    const frames: Buffer[] = [];
    const handle = startWaitingAudioLoop({
      kind: 'typing',
      signal: ac.signal,
      maxDurationMs: 5000,
      onFrame: (frame) => {
        frames.push(frame);
        return true;
      },
    });

    expect(handle.hasSentFrames()).toBe(true);
    expect(frames.length).toBeGreaterThanOrEqual(1);
    expect(frames[0].length).toBe(160);

    const countBeforeStop = frames.length;
    ac.abort();
    handle.stop();
    await new Promise((r) => setTimeout(r, 60));
    expect(frames.length).toBe(countBeforeStop);
  });
});
