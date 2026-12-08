import crypto from 'crypto';
import fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { env } from './config/env';
import { isRedisHealthy } from './config/redis';
import { inboxGateway } from './modules/inbox/inbox.gateway';
import { crmEventBus } from './modules/crm/events/crm-event-bus';
import { crmOutboxWorker } from './modules/crm/events/crm-outbox.worker';
import { twilioStreamGateway } from './modules/voice/twilio-stream.gateway';
import { voiceProviderRouter } from './modules/voice/providers/adapters';
import { errorHandler } from './middleware/errorHandler';
import { authRoutes } from './modules/auth/auth.routes';
import { authController } from './modules/auth/auth.controller';
import { tenantTestRoutes } from './modules/tenant-test/tenant.routes';
import { leadRoutes } from './modules/crm/leads/lead.routes';
import { analyticsRoutes } from './modules/crm/analytics/analytics.routes';
import { organizationRoutes } from './modules/crm/organizations/organization.routes';
import { contactRoutes } from './modules/crm/contacts/contact.routes';
import { pipelineRoutes } from './modules/crm/pipelines/pipeline.routes';
import { dealRoutes } from './modules/crm/pipelines/deal.routes';
import { journeyRoutes } from './modules/crm/journey/journey.routes';
import { customerJourneyRoutes } from './modules/journey/customer-journey.routes';
import { taskRoutes } from './modules/crm/operations/task.routes';
import { followUpRoutes } from './modules/crm/operations/followup.routes';
import { appointmentRoutes } from './modules/crm/operations/appointment.routes';
import { fieldVisitRoutes } from './modules/crm/operations/fieldVisit.routes';
import { reminderRoutes } from './modules/crm/operations/reminder.routes';
import { productRoutes } from './modules/finance/product.routes';
import { inventoryRoutes } from './modules/finance/inventory.routes';
import { quotationRoutes } from './modules/finance/quotation.routes';
import { invoiceRoutes } from './modules/finance/invoice.routes';
import { orderRoutes } from './modules/finance/order.routes';
import { paymentRoutes } from './modules/finance/payment.routes';
import { walletRoutes } from './modules/finance/wallet.routes';
import { knowledgeRoutes } from './modules/knowledge/knowledge.routes';
import { faqRoutes } from './modules/faq/faq.routes';
import { whatsappRoutes } from './modules/whatsapp/whatsapp.routes';
import { voiceAgentRoutes } from './modules/voice/agent.routes';
import { voiceFollowupRoutes } from './modules/voice-followup';
import { secureVaultRoutes } from './modules/vault/vault.routes';
import { automationRoutes } from './modules/automation/automation.routes';
import { inboxRoutes } from './modules/inbox/inbox.routes';
import { systemRoutes } from './modules/system/system.routes';
import { adminRoutes } from './modules/system/admin.routes';
import multipart from '@fastify/multipart';
import { authenticate } from './middleware/authMiddleware';

import { metricsService } from './modules/observability/metrics.service';
import { prisma } from './config/database';

export function buildApp(): FastifyInstance {
  const app = fastify({
    trustProxy: ['127.0.0.1', '::1', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'],
    bodyLimit: env.MAX_UPLOAD_SIZE_BYTES,
    logger: {
      level: env.LOG_LEVEL,
      redact: ['req.headers.authorization', 'req.body.password', 'req.body.refreshToken'],
    },
    disableRequestLogging: env.NODE_ENV === 'test',
  });

  // 1. CORS Configuration
  const configuredOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const allowedOrigins = Array.from(
    new Set([
      ...configuredOrigins,
      'https://adminabhishek.converiqo.tech',
      'https://py-adminabhishek.converiqo.tech',
      'http://localhost:3000',
    ])
  );

  app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID', 'Accept', 'X-Requested-With'],
  });

  // 2. Cookie Support
  app.register(cookie);

  // 2.1 Multipart Upload Support
  app.register(multipart, {
    limits: {
      fileSize: env.MAX_UPLOAD_SIZE_BYTES,
    },
  });

  // 2.1b Global Rate Limiting (disabled in automated test mode to preserve burst test suites)
  if (env.NODE_ENV !== 'test') {
    app.register(rateLimit, {
      global: true,
      max: 120,
      timeWindow: '1 minute',
      keyGenerator: (req) => (req as any).tenant?.id || req.ip,
    });
  }

  // 2.2 Centralized Error Handler
  app.setErrorHandler(errorHandler);

  // 2.3 Raw Body Preservation for Webhook Signature Verification
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body: Buffer, done) => {
    (req as any).rawBody = body;
    if (!body || body.length === 0) {
      done(null, {});
      return;
    }
    try {
      const json = JSON.parse(body.toString('utf-8'));
      done(null, json);
    } catch (err: any) {
      done(err, undefined);
    }
  });

  // 2.4 Form URL-Encoded Parser for Twilio Telephony Webhooks
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (req, body: string, done) => {
    try {
      const parsed = Object.fromEntries(new URLSearchParams(body));
      done(null, parsed);
    } catch (err: any) {
      done(err, undefined);
    }
  });

  // 3. Health & Readiness Probes (Liveness & Deep Dependency Checks)
  const healthHandler = async () => ({
    status: 'ok',
    service: 'converiqo-backend',
    version: '1.0.0',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });

  const readyHandler = async (req: any, reply: any) => {
    let dbHealthy = false;
    let dbLatencyMs = 0;
    const startDb = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbHealthy = true;
      dbLatencyMs = Date.now() - startDb;
    } catch {
      dbHealthy = false;
    }

    const authHeader = String(req.headers?.authorization || '');
    const expectedToken = env.METRICS_AUTH_TOKEN;
    let isAuthorized = false;
    if (expectedToken && authHeader.startsWith('Bearer ')) {
      const provided = authHeader.slice('Bearer '.length);
      const a = Buffer.from(provided, 'utf8');
      const b = Buffer.from(expectedToken, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        isAuthorized = true;
      }
    }

    const redisHealthy = await isRedisHealthy();
    const draining = twilioStreamGateway.isDraining();
    const checks: Record<string, unknown> = {
      database: dbHealthy ? 'UP' : 'DOWN',
      redis: redisHealthy ? 'UP' : 'DOWN',
      draining,
    };

    if (isAuthorized) {
      checks.databaseLatencyMs = dbLatencyMs;
      checks.activeVoiceSessions = twilioStreamGateway.getActiveSessionCount();
      checks.voiceProviders = voiceProviderRouter.getHealthSnapshot();
      checks.crmRealtime = {
        ws: inboxGateway.getConnectionStats(),
        eventBus: crmEventBus.getMetrics(),
        outbox: await crmOutboxWorker.getHealth(),
      };
      checks.processUptimeSeconds = Math.floor(process.uptime());
    }

    if (!dbHealthy || !redisHealthy || draining) {
      return reply.status(503).send({
        status: draining ? 'draining' : 'unhealthy',
        service: 'converiqo-backend',
        checks,
        timestamp: new Date().toISOString(),
      });
    }

    return reply.status(200).send({
      status: 'ready',
      service: 'converiqo-backend',
      checks,
      timestamp: new Date().toISOString(),
    });
  };

  app.get('/', healthHandler);
  app.get('/api/v1', healthHandler);
  app.get('/health', healthHandler);
  app.get('/health/live', healthHandler);
  app.get('/api/v1/health', healthHandler);
  app.get('/api/v1/health/live', healthHandler);
  app.get('/ready', readyHandler);
  app.get('/health/ready', readyHandler);
  app.get('/api/v1/ready', readyHandler);
  app.get('/api/v1/health/ready', readyHandler);

  // 3.1 Observability & Telemetry Metrics Endpoints (internal-only when METRICS_INTERNAL_ONLY=true)
  const metricsHandler = async (req: any, reply: any) => {
    if (env.METRICS_INTERNAL_ONLY) {
      const authHeader = String(req.headers.authorization || '');
      const expectedToken = env.METRICS_AUTH_TOKEN;
      let tokenOk = false;
      if (expectedToken && authHeader.startsWith('Bearer ')) {
        const provided = authHeader.slice('Bearer '.length);
        const a = Buffer.from(provided, 'utf8');
        const b = Buffer.from(expectedToken, 'utf8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          tokenOk = true;
        }
      }
      const ip = String(req.ip || '');
      const isLoopback = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
      // When METRICS_AUTH_TOKEN is configured, require Bearer token regardless of IP.
      // When unset, allow loopback only so internal scraping works locally without exposing VPC/proxy traffic.
      const allowed = expectedToken ? tokenOk : isLoopback;
      if (!allowed) {
        return reply.status(expectedToken ? 401 : 403).send({
          success: false,
          error: { code: expectedToken ? 'UNAUTHORIZED' : 'FORBIDDEN', message: 'Metrics endpoint is internal-only' },
        });
      }
    }
    const accept = req.headers.accept || '';
    if (accept.includes('application/json')) {
      return reply.status(200).send({
        status: 'success',
        data: metricsService.getSummary(),
      });
    }
    reply.header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
    return reply.status(200).send(await metricsService.getPrometheusTextAsync());
  };

  app.get('/metrics', metricsHandler);
  app.get('/api/v1/metrics', metricsHandler);

  // Track latency & HTTP status code telemetry
  app.addHook('onResponse', async (req, reply) => {
    metricsService.recordRequest(reply.statusCode, reply.elapsedTime);
  });

  // 4. Register Module Routes
  app.register(systemRoutes, { prefix: '/api/v1' });
  app.register(adminRoutes, { prefix: '/api/v1/admin' });
  app.register(systemRoutes, { prefix: '' });
  app.register(authRoutes, { prefix: '/api/v1/auth' });
  app.register(leadRoutes, { prefix: '/api/v1/leads' });
  app.register(analyticsRoutes, { prefix: '/api/v1/analytics' });
  app.register(organizationRoutes, { prefix: '/api/v1/organizations' });
  app.register(contactRoutes, { prefix: '/api/v1/contacts' });
  app.register(pipelineRoutes, { prefix: '/api/v1/pipelines' });
  app.register(pipelineRoutes, { prefix: '/api/v1/pipeline' });
  app.register(dealRoutes, { prefix: '/api/v1/deals' });
  app.register(dealRoutes, { prefix: '/api/v1/pipeline/deals' });
  app.register(journeyRoutes, { prefix: '/api/v1/journey' });
  app.register(customerJourneyRoutes, { prefix: '/api/v1/journey' });

  // Sprint 5: CRM Operations Routes
  app.register(taskRoutes, { prefix: '/api/v1/tasks' });
  app.register(followUpRoutes, { prefix: '/api/v1/followups' });
  app.register(followUpRoutes, { prefix: '/api/v1/followup' });
  app.register(appointmentRoutes, { prefix: '/api/v1/appointments' });
  app.register(appointmentRoutes, { prefix: '/api/v1/appointment' });
  app.register(fieldVisitRoutes, { prefix: '/api/v1/field-visits' });
  app.register(reminderRoutes, { prefix: '/api/v1/reminders' });

  // Sprint 6: Commercial Finance Routes
  app.register(productRoutes, { prefix: '/api/v1/products' });
  app.register(inventoryRoutes, { prefix: '/api/v1/inventory' });
  app.register(quotationRoutes, { prefix: '/api/v1/quotations' });
  app.register(quotationRoutes, { prefix: '/api/v1/quotation' });
  app.register(invoiceRoutes, { prefix: '/api/v1/invoices' });
  app.register(invoiceRoutes, { prefix: '/api/v1/invoice' });
  app.register(orderRoutes, { prefix: '/api/v1/orders' });
  app.register(paymentRoutes, { prefix: '/api/v1/payments' });
  app.register(walletRoutes, { prefix: '/api/v1/billing' });

  // Sprint 7: Knowledge Base Ingestion Routes
  app.register(knowledgeRoutes, { prefix: '/api/v1/knowledge/documents' });
  app.register(knowledgeRoutes, { prefix: '/api/v1/knowledge' });
  app.register(faqRoutes, { prefix: '/api/v1/faqs' });

  // Sprint 10: WhatsApp Business Cloud API & Shared Inbox Routes
  app.register(whatsappRoutes, { prefix: '/api/v1/whatsapp' });
  app.register(whatsappRoutes, { prefix: '/whatsapp' });

  // Sprint 12: Voice Agent Studio & Custom Tool Registry Routes
  app.register(voiceAgentRoutes, { prefix: '/api/v1/voice' });
  app.register(voiceAgentRoutes, { prefix: '/voice' });
  app.register(voiceFollowupRoutes, { prefix: '/api/v1/voice-followup' });
  app.register(secureVaultRoutes, { prefix: '/api/v1/vault' });
  app.register(secureVaultRoutes, { prefix: '/vault' });

  // Sprint 14: Centralized Automation Engine (Milestone 14.1)
  app.register(automationRoutes, { prefix: '/api/v1/automations' });

  // Sprint 14: Tenant-Scoped Unified Inbox (Milestone 14.3)
  app.register(inboxRoutes, { prefix: '/api/v1/inbox' });
  app.register(inboxRoutes, { prefix: '/inbox' });

  // Frontend Compatibility Direct Aliases
  app.register(organizationRoutes, { prefix: '/organizations' });
  app.register(contactRoutes, { prefix: '/contacts' });
  app.register(pipelineRoutes, { prefix: '/pipelines' });
  app.register(dealRoutes, { prefix: '/deals' });
  app.register(journeyRoutes, { prefix: '/journey' });
  app.register(customerJourneyRoutes, { prefix: '/journey' });
  app.register(taskRoutes, { prefix: '/tasks' });
  app.register(taskRoutes, { prefix: '/task' });
  app.register(followUpRoutes, { prefix: '/followups' });
  app.register(followUpRoutes, { prefix: '/followup' });
  app.register(appointmentRoutes, { prefix: '/appointments' });
  app.register(appointmentRoutes, { prefix: '/appointment' });
  app.register(fieldVisitRoutes, { prefix: '/field-visits' });

  // Sprint 6: Frontend Direct Aliases
  app.register(productRoutes, { prefix: '/products' });
  app.register(inventoryRoutes, { prefix: '/inventory' });
  app.register(quotationRoutes, { prefix: '/quotations' });
  app.register(quotationRoutes, { prefix: '/quotation' });
  app.register(invoiceRoutes, { prefix: '/invoices' });
  app.register(invoiceRoutes, { prefix: '/invoice' });
  app.register(orderRoutes, { prefix: '/orders' });
  app.register(orderRoutes, { prefix: '/orders-management' });
  app.register(paymentRoutes, { prefix: '/payments' });
  app.register(walletRoutes, { prefix: '/credit-billing' });

  // Sprint 7: Knowledge Base Frontend Direct Aliases
  app.register(knowledgeRoutes, { prefix: '/knowledge/documents' });
  app.register(knowledgeRoutes, { prefix: '/knowledge' });

  // Frontend Compatibility Aliases
  app.post(
    '/api/v1/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    authController.login.bind(authController)
  );
  app.get('/api/v1/users/me', { preHandler: [authenticate] }, authController.getMe.bind(authController));

  // Tenant Isolation & RBAC Test Routes
  app.register(tenantTestRoutes, { prefix: '/api/v1/tenant' });

  return app;
}
