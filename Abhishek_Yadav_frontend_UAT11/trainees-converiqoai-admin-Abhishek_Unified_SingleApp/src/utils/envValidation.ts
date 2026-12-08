// Environment variable validation utility
// Uses static process.env.NEXT_PUBLIC_* access so Next.js can inline values in the browser.
import { getBackendUrl } from '@/config/urls';

export interface EnvConfig {
  NEXT_PUBLIC_API_URL: string;
  NEXT_PUBLIC_DUPLICATE_POLICY: 'deny' | 'replace' | 'version';
  NEXT_PUBLIC_UNAUTHORIZED_REDIRECT: string;
  NEXT_PUBLIC_DEFAULT_REDIRECT: string;
  NEXT_PUBLIC_ENABLE_FALLBACK_CONFIG: boolean;
  NEXT_PUBLIC_ENABLE_CSRF_PROTECTION: boolean;
  NEXT_PUBLIC_ENABLE_ROUTE_CACHING: boolean;
  NEXT_PUBLIC_NAVIGATION_CACHE_TTL: number;
  NEXT_PUBLIC_ROUTE_CACHE_TTL: number;
  NEXT_PUBLIC_ENABLE_DEBUG_LOGGING: boolean;
  NEXT_PUBLIC_LOG_LEVEL: 'debug' | 'info' | 'warn' | 'error';
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: string;
}

const DEFAULT_VALUES: Partial<EnvConfig> = {
  NEXT_PUBLIC_DUPLICATE_POLICY: 'replace',
  NEXT_PUBLIC_UNAUTHORIZED_REDIRECT: '/signin',
  NEXT_PUBLIC_DEFAULT_REDIRECT: '/',
  NEXT_PUBLIC_ENABLE_FALLBACK_CONFIG: true,
  NEXT_PUBLIC_ENABLE_CSRF_PROTECTION: true,
  NEXT_PUBLIC_ENABLE_ROUTE_CACHING: true,
  NEXT_PUBLIC_NAVIGATION_CACHE_TTL: 300000,
  NEXT_PUBLIC_ROUTE_CACHE_TTL: 60000,
  NEXT_PUBLIC_ENABLE_DEBUG_LOGGING: false,
  NEXT_PUBLIC_LOG_LEVEL: 'warn',
  NODE_ENV: 'development',
  PORT: '2101',
};

/** Static map so webpack/Next can inline each NEXT_PUBLIC_* key */
function collectMissingRequiredUrlVars(): string[] {
  const checks: Array<[string, string | undefined]> = [
    ['NEXT_PUBLIC_API_URL', process.env.NEXT_PUBLIC_API_URL],
    ['NEXT_PUBLIC_WHATSAPP_API_URL', process.env.NEXT_PUBLIC_WHATSAPP_API_URL],
    ['NEXT_PUBLIC_TELEGRAM_API_URL', process.env.NEXT_PUBLIC_TELEGRAM_API_URL],
    ['NEXT_PUBLIC_INSTAGRAM_API_URL', process.env.NEXT_PUBLIC_INSTAGRAM_API_URL],
    ['NEXT_PUBLIC_AGENT_PORTAL_URL', process.env.NEXT_PUBLIC_AGENT_PORTAL_URL],
    ['NEXT_PUBLIC_CONVERIQO_URL', process.env.NEXT_PUBLIC_CONVERIQO_URL],
    ['NEXT_PUBLIC_PRIVACY_POLICY_URL', process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL],
    ['NEXT_PUBLIC_POWERED_BY_URL', process.env.NEXT_PUBLIC_POWERED_BY_URL],
  ];
  return checks.filter(([, value]) => !value?.trim()).map(([name]) => name);
}

export function validateEnvironment(): EnvConfig {
  const missingVars = collectMissingRequiredUrlVars();

  if (missingVars.length > 0) {
    console.error('Missing required environment variables:', missingVars);
    throw new Error(
      `Missing required environment variables: ${missingVars.join(', ')}. Set them in .env.local and restart Next.js.`
    );
  }

  return {
    NEXT_PUBLIC_API_URL: getBackendUrl(),
    NEXT_PUBLIC_DUPLICATE_POLICY:
      (process.env.NEXT_PUBLIC_DUPLICATE_POLICY as 'deny' | 'replace' | 'version') ||
      DEFAULT_VALUES.NEXT_PUBLIC_DUPLICATE_POLICY!,
    NEXT_PUBLIC_UNAUTHORIZED_REDIRECT:
      process.env.NEXT_PUBLIC_UNAUTHORIZED_REDIRECT ||
      DEFAULT_VALUES.NEXT_PUBLIC_UNAUTHORIZED_REDIRECT!,
    NEXT_PUBLIC_DEFAULT_REDIRECT:
      process.env.NEXT_PUBLIC_DEFAULT_REDIRECT || DEFAULT_VALUES.NEXT_PUBLIC_DEFAULT_REDIRECT!,
    NEXT_PUBLIC_ENABLE_FALLBACK_CONFIG: process.env.NEXT_PUBLIC_ENABLE_FALLBACK_CONFIG === 'true',
    NEXT_PUBLIC_ENABLE_CSRF_PROTECTION: process.env.NEXT_PUBLIC_ENABLE_CSRF_PROTECTION !== 'false',
    NEXT_PUBLIC_ENABLE_ROUTE_CACHING: process.env.NEXT_PUBLIC_ENABLE_ROUTE_CACHING !== 'false',
    NEXT_PUBLIC_NAVIGATION_CACHE_TTL: parseInt(
      process.env.NEXT_PUBLIC_NAVIGATION_CACHE_TTL ||
        DEFAULT_VALUES.NEXT_PUBLIC_NAVIGATION_CACHE_TTL!.toString()
    ),
    NEXT_PUBLIC_ROUTE_CACHE_TTL: parseInt(
      process.env.NEXT_PUBLIC_ROUTE_CACHE_TTL ||
        DEFAULT_VALUES.NEXT_PUBLIC_ROUTE_CACHE_TTL!.toString()
    ),
    NEXT_PUBLIC_ENABLE_DEBUG_LOGGING: process.env.NEXT_PUBLIC_ENABLE_DEBUG_LOGGING === 'true',
    NEXT_PUBLIC_LOG_LEVEL:
      (process.env.NEXT_PUBLIC_LOG_LEVEL as 'debug' | 'info' | 'warn' | 'error') ||
      DEFAULT_VALUES.NEXT_PUBLIC_LOG_LEVEL!,
    NODE_ENV:
      (process.env.NODE_ENV as 'development' | 'production' | 'test') || DEFAULT_VALUES.NODE_ENV!,
    PORT: process.env.PORT || DEFAULT_VALUES.PORT!,
  };
}

export const envConfig = validateEnvironment();

export const isDevelopment = envConfig.NODE_ENV === 'development';
export const isProduction = envConfig.NODE_ENV === 'production';
