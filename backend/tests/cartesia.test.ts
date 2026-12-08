import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CartesiaService } from '../src/modules/voice/cartesia.service';
import { env } from '../src/config/env';

describe('Cartesia Voice Synthesis Service Integration', () => {
  let cartesiaService: CartesiaService;

  beforeEach(() => {
    cartesiaService = new CartesiaService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Detects configured API key from environment', () => {
    expect(cartesiaService.isConfigured()).toBe(true);
  });

  it('2. Reports unconfigured when API key is empty', () => {
    const unconfigured = new CartesiaService('');
    expect(unconfigured.isConfigured()).toBe(false);
  });

  it('3. Rejects synthesis if API key is not configured', async () => {
    const unconfigured = new CartesiaService('');
    await expect(
      unconfigured.synthesizeSpeech('Hello', { voiceId: 'voice-123' })
    ).rejects.toThrowError('CARTESIA_API_KEY is not configured on the server');
  });

  it('4. Rejects synthesis if transcript text is empty', async () => {
    await expect(
      cartesiaService.synthesizeSpeech('   ', { voiceId: 'voice-123' })
    ).rejects.toThrowError('Transcript text is required for voice synthesis');
  });

  it('5. Successfully formats synthesis payload and parses binary audio bytes', async () => {
    const mockAudioBytes = Buffer.from('mock-riff-wave-header-bytes-data');

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      arrayBuffer: async () => mockAudioBytes.buffer,
    } as any);

    const audio = await cartesiaService.synthesizeSpeech('Welcome to Converiqo!', {
      voiceId: 'a668-3c22-voice',
      modelId: 'sonic-english',
      container: 'wav',
      sampleRate: 24000,
    });

    expect(audio).toBeDefined();
    expect(Buffer.isBuffer(audio)).toBe(true);
    expect(audio.length).toBeGreaterThan(0);

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.cartesia.ai/tts/bytes',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'X-API-Key': expect.any(String),
          'Cartesia-Version': '2024-06-10',
          'Content-Type': 'application/json',
        }),
      })
    );
  });

  it('6. Successfully fetches voice catalog', async () => {
    const mockVoices = [
      {
        id: 'voice-sonic-1',
        name: 'Rachel (Sonic)',
        description: 'Warm and professional',
        language: 'en',
        gender: 'female',
      },
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockVoices,
    } as any);

    const voices = await cartesiaService.listVoices();
    expect(voices).toHaveLength(1);
    expect(voices[0].name).toBe('Rachel (Sonic)');
  });
});
