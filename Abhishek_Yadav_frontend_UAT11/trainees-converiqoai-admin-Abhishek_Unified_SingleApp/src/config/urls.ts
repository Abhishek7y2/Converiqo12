/**
 * Centralized URL configuration — single source of truth for all frontend URL bases.
 * Reads ONLY from environment variables. No hardcoded host fallbacks.
 *
 * Next.js inlines NEXT_PUBLIC_* only for static member access:
 *   process.env.NEXT_PUBLIC_API_URL  ✅
 *   process.env[name]                ❌ (empty in browser)
 *
 * Values are captured as module-level consts so webpack DefinePlugin can replace them.
 */

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL;
const NEXT_PUBLIC_WHATSAPP_API_URL = process.env.NEXT_PUBLIC_WHATSAPP_API_URL;
const NEXT_PUBLIC_TELEGRAM_API_URL = process.env.NEXT_PUBLIC_TELEGRAM_API_URL;
const NEXT_PUBLIC_INSTAGRAM_API_URL = process.env.NEXT_PUBLIC_INSTAGRAM_API_URL;
const NEXT_PUBLIC_AGENT_PORTAL_URL = process.env.NEXT_PUBLIC_AGENT_PORTAL_URL;
const NEXT_PUBLIC_MASTER_BUSINESS_PANEL_URL = process.env.NEXT_PUBLIC_MASTER_BUSINESS_PANEL_URL;
const NEXT_PUBLIC_BUSINESS_PANEL_API_URL = process.env.NEXT_PUBLIC_BUSINESS_PANEL_API_URL;
const NEXT_PUBLIC_CONVERIQO_URL = process.env.NEXT_PUBLIC_CONVERIQO_URL;
const NEXT_PUBLIC_CONVERIQO_PRIVACY_URL = process.env.NEXT_PUBLIC_CONVERIQO_PRIVACY_URL;
const NEXT_PUBLIC_PRIVACY_POLICY_URL = process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL;
const NEXT_PUBLIC_POWERED_BY_URL = process.env.NEXT_PUBLIC_POWERED_BY_URL;
const NEXT_PUBLIC_BOT_AVATAR_URL = process.env.NEXT_PUBLIC_BOT_AVATAR_URL;
const NEXT_PUBLIC_S3_BASE_URL = process.env.NEXT_PUBLIC_S3_BASE_URL;
const NEXT_PUBLIC_SURVEY_PUBLIC_URL = process.env.NEXT_PUBLIC_SURVEY_PUBLIC_URL;
const NEXT_PUBLIC_SURVEY_BASE_URL = process.env.NEXT_PUBLIC_SURVEY_BASE_URL;
const NEXT_PUBLIC_BUSINESS_API_URL = process.env.NEXT_PUBLIC_BUSINESS_API_URL;
const NEXT_PUBLIC_CONVERIQO_API_URL = process.env.NEXT_PUBLIC_CONVERIQO_API_URL;

function requirePublicEnv(value: string | undefined, name: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) {
    return '';
  }
  return trimmed.replace(/\/$/, '');
}

/** Canonical backend API base — NEXT_PUBLIC_API_URL only */
export function getBackendUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_API_URL, 'NEXT_PUBLIC_API_URL');
}

export function getWhatsAppApiUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_WHATSAPP_API_URL, 'NEXT_PUBLIC_WHATSAPP_API_URL');
}

/** @deprecated Prefer getWhatsAppApiUrl — kept for existing callers */
export function getWhatsAppBotApiUrl(): string {
  return getWhatsAppApiUrl();
}

export function getTelegramApiUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_TELEGRAM_API_URL, 'NEXT_PUBLIC_TELEGRAM_API_URL');
}

export function getInstagramApiUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_INSTAGRAM_API_URL, 'NEXT_PUBLIC_INSTAGRAM_API_URL');
}

export function getAgentPortalUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_AGENT_PORTAL_URL, 'NEXT_PUBLIC_AGENT_PORTAL_URL');
}

export function getMasterBusinessPanelUrl(): string {
  return requirePublicEnv(
    NEXT_PUBLIC_MASTER_BUSINESS_PANEL_URL,
    'NEXT_PUBLIC_MASTER_BUSINESS_PANEL_URL'
  );
}

/**
 * Business Panel credits/billing API base.
 * Prefer NEXT_PUBLIC_BUSINESS_PANEL_API_URL; fall back to master panel / main API (env-only).
 */
export function getBusinessPanelApiUrl(): string {
  const dedicated = (NEXT_PUBLIC_BUSINESS_PANEL_API_URL || '').trim().replace(/\/$/, '');
  if (dedicated) return dedicated;

  const master = (NEXT_PUBLIC_MASTER_BUSINESS_PANEL_URL || '').trim().replace(/\/$/, '');
  if (master) return master;

  return getBackendUrl();
}

export function getConveriqoUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_CONVERIQO_URL, 'NEXT_PUBLIC_CONVERIQO_URL');
}

export function getConveriqoPrivacyUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_CONVERIQO_PRIVACY_URL, 'NEXT_PUBLIC_CONVERIQO_PRIVACY_URL');
}

export function getPrivacyPolicyUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_PRIVACY_POLICY_URL, 'NEXT_PUBLIC_PRIVACY_POLICY_URL');
}

export function getPoweredByUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_POWERED_BY_URL, 'NEXT_PUBLIC_POWERED_BY_URL');
}

export function getBotAvatarUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_BOT_AVATAR_URL, 'NEXT_PUBLIC_BOT_AVATAR_URL');
}

export function getS3BaseUrl(): string {
  return requirePublicEnv(NEXT_PUBLIC_S3_BASE_URL, 'NEXT_PUBLIC_S3_BASE_URL');
}

export function getSurveyPublicUrlBase(): string {
  const value =
    (NEXT_PUBLIC_SURVEY_PUBLIC_URL || '').trim().replace(/\/$/, '') ||
    (NEXT_PUBLIC_SURVEY_BASE_URL || '').trim().replace(/\/$/, '');
  return value || (typeof window !== 'undefined' ? window.location.origin : '');
}

/** Business / help-desk API — dedicated var if set, else main backend */
export function getBusinessApiUrl(): string {
  const dedicated = (NEXT_PUBLIC_BUSINESS_API_URL || '').trim().replace(/\/$/, '');
  return dedicated || getBackendUrl();
}

/** ORBIT CRM API — dedicated var if set, else main backend */
export function getConveriqoApiUrl(): string {
  const dedicated = (NEXT_PUBLIC_CONVERIQO_API_URL || '').trim().replace(/\/$/, '');
  return dedicated || getBackendUrl();
}

export const URL_CONFIG = {
  get BACKEND_URL() {
    return getBackendUrl();
  },
  get CONVERIQO_BASE() {
    return getConveriqoUrl();
  },
  get CONVERIQO_PRIVACY_POLICY() {
    return getConveriqoPrivacyUrl();
  },
  get WHATSAPP_BOT_API() {
    return getWhatsAppApiUrl();
  },
  get BUSINESS_API() {
    return getBusinessApiUrl();
  },
  get CONVERIQO_API() {
    return getConveriqoApiUrl();
  },
  get APPOINTMENT_API() {
    return getBackendUrl();
  },
  get MASTER_BUSINESS_PANEL() {
    return getMasterBusinessPanelUrl();
  },
  get BUSINESS_PANEL_API() {
    return getBusinessPanelApiUrl();
  },
};

export default URL_CONFIG;
