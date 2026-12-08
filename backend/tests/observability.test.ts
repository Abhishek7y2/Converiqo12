import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { metricsService } from '../src/modules/observability/metrics.service';

describe('Converiqo Sprint 16 — Observability & Readiness Probes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    (prisma.$queryRaw as any) = async () => [{ '?column?': 1 }];

    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('1. GET /health should return 200 with service info and uptime (Liveness)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('converiqo-backend');
    expect(body.uptime).toBeDefined();
    expect(body.timestamp).toBeDefined();
  });

  it('2. GET /ready should return 200 when database dependency is healthy (Readiness)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/ready',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ready');
    expect(body.checks.database).toBe('UP');
    expect(body.checks.redis).toBe('UP');
    expect(body.checks.draining).toBe(false);
    // VR-STG-003: public /ready redacts internal diagnostics
    expect(body.checks.databaseLatencyMs).toBeUndefined();
  });

  it('3. GET /ready should return 503 when database is down (Fail Closed)', async () => {
    (prisma.$queryRaw as any) = async () => {
      throw new Error('Connection refused to PostgreSQL host');
    };

    const res = await app.inject({
      method: 'GET',
      url: '/ready',
    });

    expect(res.statusCode).toBe(503);
    const body = res.json();
    expect(body.status).toBe('unhealthy');
    expect(body.checks.database).toBe('DOWN');

    // Restore queryRaw mock
    (prisma.$queryRaw as any) = async () => [{ '?column?': 1 }];
  });

  it('4. GET /metrics should return Prometheus formatted metrics', async () => {
    metricsService.recordRequest(200, 45);
    metricsService.recordVectorSearch(32.5);
    metricsService.setActiveWebRTCSessions(12);
    metricsService.setRedisQueueDepth(5);

    const res = await app.inject({
      method: 'GET',
      url: '/metrics',
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.body).toContain('converiqo_active_webrtc_sessions 12');
    expect(res.body).toContain('converiqo_redis_queue_depth 5');
    expect(res.body).toContain('converiqo_vector_search_duration_ms');
    expect(res.body).toContain('converiqo_http_requests_total');
  });

  it('5. GET /metrics with Accept: application/json should return structured JSON', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/metrics',
      headers: {
        Accept: 'application/json',
      },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('success');
    expect(body.data.activeWebRTCSessions).toBe(12);
    expect(body.data.redisQueueDepth).toBe(5);
  });
});
