import http from 'k6/http';
import { check } from 'k6';
import crypto from 'k6/crypto';

/**
 * Converiqo Milestone 16 — WhatsApp Ingestion Load Benchmark (k6)
 * Target: 10,000 inbound WhatsApp webhook messages @ 80 TPS
 * Latency Target: p95 < 500ms, p99 < 800ms
 * Error Criteria: Failure rate < 0.1%
 */
export const options = {
  scenarios: {
    whatsapp_inbound_stream: {
      executor: 'constant-arrival-rate',
      rate: 80, // 80 messages per second
      timeUnit: '1s',
      duration: '125s', // 125 seconds @ 80 TPS = 10,000 total messages
      preAllocatedVUs: 100,
      maxVUs: 300,
    },
  },
  thresholds: {
    http_req_duration: ['p(90)<300', 'p(95)<500', 'p(99)<800'],
    http_req_failed: ['rate<0.001'], // < 0.1% failures allowed
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const APP_SECRET = __ENV.WHATSAPP_APP_SECRET || 'test_whatsapp_secret';
const WABA_ID = __ENV.WHATSAPP_WABA_ID || 'waba-staging-load-001';
const PHONE_NUMBER_ID = __ENV.WHATSAPP_PHONE_NUMBER_ID || 'phone-staging-load-001';

export default function () {
  const vuId = __VU;
  const iterId = __ITER;
  const timestamp = Math.floor(Date.now() / 1000);
  const senderPhone = `9198${String(10000000 + ((vuId * 10000 + iterId) % 90000000))}`;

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
              contacts: [
                {
                  profile: { name: `Load User ${vuId}` },
                  wa_id: senderPhone,
                },
              ],
              messages: [
                {
                  from: senderPhone,
                  id: `wamid.load.${vuId}.${iterId}.${timestamp}`,
                  timestamp: timestamp.toString(),
                  type: 'text',
                  text: {
                    body: `Inbound inquiry #${iterId} from load testing VU ${vuId}`,
                  },
                },
              ],
            },
          },
        ],
      },
    ],
  });

  const signature = `sha256=${crypto.hmac('sha256', APP_SECRET, payload, 'hex')}`;

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'x-hub-signature-256': signature,
    },
  };

  const res = http.post(`${BASE_URL}/api/v1/whatsapp/webhook`, payload, params);

  check(res, {
    'status is 200': (r) => r.status === 200,
    'latency under 500ms': (r) => r.timings.duration < 500,
  });
}
