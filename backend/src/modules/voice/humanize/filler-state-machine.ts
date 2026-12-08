export type TurnFillerState =
  | 'FILLER_PENDING'
  | 'FILLER_PLAYING'
  | 'MAIN_RESPONSE_READY'
  | 'MAIN_RESPONSE_PLAYING'
  | 'CANCELLED'
  | 'COMPLETED';

export interface TurnFillerObservability {
  state: TurnFillerState;
  fillerDecisionMs: number | null;
  fillerFirstAudioMs: number | null;
  fillerPlaybackStartMs: number | null;
  fillerPlaybackCompleteMs: number | null;
  mainResponseReadyMs: number | null;
  cancellationLatencyMs: number | null;
}

/**
 * Per-turn coordination state machine preventing filler/main-response audio collisions
 * while allowing immediate caller barge-in cancellation.
 */
export class TurnFillerStateMachine {
  private state: TurnFillerState = 'FILLER_PENDING';
  private readonly turnStartMs: number;
  private fillerDecisionMs: number | null = null;
  private fillerFirstAudioMs: number | null = null;
  private fillerPlaybackStartMs: number | null = null;
  private fillerPlaybackCompleteMs: number | null = null;
  private mainResponseReadyMs: number | null = null;
  private cancellationLatencyMs: number | null = null;
  private fillerMarkId: string | null = null;
  private fillerDurationMs = 0;
  private boundaryWaiters: Array<() => void> = [];
  private boundaryTimer: NodeJS.Timeout | null = null;

  constructor(
    public readonly generationId: string,
    turnStartMs = performance.now()
  ) {
    this.turnStartMs = turnStartMs;
  }

  public getState(): TurnFillerState {
    return this.state;
  }

  public getFillerMarkId(): string | null {
    return this.fillerMarkId;
  }

  public canStartFiller(): boolean {
    return this.state === 'FILLER_PENDING';
  }

  public recordFillerDecision(atMs = performance.now()): void {
    if (this.fillerDecisionMs === null) {
      this.fillerDecisionMs = Math.max(0, Math.round((atMs - this.turnStartMs) * 100) / 100);
    }
  }

  public startFiller(durationMs: number, markId: string, atMs = performance.now()): boolean {
    if (this.state !== 'FILLER_PENDING') {
      return false;
    }
    this.state = 'FILLER_PLAYING';
    this.fillerMarkId = markId;
    this.fillerDurationMs = Math.max(0, durationMs);
    const relMs = Math.max(0, Math.round((atMs - this.turnStartMs) * 100) / 100);
    this.fillerFirstAudioMs = relMs;
    this.fillerPlaybackStartMs = relMs;
    return true;
  }

  public markFillerPlaybackComplete(atMs = performance.now()): void {
    if (this.fillerPlaybackCompleteMs === null && this.fillerPlaybackStartMs !== null) {
      this.fillerPlaybackCompleteMs = Math.max(0, Math.round((atMs - this.turnStartMs) * 100) / 100);
    }
    this.resolveBoundaryWaiters();
  }

  public markMainResponseReady(atMs = performance.now()): void {
    if (this.mainResponseReadyMs === null) {
      this.mainResponseReadyMs = Math.max(0, Math.round((atMs - this.turnStartMs) * 100) / 100);
    }
    if (this.state === 'FILLER_PENDING') {
      this.state = 'MAIN_RESPONSE_READY';
    }
  }

  /**
   * Waits for an in-progress spoken filler to finish at a safe playback boundary
   * unless cancelled by caller barge-in or disconnect.
   */
  public async waitForFillerBoundary(signal?: AbortSignal, maxWaitMs = 2500): Promise<void> {
    if (this.state === 'CANCELLED' || signal?.aborted) return;

    if (this.state === 'FILLER_PLAYING' && this.fillerPlaybackCompleteMs === null) {
      const elapsedSinceStart =
        this.fillerPlaybackStartMs !== null
          ? Math.max(0, performance.now() - this.turnStartMs - this.fillerPlaybackStartMs)
          : 0;
      const remainingMs = Math.min(maxWaitMs, Math.max(0, Math.ceil(this.fillerDurationMs - elapsedSinceStart)));
      if (remainingMs > 0) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            if (this.boundaryTimer) {
              clearTimeout(this.boundaryTimer);
              this.boundaryTimer = null;
            }
            signal?.removeEventListener('abort', onAbort);
            resolve();
          };
          const onAbort = () => done();
          this.boundaryWaiters.push(done);
          signal?.addEventListener('abort', onAbort, { once: true });
          this.boundaryTimer = setTimeout(() => {
            this.markFillerPlaybackComplete();
            done();
          }, remainingMs);
          this.boundaryTimer.unref?.();
        });
      }
    }

    if ((this.state as TurnFillerState) !== 'CANCELLED' && !signal?.aborted) {
      this.state = 'MAIN_RESPONSE_PLAYING';
    }
  }

  public cancel(interruptStartedAtMs?: number): void {
    if (this.state === 'CANCELLED' || this.state === 'COMPLETED') return;
    this.state = 'CANCELLED';
    if (typeof interruptStartedAtMs === 'number') {
      this.cancellationLatencyMs = Math.max(
        0,
        Math.round((performance.now() - interruptStartedAtMs) * 100) / 100
      );
    }
    this.resolveBoundaryWaiters();
  }

  public complete(): void {
    if (this.state === 'CANCELLED') return;
    this.state = 'COMPLETED';
    this.resolveBoundaryWaiters();
  }

  public getObservability(): TurnFillerObservability {
    return {
      state: this.state,
      fillerDecisionMs: this.fillerDecisionMs,
      fillerFirstAudioMs: this.fillerFirstAudioMs,
      fillerPlaybackStartMs: this.fillerPlaybackStartMs,
      fillerPlaybackCompleteMs: this.fillerPlaybackCompleteMs,
      mainResponseReadyMs: this.mainResponseReadyMs,
      cancellationLatencyMs: this.cancellationLatencyMs,
    };
  }

  private resolveBoundaryWaiters(): void {
    if (this.boundaryTimer) {
      clearTimeout(this.boundaryTimer);
      this.boundaryTimer = null;
    }
    const waiters = this.boundaryWaiters.splice(0);
    for (const w of waiters) {
      try {
        w();
      } catch {}
    }
  }
}
