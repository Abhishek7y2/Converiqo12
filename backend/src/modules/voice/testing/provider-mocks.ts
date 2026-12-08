import {
  LlmProvider,
  LlmStreamCallbacks,
  LlmStreamRequest,
  SttProvider,
  TtsProvider,
  TtsSynthesisOptions,
} from '../providers/provider.types';

export type FailureInjectionMode = 'timeout' | '5xx' | 'mid_stream_cut' | null;

export interface MockProviderBehavior {
  name: string;
  delayMs?: number;
  firstTokenDelayMs?: number;
  failWith?: FailureInjectionMode;
  failCount?: number; // Fail first N calls, then succeed (for recovery tests)
  responseText?: string;
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Aborted'));
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export class MockSttProvider implements SttProvider {
  public readonly name: string;
  public calls = 0;
  private remainingFailures: number;

  constructor(private readonly behavior: MockProviderBehavior) {
    this.name = behavior.name;
    this.remainingFailures = behavior.failCount ?? (behavior.failWith ? Number.MAX_SAFE_INTEGER : 0);
  }

  public isConfigured(): boolean {
    return true;
  }

  public async transcribeAudio(
    _audioBuffer: Buffer,
    _mimeType?: string,
    languageCode = 'hi-IN',
    signal?: AbortSignal
  ): Promise<{ transcript: string; sttMs: number; languageCode: string }> {
    this.calls += 1;
    const t0 = Date.now();
    await waitAbortable(this.behavior.delayMs ?? 10, signal);

    if (this.behavior.failWith && this.remainingFailures > 0) {
      this.remainingFailures -= 1;
      if (this.behavior.failWith === 'timeout') {
        await waitAbortable(60_000, signal);
      }
      throw new Error(`HTTP 503 ${this.name} upstream error`);
    }

    return {
      transcript: this.behavior.responseText ?? 'Mera order kab tak aayega?',
      sttMs: Date.now() - t0,
      languageCode,
    };
  }
}

export class MockLlmProvider implements LlmProvider {
  public readonly name: string;
  public calls = 0;
  private remainingFailures: number;

  constructor(private readonly behavior: MockProviderBehavior) {
    this.name = behavior.name;
    this.remainingFailures = behavior.failCount ?? (behavior.failWith ? Number.MAX_SAFE_INTEGER : 0);
  }

  public isConfigured(): boolean {
    return true;
  }

  public async streamReply(
    _req: LlmStreamRequest,
    callbacks: LlmStreamCallbacks,
    signal?: AbortSignal
  ): Promise<{ reply: string; llmMs: number; model: string }> {
    this.calls += 1;
    const t0 = Date.now();
    await waitAbortable(this.behavior.firstTokenDelayMs ?? this.behavior.delayMs ?? 10, signal);

    if (this.behavior.failWith && this.remainingFailures > 0) {
      this.remainingFailures -= 1;
      if (this.behavior.failWith === 'timeout') {
        await waitAbortable(60_000, signal);
      }
      if (this.behavior.failWith === 'mid_stream_cut') {
        callbacks.onFirstToken?.();
        await callbacks.onToken?.('Ji bilkul ');
        throw new Error(`${this.name} stream cut mid-way`);
      }
      throw new Error(`HTTP 502 ${this.name} bad gateway`);
    }

    const reply = this.behavior.responseText ?? 'Ji bilkul! Aapka order aaj shaam 5 baje tak pahunch jayega.';
    callbacks.onFirstToken?.();
    await callbacks.onToken?.(reply);
    await callbacks.onSentence?.(reply);
    return { reply, llmMs: Date.now() - t0, model: `${this.name}-mock` };
  }
}

export class MockTtsProvider implements TtsProvider {
  public readonly name: string;
  public calls = 0;
  private remainingFailures: number;

  constructor(private readonly behavior: MockProviderBehavior) {
    this.name = behavior.name;
    this.remainingFailures = behavior.failCount ?? (behavior.failWith ? Number.MAX_SAFE_INTEGER : 0);
  }

  public isConfigured(): boolean {
    return true;
  }

  public async synthesizeMulaw8k(
    text: string,
    _options?: TtsSynthesisOptions,
    signal?: AbortSignal
  ): Promise<Buffer> {
    this.calls += 1;
    await waitAbortable(this.behavior.delayMs ?? 10, signal);

    if (this.behavior.failWith && this.remainingFailures > 0) {
      this.remainingFailures -= 1;
      if (this.behavior.failWith === 'timeout') {
        await waitAbortable(60_000, signal);
      }
      throw new Error(`HTTP 500 ${this.name} TTS failure`);
    }

    return Buffer.alloc(Math.max(160, text.length * 4), 0x55);
  }
}
