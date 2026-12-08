import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from '../utils/errors';
import { jwtRevocationService } from '../modules/auth/jwt-revocation.service';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  tenantId?: string;
  roles?: string[];
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser;
  }
}

/**
 * Validates Bearer Access Token on protected endpoints.
 * Injects verified user context into FastifyRequest.
 */
export async function authenticate(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header. Bearer token required.');
  }

  const token = authHeader.split(' ')[1];

  let decoded: jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError('Access token expired. Please refresh your session.');
    }
    throw new UnauthorizedError('Invalid or untrusted access token');
  }

  if (!decoded || !decoded.userId || decoded.type !== 'access') {
    throw new UnauthorizedError('Invalid access token payload');
  }

  await jwtRevocationService.assertNotRevoked(token, {
    jti: typeof decoded.jti === 'string' ? decoded.jti : undefined,
    userId: decoded.userId as string,
    iat: decoded.iat,
    issuedAtMs: typeof decoded.issuedAtMs === 'number' ? decoded.issuedAtMs : undefined,
  });

  req.user = {
    userId: decoded.userId as string,
    email: decoded.email as string,
    tenantId: decoded.tenantId as string | undefined,
    roles: (decoded.roles as string[]) || [],
  };
}
