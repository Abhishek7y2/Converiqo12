import { BreakerState } from './provider.types';

export interface CircuitBreakerConfig {
  failureThreshold: number;
  windowMs: number;
  cooldownMs: number;
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 3,
  windowMs: 30_000,
  cooldownMs: 15_000,
};

/**
 * Lightweight sliding-window circuit breaker with half-open single-probe recovery.
 */
export class CircuitBreaker {
  private readonly cfg: CircuitBreakerConfig;
  private state: BreakerState = 'CLOSED';
  private failureTimestamps: number[] = [];
  private openedAt = 0;
  private overrideCooldownMs: number | null = null;
  private halfOpenProbeInFlight = false;
  public lastError?: string;
  public lastFailureAt?: number;

  constructor(cfg?: Partial<CircuitBreakerConfig>) {
    this.cfg = { ...DEFAULT_CONFIG, ...cfg };
  }

  public getState(now = Date.now()): BreakerState {
    const activeCooldown = this.overrideCooldownMs ?? this.cfg.cooldownMs;
    if (this.state === 'OPEN' && now - this.openedAt >= activeCooldown) {
      this.state = 'HALF_OPEN';
      this.halfOpenProbeInFlight = false;
    }
    return this.state;
  }

  public getFailuresInWindow(now = Date.now()): number {
    this.prune(now);
    return this.failureTimestamps.length;
  }

  public canExecute(now = Date.now()): boolean {
    const current = this.getState(now);
    if (current === 'CLOSED') return true;
    if (current === 'OPEN') return false;
    if (!this.halfOpenProbeInFlight) {
      this.halfOpenProbeInFlight = true;
      return true;
    }
    return false;
  }

  public recordSuccess(): void {
    this.state = 'CLOSED';
    this.failureTimestamps = [];
    this.openedAt = 0;
    this.overrideCooldownMs = null;
    this.halfOpenProbeInFlight = false;
    this.lastError = undefined;
  }

  /**
   * Immediately trips the breaker for quota/billing/sunsetted-model failures
   * so hopeless API calls are skipped during the cooldown window.
   */
  public recordQuotaOrBillingFailure(
    errorMsg?: string,
    cooldownMs = 5 * 60_000,
    now = Date.now()
  ): void {
    this.lastError = errorMsg;
    this.lastFailureAt = now;
    this.state = 'OPEN';
    this.openedAt = now;
    this.overrideCooldownMs = cooldownMs;
    this.halfOpenProbeInFlight = false;
  }

  public recordFailure(errorMsg?: string, now = Date.now()): void {
    this.lastError = errorMsg;
    this.lastFailureAt = now;
    if (errorMsg && /(?:402|insufficient_quota|no credits available|model sunsetted)/i.test(errorMsg)) {
      this.recordQuotaOrBillingFailure(errorMsg, 5 * 60_000, now);
      return;
    }
    if (this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.openedAt = now;
      this.overrideCooldownMs = null;
      this.halfOpenProbeInFlight = false;
      return;
    }
    this.prune(now);
    this.failureTimestamps.push(now);
    if (this.failureTimestamps.length >= this.cfg.failureThreshold) {
      this.state = 'OPEN';
      this.openedAt = now;
      this.overrideCooldownMs = null;
    }
  }

  private prune(now: number): void {
    const cutoff = now - this.cfg.windowMs;
    while (this.failureTimestamps.length > 0 && this.failureTimestamps[0] < cutoff) {
      this.failureTimestamps.shift();
    }
  }
}
