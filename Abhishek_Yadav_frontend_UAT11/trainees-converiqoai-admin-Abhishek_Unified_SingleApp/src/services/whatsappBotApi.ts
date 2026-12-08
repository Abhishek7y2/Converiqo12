/**
 * Client for WhatsApp routes embedded on the main backend (`NEXT_PUBLIC_WHATSAPP_API_URL`).
 * Local/dev value should be `{NEXT_PUBLIC_API_URL}/wa` (e.g. https://py-stgadmin.converiqo.tech/wa).
 *
 * Connection/credentials endpoints should use skipAuth — optional auth on the bot.
 * Templates / sessions send the admin Bearer (JWT_SECRET must match backend JWT_SECRET_KEY).
 */
import { getWhatsAppApiUrl } from '@/config/urls';
import AuthService from '@/services/AuthService';
import { isOfflineDevMode, isReadOnlyMethod } from '@/services/api/offlineHandler';

export class WhatsAppBotApiError extends Error {
  status: number;
  body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = 'WhatsAppBotApiError';
    this.status = status;
    this.body = body;
  }
}

export function getWhatsAppBotBaseUrl(): string {
  return (getWhatsAppApiUrl() || '').replace(/\/+$/, '');
}

export function getWhatsAppWebhookUrl(): string {
  return `${getWhatsAppBotBaseUrl()}/webhook/webhook`;
}

function isLikelyRemoteHost(base: string): boolean {
  try {
    const host = new URL(base).hostname;
    return host !== 'localhost' && host !== '127.0.0.1';
  } catch {
    return false;
  }
}

/** True when the browser is on localhost but WhatsApp API points at a remote host. */
export function isWhatsAppUrlMisconfiguredForLocalDev(): boolean {
  if (typeof window === 'undefined') return false;
  const pageHost = window.location.hostname;
  if (pageHost !== 'localhost' && pageHost !== '127.0.0.1') return false;
  return isLikelyRemoteHost(getWhatsAppBotBaseUrl());
}

function authHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  const token = AuthService.getInstance().getToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

async function parseErrorMessage(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  const base = getWhatsAppBotBaseUrl();

  if (res.status === 401) {
    if (isLikelyRemoteHost(base) || isWhatsAppUrlMisconfiguredForLocalDev()) {
      return (
        `WhatsApp API is still pointing at ${base || '(unset)'}, which rejected this session. ` +
        `For local ORBIT set NEXT_PUBLIC_WHATSAPP_API_URL=https://py-stgadmin.converiqo.tech/wa in .env.local ` +
        `(and .env.stage if used), then fully restart Next.js (npm run dev).`
      );
    }
    return (
      'WhatsApp rejected the admin session token. ' +
      'Confirm JWT_SECRET matches JWT_SECRET_KEY in backend/.env, then re-login.'
    );
  }

  if (!text) {
    return `WhatsApp API returned HTTP ${res.status}`;
  }
  try {
    const json = JSON.parse(text) as { detail?: unknown; message?: string };
    if (typeof json.detail === 'string') return json.detail;
    if (Array.isArray(json.detail)) {
      return json.detail
        .map((d) =>
          typeof d === 'object' && d && 'msg' in d
            ? String((d as { msg: string }).msg)
            : JSON.stringify(d),
        )
        .join('; ');
    }
    if (json.message) return json.message;
  } catch {
    /* plain text */
  }
  return text.slice(0, 400);
}

export type WhatsAppApiFetchOptions = RequestInit & {
  /** When true, skip Authorization header (credentials / connection test). */
  skipAuth?: boolean;
};

/**
 * fetch against the WhatsApp bot base URL.
 * `path` should start with `/` (e.g. `/credentials?tenant_id=...`).
 */
export async function whatsappApiFetch(
  path: string,
  options: WhatsAppApiFetchOptions = {},
): Promise<Response> {
  const base = getWhatsAppBotBaseUrl();
  if (!base) {
    throw new WhatsAppBotApiError('NEXT_PUBLIC_WHATSAPP_API_URL is not configured', 0, '');
  }
  const { skipAuth, headers: initHeaders, ...rest } = options;
  const headers = skipAuth ? new Headers(initHeaders) : authHeaders(initHeaders);
  if (skipAuth) {
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  }
  if (rest.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const url = path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`;

  try {
    return await fetch(url, { ...rest, headers, cache: rest.cache ?? 'no-store' });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new WhatsAppBotApiError(
      `Cannot reach WhatsApp at ${base}. Confirm the main backend is running ` +
      `(uvicorn main:app) and NEXT_PUBLIC_WHATSAPP_API_URL ends with /wa. (${reason})`,
      0,
      reason,
    );
  }
}

/** Same as whatsappApiFetch but throws WhatsAppBotApiError on non-OK responses and returns parsed JSON. */
export async function whatsappApiJson<T = unknown>(
  path: string,
  options: WhatsAppApiFetchOptions = {},
): Promise<T> {
  try {
    const res = await whatsappApiFetch(path, options);
    if (!res.ok) {
      const message = await parseErrorMessage(res);
      throw new WhatsAppBotApiError(message, res.status, message);
    }
    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  } catch (err) {
    // If backend is offline in development mode for read-only GET requests, return safe state
    if (
      err instanceof WhatsAppBotApiError &&
      err.status === 0 &&
      isOfflineDevMode() &&
      isReadOnlyMethod(options.method)
    ) {
      if (path.includes('credentials')) {
        return { isOffline: true, configured: false, tenant_id: 'default' } as unknown as T;
      }
      if (path.includes('templates')) {
        return [] as unknown as T;
      }
    }
    // Genuine server errors and destructive mutations are never masked
    throw err;
  }
}
