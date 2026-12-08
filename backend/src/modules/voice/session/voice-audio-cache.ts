import crypto from 'crypto';
import { LayeredCacheStore } from './cache-store';
import { prisma } from '../../../config/database';

export const VOICE_AUDIO_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function isGreetingCacheEnabled(): boolean {
  return process.env.VOICE_GREETING_CACHE === 'true';
}

export function isFaqAudioCacheEnabled(): boolean {
  return process.env.VOICE_FAQ_AUDIO_CACHE === 'true';
}

function sha256(val: string): string {
  return crypto.createHash('sha256').update(val, 'utf8').digest('hex').slice(0, 32);
}

export function buildGreetingCacheKey(input: {
  tenantId: string;
  greetingText: string;
  voiceId: string;
  ttsProvider: string;
  sampleRate?: number;
}): string {
  const safeTenant = (input.tenantId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  const sr = input.sampleRate ?? 8000;
  const digest = sha256(`${input.greetingText}|${input.voiceId}|${input.ttsProvider}|${sr}`);
  return `${safeTenant}:${digest}`;
}

export function buildFaqAudioCacheKey(input: {
  tenantId: string;
  answerText: string;
  voiceId: string;
  provider: string;
}): string {
  const safeTenant = (input.tenantId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  const digest = sha256(`${input.answerText}|${input.voiceId}|${input.provider}`);
  return `${safeTenant}:${digest}`;
}

const greetingStore = new LayeredCacheStore<Buffer>({
  namespace: 'voice:greeting:v1',
  serializeBuffer: true,
});

const faqAudioStore = new LayeredCacheStore<Buffer>({
  namespace: 'voice:faq-audio:v1',
  serializeBuffer: true,
});

const warnedLongGreetings = new Set<string>();

export function warnIfGreetingTooLong(greetingText: string, contextLabel = 'VoiceGreeting'): void {
  const words = greetingText.trim().split(/\s+/).filter(Boolean).length;
  if (words > 15 && !warnedLongGreetings.has(greetingText)) {
    warnedLongGreetings.add(greetingText);
    console.warn(
      `[${contextLabel}] Greeting has ${words} words (>15). Keep greetings <=15 words for <1.5s start latency.`
    );
  }
}

export async function getCachedGreetingAudio(input: {
  tenantId: string;
  greetingText: string;
  voiceId: string;
  ttsProvider: string;
  sampleRate?: number;
}): Promise<Buffer | null> {
  if (!isGreetingCacheEnabled()) return null;
  const key = buildGreetingCacheKey(input);
  return greetingStore.get(key);
}

export async function setCachedGreetingAudio(
  input: {
    tenantId: string;
    greetingText: string;
    voiceId: string;
    ttsProvider: string;
    sampleRate?: number;
  },
  buf: Buffer
): Promise<void> {
  if (!isGreetingCacheEnabled() || !buf || buf.length === 0) return;
  const key = buildGreetingCacheKey(input);
  await greetingStore.set(key, buf, VOICE_AUDIO_CACHE_TTL_MS);
}

export async function getCachedFaqAudio(input: {
  tenantId: string;
  answerText: string;
  voiceId: string;
  provider: string;
}): Promise<Buffer | null> {
  if (!isFaqAudioCacheEnabled()) return null;
  const key = buildFaqAudioCacheKey(input);
  return faqAudioStore.get(key);
}

export async function setCachedFaqAudio(
  input: {
    tenantId: string;
    answerText: string;
    voiceId: string;
    provider: string;
  },
  buf: Buffer
): Promise<void> {
  if (!isFaqAudioCacheEnabled() || !buf || buf.length === 0) return;
  const key = buildFaqAudioCacheKey(input);
  await faqAudioStore.set(key, buf, VOICE_AUDIO_CACHE_TTL_MS);
}

/**
 * Rate-limited background pre-synthesis of top N FAQs per active agent.
 * Never blocks live calls.
 */
export async function prewarmTopFaqsForTenant(input: {
  tenantId: string;
  voiceId?: string;
  provider?: string;
  limit?: number;
  synthesizeFn: (answerText: string, voiceId: string) => Promise<Buffer>;
}): Promise<number> {
  if (!isFaqAudioCacheEnabled() || !input.tenantId) return 0;
  const limit = input.limit ?? Number(process.env.VOICE_FAQ_PREWARM_LIMIT || 20);
  const voiceId = input.voiceId || 'priya';
  const provider = input.provider || 'sarvam-bulbul-v3';
  let warmed = 0;

  try {
    const faqs = await prisma.faq.findMany({
      where: { tenantId: input.tenantId },
      orderBy: { updatedAt: 'desc' },
      take: limit,
      select: { answer: true },
    });

    for (const faq of faqs) {
      if (!faq.answer) continue;
      const existing = await getCachedFaqAudio({
        tenantId: input.tenantId,
        answerText: faq.answer,
        voiceId,
        provider,
      });
      if (existing && existing.length > 0) {
        warmed++;
        continue;
      }
      try {
        const buf = await input.synthesizeFn(faq.answer, voiceId);
        if (buf && buf.length > 0) {
          await setCachedFaqAudio(
            { tenantId: input.tenantId, answerText: faq.answer, voiceId, provider },
            buf
          );
          warmed++;
        }
      } catch {
        // Non-fatal prewarm error
      }
      // Small yield between items to stay rate-limited & non-blocking
      await new Promise((r) => setTimeout(r, 50));
    }
  } catch {
    // Non-fatal
  }
  return warmed;
}
