import WebSocket from 'ws';
import { env } from '../../../config/env';
import { SttProvider, SttStreamHandlers, SttStreamSession } from './provider.types';

/**
 * Fast ITU-T G.711 mu-law byte -> 16-bit signed linear PCM lookup table (256 entries).
 */
const MULAW_TO_PCM16 = new Int16Array(256);
for (let i = 0; i < 256; i++) {
  let mu = ~i & 0xff;
  const sign = mu & 0x80;
  const exponent = (mu >> 4) & 0x07;
  const mantissa = mu & 0x0f;
  let sample = ((mantissa << 3) + 0x84) << exponent;
  sample -= 0x84;
  MULAW_TO_PCM16[i] = sign ? -sample : sample;
}

export function mulawToPcm16Buffer(mulawBuf: Buffer): Buffer {
  const pcm = Buffer.allocUnsafe(mulawBuf.length * 2);
  for (let i = 0; i < mulawBuf.length; i++) {
    pcm.writeInt16LE(MULAW_TO_PCM16[mulawBuf[i]], i * 2);
  }
  return pcm;
}

/**
 * Sarvam AI Real-time Streaming STT Provider (India-first Hindi, Hinglish & English).
 * Connects at 8kHz telephony rate and decodes incoming G.711 mu-law frames to PCM16 in O(n).
 */
export class SarvamStreamingSttProvider implements SttProvider {
  public readonly name = 'sarvam-saaras-ws';

  public isConfigured(): boolean {
    return Boolean((process.env.SARVAM_API_KEY || env.SARVAM_API_KEY || '').trim());
  }

  public openStream(handlers: SttStreamHandlers): SttStreamSession {
    const apiKey = process.env.SARVAM_API_KEY || env.SARVAM_API_KEY || '';
    const model = (process.env.VOICE_SARVAM_STT_MODEL || 'saaras:v4').trim();
    const mode = (process.env.VOICE_SARVAM_STT_MODE || 'codemix').trim();
    const language = (
      process.env.VOICE_SARVAM_STT_LANGUAGE ||
      handlers.languageCode ||
      'hi-IN'
    ).trim();
    const vadSignals = process.env.VOICE_SARVAM_STT_VAD_SIGNALS || 'true';
    const firstTurnMinFrames = (process.env.VOICE_SARVAM_STT_FIRST_TURN_MIN_FRAMES || '8').trim();
    const posSpeechThreshold = (process.env.VOICE_SARVAM_STT_POS_THRESHOLD || '0.7').trim();
    const vadSensitivity = (process.env.VOICE_SARVAM_STT_VAD_SENSITIVITY || '').trim();
    const vadParam = vadSensitivity
      ? `&vad_signals=${encodeURIComponent(vadSignals)}&vad_sensitivity=${encodeURIComponent(vadSensitivity)}`
      : `&vad_signals=${encodeURIComponent(vadSignals)}&first_turn_min_speech_frames=${encodeURIComponent(
          firstTurnMinFrames
        )}&positive_speech_threshold=${encodeURIComponent(posSpeechThreshold)}`;
    const wsUrl = `wss://api.sarvam.ai/speech-to-text/ws?language_code=${encodeURIComponent(
      language
    )}&model=${encodeURIComponent(model)}&mode=${encodeURIComponent(mode)}&input_audio_codec=pcm_s16le&sample_rate=8000${vadParam}`;

    const ws = new WebSocket(wsUrl, {
      headers: { 'api-subscription-key': apiKey },
    });

    let speechActive = false;
    let lastInterimTranscript = '';

    ws.on('open', () => {
      handlers.onOpen?.();
    });

    ws.on('message', (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString()) as any;
        const type = String(msg?.type || '').toLowerCase();

        if (type === 'events' && msg?.data?.signal_type === 'START_SPEECH') {
          if (!speechActive) {
            speechActive = true;
            handlers.onSpeechStarted?.();
          }
          return;
        }

        if (type === 'events' && msg?.data?.signal_type === 'END_SPEECH') {
          speechActive = false;
          if (lastInterimTranscript) {
            const flushed = lastInterimTranscript;
            lastInterimTranscript = '';
            handlers.onTranscript(flushed, true, true, undefined, { source: 'END_SPEECH_flush' });
          }
          return;
        }

        const transcript = String(
          msg?.data?.transcript || msg?.transcript || ''
        ).trim();
        if (transcript) {
          if (!speechActive) {
            speechActive = true;
            handlers.onSpeechStarted?.();
          }
          const isFinal =
            type === 'transcript.final' ||
            msg?.data?.is_final === true ||
            msg?.is_final === true;
          if (isFinal) {
            speechActive = false;
            lastInterimTranscript = '';
          } else {
            lastInterimTranscript = transcript;
          }
          handlers.onTranscript(
            transcript,
            isFinal,
            isFinal,
            undefined,
            isFinal ? { source: 'transcript.final' } : undefined
          );
        }
      } catch {}
    });

    ws.on('error', (err) => {
      handlers.onError?.(err);
    });

    ws.on('close', (code, reason) => {
      handlers.onClose?.(code, reason?.toString() || '');
    });

    const pcmBatch: Buffer[] = [];
    let pcmBatchBytes = 0;
    const BATCH_TARGET_BYTES = 1600; // 100ms at 8kHz PCM16 (5 x 20ms frames)

    const flushPcmBatch = () => {
      if (ws.readyState !== WebSocket.OPEN || pcmBatchBytes === 0) {
        pcmBatch.length = 0;
        pcmBatchBytes = 0;
        return;
      }
      const merged = Buffer.concat(pcmBatch, pcmBatchBytes);
      pcmBatch.length = 0;
      pcmBatchBytes = 0;
      ws.send(
        JSON.stringify({
          audio: {
            data: merged.toString('base64'),
            sample_rate: '8000',
            encoding: 'audio/raw',
          },
        })
      );
    };

    return {
      providerName: this.name,
      send: (mulawFrame: Buffer) => {
        if (ws.readyState !== WebSocket.OPEN || !mulawFrame.length) return;
        const pcm = mulawToPcm16Buffer(mulawFrame);
        pcmBatch.push(pcm);
        pcmBatchBytes += pcm.length;
        if (pcmBatchBytes >= BATCH_TARGET_BYTES) {
          flushPcmBatch();
        }
      },
      close: () => {
        try {
          flushPcmBatch();
          ws.close();
        } catch {}
      },
    };
  }
}
