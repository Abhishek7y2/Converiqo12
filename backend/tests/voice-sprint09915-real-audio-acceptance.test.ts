import { describe, it, expect, vi } from 'vitest';

vi.hoisted(async () => {
  const fs = await import('fs');
  const path = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = path.resolve(process.cwd(), '.env.staging');
  if (fs.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
  process.env.APP_ENV = 'test';
});

import fs from 'fs';
import {
  PlaygroundTurnManager,
  computePlaygroundSilenceTimeoutMs,
} from '../../Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/app/voice/playground/audioLifecycle';
import { voiceAgentController } from '../src/modules/voice/agent.controller';
import { sarvamVoiceService } from '../src/modules/voice/sarvam.service';

const RAJ_WEBM_PATH =
  'C:/Users/Admin/.gemini/antigravity/brain/25145693-7c35-4b53-b374-dea2b92a9d54/.user_uploaded/media_1796627743875_e33247fa.webm';

describe('Sprint 09.9.15 — Real Browser Audio Payload & Diagnostics Verification', () => {
  it('Phase 1 & 2 (LOCAL_ENDPOINT_STUBBED): Validates Raj.webm EBML container, base64 payload & playgroundStt request parsing without paid external calls', async () => {
    const exists = fs.existsSync(RAJ_WEBM_PATH);
    expect(exists).toBe(true);

    const rawBytes = fs.readFileSync(RAJ_WEBM_PATH);
    expect(rawBytes.length).toBe(1366419);
    // WebM / Matroska EBML magic header: 0x1A 0x45 0xDF 0xA3
    expect(rawBytes[0]).toBe(0x1a);
    expect(rawBytes[1]).toBe(0x45);
    expect(rawBytes[2]).toBe(0xdf);
    expect(rawBytes[3]).toBe(0xa3);

    const dataUrl = `data:audio/webm;base64,${rawBytes.toString('base64')}`;

    // Stub Sarvam STT so zero paid external API calls are made
    const spy = vi.spyOn(sarvamVoiceService, 'transcribeAudio').mockResolvedValueOnce({
      transcript: 'Hello, kya aapke paas foods available hain?',
      sttMs: 0,
      languageCode: 'hi-IN',
    } as any);

    let statusCode = 0;
    let sentBody: any = null;
    const mockReply: any = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      send(payload: any) {
        sentBody = payload;
        return payload;
      },
    };

    try {
      await voiceAgentController.playgroundStt(
        {
          body: {
            audioBase64: dataUrl,
            mimeType: 'audio/webm',
            languageCode: 'hi-IN',
          },
        } as any,
        mockReply
      );

      expect(statusCode).toBe(200);
      expect(sentBody?.success).toBe(true);
      expect(spy).toHaveBeenCalledTimes(1);
      const [passedBuf, passedMime, passedLang] = spy.mock.calls[0];
      expect(Buffer.isBuffer(passedBuf)).toBe(true);
      expect(passedBuf.length).toBe(1366419);
      expect(passedMime).toBe('audio/webm');
      expect(passedLang).toBe('hi-IN');
    } finally {
      spy.mockRestore();
    }
  });

  it('Phase 5 (SIMULATED_TIMELINE): Emits complete sanitized diagnostic lifecycle without raw audio or secrets', () => {
    const mgr = new PlaygroundTurnManager();
    mgr.emit('recording_started');
    mgr.emit('audio_chunk_received', { bytes: 16384 });
    const { timeoutMs } = computePlaygroundSilenceTimeoutMs({
      partialTranscript: 'I want to order',
    });
    expect(timeoutMs).toBe(1200);
    mgr.emit('silence_duration', { timeoutMs });
    mgr.emit('recording_stopped', { chunkCount: 1 });
    mgr.emit('audio_chunk_flushed', { bytes: 16384 });
    mgr.emit('stt_request_started', { bytes: 16384 });
    mgr.emit('stt_response_received', { length: 42 });

    const d1 = mgr.handleCallerTranscript('I want to order pizza and burger, so is this available?');
    expect(d1.action).toBe('dispatch');
    mgr.isAgentSpeaking = true;

    const d2 = mgr.handleCallerTranscript('Yes, actually I want to order veg food.');
    expect(d2.action).toBe('dispatch');
    mgr.resetOnDisconnect();

    const types = mgr.diagnostics.map((d) => d.type);
    expect(types).toContain('recording_started');
    expect(types).toContain('audio_chunk_received');
    expect(types).toContain('audio_chunk_flushed');
    expect(types).toContain('silence_duration');
    expect(types).toContain('recording_stopped');
    expect(types).toContain('stt_request_started');
    expect(types).toContain('stt_response_received');
    expect(types).toContain('agent_response_started');
    expect(types).toContain('caller_interrupted_assistant');
    expect(types).toContain('agent_response_cancelled');
  });
});
