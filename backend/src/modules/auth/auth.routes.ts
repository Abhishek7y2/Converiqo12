import { FastifyInstance } from 'fastify';
import { authController } from './auth.controller';
import { authenticate } from '../../middleware/authMiddleware';

export async function authRoutes(app: FastifyInstance) {
  // Public Auth Endpoints (strictly rate-limited)
  app.post(
    '/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    authController.login.bind(authController)
  );
  app.post(
    '/refresh',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    authController.refresh.bind(authController)
  );

  // Protected Auth Endpoints
  app.post('/logout', { preHandler: [authenticate] }, authController.logout.bind(authController));
  app.get('/me', { preHandler: [authenticate] }, authController.getMe.bind(authController));
}
