import { env } from '../../config/env';
import { warmFetch } from './providers/warm-http';

export interface GeminiChatMessage {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export interface GeminiChatOptions {
  model?: string; // default: 'gemini-2.5-flash'
  systemPrompt?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface GeminiChatResult {
  reply: string;
  llmMs: number;
  tokensUsed?: number;
  model: string;
}

export class GeminiVoiceService {
  private apiKey: string;
  private defaultModel = process.env.GEMINI_MODEL || env.GEMINI_MODEL || 'gemini-2.5-flash';

  constructor(apiKey?: string) {
    this.apiKey =
      apiKey ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      env.GEMINI_API_KEY ||
      '';
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0 && !this.apiKey.includes('your_'));
  }

  /**
   * Run chat completion with Google Gemini Flash model
   */
  public async generateChatReply(
    userMessage: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
    options?: GeminiChatOptions
  ): Promise<GeminiChatResult> {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY / GOOGLE_API_KEY is not configured on the server');
    }

    const startTime = Date.now();
    const model = options?.model || this.defaultModel;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      this.apiKey
    )}`;

    const contents: GeminiChatMessage[] = [];

    // Add recent context turns (up to 8 turns)
    const recentHistory = history.slice(-8);
    for (const h of recentHistory) {
      contents.push({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      });
    }

    // Add current user prompt
    contents.push({
      role: 'user',
      parts: [{ text: userMessage }],
    });

    const systemPromptText =
      options?.systemPrompt ||
      'You are a helpful, professional AI Voice Assistant for Converiqo Enterprise. Speak naturally, politely, and concisely in Hindi and English (Hinglish). Keep replies to 1-3 spoken sentences so it sounds like a live telephone conversation.';

    const requestBody: any = {
      system_instruction: {
        parts: [{ text: systemPromptText }],
      },
      contents,
      generationConfig: {
        temperature: options?.temperature ?? 0.3,
        maxOutputTokens: options?.maxOutputTokens ?? 200,
      },
    };

    const response = await warmFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    const elapsed = Date.now() - startTime;

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Google Gemini Error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as any;
    const reply =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      'Namaste! Main aapki baat sun raha hoon. Kripya batayein main aapki kya sahayata kar sakta hoon?';

    return {
      reply,
      llmMs: elapsed,
      tokensUsed: data.usageMetadata?.totalTokenCount,
      model,
    };
  }
}

export const geminiVoiceService = new GeminiVoiceService();
