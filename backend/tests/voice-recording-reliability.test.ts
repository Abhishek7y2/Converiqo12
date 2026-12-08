import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { CartesiaService } from '../src/modules/voice/cartesia.service';
import { CircuitBreaker } from '../src/modules/voice/providers/circuit-breaker';
import { SarvamVoiceService } from '../src/modules/voice/sarvam.service';
import { StreamCallRecorder } from '../src/modules/voice/stream-call-recorder';
import { linearToMulawSample } from '../src/modules/voice/sarvam.service';
import { tenantIsolation } from '../src/modules/voice/tenancy/tenant-isolation';
import { voiceAgentController } from '../src/modules/voice/agent.controller';

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

function buildMinimalPcm16Wav(sampleRate = 24000, samples = 240): Buffer {
  const dataSize = samples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples; i++) {
    buf.writeInt16LE(i % 2 === 0 ? 1200 : -1200, 44 + i * 2);
  }
  return buf;
}

describe('Voice Call & Recording 100% Reliability Guards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Rejects any sunsetted model IDs (sonic-multilingual / gemini-1.5-flash) in src/modules/voice', () => {
    const voiceDir = path.resolve(process.cwd(), 'src/modules/voice');
    const files = collectTsFiles(voiceDir);
    const forbidden: Array<{ file: string; match: string }> = [];
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8');
      if (text.includes('sonic-multilingual')) {
        forbidden.push({ file: f, match: 'sonic-multilingual' });
      }
      if (text.includes('gemini-1.5-flash')) {
        forbidden.push({ file: f, match: 'gemini-1.5-flash' });
      }
    }
    expect(forbidden).toEqual([]);
  });

  it('2. Sends sonic-latest and native Hindi voice on Cartesia 8kHz REST and WS synthesis', async () => {
    const sentPayloads: any[] = [];
    global.fetch = vi.fn().mockImplementation(async (_url, init: any) => {
      sentPayloads.push(JSON.parse(String(init?.body || '{}')));
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => Buffer.from([0x7f, 0x80, 0x7f, 0x80]).buffer,
      } as any;
    });

    const svc = new CartesiaService('test-cartesia-key');
    const out = await svc.synthesizeTwilioMulaw8k('Namaste ji');
    expect(out.length).toBeGreaterThan(0);
    expect(sentPayloads[0].model_id).toBe('sonic-latest');
    expect(sentPayloads[0].language).toBe('hi');
    expect(sentPayloads[0].output_format).toEqual({
      container: 'raw',
      encoding: 'pcm_mulaw',
      sample_rate: 8000,
    });

    const sentWsMsgs: any[] = [];
    const fakeWs: any = {
      readyState: 1,
      on: vi.fn(),
      send: vi.fn((msg: string) => {
        const parsed = JSON.parse(msg);
        sentWsMsgs.push(parsed);
        // Resolve pending WS callback on next tick
        setTimeout(() => {
          const onMsg = fakeWs.on.mock.calls.find((c: any[]) => c[0] === 'message')?.[1];
          onMsg?.(
            Buffer.from(
              JSON.stringify({
                context_id: parsed.context_id,
                data: Buffer.from([0x7f, 0x80]).toString('base64'),
                done: true,
              })
            )
          );
        }, 5);
      }),
      close: vi.fn(),
    };
    const wsSession = svc.openWsStream({ wsFactory: () => fakeWs });
    await wsSession.synthesizeClause('Kaise hain aap', 'ctx-1');
    expect(sentWsMsgs[0].model_id).toBe('sonic-latest');
    expect(sentWsMsgs[0].language).toBe('hi');
  });

  it('3. Trips CircuitBreaker immediately on 402 insufficient_quota or sunsetted model', () => {
    const breaker = new CircuitBreaker({ failureThreshold: 3, windowMs: 30_000, cooldownMs: 15_000 });
    expect(breaker.canExecute(1000)).toBe(true);
    breaker.recordFailure('Sarvam AI Error (402): No credits available', 1000);
    expect(breaker.getState(1000)).toBe('OPEN');
    expect(breaker.canExecute(20_000)).toBe(false); // Uses extended 5m cooldown
    expect(breaker.getState(1000 + 5 * 60_000 + 10)).toBe('HALF_OPEN');
  });

  it('4. Falls back from Sarvam -> Cartesia -> OpenAI TTS for 8kHz mu-law synthesis', async () => {
    const origOpenAiKey = process.env.OPENAI_API_KEY;
    const origCartesiaKey = process.env.CARTESIA_API_KEY;
    process.env.OPENAI_API_KEY = 'sk-test-openai-fallback';
    process.env.CARTESIA_API_KEY = '';

    try {
      const wav24k = buildMinimalPcm16Wav(24000, 240);
      global.fetch = vi.fn().mockImplementation(async (url: any) => {
        const u = String(url);
        if (u.includes('sarvam.ai')) {
          return {
            ok: false,
            status: 402,
            text: async () => JSON.stringify({ error: { code: 'insufficient_quota_error' } }),
          } as any;
        }
        if (u.includes('api.openai.com/v1/audio/speech')) {
          return {
            ok: true,
            status: 200,
            arrayBuffer: async () => wav24k.buffer.slice(wav24k.byteOffset, wav24k.byteOffset + wav24k.byteLength),
          } as any;
        }
        throw new Error(`Unexpected fetch URL: ${u}`);
      });

      const sarvam = new SarvamVoiceService('sarvam-test-key');
      const mulaw = await sarvam.synthesizeTwilioMulaw8k('Namaste ji');
      expect(mulaw.length).toBe(80); // 240 samples @ 24kHz -> 80 samples @ 8kHz mu-law
    } finally {
      process.env.OPENAI_API_KEY = origOpenAiKey;
      process.env.CARTESIA_API_KEY = origCartesiaKey;
    }
  });

  it('5. Tenant default policy permits cartesia-sonic, openai-tts, and sarvam-saaras-ws', async () => {
    const limits = await tenantIsolation.getTenantLimits('default-policy-check-tenant');
    expect(limits.allowedProviders.tts).toContain('cartesia-sonic');
    expect(limits.allowedProviders.tts).toContain('openai-tts');
    expect(limits.allowedProviders.stt).toContain('sarvam-saaras-ws');
  });

  it('6. StreamCallRecorder captures caller + agent mu-law tracks and outputs valid RIFF WAV', () => {
    const t0 = 1_700_000_000_000;
    const recorder = new StreamCallRecorder(t0);
    const frame = Buffer.alloc(4000, linearToMulawSample(1500)); // 500ms @ 8kHz
    recorder.recordCallerMulaw(frame, t0);
    recorder.recordAgentMulaw(frame, t0 + 500);

    expect(recorder.hasMeaningfulAudio()).toBe(true);
    expect(recorder.getEstimatedDurationSeconds()).toBeGreaterThanOrEqual(1);

    const wav = recorder.buildMixedWav();
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.readUInt32LE(24)).toBe(8000);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.length).toBeGreaterThan(44 + 8000);
  });

  it('7. Normalizes remote/absolute recording stream paths back to canonical relative API paths', () => {
    const normalize = (voiceAgentController as any).buildCanonicalRecordingUrl.bind(voiceAgentController);
    const remote =
      'https://py-adminabhishek.converiqo.tech/api/v1/voice/recordings/stream?key=tenants%2Ft1%2Fcall.wav';
    expect(normalize(remote)).toBe('/api/v1/voice/recordings/stream?key=tenants%2Ft1%2Fcall.wav');
    expect(normalize(null, 'tenants/t1/call.wav')).toBe(
      '/api/v1/voice/recordings/stream?key=tenants%2Ft1%2Fcall.wav'
    );
    expect(normalize(null, null)).toBeNull();
  });

  it('8. Ensures frontend recording players do not contain hardcoded fake playback or /mock-audio/ URLs', () => {
    const feRoot = path.resolve(
      process.cwd(),
      '../Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src'
    );
    const filesToCheck = [
      path.join(feRoot, 'app/(crm)/activity/components/AudioPlayerCell.tsx'),
      path.join(feRoot, 'app/voice/session-history/page.tsx'),
      path.join(feRoot, 'app/(crm)/crm-leads/[id]/components/ActivityTimeline.tsx'),
      path.join(feRoot, 'app/(crm)/crm-leads/[id]/page.tsx'),
    ];
    for (const f of filesToCheck) {
      const content = fs.readFileSync(f, 'utf8');
      expect(content).not.toContain('/mock-audio/');
      expect(content).not.toMatch(/hasRecording:\s*true/);
    }
    const audioPlayerCell = fs.readFileSync(filesToCheck[0], 'utf8');
    expect(audioPlayerCell).not.toContain('Fallback simulated playback');
  });
});
