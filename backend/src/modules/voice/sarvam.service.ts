import { env } from '../../config/env';
import { cartesiaService } from './cartesia.service';
import { warmFetch } from './providers/warm-http';

export interface SarvamChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface SarvamChatOptions {
  model?: string; // default: 'sarvam-105b-conversations'
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface SarvamChatResult {
  reply: string;
  llmMs: number;
  tokensUsed?: number;
  model: string;
}

export interface SarvamTtsResult {
  audioBase64: string;
  ttsMs: number;
}

export class SarvamVoiceService {
  private apiKey: string;
  private chatUrl = 'https://api.sarvam.ai/v1/chat/completions';
  private ttsUrl = 'https://api.sarvam.ai/text-to-speech';
  private quotaPausedUntil = 0;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || (process.env.SARVAM_API_KEY || '');
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  public isQuotaPaused(): boolean {
    return process.env.NODE_ENV !== 'test' && Date.now() < this.quotaPausedUntil;
  }

  private markQuotaPausedIfNeeded(status: number, bodyText: string): void {
    if (status === 402 || /insufficient_quota|no credits available/i.test(bodyText)) {
      this.quotaPausedUntil = Date.now() + 5 * 60_000;
    }
  }

  /**
   * Run chat completion with Sarvam conversational model
   */
  public async generateChatReply(
    userMessage: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
    options?: SarvamChatOptions
  ): Promise<SarvamChatResult> {
    if (!this.isConfigured()) {
      throw new Error('SARVAM_API_KEY is not configured on the server');
    }

    const startTime = Date.now();
    const model = options?.model || 'sarvam-105b-conversations';

    const messages: SarvamChatMessage[] = [];

    // Add system prompt if provided
    if (options?.systemPrompt) {
      messages.push({
        role: 'system',
        content: options.systemPrompt,
      });
    }

    // Add recent context turns (up to 8 turns to stay focused and fast)
    const recentHistory = history.slice(-8);
    for (const h of recentHistory) {
      messages.push({
        role: h.role,
        content: h.content,
      });
    }

    // Add current user prompt
    messages.push({
      role: 'user',
      content: userMessage,
    });

    const response = await warmFetch(this.chatUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': this.apiKey,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.6,
        ...(options?.maxTokens ? { max_tokens: options.maxTokens } : {}),
      }),
    });

    const elapsed = Date.now() - startTime;

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Sarvam AI Chat Error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as any;
    const reply = data.choices?.[0]?.message?.content || '';

    return {
      reply,
      llmMs: elapsed,
      tokensUsed: data.usage?.total_tokens,
      model,
    };
  }

  /**
   * Synthesize text to speech audio via Sarvam TTS (Indian Voices)
   */
  public async synthesizeSpeech(
    text: string,
    languageCode: string = 'hi-IN',
    speaker: string = 'priya'
  ): Promise<SarvamTtsResult> {
    if (!this.isConfigured() && !cartesiaService.isConfigured() && !this.hasOpenAiKey()) {
      throw new Error('SARVAM_API_KEY is not configured on the server');
    }

    const startTime = Date.now();

    // Clean text for optimal TTS pronunciation (strip markdown asterisks, hashes, brackets)
    const cleanText = text
      .replace(/[*#_~`[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 450); // limit to 450 chars for rapid sub-second TTS synthesis

    if (this.isConfigured() && !this.isQuotaPaused()) {
      try {
        const response = await warmFetch(this.ttsUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': this.apiKey,
          },
          body: JSON.stringify({
            inputs: [cleanText],
            target_language_code: languageCode,
            model: 'bulbul:v3',
            speaker,
          }),
        });

        const elapsed = Date.now() - startTime;

        if (response.ok) {
          this.quotaPausedUntil = 0;
          const data = (await response.json()) as any;
          const audioBase64 = data.audios?.[0] || '';
          if (audioBase64) {
            return { audioBase64, ttsMs: elapsed };
          }
        } else {
          const errText = await response.text();
          this.markQuotaPausedIfNeeded(response.status, errText);
          console.warn(`[TTS] Sarvam failed (${response.status}), trying Cartesia fallback: ${errText}`);
        }
      } catch (err: any) {
        console.warn('[TTS] Sarvam request error, trying Cartesia fallback:', err?.message);
      }
    }

    // Sequential Fallback: Cartesia Sonic Latest with Native Hindi Feminine Voice (Sana)
    if (cartesiaService.isConfigured() && cleanText.length > 0) {
      try {
        const audioBuf = await cartesiaService.synthesizeSpeech(cleanText, {
          voiceId: process.env.CARTESIA_HINDI_VOICE_ID || 'e6b71342-48f1-4c70-a13a-d197b176ff24',
          modelId: (process.env.CARTESIA_MODEL_ID || 'sonic-latest').trim(),
          language: languageCode.startsWith('en') ? 'en' : 'hi',
          container: 'wav',
          encoding: 'pcm_s16le',
          sampleRate: 24000,
        });
        return {
          audioBase64: audioBuf.toString('base64'),
          ttsMs: Date.now() - startTime,
        };
      } catch (cartErr: any) {
        console.warn('[TTS] Cartesia fallback failed, trying OpenAI TTS:', cartErr?.message);
      }
    }

    if (cleanText.length > 0 && this.hasOpenAiKey()) {
      const openaiWav = await this.synthesizeOpenAiWav(cleanText);
      if (openaiWav.length > 0) {
        return {
          audioBase64: openaiWav.toString('base64'),
          ttsMs: Date.now() - startTime,
        };
      }
    }

    throw new Error('TTS failed: Sarvam, Cartesia, and OpenAI TTS are all unavailable');
  }

  public hasOpenAiKey(): boolean {
    const k = process.env.OPENAI_API_KEY || env.OPENAI_API_KEY || '';
    return Boolean(k.trim() && !k.includes('your_'));
  }

  public async synthesizeOpenAiWav(text: string, signal?: AbortSignal): Promise<Buffer> {
    const apiKey = (process.env.OPENAI_API_KEY || env.OPENAI_API_KEY || '').trim();
    if (!apiKey || apiKey.includes('your_')) {
      throw new Error('OPENAI_API_KEY is not configured for TTS fallback');
    }
    const cleanText = text
      .replace(/[*#_~`[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 450);
    if (!cleanText || signal?.aborted) return Buffer.alloc(0);

    const response = await warmFetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal,
      body: JSON.stringify({
        model: process.env.OPENAI_TTS_MODEL || 'tts-1',
        voice: process.env.OPENAI_TTS_VOICE || 'nova',
        input: cleanText,
        response_format: 'wav',
      }),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`OpenAI TTS Error (${response.status}): ${errText}`);
    }
    return Buffer.from(await response.arrayBuffer());
  }

  /**
   * Synthesize speech directly as 8kHz G.711 mu-law Buffer for Twilio Media Streams.
   * Primary: Sarvam Bulbul v3 (native Indian voice) transcoded from PCM WAV to 8kHz mu-law.
   * Fallback: Cartesia Sonic 8kHz mu-law.
   */
  public async synthesizeTwilioMulaw8k(
    text: string,
    languageCode: string = 'hi-IN',
    speaker: string = 'priya',
    signal?: AbortSignal
  ): Promise<Buffer> {
    const cleanText = text
      .replace(/[*#_~`[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 450);

    if (!cleanText || signal?.aborted) return Buffer.alloc(0);

    if (this.isConfigured() && !this.isQuotaPaused()) {
      try {
        const response = await warmFetch(this.ttsUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': this.apiKey,
          },
          signal,
          body: JSON.stringify({
            inputs: [cleanText],
            target_language_code: languageCode,
            model: 'bulbul:v3',
            speaker,
            speech_sample_rate: 8000,
          }),
        });

        if (response.ok) {
          this.quotaPausedUntil = 0;
          const data = (await response.json()) as { audios?: string[] };
          const audioBase64 = data.audios?.[0] || '';
          if (audioBase64) {
            const wavBuf = Buffer.from(audioBase64, 'base64');
            const mulaw = wavPcmToMulaw8k(wavBuf);
            if (mulaw.length > 0) return mulaw;
          }
        } else {
          const errText = await response.text();
          this.markQuotaPausedIfNeeded(response.status, errText);
          console.warn(`[TTS-8k] Sarvam failed (${response.status}), trying Cartesia fallback: ${errText}`);
        }
      } catch (err: any) {
        console.warn('[TTS-8k] Sarvam request error, trying Cartesia fallback:', err?.message);
      }
    }

    if (cartesiaService.isConfigured()) {
      try {
        return await cartesiaService.synthesizeTwilioMulaw8k(
          cleanText,
          process.env.CARTESIA_HINDI_VOICE_ID || 'e6b71342-48f1-4c70-a13a-d197b176ff24',
          languageCode
        );
      } catch (cartErr: any) {
        console.warn('[TTS-8k] Cartesia fallback failed, trying OpenAI TTS:', cartErr?.message);
      }
    }

    if (this.hasOpenAiKey()) {
      const wavBuf = await this.synthesizeOpenAiWav(cleanText, signal);
      const mulaw = wavPcmToMulaw8k(wavBuf);
      if (mulaw.length > 0) return mulaw;
    }

    throw new Error('8kHz mu-law TTS failed: Sarvam, Cartesia, and OpenAI TTS unavailable');
  }

  /**
   * Speech-to-Text via Sarvam Saarika API (supports webm/wav/mp3/ogg from browser MediaRecorder),
   * with sequential fallback to Groq Whisper ONLY if Sarvam fails (e.g. quota/network error).
   */
  public async transcribeAudio(
    audioBuffer: Buffer,
    mimeType = 'audio/webm',
    languageCode = 'hi-IN',
    signal?: AbortSignal
  ): Promise<{ transcript: string; sttMs: number; languageCode: string }> {
    const startTime = Date.now();
    const apiKey = this.apiKey || process.env.SARVAM_API_KEY || env.SARVAM_API_KEY || '';

    const cleanMime = mimeType.split(';')[0].trim() || 'audio/webm';
    const ext = cleanMime.includes('wav') ? 'wav' : cleanMime.includes('ogg') ? 'ogg' : 'webm';

    if (apiKey) {
      try {
        const attempts: Array<{ model: string; lang: string; mode?: string }> = [
          { model: 'saaras:v3', lang: 'unknown', mode: 'codemix' },
          { model: 'saarika:v2.5', lang: languageCode },
        ];

        for (const attempt of attempts) {
          const form = new FormData();
          const blob = new Blob([new Uint8Array(audioBuffer)], { type: cleanMime });
          form.append('file', blob, `audio.${ext}`);
          form.append('model', attempt.model);
          form.append('language_code', attempt.lang);
          if (attempt.mode) {
            form.append('mode', attempt.mode);
          }

          const response = await warmFetch('https://api.sarvam.ai/speech-to-text', {
            method: 'POST',
            headers: {
              'api-subscription-key': apiKey,
            },
            body: form,
            ...(signal ? { signal } : {}),
          });

          const sttMs = Date.now() - startTime;
          if (response.ok) {
            const data = (await response.json()) as { transcript?: string; language_code?: string };
            return {
              transcript: (data.transcript || '').trim(),
              sttMs,
              languageCode: data.language_code || languageCode,
            };
          }
          const errText = await response.text();
          console.warn(`[STT] Sarvam ${attempt.model} failed (${response.status}): ${errText}`);
        }
      } catch (err: any) {
        console.warn('[STT] Sarvam request error, trying Groq Whisper fallback:', err?.message);
      }
    }

    // Sequential Fallback: Groq Whisper Large V3 Turbo
    const groqKey = process.env.GROQ_API_KEY || env.GROQ_API_KEY || '';
    if (!groqKey) {
      throw new Error('STT failed on Sarvam and GROQ_API_KEY is not configured for fallback');
    }

    const groqForm = new FormData();
    const blob = new Blob([new Uint8Array(audioBuffer)], { type: cleanMime });
    groqForm.append('file', blob, `audio.${ext}`);
    groqForm.append('model', 'whisper-large-v3-turbo');
    groqForm.append('language', languageCode.startsWith('hi') ? 'hi' : 'en');

    const groqRes = await warmFetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: groqForm,
    });

    const sttMs = Date.now() - startTime;
    if (!groqRes.ok) {
      const errText = await groqRes.text();
      throw new Error(`Groq Whisper STT Error (${groqRes.status}): ${errText}`);
    }

    const groqData = (await groqRes.json()) as { text?: string };
    return {
      transcript: (groqData.text || '').trim(),
      sttMs,
      languageCode,
    };
  }

  /**
   * Streams chat completion tokens from Sarvam and invokes onSentence as soon as each sentence completes.
   */
  public async generateChatReplyStream(
    userMessage: string,
    history: SarvamChatMessage[] = [],
    options: SarvamChatOptions | undefined,
    onToken: (token: string) => void | Promise<void>,
    onSentence: (sentence: string) => void | Promise<void>
  ): Promise<SarvamChatResult> {
    if (!this.isConfigured()) {
      throw new Error('SARVAM_API_KEY is not configured on the server');
    }

    const startTime = Date.now();
    const model = options?.model || 'sarvam-105b-conversations';
    const messages: SarvamChatMessage[] = [];
    if (options?.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    }
    for (const h of history.slice(-4)) {
      messages.push({ role: h.role, content: h.content });
    }
    messages.push({ role: 'user', content: userMessage });

    const response = await warmFetch(this.chatUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': this.apiKey,
      },
      signal: options?.signal,
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        temperature: options?.temperature ?? 0.5,
        ...(options?.maxTokens ? { max_tokens: options.maxTokens } : { max_tokens: 140 }),
      }),
    });

    if (!response.ok || !response.body) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Sarvam Stream Error (${response.status}): ${errText}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let sseBuffer = '';
    let fullReply = '';
    let sentenceBuffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      sseBuffer += decoder.decode(value, { stream: true });

      const lines = sseBuffer.split('\n');
      sseBuffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const dataStr = trimmed.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') continue;
        try {
          const parsed = JSON.parse(dataStr) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content || '';
          if (!delta) continue;
          fullReply += delta;
          sentenceBuffer += delta;
          await onToken(delta);

          if (
            /[.!?।]\s*$/.test(sentenceBuffer) && sentenceBuffer.trim().length >= 8 ||
            (/[,;—]\s*$/.test(sentenceBuffer) && sentenceBuffer.trim().length >= 28)
          ) {
            const ready = sentenceBuffer.trim();
            sentenceBuffer = '';
            await onSentence(ready);
          }
        } catch {
          // Ignore malformed SSE keepalive chunk
        }
      }
    }

    if (sentenceBuffer.trim().length > 0) {
      await onSentence(sentenceBuffer.trim());
    }

    return {
      reply: fullReply.trim(),
      llmMs: Date.now() - startTime,
      model,
    };
  }
}

export const sarvamVoiceService = new SarvamVoiceService();

/**
 * Standard ITU-T G.711 mu-law encoding from 16-bit signed linear PCM.
 */
export function linearToMulawSample(sample: number): number {
  const BIAS = 0x84;
  const CLIP = 32635;
  let sign = 0;
  let pcm = sample;
  if (pcm < 0) {
    sign = 0x80;
    pcm = -pcm;
  }
  if (pcm > CLIP) pcm = CLIP;
  pcm += BIAS;

  let exponent = 7;
  for (let expMask = 0x4000; (pcm & expMask) === 0 && exponent > 0; exponent--, expMask >>= 1) {
    // find highest set bit
  }
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

/**
 * Parses a RIFF/WAV buffer (PCM16 or mu-law) and returns 8kHz mono G.711 mu-law bytes.
 */
export function wavPcmToMulaw8k(wavBuf: Buffer): Buffer {
  if (wavBuf.length < 44) return Buffer.alloc(0);

  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 8000;
  let bitsPerSample = 16;
  let dataOffset = 44;
  let dataLength = wavBuf.length - 44;

  if (wavBuf.toString('ascii', 0, 4) === 'RIFF' && wavBuf.toString('ascii', 8, 12) === 'WAVE') {
    let offset = 12;
    while (offset + 8 <= wavBuf.length) {
      const chunkId = wavBuf.toString('ascii', offset, offset + 4);
      const chunkSize = wavBuf.readUInt32LE(offset + 4);
      if (chunkId === 'fmt ' && offset + 24 <= wavBuf.length) {
        audioFormat = wavBuf.readUInt16LE(offset + 8);
        numChannels = wavBuf.readUInt16LE(offset + 10);
        sampleRate = wavBuf.readUInt32LE(offset + 12);
        bitsPerSample = wavBuf.readUInt16LE(offset + 22);
      } else if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataLength = Math.min(chunkSize, wavBuf.length - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
  } else {
    // Raw 8kHz 16-bit PCM fallback
    dataOffset = 0;
    dataLength = wavBuf.length;
  }

  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || !Number.isFinite(numChannels) || numChannels <= 0) {
    return Buffer.alloc(0);
  }

  // Already 8kHz mono mu-law
  if (audioFormat === 7 && sampleRate === 8000 && numChannels === 1) {
    return wavBuf.subarray(dataOffset, dataOffset + dataLength);
  }

  if (bitsPerSample !== 16 || dataLength < 2) {
    return Buffer.alloc(0);
  }

  const bytesPerFrame = 2 * Math.max(1, numChannels);
  const totalInputSamples = Math.floor(dataLength / bytesPerFrame);
  if (totalInputSamples === 0) return Buffer.alloc(0);

  const ratio = sampleRate / 8000;
  const outputSamples = Math.max(1, Math.floor(totalInputSamples / ratio));
  const mulawOut = Buffer.allocUnsafe(outputSamples);

  for (let i = 0; i < outputSamples; i++) {
    const srcPos = i * ratio;
    const idx0 = Math.min(totalInputSamples - 1, Math.floor(srcPos));
    const idx1 = Math.min(totalInputSamples - 1, idx0 + 1);
    const frac = srcPos - idx0;

    const s0 = wavBuf.readInt16LE(dataOffset + idx0 * bytesPerFrame);
    const s1 = wavBuf.readInt16LE(dataOffset + idx1 * bytesPerFrame);
    const interpolated = Math.round(s0 + (s1 - s0) * frac);
    mulawOut[i] = linearToMulawSample(interpolated);
  }

  return mulawOut;
}
