/**
 * Maps raw auth/API errors to enterprise-grade, user-facing copy.
 * Expected validation outcomes (wrong OTP, unknown email, rate limit) are
 * returned quietly for the UI. Only unexpected / infra failures are logged.
 */

const NETWORK_PATTERNS = [
  /cannot reach api/i,
  /failed to fetch/i,
  /network request failed/i,
  /networkerror/i,
  /err_connection/i,
  /err_failed/i,
  /load failed/i,
  /unable to connect/i,
  /next_public_api_url/i,
  /\.env\.local/i,
  /backend is running/i,
];

const TIMEOUT_PATTERNS = [/timeout/i, /aborted/i, /took longer than/i];

const NOT_FOUND_PATTERNS = [
  /no account found/i,
  /user not found/i,
  /email not found/i,
  /not registered/i,
  /does not exist/i,
  /couldn't find an account/i,
];

const INVALID_OTP_PATTERNS = [
  /invalid otp/i,
  /incorrect otp/i,
  /wrong otp/i,
  /otp.*(invalid|incorrect|expired|mismatch)/i,
  /verification code.*(invalid|incorrect|expired)/i,
  /expired otp/i,
  /otp expired/i,
];

const RATE_LIMIT_PATTERNS = [
  /too many/i,
  /rate limit/i,
  /try again later/i,
  /429/,
];

const SERVER_PATTERNS = [
  /internal server/i,
  /service unavailable/i,
  /bad gateway/i,
  /502|503|504/,
  /server error/i,
];

/** Safe messages shown in the UI — never include URLs, env vars, or stack details. */
export const AUTH_USER_MESSAGES = {
  network:
    "We're unable to connect right now. Please check your internet connection and try again. If the problem continues, contact your administrator.",
  timeout:
    "The request took too long to complete. Please try again in a moment.",
  notFound:
    "We couldn't find an account with this email. Please verify the address or contact your administrator for access.",
  invalidOtp:
    "The verification code is incorrect or has expired. Please try again or request a new code.",
  rateLimit:
    "Too many attempts. Please wait a few minutes before trying again.",
  server:
    "We're experiencing a temporary issue. Please try again shortly.",
  sendOtpFailed:
    "We couldn't send a verification code to this email. Please try again.",
  resendOtpFailed:
    "We couldn't resend the verification code. Please try again.",
  verifyFailed:
    "We couldn't verify your code. Please try again.",
  generic:
    "Something went wrong while signing you in. Please try again.",
} as const;

function matchesAny(message: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(message));
}

type AuthErrorKind =
  | "expected"
  | "network"
  | "timeout"
  | "server"
  | "unexpected";

function classifyAuthError(raw: string): {
  message: string;
  kind: AuthErrorKind;
} {
  if (!raw.trim()) {
    return { message: AUTH_USER_MESSAGES.generic, kind: "unexpected" };
  }

  if (matchesAny(raw, INVALID_OTP_PATTERNS)) {
    return { message: AUTH_USER_MESSAGES.invalidOtp, kind: "expected" };
  }
  if (matchesAny(raw, NOT_FOUND_PATTERNS)) {
    return { message: AUTH_USER_MESSAGES.notFound, kind: "expected" };
  }
  if (matchesAny(raw, RATE_LIMIT_PATTERNS)) {
    return { message: AUTH_USER_MESSAGES.rateLimit, kind: "expected" };
  }
  if (matchesAny(raw, NETWORK_PATTERNS)) {
    return { message: AUTH_USER_MESSAGES.network, kind: "network" };
  }
  if (matchesAny(raw, TIMEOUT_PATTERNS)) {
    return { message: AUTH_USER_MESSAGES.timeout, kind: "timeout" };
  }
  if (matchesAny(raw, SERVER_PATTERNS)) {
    return { message: AUTH_USER_MESSAGES.server, kind: "server" };
  }

  // Strip accidental infra leakage from any remaining backend/detail text
  if (
    /localhost|127\.0\.0\.1|NEXT_PUBLIC_|\.env|http:\/\/|https:\/\/|status\s*\d{3}/i.test(
      raw
    )
  ) {
    return { message: AUTH_USER_MESSAGES.generic, kind: "unexpected" };
  }

  // Short, clean backend/validation messages are safe to show in the UI
  if (raw.length <= 160 && !/[{\\[\]}]/.test(raw)) {
    return { message: raw.trim(), kind: "expected" };
  }

  return { message: AUTH_USER_MESSAGES.generic, kind: "unexpected" };
}

/**
 * Returns a professional user-facing auth message.
 * Does not log expected validation failures (e.g. wrong OTP) as errors.
 */
export function getUserFriendlyAuthError(
  error: unknown,
  fallback: string = AUTH_USER_MESSAGES.generic
): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";

  const classified = classifyAuthError(raw);
  const message = classified.message || fallback;

  // Expected auth outcomes belong in the UI only — never console.error
  if (classified.kind === "expected") {
    return message;
  }

  // Infra / unexpected issues: log once for support without spamming the UI
  if (process.env.NODE_ENV !== "production") {
    console.warn(`[Auth:${classified.kind}]`, raw || error);
  }

  return message || fallback;
}
