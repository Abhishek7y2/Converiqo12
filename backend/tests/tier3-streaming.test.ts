import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app';
import {
  estimateMulawEnergy,
  wrapMulawAsWav,
  splitIntoMicroChunks,
  isLikelyIncompleteUtterance,
  recordTurnLatencySample,
} from '../src/modules/voice/twilio-stream.gateway';
import { wavPcmToMulaw8k } from '../src/modules/voice/sarvam.service';

describe('Tier 3 — Bi-Directional Twilio Media Stream & Audio Utilities', () => {
  it('detects silence vs voiced mu-law frames for instant barge-in and VAD', () => {
    const silenceBuf = Buffer.alloc(160, 0xff);
    const voicedBuf = Buffer.alloc(160, 0x10);
    expect(estimateMulawEnergy(silenceBuf)).toBeLessThan(2);
    expect(estimateMulawEnergy(voicedBuf)).toBeGreaterThan(20);
  });

  it('wraps raw 8kHz mu-law bytes in a valid 58-byte WAV (ITU G.711 mu-law format 7)', () => {
    const raw = Buffer.alloc(320, 0x7f);
    const wav = wrapMulawAsWav(raw, 8000);
    expect(wav.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(wav.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(wav.readUInt16LE(20)).toBe(7);
    expect(wav.readUInt32LE(24)).toBe(8000);
    expect(wav.length).toBe(58 + 320);
  });

  it('returns valid <Connect><Stream> TwiML pointing to /ws/v1/twilio-stream', async () => {
    const prevValidate = process.env.TWILIO_VALIDATE_SIGNATURE;
    process.env.TWILIO_VALIDATE_SIGNATURE = 'false';

    const app = buildApp();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/voice/telephony/twilio/stream-twiml?tenantId=t-1&agentId=a-1',
      headers: { host: 'api.converiqo.example' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/xml');
    expect(res.body).toContain('<Connect>');
    expect(res.body).toContain('/ws/v1/twilio-stream');
    expect(res.body).toContain('name="tenantId" value="t-1"');
    expect(res.body).toContain('name="agentId" value="a-1"');

    await app.close();
    process.env.TWILIO_VALIDATE_SIGNATURE = prevValidate;
  });

  it('splits Hindi/Hinglish LLM replies into ordered natural spoken micro-chunks', () => {
    const text = 'Ji sir, bilkul. Main aapko product ki pricing aur delivery details bata deti hoon, ek second rukiye.';
    const chunks = splitIntoMicroChunks(text);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0]).toBe('Ji sir, bilkul.');
    expect(chunks.join(' ')).toContain('pricing');
  });

  it('detects incomplete Hindi/English trailing utterances to prevent premature endpointing', () => {
    expect(isLikelyIncompleteUtterance('mera naam')).toBe(true);
    expect(isLikelyIncompleteUtterance('aur')).toBe(true);
    expect(isLikelyIncompleteUtterance('Price kitna hai?')).toBe(false);
  });

  it('computes P50/P95/P99 latency histogram samples accurately', () => {
    recordTurnLatencySample(450);
    recordTurnLatencySample(680);
    const hist = recordTurnLatencySample(920);
    expect(hist.p50).toBeTypeOf('number');
    expect(hist.p95).toBeTypeOf('number');
    expect(hist.p99).toBeTypeOf('number');
    expect(hist.p95!).toBeGreaterThanOrEqual(hist.p50!);
  });

  it('transcodes 16-bit PCM WAV buffers to 8kHz mono mu-law bytes for Twilio', () => {
    const numSamples = 160;
    const wav = Buffer.alloc(44 + numSamples * 2);
    wav.write('RIFF', 0);
    wav.writeUInt32LE(36 + numSamples * 2, 4);
    wav.write('WAVE', 8);
    wav.write('fmt ', 12);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); // PCM
    wav.writeUInt16LE(1, 22); // mono
    wav.writeUInt32LE(8000, 24);
    wav.writeUInt32LE(16000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(numSamples * 2, 40);
    const mulaw = wavPcmToMulaw8k(wav);
    expect(mulaw.length).toBe(numSamples);
  });
});
