import { WebSocket } from 'ws';
import { env } from '../../config/env';
import { BadRequestError } from '../../utils/errors';
import { warmFetch } from './providers/warm-http';

export interface CartesiaVoice {
  id: string;
  name: string;
  description?: string;
  language?: string;
  gender?: string;
}

export interface CartesiaSynthesisOptions {
  modelId?: string; // default: 'sonic-latest'
  voiceId: string;
  language?: string;
  sampleRate?: number; // default: 24000
  encoding?: 'pcm_s16le' | 'pcm_f32le' | 'pcm_mulaw' | 'pcm_alaw';
  container?: 'wav' | 'raw';
}

export function resolveCartesiaModelId(raw?: string): string {
  const val = (raw || process.env.CARTESIA_MODEL_ID || 'sonic-latest').trim();
  // Guard against sunsetted Cartesia model IDs in stale staging env files
  if (!val || /^(sonic-english|sonic-multilingual|sonic-2|sonic-2024)/i.test(val)) {
    return 'sonic-latest';
  }
  return val;
}

export class CartesiaService {
  private apiKey: string;
  private version: string;
  private baseUrl: string = 'https://api.cartesia.ai';
  private activeRequests = 0;
  private waitQueue: Array<() => void> = [];
  private readonly maxConcurrent = Math.max(
    1,
    Number(process.env.CARTESIA_MAX_CONCURRENCY || 2) || 2
  );

  constructor(apiKey?: string) {
    this.apiKey = apiKey !== undefined ? apiKey : (env.CARTESIA_API_KEY || '');
    this.version = env.CARTESIA_VERSION || '2024-06-10';
  }

  private async acquireSlot(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw new Error('Cartesia TTS aborted before acquiring slot');
    }
    if (this.activeRequests < this.maxConcurrent) {
      this.activeRequests++;
      return;
    }
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const onAbort = () => {
        if (settled) return;
        settled = true;
        const idx = this.waitQueue.indexOf(grant);
        if (idx >= 0) this.waitQueue.splice(idx, 1);
        reject(new Error('Cartesia TTS aborted while waiting for slot'));
      };
      const grant = () => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener('abort', onAbort);
        this.activeRequests++;
        resolve();
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      this.waitQueue.push(grant);
    });
  }

  private releaseSlot(): void {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    const next = this.waitQueue.shift();
    if (next) next();
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  /**
   * Retrieves available voices from Cartesia API
   */
  public async listVoices(): Promise<CartesiaVoice[]> {
    if (!this.isConfigured()) {
      throw new BadRequestError('CARTESIA_API_KEY is not configured on the server');
    }

    const response = await warmFetch(`${this.baseUrl}/voices`, {
      method: 'GET',
      headers: {
        'X-API-Key': this.apiKey,
        'Cartesia-Version': this.version,
      },
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Cartesia API Error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as any[];
    return data.map((v) => ({
      id: v.id,
      name: v.name,
      description: v.description,
      language: v.language,
      gender: v.gender,
    }));
  }

  /**
   * Synthesize text to speech audio bytes using Cartesia Sonic
   */
  public async synthesizeSpeech(
    text: string,
    options: CartesiaSynthesisOptions,
    signal?: AbortSignal
  ): Promise<Buffer> {
    if (!this.isConfigured()) {
      throw new BadRequestError('CARTESIA_API_KEY is not configured on the server');
    }

    if (!text || text.trim().length === 0) {
      throw new BadRequestError('Transcript text is required for voice synthesis');
    }

    const payload = {
      model_id: options.modelId || 'sonic-latest',
      transcript: text,
      ...(options.language ? { language: options.language } : {}),
      voice: {
        mode: 'id',
        id: options.voiceId,
      },
      output_format: {
        container: options.container || 'wav',
        encoding: options.encoding || 'pcm_s16le',
        sample_rate: options.sampleRate || 24000,
      },
    };

    await this.acquireSlot(signal);
    try {
      const response = await warmFetch(`${this.baseUrl}/tts/bytes`, {
        method: 'POST',
        headers: {
          'X-API-Key': this.apiKey,
          'Cartesia-Version': this.version,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        ...(signal ? { signal } : {}),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Cartesia Synthesis Error (${response.status}): ${errText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } finally {
      this.releaseSlot();
    }
  }

  /**
   * Synthesizes 8kHz PCM mu-law raw audio frames directly compatible with Twilio Media Streams.
   */
  public async synthesizeTwilioMulaw8k(
    text: string,
    voiceId = process.env.CARTESIA_HINDI_VOICE_ID || 'e6b71342-48f1-4c70-a13a-d197b176ff24',
    languageCode = 'hi',
    signal?: AbortSignal
  ): Promise<Buffer> {
    const modelId = resolveCartesiaModelId();
    const language = languageCode.toLowerCase().startsWith('en') ? 'en' : 'hi';
    return this.synthesizeSpeech(text, {
      voiceId,
      modelId,
      language,
      container: 'raw',
      encoding: 'pcm_mulaw',
      sampleRate: 8000,
    }, signal);
  }

  public openWsStream(options?: {
    voiceId?: string;
    language?: string;
    wsFactory?: (url: string) => WebSocket;
  }): CartesiaWsTtsSession {
    const wsUrl = `wss://api.cartesia.ai/tts/websocket?api_key=${encodeURIComponent(
      this.apiKey
    )}&cartesia_version=${encodeURIComponent(this.version)}`;
    const ws = options?.wsFactory ? options.wsFactory(wsUrl) : new WebSocket(wsUrl);
    return new CartesiaWsTtsSession(
      ws,
      options?.voiceId || process.env.CARTESIA_HINDI_VOICE_ID || 'e6b71342-48f1-4c70-a13a-d197b176ff24',
      options?.language || 'hi'
    );
  }
}

export class CartesiaWsTtsSession {
  private readonly pending = new Map<
    string,
    { chunks: Buffer[]; resolve: (b: Buffer) => void; reject: (e: Error) => void }
  >();
  private closed = false;

  constructor(
    private readonly ws: WebSocket,
    private readonly voiceId: string,
    private readonly language: string
  ) {
    ws.on('message', (raw: Buffer | string) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          context_id?: string;
          data?: string;
          done?: boolean;
          error?: string;
        };
        const ctxId = msg.context_id;
        if (!ctxId) return;
        const entry = this.pending.get(ctxId);
        if (!entry) return;
        if (msg.error) {
          this.pending.delete(ctxId);
          entry.reject(new Error(msg.error));
          return;
        }
        if (msg.data) {
          entry.chunks.push(Buffer.from(msg.data, 'base64'));
        }
        if (msg.done) {
          this.pending.delete(ctxId);
          entry.resolve(Buffer.concat(entry.chunks));
        }
      } catch {}
    });

    const failAll = (err: Error) => {
      this.closed = true;
      for (const [ctxId, entry] of this.pending.entries()) {
        this.pending.delete(ctxId);
        entry.reject(err);
      }
    };
    ws.on('error', (err: Error) => failAll(err));
    ws.on('close', () => failAll(new Error('Cartesia WS closed')));
  }

  public isOpen(): boolean {
    return !this.closed && this.ws.readyState === WebSocket.OPEN;
  }

  public async waitUntilOpen(timeoutMs = 1200, signal?: AbortSignal): Promise<boolean> {
    if (this.isOpen()) return true;
    if (this.closed || signal?.aborted || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      return false;
    }
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        this.ws.off?.('open', onOpen);
        this.ws.off?.('error', onFail);
        this.ws.off?.('close', onFail);
        resolve(ok);
      };
      const onOpen = () => done(true);
      const onFail = () => done(false);
      const onAbort = () => done(false);
      const timer = setTimeout(() => done(false), timeoutMs);
      timer.unref?.();
      signal?.addEventListener('abort', onAbort, { once: true });
      this.ws.once('open', onOpen);
      this.ws.once('error', onFail);
      this.ws.once('close', onFail);
    });
  }

  public async synthesizeClause(
    text: string,
    contextId: string,
    signal?: AbortSignal
  ): Promise<Buffer> {
    if (signal?.aborted) return Buffer.alloc(0);
    if (!this.isOpen()) {
      throw new Error('Cartesia WS not open');
    }

    return new Promise<Buffer>((resolve, reject) => {
      const onAbort = () => {
        this.cancelContext(contextId);
        resolve(Buffer.alloc(0));
      };
      signal?.addEventListener('abort', onAbort, { once: true });

      this.pending.set(contextId, {
        chunks: [],
        resolve: (buf) => {
          signal?.removeEventListener('abort', onAbort);
          resolve(buf);
        },
        reject: (err) => {
          signal?.removeEventListener('abort', onAbort);
          reject(err);
        },
      });

      this.ws.send(
        JSON.stringify({
          model_id: resolveCartesiaModelId(),
          transcript: text,
          language: this.language,
          voice: { mode: 'id', id: this.voiceId },
          context_id: contextId,
          continue: false,
          output_format: {
            container: 'raw',
            encoding: 'pcm_mulaw',
            sample_rate: 8000,
          },
        })
      );
    });
  }

  public cancelContext(contextId: string): void {
    const entry = this.pending.get(contextId);
    if (entry) {
      this.pending.delete(contextId);
      entry.resolve(Buffer.alloc(0));
    }
    if (this.isOpen()) {
      try {
        this.ws.send(JSON.stringify({ context_id: contextId, cancel: true }));
      } catch {}
    }
  }

  public close(): void {
    this.closed = true;
    try {
      this.ws.close();
    } catch {}
  }
}

export const cartesiaService = new CartesiaService();
