import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

/**
 * Hash plain-text password using bcrypt with 12 salt rounds
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Constant-time comparison between plain-text candidate and stored bcrypt hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
