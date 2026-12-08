import { FastifyRequest, FastifyReply } from 'fastify';
import { authService } from './auth.service';
import { loginSchema, refreshSchema, logoutSchema } from './auth.schema';

function extractClientMeta(req: FastifyRequest): { ipAddress?: string; userAgent?: string } {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const rawIp = fwd || req.ip || '';
  const rawUa = String(req.headers['user-agent'] || '').trim();
  return {
    ipAddress: rawIp ? rawIp.slice(0, 45) : undefined,
    userAgent: rawUa ? rawUa.slice(0, 255) : undefined,
  };
}

export class AuthController {
  async login(req: FastifyRequest, reply: FastifyReply) {
    const validatedInput = loginSchema.parse(req.body);
    const result = await authService.login(validatedInput, extractClientMeta(req));

    // Set HTTP-only secure cookie for web browser clients
    reply.setCookie?.('access_token', result.access_token, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60, // 15 mins
    });

    return reply.status(200).send(result);
  }

  async refresh(req: FastifyRequest, reply: FastifyReply) {
    const validatedInput = refreshSchema.parse(req.body);
    const result = await authService.refresh(validatedInput.refreshToken, extractClientMeta(req));

    reply.setCookie?.('access_token', result.access_token, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 15 * 60,
    });

    return reply.status(200).send(result);
  }

  async logout(req: FastifyRequest, reply: FastifyReply) {
    const validatedInput = logoutSchema.parse(req.body || {});
    const userId = req.user?.userId;
    const rawAccessToken = req.headers.authorization?.replace(/^Bearer\s+/i, '');

    const result = await authService.logout(
      validatedInput.refreshToken,
      userId,
      validatedInput.allDevices,
      rawAccessToken
    );

    reply.setCookie?.('access_token', '', {
      path: '/',
      expires: new Date(0),
    });

    return reply.status(200).send(result);
  }

  async getMe(req: FastifyRequest, reply: FastifyReply) {
    const userId = req.user?.userId;
    if (!userId) {
      return reply.status(401).send({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'User not authenticated' },
      });
    }

    const requestedTenantId = req.headers['x-tenant-id'] as string | undefined;
    const result = await authService.getCurrentUser(userId, requestedTenantId);

    return reply.status(200).send(result);
  }
}

export const authController = new AuthController();
