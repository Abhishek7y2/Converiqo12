import { WebSocket } from 'ws';
import { env } from '../../../config/env';
import { sarvamVoiceService, wavPcmToMulaw8k } from '../sarvam.service';
import { geminiVoiceService } from '../gemini.service';
import { cartesiaService } from '../cartesia.service';
import { ProviderRouter } from './provider-router';
import { AssemblyAISttProvider } from './assemblyai-stt.provider';
import { SarvamStreamingSttProvider } from './sarvam-streaming-stt.provider';
import { warmFetch } from './warm-http';
import {
  LlmProvider,
  LlmStreamCallbacks,
  LlmStreamRequest,
  SttProvider,
  SttStreamHandlers,
  SttStreamSession,
  TtsProvider,
  TtsSynthesisOptions,
} from './provider.types';

export class DeepgramSttProvider implements SttProvider {
  public readonly name = 'deepgram-nova-2';

  public isConfigured(): boolean {
    return Boolean(env.DEEPGRAM_API_KEY && env.DEEPGRAM_API_KEY.trim().length > 0);
  }

  public openStream(handlers: SttStreamHandlers): SttStreamSession {
    const dgUrl =
      'wss://api.deepgram.com/v1/listen?encoding=mulaw&sample_rate=8000&model=nova-2&language=multi&endpointing=250&utterance_end_ms=1000&interim_results=true';
    const dgWs = new WebSocket(dgUrl, {
      headers: { Authorization: `Token ${env.DEEPGRAM_API_KEY}` },
    });

    dgWs.on('open', () => {
      handlers.onOpen?.();
    });

    dgWs.on('message', (data) => {
      try {
        const parsed = JSON.parse(data.toString()) as {
          type?: string;
          is_final?: boolean;
          speech_final?: boolean;
          duration?: number;
          channel?: { alternatives?: Array<{ transcript?: string }> };
        };
        if (parsed.type === 'SpeechStarted') {
          handlers.onSpeechStarted?.();
          return;
        }
        const transcript = parsed.channel?.alternatives?.[0]?.transcript?.trim() || '';
        if (transcript) {
          handlers.onTranscript(
            transcript,
            Boolean(parsed.is_final),
            Boolean(parsed.speech_final),
            parsed.duration
          );
        }
      } catch {}
    });

    dgWs.on('error', (err) => {
      handlers.onError?.(err);
    });

    dgWs.on('close', (code, reason) => {
      handlers.onClose?.(code, reason?.toString() || '');
    });

    return {
      providerName: this.name,
      send: (frame: Buffer) => {
        if (dgWs.readyState === WebSocket.OPEN) {
          dgWs.send(frame);
        }
      },
      close: () => {
        try {
          dgWs.close();
        } catch {}
      },
    };
  }
}

export class SarvamSaarikaSttProvider implements SttProvider {
  public readonly name = 'sarvam-saarika';

  public isConfigured(): boolean {
    return sarvamVoiceService.isConfigured();
  }

  public async transcribeAudio(
    audioBuffer: Buffer,
    mimeType = 'audio/wav',
    languageCode = 'hi-IN',
    signal?: AbortSignal
  ) {
    return sarvamVoiceService.transcribeAudio(audioBuffer, mimeType, languageCode, signal);
  }
}

const WHISPER_HALLUCINATION_BLACKLIST = [
  'thank you for watching',
  'thanks for watching',
  'please subscribe',
  'subtitles by',
];

export function filterWhisperVerboseSegments(data: {
  text?: string;
  segments?: Array<{ text?: string; no_speech_prob?: number; avg_logprob?: number }>;
}): string {
  if (!Array.isArray(data.segments) || data.segments.length === 0) {
    return (data.text || '').trim();
  }
  const kept: string[] = [];
  for (const seg of data.segments) {
    const t = (seg.text || '').trim();
    if (!t) continue;
    const lower = t.toLowerCase();
    if (WHISPER_HALLUCINATION_BLACKLIST.some((p) => lower.includes(p))) continue;
    if (typeof seg.no_speech_prob === 'number' && seg.no_speech_prob > 0.5) continue;
    if (typeof seg.avg_logprob === 'number' && seg.avg_logprob < -1.0) continue;
    kept.push(t);
  }
  return kept.join(' ').trim();
}

export class GroqWhisperSttProvider implements SttProvider {
  public readonly name = 'groq-whisper-v3-turbo';

  private getKey(): string {
    return process.env.GROQ_API_KEY || env.GROQ_API_KEY || '';
  }

  public isConfigured(): boolean {
    return Boolean(this.getKey().trim());
  }

  public async transcribeAudio(
    audioBuffer: Buffer,
    mimeType = 'audio/wav',
    languageCode = 'hi-IN',
    signal?: AbortSignal
  ) {
    const start = Date.now();
    const cleanMime = mimeType.split(';')[0].trim() || 'audio/wav';
    const ext = cleanMime.includes('wav') ? 'wav' : cleanMime.includes('ogg') ? 'ogg' : 'webm';
    const promptHint =
      process.env.VOICE_STT_PROMPT_HINT ||
      'Hinglish phone conversation. Menu: Annapurna, Dal Tadka, Dal Makhani, Dal Chawal, Samosa, Fried Rice, Veg, Non-Veg, Okhla, Noida.';
    const form = new FormData();
    const blob = new Blob([new Uint8Array(audioBuffer)], { type: cleanMime });
    form.append('file', blob, `audio.${ext}`);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('language', languageCode.startsWith('hi') ? 'hi' : 'en');
    form.append('response_format', 'verbose_json');
    form.append('temperature', '0');
    form.append('prompt', promptHint);

    const res = await warmFetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.getKey()}` },
      signal,
      body: form,
    });
    if (!res.ok) {
      throw new Error(`Groq Whisper error (${res.status})`);
    }
    const data = (await res.json()) as {
      text?: string;
      segments?: Array<{ text?: string; no_speech_prob?: number; avg_logprob?: number }>;
    };
    return {
      transcript: filterWhisperVerboseSegments(data),
      sttMs: Date.now() - start,
      languageCode,
    };
  }
}

export class SarvamLlmProvider implements LlmProvider {
  public readonly name = 'sarvam-105b';

  public isConfigured(): boolean {
    return sarvamVoiceService.isConfigured();
  }

  public async streamReply(
    req: LlmStreamRequest,
    callbacks: LlmStreamCallbacks,
    signal?: AbortSignal
  ) {
    let firstSent = false;
    return sarvamVoiceService.generateChatReplyStream(
      req.userMessage,
      req.history,
      {
        systemPrompt: req.systemPrompt,
        model: req.model,
        temperature: req.temperature,
        maxTokens: req.maxTokens,
        signal,
      },
      async (tok) => {
        if (!firstSent) {
          firstSent = true;
          callbacks.onFirstToken?.();
        }
        await callbacks.onToken?.(tok);
      },
      async (clause) => {
        await callbacks.onSentence?.(clause);
      }
    );
  }
}

export class GroqLlmProvider implements LlmProvider {
  public readonly name = 'groq-llama-70b';

  private getKey(): string {
    return process.env.GROQ_API_KEY || '';
  }

  public isConfigured(): boolean {
    return Boolean(this.getKey().trim());
  }

  public async streamReply(
    req: LlmStreamRequest,
    callbacks: LlmStreamCallbacks,
    signal?: AbortSignal
  ) {
    const start = Date.now();
    const model = 'openai/gpt-oss-120b';
    const messages = [
      ...(req.systemPrompt ? [{ role: 'system', content: req.systemPrompt }] : []),
      ...req.history.slice(-4),
      { role: 'user', content: req.userMessage },
    ];

    const res = await warmFetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.getKey()}`,
      },
      signal,
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        temperature: req.temperature ?? 0.4,
        max_tokens: req.maxTokens ?? 160,
        reasoning_effort: 'low',
      }),
    });

    if (!res.ok || !res.body) {
      throw new Error(`Groq stream error (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let sseBuffer = '';
    let fullReply = '';
    let sentenceBuffer = '';
    let firstSent = false;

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
          if (!firstSent) {
            firstSent = true;
            callbacks.onFirstToken?.();
          }
          fullReply += delta;
          sentenceBuffer += delta;
          await callbacks.onToken?.(delta);
          if (
            ([/[.!?।]\s*$/.test(sentenceBuffer) && sentenceBuffer.trim().length >= 8][0]) ||
            (/[,;—]\s*$/.test(sentenceBuffer) && sentenceBuffer.trim().length >= 28)
          ) {
            const ready = sentenceBuffer.trim();
            sentenceBuffer = '';
            await callbacks.onSentence?.(ready);
          }
        } catch {}
      }
    }

    if (sentenceBuffer.trim().length > 0) {
      await callbacks.onSentence?.(sentenceBuffer.trim());
    }

    return {
      reply: fullReply.trim(),
      llmMs: Date.now() - start,
      model,
    };
  }
}

export class GeminiLlmProvider implements LlmProvider {
  public readonly name = 'gemini-flash';

  public isConfigured(): boolean {
    return geminiVoiceService.isConfigured();
  }

  public async streamReply(
    req: LlmStreamRequest,
    callbacks: LlmStreamCallbacks,
    signal?: AbortSignal
  ) {
    if (signal?.aborted) throw new Error('Gemini request aborted');
    const res = await geminiVoiceService.generateChatReply(req.userMessage, req.history, {
      systemPrompt: req.systemPrompt,
      temperature: req.temperature,
      maxOutputTokens: req.maxTokens,
    });
    if (signal?.aborted) throw new Error('Gemini request aborted');
    callbacks.onFirstToken?.();
    await callbacks.onToken?.(res.reply);
    await callbacks.onSentence?.(res.reply);
    return res;
  }
}

export class SarvamBulbulTtsProvider implements TtsProvider {
  public readonly name = 'sarvam-bulbul-v3';

  public isConfigured(): boolean {
    return sarvamVoiceService.isConfigured();
  }

  public async synthesizeMulaw8k(
    text: string,
    options?: TtsSynthesisOptions,
    signal?: AbortSignal
  ): Promise<Buffer> {
    return sarvamVoiceService.synthesizeTwilioMulaw8k(
      text,
      options?.languageCode || 'hi-IN',
      options?.speaker || 'priya',
      signal
    );
  }
}

export class CartesiaTtsProvider implements TtsProvider {
  public readonly name = 'cartesia-sonic';

  public isConfigured(): boolean {
    return cartesiaService.isConfigured();
  }

  public async synthesizeMulaw8k(
    text: string,
    options?: TtsSynthesisOptions,
    signal?: AbortSignal
  ): Promise<Buffer> {
    return cartesiaService.synthesizeTwilioMulaw8k(
      text,
      process.env.CARTESIA_HINDI_VOICE_ID || 'e6b71342-48f1-4c70-a13a-d197b176ff24',
      options?.languageCode || 'hi',
      signal || options?.signal
    );
  }
}

export class OpenAiTtsProvider implements TtsProvider {
  public readonly name = 'openai-tts';

  public isConfigured(): boolean {
    return sarvamVoiceService.hasOpenAiKey();
  }

  public async synthesizeMulaw8k(
    text: string,
    _options?: TtsSynthesisOptions,
    signal?: AbortSignal
  ): Promise<Buffer> {
    const wavBuf = await sarvamVoiceService.synthesizeOpenAiWav(text, signal);
    const mulaw = wavPcmToMulaw8k(wavBuf);
    if (mulaw.length === 0) {
      throw new Error('OpenAI TTS produced empty 8kHz mu-law audio');
    }
    return mulaw;
  }
}

export const voiceProviderRouter = new ProviderRouter({
  sttProviders: [
    new DeepgramSttProvider(),
    new SarvamSaarikaSttProvider(),
    new AssemblyAISttProvider(),
    new SarvamStreamingSttProvider(),
    new GroqWhisperSttProvider(),
  ],
  llmProviders: [new SarvamLlmProvider(), new GroqLlmProvider(), new GeminiLlmProvider()],
  ttsProviders: [new SarvamBulbulTtsProvider(), new CartesiaTtsProvider(), new OpenAiTtsProvider()],
  config: {
    sttTimeoutMs: Number(process.env.VOICE_STT_TIMEOUT_MS || 1500),
    llmFirstTokenTimeoutMs: Number(process.env.VOICE_LLM_TTFT_TIMEOUT_MS || 1200),
    llmHedgeDelayMs: Number(process.env.VOICE_LLM_HEDGE_DELAY_MS || 350),
    ttsFirstByteTimeoutMs: Number(process.env.VOICE_TTS_TIMEOUT_MS || 2500),
  },
});
