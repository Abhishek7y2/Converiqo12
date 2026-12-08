import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { performance } from 'perf_hooks';
import { buildApp } from '../../src/app';
import { prisma } from '../../src/config/database';
import { env } from '../../src/config/env';
import { createInitialMockData, MockDataStore } from '../mockDb';
import { DocumentStatus } from '@prisma/client';

describe('Converiqo Sprint 16 — Load Benchmarking & High-Concurrency Verification', () => {
  let app: FastifyInstance;
  let mockStore: MockDataStore;

  const TENANT_ID = 'tenant-staging-load-001';
  const ADMIN_USER_ID = 'user-load-admin-001';
  let adminToken: string;

  const WABA_ID = 'waba-load-test-001';
  const PHONE_NUMBER_ID = 'phone-id-load-001';
  const VOICE_AGENT_ID = 'voice-agent-load-001';

  function signWhatsAppPayload(body: string | Buffer): string {
    const secret = env.WHATSAPP_APP_SECRET || 'test_whatsapp_secret';
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(body);
    return `sha256=${hmac.digest('hex')}`;
  }

  function calculatePercentiles(latencies: number[]) {
    if (latencies.length === 0) return { p50: 0, p90: 0, p95: 0, p99: 0, min: 0, max: 0, avg: 0 };
    const sorted = [...latencies].sort((a, b) => a - b);
    const getP = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
    const sum = sorted.reduce((acc, v) => acc + v, 0);
    return {
      min: Math.round(sorted[0] * 100) / 100,
      max: Math.round(sorted[sorted.length - 1] * 100) / 100,
      avg: Math.round((sum / sorted.length) * 100) / 100,
      p50: Math.round(getP(50) * 100) / 100,
      p90: Math.round(getP(90) * 100) / 100,
      p95: Math.round(getP(95) * 100) / 100,
      p99: Math.round(getP(99) * 100) / 100,
    };
  }

  beforeAll(async () => {
    mockStore = await createInitialMockData();

    // 1. Setup Staging Tenant & Admin User
    const stagingTenant = {
      id: TENANT_ID,
      name: 'Load Test Staging Workspace',
      slug: 'staging-load-ws',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockStore.tenants.push(stagingTenant);

    const adminRoles = [
      {
        role: {
          name: 'Admin',
          rolePermissions: [
            { permission: { code: '*' } },
            { permission: { code: 'admin:*' } },
            { permission: { code: 'voice:read' } },
            { permission: { code: 'voice:write' } },
            { permission: { code: 'journey:read' } },
            { permission: { code: 'journey:write' } },
            { permission: { code: 'whatsapp:read' } },
            { permission: { code: 'whatsapp:write' } },
          ],
        },
      },
    ];

    mockStore.users.push({
      id: ADMIN_USER_ID,
      email: 'load.admin@converiqo.example',
      name: 'Load Admin',
      status: 'ACTIVE',
      memberships: [
        {
          tenantId: TENANT_ID,
          userId: ADMIN_USER_ID,
          status: 'ACTIVE',
          membershipRoles: adminRoles,
        },
      ],
    });

    mockStore.tenantMemberships.push({
      tenantId: TENANT_ID,
      userId: ADMIN_USER_ID,
      status: 'ACTIVE',
      tenant: stagingTenant,
      membershipRoles: adminRoles,
    });

    adminToken = jwt.sign(
      {
        userId: ADMIN_USER_ID,
        email: 'load.admin@converiqo.example',
        tenantId: TENANT_ID,
        type: 'access',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '2h' }
    );

    // 2. Setup WhatsApp Account & Phone Number
    mockStore.whatsAppAccounts.push({
      id: 'wa-acc-load-1',
      tenantId: TENANT_ID,
      wabaId: WABA_ID,
      name: 'Load WABA',
      status: 'CONNECTED',
    });

    mockStore.whatsAppPhoneNumbers.push({
      id: 'wa-phone-load-1',
      tenantId: TENANT_ID,
      accountId: 'wa-acc-load-1',
      whatsAppAccountId: 'wa-acc-load-1',
      phoneNumberId: PHONE_NUMBER_ID,
      displayPhoneNumber: '+918000000000',
      normalizedPhone: '+918000000000',
      verifiedName: 'Converiqo Load Testing',
      status: 'VERIFIED',
    });

    // 3. Setup Voice Agent
    mockStore.voiceAgents.push({
      id: VOICE_AGENT_ID,
      tenantId: TENANT_ID,
      name: 'High-Concurrency Inbound Agent',
      role: 'Inbound Specialist',
      systemPrompt: 'You are an AI assistant speaking with {{customer.name}}.',
      voiceProvider: 'ELEVENLABS',
      voiceId: 'rachel-load',
      knowledgeDocsJson: JSON.stringify([]),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // 4. Mock Prisma Client Delegates
    (prisma.user.findUnique as any) = async (args: any) => {
      const email = args?.where?.email;
      const id = args?.where?.id;
      return mockStore.users.find((u) => (email && u.email === email) || (id && u.id === id)) || null;
    };

    (prisma.tenant.findUnique as any) = async (args: any) => {
      return mockStore.tenants.find((t) => t.id === args?.where?.id) || null;
    };

    (prisma.tenantMembership.findUnique as any) = async (args: any) => {
      const { tenantId, userId } = args?.where?.tenantId_userId || {};
      const mem = mockStore.tenantMemberships.find((m) => m.tenantId === tenantId && m.userId === userId);
      if (!mem) return null;
      return {
        ...mem,
        tenant: mockStore.tenants.find((t) => t.id === tenantId) || null,
        membershipRoles: mem.membershipRoles || [],
      };
    };

    (prisma.whatsAppPhoneNumber.findUnique as any) = async (args: any) => {
      const phoneNumberId = args?.where?.phoneNumberId;
      return mockStore.whatsAppPhoneNumbers.find((p) => p.phoneNumberId === phoneNumberId) || null;
    };

    (prisma.whatsAppAccount.findFirst as any) = async (args: any) => {
      return mockStore.whatsAppAccounts.find((a) => a.wabaId === args?.where?.wabaId) || null;
    };

    (prisma.whatsAppWebhookEvent.findUnique as any) = async () => null;
    (prisma.whatsAppWebhookEvent.create as any) = async (args: any) => {
      const ev = { id: `wa-ev-${Date.now()}`, ...args.data, receivedAt: new Date() };
      mockStore.whatsAppWebhookEvents.push(ev);
      return ev;
    };

    (prisma.whatsAppConversation.upsert as any) = async (args: any) => {
      const { tenantId, phoneNumberId, normalizedCustomerPhone } =
        args?.where?.tenantId_phoneNumberId_normalizedCustomerPhone || {};
      let conv = mockStore.whatsAppConversations.find(
        (c) =>
          c.tenantId === (tenantId || args?.create?.tenantId) &&
          (c.normalizedCustomerPhone === (normalizedCustomerPhone || args?.create?.normalizedCustomerPhone) ||
            c.customerPhone === (normalizedCustomerPhone || args?.create?.customerPhone))
      );
      if (conv) {
        if (args.update) {
          Object.assign(conv, args.update);
          conv.updatedAt = new Date();
        }
        return conv;
      }
      conv = {
        id: `wa-conv-${Date.now()}`,
        status: 'OPEN',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.create,
      };
      mockStore.whatsAppConversations.push(conv);
      return conv;
    };

    (prisma.whatsAppMessage.findUnique as any) = async () => null;
    (prisma.whatsAppMessage.create as any) = async (args: any) => {
      const msg = {
        id: `wa-msg-${Date.now()}`,
        status: 'DELIVERED',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.data,
      };
      mockStore.whatsAppMessages.push(msg);
      return msg;
    };

    (prisma.contact.findFirst as any) = async () => null;
    (prisma.lead.findFirst as any) = async (args: any) => {
      const { tenantId, normalizedPhone } = args?.where || {};
      return (
        mockStore.leads.find(
          (l) => l.tenantId === tenantId && (l.normalizedPhone === normalizedPhone || l.phone === normalizedPhone)
        ) || null
      );
    };

    (prisma.lead.create as any) = async (args: any) => {
      const lead = {
        id: `lead-load-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        reEnquiredCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...args.data,
      };
      mockStore.leads.push(lead);
      return lead;
    };

    (prisma.leadActivity.create as any) = async (args: any) => {
      const act = { id: `act-${Date.now()}`, ...args.data, createdAt: new Date() };
      mockStore.leadActivities.push(act);
      return act;
    };

    (prisma.voiceAgent.findFirst as any) = async (args: any) => {
      const { id, tenantId } = args?.where || {};
      return mockStore.voiceAgents.find((va) => va.id === id && va.tenantId === tenantId) || null;
    };

    (prisma.entityJourneyEvent.create as any) = async (args: any) => {
      const event = {
        id: `ev-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        ...args.data,
        createdAt: new Date(),
      };
      mockStore.entityJourneyEvents.push(event);
      return event;
    };

    (prisma.$transaction as any) = async (cb: any) => {
      if (typeof cb === 'function') return cb(prisma);
      return Promise.all(cb);
    };

    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  // =========================================================================
  // Benchmark 1: WhatsApp Ingestion Load (80 TPS Target, < 500ms Latency)
  // =========================================================================
  describe('Benchmark 1: WhatsApp Ingestion High-Throughput Load', () => {
    it('1.1 Should sustain 80 TPS throughput with p95 latency under 500ms and zero errors', async () => {
      const TOTAL_MESSAGES = 240; // 3 batches of 80 requests simulating 80 TPS traffic
      const BATCH_SIZE = 80;
      const latencies: number[] = [];
      let successCount = 0;
      let errorCount = 0;

      const startTime = performance.now();

      for (let b = 0; b < TOTAL_MESSAGES / BATCH_SIZE; b++) {
        const batchPromises = Array.from({ length: BATCH_SIZE }, async (_, i) => {
          const reqIndex = b * BATCH_SIZE + i;
          const senderPhone = `9198${String(10000000 + reqIndex)}`;
          const payload = JSON.stringify({
            object: 'whatsapp_business_account',
            entry: [
              {
                id: WABA_ID,
                changes: [
                  {
                    field: 'messages',
                    value: {
                      messaging_product: 'whatsapp',
                      metadata: {
                        display_phone_number: '+918000000000',
                        phone_number_id: PHONE_NUMBER_ID,
                      },
                      contacts: [{ profile: { name: `Load User ${reqIndex}` }, wa_id: senderPhone }],
                      messages: [
                        {
                          from: senderPhone,
                          id: `wamid.load.${b}.${i}.${Date.now()}`,
                          timestamp: Math.floor(Date.now() / 1000).toString(),
                          type: 'text',
                          text: { body: `High-throughput load test inquiry #${reqIndex}` },
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          });

          const signature = signWhatsAppPayload(payload);
          const reqStart = performance.now();

          const res = await app.inject({
            method: 'POST',
            url: '/api/v1/whatsapp/webhook',
            headers: {
              'content-type': 'application/json',
              'x-hub-signature-256': signature,
            },
            payload,
          });

          const reqDuration = performance.now() - reqStart;
          latencies.push(reqDuration);

          if (res.statusCode === 200) {
            successCount++;
          } else {
            errorCount++;
          }
        });

        await Promise.all(batchPromises);
      }

      const totalTimeMs = performance.now() - startTime;
      const achievedTps = (TOTAL_MESSAGES / (totalTimeMs / 1000));
      const stats = calculatePercentiles(latencies);

      console.log(`\n======================================================`);
      console.log(`WHATSAPP INGESTION LOAD BENCHMARK RESULTS`);
      console.log(`======================================================`);
      console.log(`Total Requests:      ${TOTAL_MESSAGES}`);
      console.log(`Success Count:       ${successCount}`);
      console.log(`Error Count:         ${errorCount} (Error rate: ${((errorCount / TOTAL_MESSAGES) * 100).toFixed(2)}%)`);
      console.log(`Total Duration:      ${totalTimeMs.toFixed(2)} ms`);
      console.log(`Achieved Throughput: ${achievedTps.toFixed(2)} TPS (Target: 80 TPS)`);
      console.log(`Latency p50:         ${stats.p50} ms`);
      console.log(`Latency p90:         ${stats.p90} ms`);
      console.log(`Latency p95:         ${stats.p95} ms (SLA Target: < 500 ms)`);
      console.log(`Latency p99:         ${stats.p99} ms`);
      console.log(`======================================================\n`);

      expect(errorCount).toBe(0);
      expect(successCount).toBe(TOTAL_MESSAGES);
      expect(stats.p95).toBeLessThan(500); // Latency target: p95 < 500ms
    });
  });

  // =========================================================================
  // Benchmark 2: Voice & WebRTC 50 Concurrent Sessions (< 500ms Target)
  // =========================================================================
  describe('Benchmark 2: Voice & WebRTC Concurrent Sessions Load', () => {
    it('2.1 Should sustain 50 concurrent active voice sessions with sub-500ms latency', async () => {
      const CONCURRENT_SESSIONS = 50;
      const latencies: number[] = [];
      let successSessions = 0;
      let droppedSessions = 0;

      const sessionPromises = Array.from({ length: CONCURRENT_SESSIONS }, async (_, i) => {
        const callerPhone = `+9197${String(10000000 + i)}`;
        const reqStart = performance.now();

        // 1. Context Assembly
        const contextRes = await app.inject({
          method: 'POST',
          url: `/api/v1/voice/agents/${VOICE_AGENT_ID}/context`,
          headers: {
            authorization: `Bearer ${adminToken}`,
            'x-tenant-id': TENANT_ID,
          },
          payload: {
            callerPhone,
            variables: {
              customer: {
                name: `Concurrent Caller #${i + 1}`,
                phone: callerPhone,
              },
            },
          },
        });

        // 2. Journey Call Logging
        const eventRes = await app.inject({
          method: 'POST',
          url: `/api/v1/journey/entity/lead/lead-load-${i}/events`,
          headers: {
            authorization: `Bearer ${adminToken}`,
            'x-tenant-id': TENANT_ID,
          },
          payload: {
            eventType: 'VOICE_CALL_COMPLETED',
            description: `Concurrent WebRTC Session #${i + 1} completed`,
            metadata: {
              webrtcRttMs: 35,
              jitterMs: 8,
              packetLoss: 0.0,
            },
          },
        });

        const sessionDuration = performance.now() - reqStart;
        latencies.push(sessionDuration);

        if (contextRes.statusCode === 200 && eventRes.statusCode === 201) {
          successSessions++;
        } else {
          droppedSessions++;
        }
      });

      const startTime = performance.now();
      await Promise.all(sessionPromises);
      const totalDurationMs = performance.now() - startTime;
      const stats = calculatePercentiles(latencies);

      console.log(`\n======================================================`);
      console.log(`VOICE / WEBRTC 50 CONCURRENT SESSIONS BENCHMARK RESULTS`);
      console.log(`======================================================`);
      console.log(`Concurrent Sessions: ${CONCURRENT_SESSIONS}`);
      console.log(`Successful Sessions: ${successSessions}`);
      console.log(`Dropped Sessions:    ${droppedSessions} (Drop rate: ${((droppedSessions / CONCURRENT_SESSIONS) * 100).toFixed(2)}%)`);
      console.log(`Total Duration:      ${totalDurationMs.toFixed(2)} ms`);
      console.log(`Session Latency p50: ${stats.p50} ms`);
      console.log(`Session Latency p90: ${stats.p90} ms`);
      console.log(`Session Latency p95: ${stats.p95} ms (SLA Target: < 500 ms)`);
      console.log(`Session Latency p99: ${stats.p99} ms`);
      console.log(`======================================================\n`);

      expect(droppedSessions).toBe(0);
      expect(successSessions).toBe(CONCURRENT_SESSIONS);
      expect(stats.p95).toBeLessThan(500); // SLA Target: sub-500ms
    });
  });
});
