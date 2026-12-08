import WebSocket from 'ws';
import { env } from '../../../config/env';

export interface AssemblyAIStreamHandlers {
  onOpen?: () => void;
  onSpeechStarted: () => void;
  onError: (err: Error) => void;
  onClose: (code: number, reason: string) => void;
  onTranscript: (transcript: string, isFinal: boolean, speechFinal: boolean, durationSec?: number) => void;
}

export interface AssemblyAIStreamLifecycle {
  sttConnectStartedAt: number;
  sttHandshakeCompletedAt: number | null;
  sttReadyAt: number | null;
  firstAudioFrameSentAt: number | null;
  firstPartialTranscriptAt: number | null;
  finalTranscriptAt: number | null;
  providerCloseCode: number | null;
  providerCloseReason: string | null;
  bufferedFramesDropped: number;
}

const MAX_PREOPEN_BUFFER_FRAMES = 100; // ~2 seconds of 20ms mulaw frames

export class AssemblyAISttProvider {
  public readonly name = 'assemblyai';

  public isConfigured(): boolean {
    return Boolean(env.ASSEMBLYAI_API_KEY);
  }

  public async transcribe(): Promise<string> {
    throw new Error('AssemblyAI provider uses streaming WebSocket STT');
  }

  public openStream(
    handlers: AssemblyAIStreamHandlers,
    options?: {
      sampleRate?: number;
      encoding?: 'pcm_mulaw' | 'pcm_s16le';
      wsFactory?: (url: string, opts: { headers: Record<string, string> }) => WebSocket;
    }
  ) {
    const apiKey = env.ASSEMBLYAI_API_KEY || '';
    const sampleRate = options?.sampleRate ?? 8000;
    const encoding = options?.encoding ?? 'pcm_mulaw';
    const wsUrl = `wss://streaming.assemblyai.com/v3/ws?sample_rate=${sampleRate}&encoding=${encoding}&format_turns=true&speech_model=universal-streaming-multilingual`;
    const ws = options?.wsFactory
      ? options.wsFactory(wsUrl, { headers: { Authorization: apiKey } })
      : new WebSocket(wsUrl, { headers: { Authorization: apiKey } });

    const lifecycle: AssemblyAIStreamLifecycle = {
      sttConnectStartedAt: Date.now(),
      sttHandshakeCompletedAt: null,
      sttReadyAt: null,
      firstAudioFrameSentAt: null,
      firstPartialTranscriptAt: null,
      finalTranscriptAt: null,
      providerCloseCode: null,
      providerCloseReason: null,
      bufferedFramesDropped: 0,
    };

    let speechActive = false;
    let closedByCaller = false;
    const preOpenBuffer: Buffer[] = [];

    const flushPreOpenBuffer = () => {
      while (preOpenBuffer.length > 0 && ws.readyState === WebSocket.OPEN) {
        const frame = preOpenBuffer.shift()!;
        if (lifecycle.firstAudioFrameSentAt === null) {
          lifecycle.firstAudioFrameSentAt = Date.now();
        }
        ws.send(frame);
      }
    };

    ws.on('open', () => {
      lifecycle.sttHandshakeCompletedAt = Date.now();
      lifecycle.sttReadyAt = lifecycle.sttHandshakeCompletedAt;
      flushPreOpenBuffer();
      handlers.onOpen?.();
    });

    ws.on('message', (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString()) as any;
        if (msg.type === 'Turn') {
          const text = String(msg.transcript || '').trim();
          if (text && !speechActive) {
            speechActive = true;
            handlers.onSpeechStarted();
          }
          const isFinal = Boolean(msg.end_of_turn);
          if (text) {
            if (!isFinal && lifecycle.firstPartialTranscriptAt === null) {
              lifecycle.firstPartialTranscriptAt = Date.now();
            }
            if (isFinal) {
              lifecycle.finalTranscriptAt = Date.now();
            }
            handlers.onTranscript(text, isFinal, isFinal);
          }
          if (isFinal) {
            speechActive = false;
          }
        } else if (msg.error) {
          handlers.onError(new Error(String(msg.error)));
        }
      } catch {
        // Ignore malformed frame
      }
    });

    ws.on('error', (err) => {
      handlers.onError(err instanceof Error ? err : new Error(String(err)));
    });

    ws.on('close', (code, reason) => {
      lifecycle.providerCloseCode = code;
      lifecycle.providerCloseReason = reason?.toString() || '';
      preOpenBuffer.length = 0;
      if (!closedByCaller) {
        handlers.onClose(code, lifecycle.providerCloseReason);
      } else {
        handlers.onClose(code, lifecycle.providerCloseReason);
      }
    });

    return {
      send: (chunk: Buffer) => {
        if (ws.readyState === WebSocket.OPEN) {
          if (preOpenBuffer.length > 0) flushPreOpenBuffer();
          if (lifecycle.firstAudioFrameSentAt === null) {
            lifecycle.firstAudioFrameSentAt = Date.now();
          }
          ws.send(chunk);
        } else if (ws.readyState === WebSocket.CONNECTING) {
          if (preOpenBuffer.length >= MAX_PREOPEN_BUFFER_FRAMES) {
            preOpenBuffer.shift();
            lifecycle.bufferedFramesDropped += 1;
          }
          preOpenBuffer.push(chunk);
        }
      },
      close: () => {
        closedByCaller = true;
        preOpenBuffer.length = 0;
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          try {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'Terminate' }));
            }
          } catch {}
          ws.close();
        }
      },
      isOpen: () => ws.readyState === WebSocket.OPEN,
      getLifecycle: () => ({ ...lifecycle }),
    };
  }
}
