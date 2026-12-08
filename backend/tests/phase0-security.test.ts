import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { buildApp } from '../src/app';
import { prisma } from '../src/config/database';
import { env } from '../src/config/env';
import { createInitialMockData, MockDataStore } from './mockDb';

describe('Phase 0: Security & Authentication Lockdown Verification', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;
  let adminTokenA: string;
  let viewerTokenA: string;

  const TENANT_A = 'tenant-a-uuid-1111';
  const TENANT_B = 'tenant-b-uuid-2222';

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // Seed leads in Tenant A and Tenant B
    mockStore.leads.push(
      { id: 'lead-a-1', tenantId: TENANT_A, name: 'Lead A', leadScore: 95 },
      { id: 'lead-b-1', tenantId: TENANT_B, name: 'Lead B', leadScore: 99 }
    );

    (prisma as any).user.findUnique = async ({ where }: any) => {
      if (where.email) return mockStore.users.find((u) => u.email === where.email) || null;
      if (where.id) return mockStore.users.find((u) => u.id === where.id) || null;
      return null;
    };
    (prisma as any).user.update = async ({ where, data }: any) => {
      const idx = mockStore.users.findIndex((u) => u.id === where.id);
      if (idx >= 0) Object.assign(mockStore.users[idx], data);
      return mockStore.users[idx] || { id: where.id, ...data };
    };
    (prisma as any).refreshTokenSession.create = async ({ data }: any) => {
      mockStore.refreshTokenSessions.push(data);
      return data;
    };
    (prisma as any).tenantMembership.findUnique = async ({ where }: any) => {
      const m = mockStore.tenantMemberships.find(
        (tm) => tm.tenantId === where.tenantId_userId.tenantId && tm.userId === where.tenantId_userId.userId
      );
      return m || null;
    };
    (prisma as any).tenantMembership.findMany = async ({ where }: any) =>
      mockStore.tenantMemberships
        .filter((m) => m.tenantId === where.tenantId && m.status === where.status)
        .map((m) => ({
          ...m,
          user: mockStore.users.find((u) => u.id === m.userId),
          membershipRoles: [],
        }));
    (prisma as any).lead.findMany = async ({ where }: any) =>
      mockStore.leads.filter((l) => l.tenantId === where.tenantId);
    (prisma as any).role.findMany = async () => mockStore.roles;
    (prisma as any).appointment.findMany = async ({ where }: any) =>
      mockStore.appointments.filter((a) => a.tenantId === where.tenantId);
    (prisma as any).appointment.count = async ({ where }: any) =>
      mockStore.appointments.filter((a) => a.tenantId === where.tenantId).length;

    app = buildApp();
    await app.ready();

    adminTokenA = jwt.sign(
      { userId: mockStore.users[0].id, email: mockStore.users[0].email, tenantId: TENANT_A, roles: ['SuperAdmin'], type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );
    viewerTokenA = jwt.sign(
      { userId: mockStore.users[2].id, email: mockStore.users[2].email, tenantId: TENANT_A, roles: ['Viewer'], type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m' }
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. Rejects unauthenticated requests to system.routes.ts and appointment admin endpoints with 401', async () => {
    const endpoints = [
      '/api/v1/users',
      '/api/v1/employees',
      '/api/v1/roles',
      '/api/v1/leads/wk-lead-scores',
      '/api/v1/lead-assignment/agent-profiles',
      '/api/v1/appointments/admin/services',
      '/api/v1/appointments/admin/appointments',
      '/api/v1/appointments/availability/slots',
    ];

    for (const url of endpoints) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode).toBe(401);
    }
  });

  it('2. Enforces RBAC on /api/v1/users (403 for viewer) and strict tenant isolation on /leads/wk-lead-scores', async () => {
    const viewerRes = await app.inject({
      method: 'GET',
      url: '/api/v1/users',
      headers: { authorization: `Bearer ${viewerTokenA}`, 'x-tenant-id': TENANT_A },
    });
    expect(viewerRes.statusCode).toBe(403);

    const adminScores = await app.inject({
      method: 'GET',
      url: '/api/v1/leads/wk-lead-scores',
      headers: { authorization: `Bearer ${adminTokenA}`, 'x-tenant-id': TENANT_A },
    });
    expect(adminScores.statusCode).toBe(200);
    const body = JSON.parse(adminScores.body);
    const ids = body.lead_scores.map((l: any) => l.lead_id);
    expect(ids).toContain('lead-a-1');
    expect(ids).not.toContain('lead-b-1');
  });

  it('3. Twilio webhook rejects missing/invalid X-Twilio-Signature when validation is enabled', async () => {
    const origValidate = env.TWILIO_VALIDATE_SIGNATURE;
    const origToken = env.TWILIO_AUTH_TOKEN;
    const origPublicUrl = process.env.PUBLIC_URL;
    const origWebhookUrl = process.env.TWILIO_WEBHOOK_URL;
    const origBackendUrl = process.env.BACKEND_BASE_URL;
    (env as any).TWILIO_VALIDATE_SIGNATURE = true;
    (env as any).TWILIO_AUTH_TOKEN = 'test-twilio-secret-token';
    process.env.PUBLIC_URL = 'https://example.com';
    delete process.env.TWILIO_WEBHOOK_URL;
    delete process.env.BACKEND_BASE_URL;

    try {
      const badRes = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/telephony/twilio/webhook',
        headers: { host: 'example.com', 'x-forwarded-proto': 'https', 'x-twilio-signature': 'invalid-sig' },
        payload: { SpeechResult: 'Hello', CallSid: 'CA123' },
      });
      expect(badRes.statusCode).toBe(403);

      const params: Record<string, string> = { CallSid: 'CA123', SpeechResult: 'Hello' };
      let dataToSign = 'https://example.com/api/v1/voice/telephony/twilio/webhook';
      for (const k of Object.keys(params).sort()) {
        dataToSign += `${k}${params[k]}`;
      }
      const validSig = crypto
        .createHmac('sha1', 'test-twilio-secret-token')
        .update(dataToSign, 'utf8')
        .digest('base64');

      const okRes = await app.inject({
        method: 'POST',
        url: '/api/v1/voice/telephony/twilio/webhook',
        headers: { host: 'example.com', 'x-forwarded-proto': 'https', 'x-twilio-signature': validSig },
        payload: params,
      });
      expect(okRes.statusCode).toBe(200);
    } finally {
      (env as any).TWILIO_VALIDATE_SIGNATURE = origValidate;
      (env as any).TWILIO_AUTH_TOKEN = origToken;
      if (origPublicUrl === undefined) delete process.env.PUBLIC_URL;
      else process.env.PUBLIC_URL = origPublicUrl;
      if (origWebhookUrl === undefined) delete process.env.TWILIO_WEBHOOK_URL;
      else process.env.TWILIO_WEBHOOK_URL = origWebhookUrl;
      if (origBackendUrl === undefined) delete process.env.BACKEND_BASE_URL;
      else process.env.BACKEND_BASE_URL = origBackendUrl;
    }
  });
});
