import fs from 'fs';
import { EventEmitter } from 'events';
import { WebSocket } from 'ws';

/**
 * Fake Twilio Media Streams WebSocket client for deterministic in-process replay testing.
 */
export class FakeTwilioWsClient extends EventEmitter {
  public readyState: number = WebSocket.OPEN;
  public readonly sentMessages: Array<Record<string, unknown>> = [];
  public readonly sentMediaFrames: Buffer[] = [];
  public readonly sentMarks: string[] = [];
  public clearCount = 0;
  public closedCode: number | null = null;
  public closedReason: string | null = null;

  public send(raw: string): void {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      this.sentMessages.push(parsed);
      if (parsed.event === 'media' && parsed.media && typeof (parsed.media as any).payload === 'string') {
        this.sentMediaFrames.push(Buffer.from((parsed.media as any).payload, 'base64'));
      } else if (parsed.event === 'mark' && parsed.mark && typeof (parsed.mark as any).name === 'string') {
        this.sentMarks.push((parsed.mark as any).name);
      } else if (parsed.event === 'clear') {
        this.clearCount += 1;
      }
    } catch {
      // Ignore non-JSON
    }
  }

  public close(code = 1000, reason = ''): void {
    this.readyState = WebSocket.CLOSED;
    this.closedCode = code;
    this.closedReason = reason;
    this.emit('close', code, reason);
  }

  public emitStart(params: {
    streamSid: string;
    callSid: string;
    accountSid?: string;
    tenantId: string;
    agentId?: string;
    streamToken?: string;
  }): void {
    this.emit(
      'message',
      Buffer.from(
        JSON.stringify({
          event: 'start',
          start: {
            streamSid: params.streamSid,
            callSid: params.callSid,
            accountSid: params.accountSid,
            customParameters: {
              tenantId: params.tenantId,
              ...(params.agentId ? { agentId: params.agentId } : {}),
              ...(params.streamToken ? { streamToken: params.streamToken } : {}),
            },
          },
        })
      )
    );
  }

  public emitMediaBuffer(mulawBuf: Buffer): void {
    const frameSize = 160; // 20ms @ 8kHz mu-law
    for (let i = 0; i < mulawBuf.length; i += frameSize) {
      const slice = mulawBuf.subarray(i, i + frameSize);
      this.emit(
        'message',
        Buffer.from(
          JSON.stringify({
            event: 'media',
            media: { payload: slice.toString('base64') },
          })
        )
      );
    }
  }

  public emitMark(name: string): void {
    this.emit(
      'message',
      Buffer.from(JSON.stringify({ event: 'mark', mark: { name } }))
    );
  }
}

/**
 * Generates an 8kHz mu-law silence buffer (0xFF = linear 0 in mu-law).
 */
export function createMulawSilenceBuffer(durationMs: number): Buffer {
  const bytes = Math.max(160, Math.round((durationMs / 1000) * 8000));
  return Buffer.alloc(bytes, 0xff);
}

/**
 * Generates an 8kHz mu-law high-energy buffer (simulated speech / noise).
 * In mu-law, byte ^ 0xff gives magnitude in lower 7 bits; 0x80 ^ 0xff = 0x7f (max magnitude).
 */
export function createMulawSpeechBuffer(durationMs: number, mulawByte = 0xa0): Buffer {
  const bytes = Math.max(160, Math.round((durationMs / 1000) * 8000));
  return Buffer.alloc(bytes, mulawByte);
}

export function loadMulawFile(filePath: string): Buffer {
  return fs.readFileSync(filePath);
}

/**
 * Computes Word Error Rate (WER = editDistance(ref, hyp) / ref.length).
 */
export function computeWordErrorRate(reference: string, hypothesis: string): number {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);

  const ref = norm(reference);
  const hyp = norm(hypothesis);
  if (ref.length === 0) return hyp.length === 0 ? 0 : 1;

  const dp: number[][] = Array.from({ length: ref.length + 1 }, () =>
    new Array(hyp.length + 1).fill(0)
  );
  for (let i = 0; i <= ref.length; i++) dp[i][0] = i;
  for (let j = 0; j <= hyp.length; j++) dp[0][j] = j;

  for (let i = 1; i <= ref.length; i++) {
    for (let j = 1; j <= hyp.length; j++) {
      const cost = ref[i - 1] === hyp[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }

  return Math.round((dp[ref.length][hyp.length] / ref.length) * 10000) / 10000;
}
