import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  buildGreetingCacheKey,
  buildFaqAudioCacheKey,
  getCachedGreetingAudio,
  setCachedGreetingAudio,
  getCachedFaqAudio,
  setCachedFaqAudio,
  isGreetingCacheEnabled,
  isFaqAudioCacheEnabled,
  warnIfGreetingTooLong,
} from '../src/modules/voice/session/voice-audio-cache';
import { isWarmConnectionsEnabled } from '../src/modules/voice/providers/warm-http';
import { mulawToPcm16Buffer } from '../src/modules/voice/providers/sarvam-streaming-stt.provider';
import { ProviderRouter } from '../src/modules/voice/providers/provider-router';
import { twilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';

const FLAGS = [
  'VOICE_STT_STREAMING_PRIMARY',
  'VOICE_STT_CONNECT_TIMEOUT_MS',
  'VOICE_GREETING_CACHE',
  'VOICE_FAQ_AUDIO_CACHE',
  'VOICE_WARM_CONNECTIONS',
  'VOICE_FILLER_POLICY_V2',
  'VOICE_HOLD_AMBIENCE_ENABLED',
];

describe('Step 1A: Feature-Flagged Quick Wins & Regression', () => {
  beforeEach(() => {
    for (const f of FLAGS) delete process.env[f];
  });

  afterEach(() => {
    for (const f of FLAGS) delete process.env[f];
    vi.restoreAllMocks();
  });

  it('reproduces exact baseline behavior when all Step 1A flags are OFF by default', async () => {
    expect(isGreetingCacheEnabled()).toBe(false);
    expect(isFaqAudioCacheEnabled()).toBe(false);
    expect(isWarmConnectionsEnabled()).toBe(false);

    const buf = Buffer.from([0x10, 0x20, 0x30]);
    await setCachedGreetingAudio(
      {
        tenantId: 'tenant-off',
        greetingText: 'Namaste ji',
        voiceId: 'priya',
        ttsProvider: 'sarvam-bulbul-v3',
      },
      buf
    );
    await setCachedFaqAudio(
      {
        tenantId: 'tenant-off',
        answerText: 'Office timing 9 AM to 6 PM.',
        voiceId: 'priya',
        provider: 'sarvam-bulbul-v3',
      },
      buf
    );

    expect(
      await getCachedGreetingAudio({
        tenantId: 'tenant-off',
        greetingText: 'Namaste ji',
        voiceId: 'priya',
        ttsProvider: 'sarvam-bulbul-v3',
      })
    ).toBeNull();

    expect(
      await getCachedFaqAudio({
        tenantId: 'tenant-off',
        answerText: 'Office timing 9 AM to 6 PM.',
        voiceId: 'priya',
        provider: 'sarvam-bulbul-v3',
      })
    ).toBeNull();
  });

  it('builds stable, tenant-namespaced greeting cache keys and warns when greeting > 15 words', async () => {
    process.env.VOICE_GREETING_CACHE = 'true';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const k1 = buildGreetingCacheKey({
      tenantId: 'tenant-a',
      greetingText: 'Namaste ji, main Priya bol rahi hoon.',
      voiceId: 'priya',
      ttsProvider: 'sarvam-bulbul-v3',
      sampleRate: 8000,
    });
    const k1Again = buildGreetingCacheKey({
      tenantId: 'tenant-a',
      greetingText: 'Namaste ji, main Priya bol rahi hoon.',
      voiceId: 'priya',
      ttsProvider: 'sarvam-bulbul-v3',
      sampleRate: 8000,
    });
    const kTenantB = buildGreetingCacheKey({
      tenantId: 'tenant-b',
      greetingText: 'Namaste ji, main Priya bol rahi hoon.',
      voiceId: 'priya',
      ttsProvider: 'sarvam-bulbul-v3',
      sampleRate: 8000,
    });

    expect(k1).toBe(k1Again);
    expect(k1.startsWith('tenant-a:')).toBe(true);
    expect(kTenantB.startsWith('tenant-b:')).toBe(true);
    expect(k1).not.toBe(kTenantB);

    const buf = Buffer.from([0x55, 0x66]);
    await setCachedGreetingAudio(
      {
        tenantId: 'tenant-a',
        greetingText: 'Namaste ji, main Priya bol rahi hoon.',
        voiceId: 'priya',
        ttsProvider: 'sarvam-bulbul-v3',
        sampleRate: 8000,
      },
      buf
    );

    const hitA = await getCachedGreetingAudio({
      tenantId: 'tenant-a',
      greetingText: 'Namaste ji, main Priya bol rahi hoon.',
      voiceId: 'priya',
      ttsProvider: 'sarvam-bulbul-v3',
      sampleRate: 8000,
    });
    const missB = await getCachedGreetingAudio({
      tenantId: 'tenant-b',
      greetingText: 'Namaste ji, main Priya bol rahi hoon.',
      voiceId: 'priya',
      ttsProvider: 'sarvam-bulbul-v3',
      sampleRate: 8000,
    });

    expect(hitA?.equals(buf)).toBe(true);
    expect(missB).toBeNull();

    warnIfGreetingTooLong(
      'One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen',
      'TestGreeting'
    );
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('caches FAQ audio per tenant+answer+voice and invalidates when answer or voice changes', async () => {
    process.env.VOICE_FAQ_AUDIO_CACHE = 'true';

    const synthTts = vi.fn(async (text: string) => Buffer.from(`ulaw:${text}`));
    const lookupOrSynth = async (answerText: string, voiceId: string) => {
      const cached = await getCachedFaqAudio({
        tenantId: 'tenant-x',
        answerText,
        voiceId,
        provider: 'sarvam-bulbul-v3',
      });
      if (cached) return { audio: cached, cacheHit: true };
      const fresh = await synthTts(answerText);
      await setCachedFaqAudio(
        { tenantId: 'tenant-x', answerText, voiceId, provider: 'sarvam-bulbul-v3' },
        fresh
      );
      return { audio: fresh, cacheHit: false };
    };

    const r1 = await lookupOrSynth('Delivery takes 30 minutes.', 'priya');
    expect(r1.cacheHit).toBe(false);
    expect(synthTts).toHaveBeenCalledTimes(1);

    const r2 = await lookupOrSynth('Delivery takes 30 minutes.', 'priya');
    expect(r2.cacheHit).toBe(true);
    expect(synthTts).toHaveBeenCalledTimes(1); // Skips TTS on hit

    // Voice change produces a new key (auto-invalidation)
    const r3 = await lookupOrSynth('Delivery takes 30 minutes.', 'anshika');
    expect(r3.cacheHit).toBe(false);
    expect(synthTts).toHaveBeenCalledTimes(2);

    const k1 = buildFaqAudioCacheKey({
      tenantId: 'tenant-x',
      answerText: 'A',
      voiceId: 'priya',
      provider: 'sarvam-bulbul-v3',
    });
    const k2 = buildFaqAudioCacheKey({
      tenantId: 'tenant-y',
      answerText: 'A',
      voiceId: 'priya',
      provider: 'sarvam-bulbul-v3',
    });
    expect(k1).not.toBe(k2);
  });

  it('does not extend playbackCooldownUntil when fillerOnlyPlaying finishes', () => {
    const finishAiPlayback = (twilioStreamGateway as any).finishAiPlayback.bind(twilioStreamGateway);
    const session: any = {
      playbackEndTimer: null,
      activePlaybackMarkId: 'mark-1',
      queuedPlaybackBytes: 1600,
      isAiSpeaking: true,
      fillerOnlyPlaying: true,
      playbackCooldownUntil: 0,
      mulawChunks: [],
      silenceTimer: null,
      state: 'PLAYING_AUDIO',
      isProcessingTurn: true,
    };

    finishAiPlayback(session);
    expect(session.isAiSpeaking).toBe(false);
    expect(session.fillerOnlyPlaying).toBe(false);
    expect(session.playbackCooldownUntil).toBe(0);

    // Real AI answer DOES set playbackCooldownUntil
    session.isAiSpeaking = true;
    session.fillerOnlyPlaying = false;
    finishAiPlayback(session);
    expect(session.playbackCooldownUntil).toBeGreaterThan(0);
  });

  it('decodes ITU-T G.711 mu-law 8kHz bytes to PCM16 signed little-endian accurately', () => {
    // Known ITU-T G.711 mu-law vectors:
    // 0xFF = -0 (0), 0x7F = +0 (0), 0x80 = +32124, 0x00 = -32124
    const mulaw = Buffer.from([0xff, 0x7f, 0x80, 0x00]);
    const pcm = mulawToPcm16Buffer(mulaw);
    expect(pcm.length).toBe(8);
    expect(pcm.readInt16LE(0)).toBe(0);
    expect(pcm.readInt16LE(2)).toBe(0);
    expect(pcm.readInt16LE(4)).toBe(32124);
    expect(pcm.readInt16LE(6)).toBe(-32124);
  });

  it('selects Sarvam streaming STT as primary when VOICE_STT_STREAMING_PRIMARY=true and respects call-start circuit breaker', () => {
    const makeRouter = () =>
      new ProviderRouter({
        sttProviders: [
          {
            name: 'deepgram-nova-2',
            isConfigured: () => true,
            openStream: () => ({ send: () => {}, close: () => {} }),
          },
          {
            name: 'sarvam-saaras-ws',
            isConfigured: () => true,
            openStream: () => ({ send: () => {}, close: () => {} }),
          },
        ],
        llmProviders: [],
        ttsProviders: [],
      });

    // Flag OFF: keeps default order (deepgram first)
    delete process.env.VOICE_STT_STREAMING_PRIMARY;
    const rOff = makeRouter();
    expect(rOff.openSttStream({ onTranscript: () => {} })?.provider).toBe('deepgram-nova-2');

    // Flag ON: selects sarvam-saaras-ws first
    process.env.VOICE_STT_STREAMING_PRIMARY = 'true';
    const rOn = makeRouter();
    expect(rOn.openSttStream({ onTranscript: () => {} })?.provider).toBe('sarvam-saaras-ws');

    // Trip sarvam breaker -> call start selects next healthy provider
    for (let i = 0; i < 5; i++) {
      rOn.recordSttStreamFailure('sarvam-saaras-ws', new Error('ws down'));
    }
    expect(rOn.openSttStream({ onTranscript: () => {} })?.provider).toBe('deepgram-nova-2');
  });

  it('reconnects on unexpected drop with backoff and falls back after connect timeout when VOICE_STT_STREAMING_PRIMARY=true', async () => {
    process.env.VOICE_STT_STREAMING_PRIMARY = 'true';
    process.env.VOICE_STT_CONNECT_TIMEOUT_MS = '40';

    let openAttempts = 0;
    let savedHandlers: any = null;
    const router = new ProviderRouter({
      sttProviders: [
        {
          name: 'sarvam-saaras-ws',
          isConfigured: () => true,
          openStream: (handlers) => {
            openAttempts += 1;
            savedHandlers = handlers;
            if (openAttempts === 1) {
              // Simulate open then unexpected drop
              setTimeout(() => handlers.onOpen?.(), 5);
              setTimeout(() => handlers.onClose?.(1006, 'drop'), 15);
            }
            // Attempt 2 never opens -> triggers connect timeout fallback to buffered
            return { send: () => {}, close: () => {} };
          },
        },
      ],
      llmProviders: [],
      ttsProviders: [],
    });

    const mockWs: any = { readyState: 1 }; // WebSocket.OPEN
    const session: any = {
      state: 'LISTENING',
      sttFailoverActive: false,
      sttProviderName: null,
      sttStream: null,
    };

    twilioStreamGateway.connectStreamingStt(mockWs, session, router);
    await new Promise((r) => setTimeout(r, 380));

    expect(openAttempts).toBeGreaterThanOrEqual(2);
    expect(session.sttFailoverActive).toBe(true);
    expect(savedHandlers).not.toBeNull();
  });
});
