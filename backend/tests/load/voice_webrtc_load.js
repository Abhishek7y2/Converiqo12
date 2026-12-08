import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * Converiqo Milestone 16 — Voice AI & WebRTC Concurrent Sessions Load Benchmark (k6)
 * Target: 50 concurrent active voice/WebRTC sessions
 * Latency Target: p95 < 500ms, p99 < 750ms
 * Drop Criteria: Session failure rate < 0.5%
 */
export const options = {
  scenarios: {
    concurrent_voice_sessions: {
      executor: 'constant-vus',
      vus: 50, // 50 concurrent active voice agents / WebRTC sessions
      duration: '60s', // 1 minute steady state under full concurrent load
    },
  },
  thresholds: {
    http_req_duration: ['p(90)<350', 'p(95)<500', 'p(99)<750'],
    http_req_failed: ['rate<0.005'], // < 0.5% drop rate allowed
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const TENANT_ID = __ENV.TENANT_ID || 'tenant-staging-load-001';
const AGENT_ID = __ENV.VOICE_AGENT_ID || 'voice-agent-load-001';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || 'Bearer mock-load-token';

export default function () {
  const vuId = __VU;
  const iterId = __ITER;
  const callerPhone = `+9197${String(10000000 + ((vuId * 1000 + iterId) % 90000000))}`;

  const headers = {
    'Content-Type': 'application/json',
    Authorization: AUTH_TOKEN,
    'x-tenant-id': TENANT_ID,
  };

  // 1. Voice Agent Context Assembly (Session Initiation)
  const contextPayload = JSON.stringify({
    callerPhone,
    variables: {
      customer: {
        name: `Voice Customer ${vuId}`,
        phone: callerPhone,
      },
    },
    query: 'What are the enterprise licensing terms and voice agent response SLAs?',
    maxContextTokens: 1500,
  });

  const contextRes = http.post(
    `${BASE_URL}/api/v1/voice/agents/${AGENT_ID}/context`,
    contextPayload,
    { headers }
  );

  check(contextRes, {
    'context status is 200': (r) => r.status === 200,
    'context latency under 500ms': (r) => r.timings.duration < 500,
  });

  // 2. Simulate Active WebRTC Session Media Exchange / Heartbeat
  sleep(1.5);

  // 3. Post-Call Session Event Recording (Journey Integration)
  const eventPayload = JSON.stringify({
    eventType: 'VOICE_CALL_COMPLETED',
    description: `Concurrent WebRTC Call Session #${iterId} completed from VU ${vuId}`,
    metadata: {
      callDurationSeconds: 45,
      webrtcJitterMs: 12,
      audioPacketLossRate: 0.001,
      rttMs: 48,
    },
  });

  const eventRes = http.post(
    `${BASE_URL}/api/v1/journey/entity/lead/lead-load-${vuId}/events`,
    eventPayload,
    { headers }
  );

  check(eventRes, {
    'event status is 201': (r) => r.status === 201 || r.status === 200,
    'event latency under 500ms': (r) => r.timings.duration < 500,
  });

  sleep(0.5);
}
