export type PlaygroundAudioDiagEventType =
  | 'recording_started'
  | 'recording_stopped'
  | 'audio_chunk_received'
  | 'audio_chunk_flushed'
  | 'audio_discarded'
  | 'silence_duration'
  | 'stt_request_started'
  | 'stt_response_received'
  | 'caller_interrupted_assistant'
  | 'agent_response_started'
  | 'agent_response_cancelled';

export interface PlaygroundAudioDiagEvent {
  type: PlaygroundAudioDiagEventType;
  timestamp: number;
  meta?: Record<string, string | number | boolean | null>;
}

const INCOMPLETE_PLAYGROUND_CLAUSE_RE =
  /\b(mera\s+naam|my\s+name\s+is|mujhe|order\s+karna(?:\s+hai)?|(?:want|like|need)\s+to\s+order|place\s+(?:an?\s+)?order|looking\s+for|would\s+like|want\s+to|need\s+to|aur|lekin|par|and|but|or|so|with|for|to)$/i;

export function isLikelyIncompletePlaygroundUtterance(transcript: string): boolean {
  const cleaned = String(transcript || '')
    .trim()
    .replace(/[.,]+$/, '')
    .trim();
  if (!cleaned || cleaned.length < 3) return false;
  if (/[!?।]$/.test(transcript.trim())) return false;
  return INCOMPLETE_PLAYGROUND_CLAUSE_RE.test(cleaned);
}

/**
 * Configurable, bounded endpointing delay:
 * - Uses acoustic baseSilenceMs (default 650ms) so ordinary 450ms cognitive pauses do not chop speech.
 * - Adds bounded semantic extension (up to maxExtensionMs = 550ms, total cap 1200ms) only when
 *   available partial transcript indicates an incomplete trailing clause.
 */
export function computePlaygroundSilenceTimeoutMs(opts?: {
  baseSilenceMs?: number;
  maxExtensionMs?: number;
  partialTranscript?: string;
}): { timeoutMs: number; extended: boolean; reason: string } {
  const baseMs = Math.min(1000, Math.max(400, opts?.baseSilenceMs ?? 900));
  const maxExt = Math.min(600, Math.max(0, opts?.maxExtensionMs ?? 550));
  const incomplete = opts?.partialTranscript
    ? isLikelyIncompletePlaygroundUtterance(opts.partialTranscript)
    : false;
  if (incomplete && maxExt > 0) {
    return {
      timeoutMs: Math.min(1200, baseMs + maxExt),
      extended: true,
      reason: 'incomplete_clause_extension',
    };
  }
  return {
    timeoutMs: baseMs,
    extended: false,
    reason: 'acoustic_silence_base',
  };
}

export class PlaygroundTurnManager {
  public isWaitingForAgent = false;
  public isAgentSpeaking = false;
  public activeRequestSeq = 0;
  public activeAbortController: AbortController | null = null;
  public pendingContinuationTranscript = '';
  public readonly diagnostics: PlaygroundAudioDiagEvent[] = [];
  private recentSubmissions = new Map<string, number>();

  constructor(private readonly onDiag?: (ev: PlaygroundAudioDiagEvent) => void) {}

  public emit(
    type: PlaygroundAudioDiagEventType,
    meta?: Record<string, string | number | boolean | null>
  ): void {
    const ev: PlaygroundAudioDiagEvent = { type, timestamp: Date.now(), ...(meta ? { meta } : {}) };
    this.diagnostics.push(ev);
    if (this.diagnostics.length > 200) {
      this.diagnostics.shift();
    }
    this.onDiag?.(ev);
  }

  public isDuplicateSubmission(transcript: string, windowMs = 2500): boolean {
    const norm = transcript.trim().toLowerCase();
    if (!norm) return true;
    const now = Date.now();
    for (const [k, ts] of this.recentSubmissions.entries()) {
      if (now - ts > windowMs) this.recentSubmissions.delete(k);
    }
    const prev = this.recentSubmissions.get(norm);
    return prev !== undefined && now - prev <= windowMs;
  }

  /**
   * Coordinates caller STT final transcripts against in-flight agent requests and TTS playback.
   * Prevents overlapping requests and duplicate submissions while never silently discarding valid
   * caller continuations or barge-in interruptions.
   */
  public handleCallerTranscript(
    rawTranscript: string,
    opts?: { allowBargeIn?: boolean; dedupeWindowMs?: number }
  ):
    | { action: 'dispatch'; transcript: string; requestSeq: number; signal: AbortSignal }
    | { action: 'queued_continuation'; mergedTranscript: string }
    | { action: 'ignored'; reason: string } {
    const transcript = String(rawTranscript || '').trim();
    if (!transcript) {
      this.emit('audio_discarded', { reason: 'empty_transcript' });
      return { action: 'ignored', reason: 'empty_transcript' };
    }

    if (this.isDuplicateSubmission(transcript, opts?.dedupeWindowMs ?? 2500)) {
      this.emit('audio_discarded', { reason: 'duplicate_within_window' });
      return { action: 'ignored', reason: 'duplicate_within_window' };
    }

    // Barge-in during agent speech or stale response superseding
    if (this.isAgentSpeaking && opts?.allowBargeIn !== false) {
      this.emit('caller_interrupted_assistant', { length: transcript.length });
      if (this.activeAbortController) {
        this.activeAbortController.abort();
        this.emit('agent_response_cancelled', { seq: this.activeRequestSeq, reason: 'barge_in' });
      }
      this.isAgentSpeaking = false;
      this.isWaitingForAgent = false;
    } else if (this.isWaitingForAgent) {
      // Request in-flight: buffer continuation safely instead of discarding
      this.pendingContinuationTranscript = this.pendingContinuationTranscript
        ? `${this.pendingContinuationTranscript} ${transcript}`
        : transcript;
      this.recentSubmissions.set(transcript.toLowerCase(), Date.now());
      this.emit('audio_chunk_flushed', { queuedContinuation: true, length: transcript.length });
      return { action: 'queued_continuation', mergedTranscript: this.pendingContinuationTranscript };
    }

    this.recentSubmissions.set(transcript.toLowerCase(), Date.now());
    this.activeRequestSeq += 1;
    const controller = new AbortController();
    this.activeAbortController = controller;
    this.isWaitingForAgent = true;
    this.emit('agent_response_started', { seq: this.activeRequestSeq });

    return {
      action: 'dispatch',
      transcript,
      requestSeq: this.activeRequestSeq,
      signal: controller.signal,
    };
  }

  public finishAgentTurn(seq: number): { nextQueuedTranscript: string | null } {
    if (seq !== this.activeRequestSeq) {
      return { nextQueuedTranscript: null };
    }
    this.isWaitingForAgent = false;
    this.isAgentSpeaking = false;
    this.activeAbortController = null;
    if (this.pendingContinuationTranscript) {
      const next = this.pendingContinuationTranscript;
      this.pendingContinuationTranscript = '';
      return { nextQueuedTranscript: next };
    }
    return { nextQueuedTranscript: null };
  }

  public resetOnDisconnect(): void {
    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.emit('agent_response_cancelled', { seq: this.activeRequestSeq, reason: 'disconnect' });
    }
    this.activeAbortController = null;
    this.isWaitingForAgent = false;
    this.isAgentSpeaking = false;
    this.pendingContinuationTranscript = '';
    this.recentSubmissions.clear();
  }
}
