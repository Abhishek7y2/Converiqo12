import { linearToMulawSample } from '../sarvam.service';

export type WaitingAmbienceKind = 'typing' | 'hold_chime';

const SAMPLE_RATE = 8000;
const FRAME_BYTES = 160; // 20ms @ 8kHz mu-law

let cachedTypingMulaw: Buffer | null = null;
let cachedHoldChimeMulaw: Buffer | null = null;

/**
 * Deterministic LCG pseudo-random helper in [-1, 1] so procedural audio is
 * reproducible across test runs and avoids Math.random overhead in tight loops.
 */
function createDeterministicNoise(seed = 0x51a7): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
}

/**
 * Generates an 8kHz 8-bit G.711 mu-law buffer simulating soft background
 * keyboard typing (e.g., an executive looking up customer records).
 */
export function generateTypingAmbienceMulaw(durationMs = 2000): Buffer {
  if (durationMs === 2000 && cachedTypingMulaw) {
    return cachedTypingMulaw;
  }

  const totalSamples = Math.max(FRAME_BYTES, Math.floor((durationMs / 1000) * SAMPLE_RATE));
  const alignedSamples = Math.ceil(totalSamples / FRAME_BYTES) * FRAME_BYTES;
  const out = Buffer.allocUnsafe(alignedSamples);
  const nextNoise = createDeterministicNoise(0x9e37);

  // Natural irregular keystroke offsets (in ms) over a 2s window
  const baseKeyOffsetsMs = [
    90, 185, 295, 410, 520, 680, 795, 910, 1075, 1190, 1320, 1465, 1590, 1740, 1860,
  ];
  const keyOffsetsSamples: number[] = [];
  for (let rep = 0; rep * 2000 < durationMs; rep++) {
    for (const ms of baseKeyOffsetsMs) {
      const sampleIdx = Math.floor(((rep * 2000 + ms) / 1000) * SAMPLE_RATE);
      if (sampleIdx < alignedSamples) keyOffsetsSamples.push(sampleIdx);
    }
  }

  const clickLenSamples = 110; // ~13.75ms per soft key-click
  for (let i = 0; i < alignedSamples; i++) {
    // Subtle desk room-tone
    let pcm = nextNoise() * 28;

    for (let k = 0; k < keyOffsetsSamples.length; k++) {
      const dt = i - keyOffsetsSamples[k];
      if (dt >= 0 && dt < clickLenSamples) {
        const env = Math.exp(-dt / 22);
        const tone = Math.sin((2 * Math.PI * 1150 * dt) / SAMPLE_RATE) * 0.55;
        const click = nextNoise() * 0.45;
        pcm += (tone + click) * env * 2100;
      }
    }

    out[i] = linearToMulawSample(Math.round(pcm));
  }

  if (durationMs === 2000) {
    cachedTypingMulaw = out;
  }
  return out;
}

/**
 * Generates an 8kHz 8-bit G.711 mu-law buffer with a gentle, warm marimba-like
 * hold chime for longer waits or human-agent transfer holds.
 */
export function generateSoftHoldChimeMulaw(durationMs = 3000): Buffer {
  if (durationMs === 3000 && cachedHoldChimeMulaw) {
    return cachedHoldChimeMulaw;
  }

  const totalSamples = Math.max(FRAME_BYTES, Math.floor((durationMs / 1000) * SAMPLE_RATE));
  const alignedSamples = Math.ceil(totalSamples / FRAME_BYTES) * FRAME_BYTES;
  const out = Buffer.allocUnsafe(alignedSamples);

  // Soft C5 -> E5 -> G5 arpeggio notes within each 3s loop
  const notes = [
    { startSample: Math.floor(0.15 * SAMPLE_RATE), freq: 523.25 },
    { startSample: Math.floor(0.55 * SAMPLE_RATE), freq: 659.25 },
    { startSample: Math.floor(0.95 * SAMPLE_RATE), freq: 783.99 },
  ];

  for (let i = 0; i < alignedSamples; i++) {
    let pcm = 0;
    for (const note of notes) {
      const dt = i - (note.startSample % alignedSamples);
      if (dt >= 0 && dt < SAMPLE_RATE * 1.1) {
        const attack = Math.min(1, dt / 120); // 15ms soft attack
        const decay = Math.exp(-dt / (SAMPLE_RATE * 0.35));
        const fundamental = Math.sin((2 * Math.PI * note.freq * dt) / SAMPLE_RATE);
        const harmonic = 0.25 * Math.sin((2 * Math.PI * note.freq * 2 * dt) / SAMPLE_RATE);
        pcm += (fundamental + harmonic) * attack * decay * 1900;
      }
    }
    out[i] = linearToMulawSample(Math.round(pcm));
  }

  if (durationMs === 3000) {
    cachedHoldChimeMulaw = out;
  }
  return out;
}

export function getWaitingAmbienceBuffer(kind: WaitingAmbienceKind): Buffer {
  return kind === 'hold_chime'
    ? generateSoftHoldChimeMulaw()
    : generateTypingAmbienceMulaw();
}

export interface WaitingAudioLoopHandle {
  stop: () => void;
  hasSentFrames: () => boolean;
}

/**
 * Streams 20ms (160-byte) mu-law ambience frames in a paced loop until
 * `stop()` is called, `signal` aborts, or `maxDurationMs` elapses.
 */
export function startWaitingAudioLoop(options: {
  kind: WaitingAmbienceKind;
  signal?: AbortSignal;
  maxDurationMs?: number;
  onFrame: (frame: Buffer) => boolean;
}): WaitingAudioLoopHandle {
  const buf = getWaitingAmbienceBuffer(options.kind);
  const maxMs = options.maxDurationMs ?? 12_000;
  const startedAt = Date.now();
  let offset = 0;
  let stopped = false;
  let sentAny = false;
  let timer: NodeJS.Timeout | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  if (options.signal?.aborted) {
    stopped = true;
    return { stop, hasSentFrames: () => false };
  }

  const onAbort = () => stop();
  options.signal?.addEventListener('abort', onAbort, { once: true });

  const tick = () => {
    if (stopped || options.signal?.aborted || Date.now() - startedAt >= maxMs) {
      stop();
      return;
    }
    if (offset + FRAME_BYTES > buf.length) {
      offset = 0;
    }
    const frame = buf.subarray(offset, offset + FRAME_BYTES);
    offset += FRAME_BYTES;
    const ok = options.onFrame(frame);
    if (!ok) {
      stop();
      return;
    }
    sentAny = true;
  };

  // Send first frame immediately, then pace every 20ms
  tick();
  if (!stopped) {
    timer = setInterval(tick, 20);
    timer.unref?.();
  }

  return {
    stop: () => {
      options.signal?.removeEventListener('abort', onAbort);
      stop();
    },
    hasSentFrames: () => sentAny,
  };
}
