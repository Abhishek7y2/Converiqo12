import { env } from '../../../config/env';

export interface OcrAdapter {
  isEnabled(): boolean;
  extractTextFromPdfPage(pdfBuffer: Buffer, pageNumber: number): Promise<string>;
}

export class NoopOcrAdapter implements OcrAdapter {
  public isEnabled(): boolean {
    return false;
  }
  public async extractTextFromPdfPage(_pdfBuffer: Buffer, _pageNumber: number): Promise<string> {
    return '';
  }
}

/**
 * Gemini Vision OCR fallback for scanned/garbled PDF pages.
 * Activated only when ENABLE_OCR_FALLBACK=true and GEMINI_API_KEY is configured.
 */
export class GeminiVisionOcrAdapter implements OcrAdapter {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(options?: { apiKey?: string; model?: string; timeoutMs?: number }) {
    this.apiKey = options?.apiKey ?? env.GEMINI_API_KEY ?? '';
    this.model = options?.model ?? env.GEMINI_MODEL ?? 'gemini-2.5-flash';
    this.timeoutMs = options?.timeoutMs ?? 15000;
  }

  public isEnabled(): boolean {
    return Boolean(this.apiKey && env.ENABLE_OCR_FALLBACK && env.NODE_ENV !== 'test');
  }

  public async extractTextFromPdfPage(pdfBuffer: Buffer, pageNumber: number): Promise<string> {
    if (!this.apiKey) return '';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        this.model
      )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: pdfBuffer.toString('base64'),
                  },
                },
                {
                  text: `Transcribe ONLY page ${pageNumber} of this PDF verbatim. Preserve tables as Markdown tables. Do not add commentary or summarize.`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 2048,
          },
        }),
      });

      if (!response.ok) {
        return '';
      }

      const data: any = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return typeof text === 'string' ? text.trim() : '';
    } catch {
      return '';
    } finally {
      clearTimeout(timer);
    }
  }
}

export const defaultOcrAdapter: OcrAdapter = new GeminiVisionOcrAdapter();
