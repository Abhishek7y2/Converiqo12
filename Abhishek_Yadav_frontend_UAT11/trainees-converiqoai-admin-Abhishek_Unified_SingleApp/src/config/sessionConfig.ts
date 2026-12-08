/**
 * Admin session / idle policy — keep in sync with backend session_config.py
 * (SESSION_INACTIVITY_SECONDS, SESSION_WARNING_SECONDS, ACCESS_TOKEN_SECONDS).
 */

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Sliding inactivity logout (minutes). Default 1440 = 24 hours. */
export const SESSION_INACTIVITY_MINUTES = parsePositiveInt(
  process.env.NEXT_PUBLIC_SESSION_INACTIVITY_MINUTES,
  1440
);

/** Warning modal window before idle logout (minutes). Default 15. Must be < inactivity. */
const _rawWarning = parsePositiveInt(
  process.env.NEXT_PUBLIC_SESSION_WARNING_MINUTES,
  15
);
export const SESSION_WARNING_MINUTES =
  _rawWarning >= SESSION_INACTIVITY_MINUTES
    ? Math.max(1, Math.min(15, Math.floor(SESSION_INACTIVITY_MINUTES / 4) || 1))
    : _rawWarning;

/** Access token / middleware cookie TTL (seconds). Default 3600 = 1 hour. */
export const ACCESS_TOKEN_SECONDS = parsePositiveInt(
  process.env.NEXT_PUBLIC_ACCESS_TOKEN_SECONDS,
  3600
);

/** Refresh / identity cookie TTL (seconds). Default 604800 = 7 days. */
export const REFRESH_TOKEN_SECONDS = parsePositiveInt(
  process.env.NEXT_PUBLIC_REFRESH_TOKEN_SECONDS,
  604800
);

export const SESSION_INACTIVITY_MS = SESSION_INACTIVITY_MINUTES * 60 * 1000;

/** Header sent only on real UI activity so the server can advance last_active. */
export const USER_ACTIVITY_HEADER = 'X-User-Activity';

export function formatInactivityDurationLabel(minutes: number = SESSION_INACTIVITY_MINUTES): string {
  if (minutes >= 1440 && minutes % 1440 === 0) {
    const days = minutes / 1440;
    return days === 1 ? '24 hours' : `${days} days`;
  }
  if (minutes >= 60 && minutes % 60 === 0) {
    const hours = minutes / 60;
    return hours === 1 ? '1 hour' : `${hours} hours`;
  }
  return `${minutes} minutes`;
}
