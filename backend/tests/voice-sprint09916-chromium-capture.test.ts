import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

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
import os from 'os';
import path from 'path';
import { spawn, ChildProcess } from 'child_process';
import Fastify, { FastifyInstance } from 'fastify';
import WebSocket from 'ws';
import jwt from 'jsonwebtoken';
import { voiceAgentController } from '../src/modules/voice/agent.controller';
import { sarvamVoiceService } from '../src/modules/voice/sarvam.service';
import { env } from '../src/config/env';
import {
  PlaygroundTurnManager,
  computePlaygroundSilenceTimeoutMs,
} from '../../Abhishek_Yadav_frontend_UAT11/trainees-converiqoai-admin-Abhishek_Unified_SingleApp/src/app/voice/playground/audioLifecycle';

const CHROME_PATH = path.join(
  process.env.LOCALAPPDATA || '',
  'ms-playwright',
  'chromium-1243',
  'chrome-win64',
  'chrome.exe'
);
const RAJ_WEBM_PATH =
  'C:/Users/Admin/.gemini/antigravity/brain/25145693-7c35-4b53-b374-dea2b92a9d54/.user_uploaded/media_1796627743875_e33247fa.webm';

async function cdpEval(ws: WebSocket, expression: string): Promise<any> {
  const id = Math.floor(Math.random() * 1e9);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CDP eval timeout')), 15000);
    const onMsg = (raw: WebSocket.RawData) => {
      const msg = JSON.parse(raw.toString());
      if (msg.id === id) {
        clearTimeout(timer);
        ws.off('message', onMsg);
        if (msg.error) return reject(new Error(msg.error.message));
        if (msg.result?.exceptionDetails) {
          const ex = msg.result.exceptionDetails;
          return reject(
            new Error(ex.exception?.description || ex.text || 'Browser exception')
          );
        }
        resolve(msg.result?.result?.value);
      }
    };
    ws.on('message', onMsg);
    ws.send(
      JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: { expression, awaitPromise: true, returnByValue: true },
      })
    );
  });
}

describe('Sprint 09.9.16 — Chromium Browser Capture & Local Audio Transport Acceptance', () => {
  let app: FastifyInstance;
  let baseUrl = '';
  let tmpDir = '';
  let chromeProc: ChildProcess | null = null;
  let authToken = '';
  const capturedPayloads: Array<{ bytes: number; mimeType: string; languageCode: string; isWebmEbml: boolean }> = [];

  beforeAll(async () => {
    expect(fs.existsSync(CHROME_PATH)).toBe(true);
    expect(fs.existsSync(RAJ_WEBM_PATH)).toBe(true);

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 's09916-chrome-'));

    authToken = jwt.sign(
      { userId: 'test-user-09916', tenantId: 'tenant-09916', role: 'ADMIN' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '10m' }
    );

    app = Fastify({ bodyLimit: 15 * 1024 * 1024 });
    app.get('/raj.webm', async (_req, reply) => {
      reply.type('video/webm').send(fs.readFileSync(RAJ_WEBM_PATH));
    });
    app.get('/test-capture.html', async (_req, reply) => {
      reply.type('text/html').send(`<!doctype html>
<html><body>
<script>
window.runCaptureTest = async (token) => {
  // Verify mic permission + decode original Raj.webm into WebAudio MediaStream -> MediaRecorder
  const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ctx = new AudioContext();
  await ctx.resume();
  const ab = await (await fetch('/raj.webm')).arrayBuffer();
  const decoded = await ctx.decodeAudioData(ab);
  const dest = ctx.createMediaStreamDestination();
  const srcNode = ctx.createBufferSource();
  srcNode.buffer = decoded;
  srcNode.connect(dest);
  srcNode.start(0);

  const chunks = [];
  const recorder = new MediaRecorder(dest.stream);
  const stopPromise = new Promise((resolve) => {
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = async () => {
      try { srcNode.stop(); } catch {}
      micStream.getTracks().forEach((t) => t.stop());
      await ctx.close();
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const base64 = await new Promise((res) => {
        const reader = new FileReader();
        reader.onloadend = () => res(String(reader.result || ''));
        reader.readAsDataURL(blob);
      });
      const resp = await fetch('/api/v1/voice/playground/stt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token,
        },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || 'audio/webm',
          languageCode: 'hi-IN',
        }),
      });
      const json = await resp.json();
      resolve({
        mimeType: recorder.mimeType,
        chunkCount: chunks.length,
        blobSize: blob.size,
        httpStatus: resp.status,
        sttSuccess: Boolean(json && json.success),
        transcript: json && json.data && json.data.transcript,
      });
    };
  });
  recorder.start(250);
  const stateWhileRecording = recorder.state;
  await new Promise((r) => setTimeout(r, 900));
  if (typeof recorder.requestData === 'function') recorder.requestData();
  await new Promise((r) => setTimeout(r, 150));
  recorder.stop();
  const res = await stopPromise;
  return { ...res, stateWhileRecording };
};
</script>
</body></html>`);
    });

    app.post('/api/v1/voice/playground/stt', async (req, reply) => {
      const auth = req.headers.authorization || '';
      if (!auth.startsWith('Bearer ')) {
        return reply.status(401).send({ success: false, error: 'Unauthorized' });
      }
      try {
        jwt.verify(auth.slice(7), env.JWT_ACCESS_SECRET);
      } catch {
        return reply.status(401).send({ success: false, error: 'Invalid token' });
      }
      return voiceAgentController.playgroundStt(req, reply);
    });

    await app.listen({ port: 0, host: '127.0.0.1' });
    const addr = app.server.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }, 20000);

  afterAll(async () => {
    if (chromeProc) {
      try { chromeProc.kill('SIGKILL'); } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    if (app) await app.close().catch(() => {});
    if (tmpDir && fs.existsSync(tmpDir)) {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    }
  });

  it('Phase 1 & 2 (Browser-to-Backend with Mocked STT): Real Chromium MediaRecorder captures Raj.webm audio and transports it to /api/v1/voice/playground/stt', async () => {
    const spy = vi.spyOn(sarvamVoiceService, 'transcribeAudio').mockImplementation(
      async (buf: Buffer, mimeType = 'audio/webm', languageCode = 'hi-IN') => {
        capturedPayloads.push({
          bytes: buf.length,
          mimeType,
          languageCode,
          isWebmEbml: buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3,
        });
        return {
          transcript: '[MOCKED_STT_OK]',
          sttMs: 0,
          languageCode,
        } as any;
      }
    );

    const debugPort = 19222 + Math.floor(Math.random() * 500);
    const userDataDir = path.join(tmpDir, 'profile');
    chromeProc = spawn(
      CHROME_PATH,
      [
        '--headless=new',
        `--remote-debugging-port=${debugPort}`,
        `--user-data-dir=${userDataDir}`,
        '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream',
        '--autoplay-policy=no-user-gesture-required',
        '--no-first-run',
        '--disable-gpu',
        `${baseUrl}/test-capture.html`,
      ],
      { stdio: 'ignore' }
    );

    // Wait for CDP endpoint
    let wsUrl = '';
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
        const pages = (await res.json()) as Array<{ type: string; webSocketDebuggerUrl: string; url: string }>;
        const target = pages.find((p) => p.type === 'page' && p.url.includes('test-capture.html'));
        if (target?.webSocketDebuggerUrl) {
          wsUrl = target.webSocketDebuggerUrl;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    expect(wsUrl).toBeTruthy();

    const ws = new WebSocket(wsUrl);
    await new Promise<void>((res, rej) => {
      ws.once('open', () => res());
      ws.once('error', rej);
    });

    try {
      for (let i = 0; i < 40; i++) {
        const ready = await cdpEval(
          ws,
          `document.readyState === 'complete' && location.href.includes('test-capture.html')`
        );
        if (ready) break;
        await new Promise((r) => setTimeout(r, 150));
      }
      const captureFn = `
        (async (token) => {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const ctx = new AudioContext();
          await ctx.resume();
          const ab = await (await fetch('/raj.webm')).arrayBuffer();
          const decoded = await ctx.decodeAudioData(ab);
          const dest = ctx.createMediaStreamDestination();
          const srcNode = ctx.createBufferSource();
          srcNode.buffer = decoded;
          srcNode.connect(dest);
          srcNode.start(0, 10.5);

          const chunks = [];
          const recorder = new MediaRecorder(dest.stream);
          const stopPromise = new Promise((resolve) => {
            recorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) chunks.push(ev.data);
            };
            recorder.onstop = async () => {
              try { srcNode.stop(); } catch {}
              micStream.getTracks().forEach((t) => t.stop());
              await ctx.close();
              const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
              const base64 = await new Promise((res) => {
                const reader = new FileReader();
                reader.onloadend = () => res(String(reader.result || ''));
                reader.readAsDataURL(blob);
              });
              const resp = await fetch('/api/v1/voice/playground/stt', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': 'Bearer ' + token,
                },
                body: JSON.stringify({
                  audioBase64: base64,
                  mimeType: blob.type || 'audio/webm',
                  languageCode: 'hi-IN',
                }),
              });
              const json = await resp.json();
              resolve({
                mimeType: recorder.mimeType,
                chunkCount: chunks.length,
                blobSize: blob.size,
                httpStatus: resp.status,
                sttSuccess: Boolean(json && json.success),
                transcript: json && json.data && json.data.transcript,
              });
            };
          });
          recorder.start(250);
          const stateWhileRecording = recorder.state;
          await new Promise((r) => setTimeout(r, 1800));
          if (typeof recorder.requestData === 'function') recorder.requestData();
          await new Promise((r) => setTimeout(r, 150));
          recorder.stop();
          const res = await stopPromise;
          return { ...res, stateWhileRecording };
        })(${JSON.stringify(authToken)})
      `;
      const result = await cdpEval(ws, captureFn);
      expect(result.stateWhileRecording).toBe('recording');
      expect(result.chunkCount).toBeGreaterThanOrEqual(2);
      expect(result.blobSize).toBeGreaterThan(1000);
      expect(result.mimeType).toMatch(/webm/i);
      expect(result.httpStatus).toBe(200);
      expect(result.sttSuccess).toBe(true);
      expect(result.transcript).toBe('[MOCKED_STT_OK]');

      expect(capturedPayloads).toHaveLength(1);
      expect(capturedPayloads[0].bytes).toBe(result.blobSize);
      expect(capturedPayloads[0].mimeType).toMatch(/webm/i);
      expect(capturedPayloads[0].languageCode).toBe('hi-IN');
      expect(capturedPayloads[0].isWebmEbml).toBe(true);

      // Auth & invalid payload checks over real HTTP
      const unauth = await fetch(`${baseUrl}/api/v1/voice/playground/stt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: 'data:audio/webm;base64,' }),
      });
      expect(unauth.status).toBe(401);

      const emptyBuf = await fetch(`${baseUrl}/api/v1/voice/playground/stt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ audioBase64: 'data:audio/webm;base64,' }),
      });
      expect(emptyBuf.status).toBe(400);
    } finally {
      ws.close();
      spy.mockRestore();
    }
  }, 30000);

  it('Phase 3 & 4: Endpointing boundary, continuation buffering, barge-in cancellation, duplicate prevention & sanitized diagnostics', () => {
    const mgr = new PlaygroundTurnManager();
    const { timeoutMs } = computePlaygroundSilenceTimeoutMs({ partialTranscript: 'I want to order' });
    expect(timeoutMs).toBe(1200);

    const d1 = mgr.handleCallerTranscript('I want to order');
    expect(d1.action).toBe('dispatch');
    // Caller continues speaking during in-flight turn
    const d2 = mgr.handleCallerTranscript('pizza and burger');
    expect(d2.action).toBe('queued_continuation');
    // Duplicate rejected
    expect(mgr.handleCallerTranscript('I want to order').action).toBe('ignored');

    // Finish turn -> continuation returned
    if (d1.action === 'dispatch') {
      const done = mgr.finishAgentTurn(d1.requestSeq);
      expect(done.nextQueuedTranscript).toBe('pizza and burger');
    }

    // Barge-in during speech cancels active AbortSignal
    const d3 = mgr.handleCallerTranscript('Tell me menu');
    expect(d3.action).toBe('dispatch');
    mgr.isAgentSpeaking = true;
    const d4 = mgr.handleCallerTranscript('Stop, order 2 Samosa');
    if (d3.action === 'dispatch') expect(d3.signal.aborted).toBe(true);
    expect(d4.action).toBe('dispatch');

    // Disconnect cleanup
    mgr.resetOnDisconnect();
    expect(mgr.isWaitingForAgent).toBe(false);
    // Diagnostics contain zero secrets or base64 audio
    const serialized = JSON.stringify(mgr.diagnostics);
    expect(serialized).not.toMatch(/data:audio|Bearer\s+/i);
  });
});
