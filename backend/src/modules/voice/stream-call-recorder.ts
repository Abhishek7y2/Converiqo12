import { mulawToPcm16Buffer } from './providers/sarvam-streaming-stt.provider';

const SAMPLE_RATE = 8000;
const BYTES_PER_MS = SAMPLE_RATE / 1000; // 8 mu-law samples per ms at 8kHz
const MAX_DURATION_MS = 15 * 60 * 1000; // 15-minute safety cap (~14.4 MB mixed PCM)

interface RecordedSegment {
  startMs: number;
  mulaw: Buffer;
}

/**
 * Captures inbound (caller) and outbound (AI agent) 8kHz G.711 mu-law frames
 * on a timeline and mixes them into a single standard RIFF/WAVE PCM16 file.
 */
export class StreamCallRecorder {
  private readonly startedAtMs: number;
  private readonly segments: RecordedSegment[] = [];
  private totalCapturedBytes = 0;
  private callerBytes = 0;
  private agentBytes = 0;

  constructor(startedAtMs = Date.now()) {
    this.startedAtMs = startedAtMs;
  }

  public recordCallerMulaw(chunk: Buffer, nowMs = Date.now()): void {
    this.append('caller', chunk, nowMs);
  }

  public recordAgentMulaw(chunk: Buffer, nowMs = Date.now()): void {
    this.append('ai', chunk, nowMs);
  }

  private append(track: 'caller' | 'ai', chunk: Buffer, nowMs: number): void {
    if (!chunk || chunk.length === 0) return;
    if (this.totalCapturedBytes >= MAX_DURATION_MS * BYTES_PER_MS * 2) return;

    const relMs = Math.max(0, Math.min(MAX_DURATION_MS, nowMs - this.startedAtMs));
    this.segments.push({ startMs: relMs, mulaw: Buffer.from(chunk) });
    this.totalCapturedBytes += chunk.length;
    if (track === 'caller') {
      this.callerBytes += chunk.length;
    } else {
      this.agentBytes += chunk.length;
    }
  }

  /**
   * True when at least ~0.5 seconds of caller or agent audio was captured.
   */
  public hasMeaningfulAudio(): boolean {
    return this.callerBytes + this.agentBytes >= 4000;
  }

  public getEstimatedDurationSeconds(): number {
    if (this.segments.length === 0) return 0;
    let maxEndMs = 0;
    for (const seg of this.segments) {
      const durMs = seg.mulaw.length / BYTES_PER_MS;
      if (seg.startMs + durMs > maxEndMs) {
        maxEndMs = seg.startMs + durMs;
      }
    }
    return Math.max(1, Math.round(maxEndMs / 1000));
  }

  /**
   * Decodes recorded 8kHz mu-law segments, mixes caller + AI tracks onto a
   * unified 8kHz mono PCM16 timeline, and wraps the result in a valid WAV container.
   */
  public buildMixedWav(): Buffer {
    if (this.segments.length === 0) return Buffer.alloc(0);

    let maxSamples = 0;
    for (const seg of this.segments) {
      const startSample = Math.floor(seg.startMs * BYTES_PER_MS);
      const endSample = startSample + seg.mulaw.length;
      if (endSample > maxSamples) maxSamples = endSample;
    }

    const cappedMaxSamples = Math.min(maxSamples, Math.floor((MAX_DURATION_MS / 1000) * SAMPLE_RATE));
    if (cappedMaxSamples <= 0) return Buffer.alloc(0);

    const mix = new Int32Array(cappedMaxSamples);
    for (const seg of this.segments) {
      const startSample = Math.floor(seg.startMs * BYTES_PER_MS);
      if (startSample >= cappedMaxSamples) continue;
      const pcmBuf = mulawToPcm16Buffer(seg.mulaw);
      const available = Math.min(seg.mulaw.length, cappedMaxSamples - startSample);
      for (let i = 0; i < available; i++) {
        mix[startSample + i] += pcmBuf.readInt16LE(i * 2);
      }
    }

    const dataSize = cappedMaxSamples * 2;
    const wav = Buffer.allocUnsafe(44 + dataSize);

    // RIFF/WAVE header (PCM16, 1 channel, 8000 Hz)
    wav.write('RIFF', 0, 'ascii');
    wav.writeUInt32LE(36 + dataSize, 4);
    wav.write('WAVE', 8, 'ascii');
    wav.write('fmt ', 12, 'ascii');
    wav.writeUInt32LE(16, 16); // Subchunk1Size for PCM
    wav.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
    wav.writeUInt16LE(1, 22); // NumChannels = 1
    wav.writeUInt32LE(SAMPLE_RATE, 24);
    wav.writeUInt32LE(SAMPLE_RATE * 2, 28); // ByteRate
    wav.writeUInt16LE(2, 32); // BlockAlign
    wav.writeUInt16LE(16, 34); // BitsPerSample
    wav.write('data', 36, 'ascii');
    wav.writeUInt32LE(dataSize, 40);

    for (let i = 0; i < cappedMaxSamples; i++) {
      let s = mix[i];
      if (s > 32767) s = 32767;
      else if (s < -32768) s = -32768;
      wav.writeInt16LE(s, 44 + i * 2);
    }

    return wav;
  }
}
