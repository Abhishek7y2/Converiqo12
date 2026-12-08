export type VoiceStage = 'stt' | 'llm' | 'tts';

export type ProviderOutcome = 'success' | 'timeout' | 'aborted' | 'error' | 'circuit_open';

export interface ProviderCallTelemetry {
  stage: VoiceStage;
  provider: string;
  latencyMs: number;
  outcome: ProviderOutcome;
  fallbackUsed: boolean;
  hedged?: boolean;
  error?: string;
}

export type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type ReadinessFlag = boolean | 'unknown';

export interface ProviderHealthEntry {
  provider: string;
  stage: VoiceStage;
  configured: boolean;
  authenticated: ReadinessFlag;
  reachable: ReadinessFlag;
  quotaAvailable: ReadinessFlag;
  operational: boolean;
  breakerState: BreakerState;
  failuresInWindow: number;
  lastError?: string;
  lastFailureAt?: number;
}

export interface ProviderHealthSnapshot {
  timestamp: string;
  healthy: boolean;
  providers: ProviderHealthEntry[];
}

export interface SttStreamSession {
  readonly providerName?: string;
  send(mulawFrame: Buffer): void;
  close(): void;
}

export interface SttStreamHandlers {
  onTranscript: (
    text: string,
    isFinal: boolean,
    speechFinal: boolean,
    durationSec?: number,
    meta?: { source?: 'transcript.final' | 'END_SPEECH_flush' }
  ) => void;
  onSpeechStarted?: () => void;
  onOpen?: () => void;
  onError?: (err: Error) => void;
  onClose?: (code: number, reason: string) => void;
  languageCode?: string;
}

export interface SttProvider {
  readonly name: string;
  isConfigured(): boolean;
  transcribeAudio?(
    audioBuffer: Buffer,
    mimeType?: string,
    languageCode?: string,
    signal?: AbortSignal
  ): Promise<{ transcript: string; sttMs: number; languageCode: string }>;
  openStream?(handlers: SttStreamHandlers): SttStreamSession;
}

export interface LlmStreamRequest {
  userMessage: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  systemPrompt?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LlmStreamCallbacks {
  onFirstToken?: () => void;
  onToken?: (token: string) => void | Promise<void>;
  onSentence?: (clause: string) => void | Promise<void>;
}

export interface LlmProvider {
  readonly name: string;
  isConfigured(): boolean;
  streamReply(
    req: LlmStreamRequest,
    callbacks: LlmStreamCallbacks,
    signal?: AbortSignal
  ): Promise<{ reply: string; llmMs: number; model: string }>;
}

export interface TtsSynthesisOptions {
  languageCode?: string;
  speaker?: string;
  signal?: AbortSignal;
}

export interface TtsProvider {
  readonly name: string;
  isConfigured(): boolean;
  synthesizeMulaw8k(
    text: string,
    options?: TtsSynthesisOptions,
    signal?: AbortSignal
  ): Promise<Buffer>;
}
