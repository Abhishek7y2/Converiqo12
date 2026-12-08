/**
 * ORBIT Enterprise — Offline API & Resilience Handler
 *
 * Implements strict offline development/demo handling adhering to:
 * 1. Read-only safe fallbacks in development/demo mode when backend is offline.
 * 2. Strict preservation of genuine HTTP 400, 401, 403, 404, 500 errors.
 * 3. Never fake success for destructive operations (POST / PUT / DELETE / PATCH).
 * 4. Never convert authentication (401) or authorization (403) failures into mock success.
 * 5. Production mode never uses mock responses by default.
 */

export type ApiConnectionStatus =
  | 'ONLINE'
  | 'OFFLINE'
  | 'AUTH_FAILED'
  | 'VALIDATION_FAILED'
  | 'SERVER_ERROR';

export class BackendUnavailableError extends Error {
  readonly isOffline = true;
  readonly status = 0;
  readonly code = 'ERR_BACKEND_OFFLINE';

  constructor(message = 'Backend service is currently offline or unreachable on localhost:8000.') {
    super(message);
    this.name = 'BackendUnavailableError';
    Object.setPrototypeOf(this, BackendUnavailableError.prototype);
  }
}

/**
 * Checks whether offline development/demo fallback is permitted.
 * In strict production without explicit fallback flag, returns false.
 */
export function isOfflineDevMode(): boolean {
  if (typeof window === 'undefined') {
    return process.env.NODE_ENV !== 'production';
  }
  const isProd = process.env.NODE_ENV === 'production';
  const enableFallback = process.env.NEXT_PUBLIC_ENABLE_FALLBACK_CONFIG === 'true';
  if (isProd && !enableFallback) {
    return false;
  }
  return true;
}

/**
 * Reliably detects pure network failures (offline server, connection refused, DNS drop)
 * vs actual HTTP responses returned by a server.
 */
export function isNetworkError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof BackendUnavailableError) return true;

  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>;

    // Axios error with response is an actual server HTTP response, NOT a network failure
    if ('response' in err && err.response) {
      return false;
    }

    if (err.code === 'ECONNREFUSED' || err.code === 'ERR_NETWORK' || err.code === 'ENOTFOUND') {
      return true;
    }

    const msg = typeof err.message === 'string' ? err.message : '';
    if (
      msg.includes('Failed to fetch') ||
      msg.includes('fetch failed') ||
      msg.includes('NetworkError') ||
      msg.includes('ECONNREFUSED') ||
      msg.includes('ERR_CONNECTION_REFUSED')
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Returns true if the HTTP method is read-only (GET, HEAD, OPTIONS).
 */
export function isReadOnlyMethod(method?: string): boolean {
  const m = (method || 'GET').toUpperCase();
  return m === 'GET' || m === 'HEAD' || m === 'OPTIONS';
}

/**
 * Categorize error status for logging and user feedback.
 */
export function getApiErrorCategory(error: unknown): ApiConnectionStatus {
  if (isNetworkError(error)) return 'OFFLINE';

  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>;
    const status = (err.status as number) || (err.response as Record<string, unknown>)?.status;
    if (status === 401 || status === 403) return 'AUTH_FAILED';
    if (status === 400 || status === 422) return 'VALIDATION_FAILED';
    if (typeof status === 'number' && status >= 500) return 'SERVER_ERROR';
  }

  return 'SERVER_ERROR';
}
