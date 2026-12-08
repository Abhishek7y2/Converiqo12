import crypto from 'crypto';
import { env } from '../config/env';

export interface TokenPayload {
  userId: string;
  email: string;
  tenantId?: string;
  type: 'access' | 'refresh';
}

/**
 * Generate cryptographic SHA-256 hash of a refresh token string for secure server-side storage.
 * Only the hash is persisted in the database, preventing token leakage in case of DB compromise.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generate a random UUID v4 string
 */
export function generateUuid(): string {
  return crypto.randomUUID();
}

/**
 * Generate an opaque, high-entropy refresh token string
 */
export function generateOpaqueToken(): string {
  return crypto.randomBytes(40).toString('hex');
}

/**
 * Calculate token expiration date
 */
export function calculateExpiration(durationStr: string): Date {
  const now = Date.now();
  if (durationStr.endsWith('m')) {
    const minutes = parseInt(durationStr.slice(0, -1), 10) || 15;
    return new Date(now + minutes * 60 * 1000);
  }
  if (durationStr.endsWith('h')) {
    const hours = parseInt(durationStr.slice(0, -1), 10) || 1;
    return new Date(now + hours * 3600 * 1000);
  }
  if (durationStr.endsWith('d')) {
    const days = parseInt(durationStr.slice(0, -1), 10) || 7;
    return new Date(now + days * 86400 * 1000);
  }
  return new Date(now + 7 * 86400 * 1000);
}
