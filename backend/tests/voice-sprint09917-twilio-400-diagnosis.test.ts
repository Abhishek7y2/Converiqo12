import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';

vi.hoisted(async () => {
  const fsMod = await import('fs');
  const pathMod = await import('path');
  const dotenv = await import('dotenv');
  const stagingPath = pathMod.resolve(process.cwd(), '.env.staging');
  if (fsMod.existsSync(stagingPath)) {
    dotenv.config({ path: stagingPath, override: true });
  }
  process.env.NODE_ENV = 'test';
});

vi.mock('../src/modules/voice/telephony-provider', () => ({
  resolveTelephonyProviderState: vi.fn(async () => ({
    activeProvider: 'twilio',
    twilioConfigured: true,
    twilioExhausted: false,
    exotelConfigured: false,
    reason: 'ok',
  })),
  isTwilioExhaustionError: vi.fn(() => false),
  markTwilioExhausted: vi.fn(),
  dispatchExotelCall: vi.fn(),
}));

vi.mock('../src/modules/voice/tenancy/tenant-isolation', () => ({
  tenantIsolation: {
    acquireCallSlot: vi.fn(async () => ({ allowed: true })),
    releaseCallSlot: vi.fn(async () => {}),
  },
}));

vi.mock('../src/modules/voice/twilio-stream.gateway', () => ({
  twilioStreamGateway: {
    prewarmGreeting: vi.fn(async () => {}),
  },
}));

vi.mock('../src/modules/voice/security/voice-security', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    recordVoiceAuditLog: vi.fn(),
    issueStreamToken: vi.fn(() => 'mock-stream-token'),
  };
});

import {
  VoiceAgentController,
  maskPhoneNumber,
  sanitizeTwilioText,
  mapTwilioErrorMessage,
} from '../src/modules/voice/agent.controller';

function createMockReply() {
  let statusCode = 200;
  let body: any = null;
  const reply: any = {
    status(code: number) {
      statusCode = code;
      return reply;
    },
    send(payload: any) {
      body = payload;
      return reply;
    },
    getStatus: () => statusCode,
    getBody: () => body,
  };
  return reply;
}

function createMockRequest(body: Record<string, any> = {}, logErrorSpy = vi.fn()) {
  return {
    body,
    headers: { host: 'example.ngrok-free.app', 'x-forwarded-proto': 'https' },
    ip: '127.0.0.1',
    tenant: { id: 'tenant-test-001' },
    user: { userId: 'user-test-001', tenantId: 'tenant-test-001' },
    log: { error: logErrorSpy, info: vi.fn(), warn: vi.fn() },
  } as any;
}

describe('Sprint 09.9.17 — Twilio Outbound Call HTTP 400 Diagnosis & Regression', () => {
  const controller = new VoiceAgentController();
  const fakeSid = `AC${'a1b2c3d4'.repeat(4)}`;
  const fakeToken = 'fake_twilio_auth_token_998877';
  const fakeFrom = '+15550001111';
  const fakeTo = '+919876543210';

  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env.TWILIO_ACCOUNT_SID = fakeSid;
    process.env.TWILIO_AUTH_TOKEN = fakeToken;
    process.env.TWILIO_PHONE_NUMBER = fakeFrom;
    process.env.PUBLIC_URL = 'https://voice.example.com';
    process.env.TWILIO_WEBHOOK_URL = 'https://voice.example.com';
    vi.spyOn(controller as any, 'resolvePublicBaseUrl').mockResolvedValue('https://voice.example.com');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    process.env = { ...origEnv };
  });

  it('1. Initiates outbound call successfully on mocked Twilio 201 JSON response', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          sid: 'CA1234567890abcdef1234567890abcdef',
          status: 'queued',
          to: fakeTo,
          from: fakeFrom,
          direction: 'outbound-api',
          date_created: '2026-12-07T00:00:00Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const req = createMockRequest({ toNumber: fakeTo, agentName: 'Neha' });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(200);
    expect(reply.getBody().success).toBe(true);
    expect(reply.getBody().data.callSid).toBe('CA1234567890abcdef1234567890abcdef');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('2. Surfaces Twilio 21219 Trial unverified recipient error with actionable message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: 400,
            code: 21219,
            message: `The number ${fakeTo} is unverified. Trial accounts may only make calls to verified numbers.`,
            more_info: 'https://www.twilio.com/docs/errors/21219',
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const logSpy = vi.fn();
    const req = createMockRequest({ toNumber: fakeTo }, logSpy);
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(400);
    expect(reply.getBody().success).toBe(false);
    expect(reply.getBody().code).toBe(21219);
    expect(reply.getBody().moreInfo).toBe('https://www.twilio.com/docs/errors/21219');
    expect(reply.getBody().message).toContain('Verified Caller IDs');
    expect(logSpy).toHaveBeenCalledTimes(1);
  });

  it('3. Rejects invalid To number before calling Twilio and handles Twilio 21211', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const reqInvalid = createMockRequest({ toNumber: '123' });
    const replyInvalid = createMockReply();
    await controller.makeTwilioCall(reqInvalid, replyInvalid);

    expect(replyInvalid.getStatus()).toBe(400);
    expect(replyInvalid.getBody().error.code).toBe('INVALID_TO_NUMBER');
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({ status: 400, code: 21211, message: "The 'To' number is not a valid phone number." }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
    const reqTwilio21211 = createMockRequest({ toNumber: fakeTo });
    const replyTwilio21211 = createMockReply();
    await controller.makeTwilioCall(reqTwilio21211, replyTwilio21211);

    expect(replyTwilio21211.getStatus()).toBe(400);
    expect(replyTwilio21211.getBody().code).toBe(21211);
    expect(replyTwilio21211.getBody().message).toContain('Invalid recipient phone number');
  });

  it('4. Rejects invalid From number before calling Twilio and maps 21212 / 21606', async () => {
    process.env.TWILIO_PHONE_NUMBER = 'invalid-from';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const req = createMockRequest({ toNumber: fakeTo });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(400);
    expect(reply.getBody().error.code).toBe('INVALID_FROM_NUMBER');
    expect(fetchMock).not.toHaveBeenCalled();

    expect(mapTwilioErrorMessage(21212, 'Invalid From')).toContain('Twilio From number is invalid');
    expect(mapTwilioErrorMessage(21606, 'From not owned')).toContain('Twilio From number is invalid');
  });

  it('5. Handles Twilio 20003 authentication failure safely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({ status: 401, code: 20003, message: 'Authenticate' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const req = createMockRequest({ toNumber: fakeTo });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(401);
    expect(reply.getBody().code).toBe(20003);
    expect(reply.getBody().message).toContain('Twilio authentication failed');
  });

  it('6. Handles Twilio 21215 geographic permission rejection', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({ status: 400, code: 21215, message: 'Account not authorized to call +91' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const req = createMockRequest({ toNumber: fakeTo });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(400);
    expect(reply.getBody().code).toBe(21215);
    expect(reply.getBody().message).toContain('geographic calling permissions');
  });

  it('7. Rejects localhost stream URL with PUBLIC_URL_REQUIRED when useStream=true', async () => {
    vi.spyOn(controller as any, 'resolvePublicBaseUrl').mockResolvedValue('http://localhost:8000');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const req = createMockRequest({ toNumber: fakeTo, useStream: true });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(400);
    expect(reply.getBody().error.code).toBe('PUBLIC_URL_REQUIRED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('8. Preserves structured error payload for generic Twilio HTTP 400 responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: 400,
            code: 21205,
            message: 'Url is not a valid URL',
            more_info: 'https://www.twilio.com/docs/errors/21205',
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const req = createMockRequest({ toNumber: fakeTo });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(400);
    expect(reply.getBody()).toMatchObject({
      success: false,
      code: 21205,
      moreInfo: 'https://www.twilio.com/docs/errors/21205',
      error: {
        code: 21205,
        moreInfo: 'https://www.twilio.com/docs/errors/21205',
      },
    });
  });

  it('9. Returns HTTP 504 TWILIO_TIMEOUT when Twilio API fetch aborts on timeout', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn(async () => { throw abortErr; }));

    const req = createMockRequest({ toNumber: fakeTo });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(504);
    expect(reply.getBody().error.code).toBe('TWILIO_TIMEOUT');
  });

  it('10. Handles non-JSON HTML error responses from Twilio gateway safely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response('<html><body>Bad Gateway</body></html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        })
      )
    );

    const req = createMockRequest({ toNumber: fakeTo });
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(reply.getStatus()).toBe(502);
    expect(reply.getBody().success).toBe(false);
    expect(reply.getBody().message).toContain('Unexpected non-JSON response');
  });

  it('11. Redacts Account SID, Auth Token, and full phone numbers in structured logs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: 400,
            code: 21999,
            message: `Error for SID ${fakeSid} token ${fakeToken} calling ${fakeTo} from ${fakeFrom}`,
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const logSpy = vi.fn();
    const req = createMockRequest({ toNumber: fakeTo }, logSpy);
    const reply = createMockReply();
    await controller.makeTwilioCall(req, reply);

    expect(logSpy).toHaveBeenCalledTimes(1);
    const serializedLog = JSON.stringify(logSpy.mock.calls[0][0]);
    expect(serializedLog).not.toContain(fakeSid);
    expect(serializedLog).not.toContain(fakeToken);
    expect(serializedLog).not.toContain(fakeTo);
    expect(serializedLog).not.toContain(fakeFrom);
    expect(serializedLog).toContain('Accounts/[REDACTED]/Calls.json');
    expect(maskPhoneNumber(fakeTo)).toBe('***3210');
    expect(sanitizeTwilioText(`Call ${fakeSid} ${fakeTo}`, [fakeSid, fakeToken])).not.toContain(fakeSid);
  });

  it('12. Frontend MagloAiCallModal extracts backend error message & code instead of generic Axios 400', () => {
    const modalPath = path.resolve(
      process.cwd(),
      '..',
      'Abhishek_Yadav_frontend_UAT11',
      'trainees-converiqoai-admin-Abhishek_Unified_SingleApp',
      'src',
      'app',
      '(crm)',
      'crm-leads',
      'components',
      'MagloAiCallModal.tsx'
    );
    const source = fs.readFileSync(modalPath, 'utf8');
    expect(source).toContain('export function extractTwilioDispatchError');
    expect(source).toContain('setTwilioError(extractTwilioDispatchError(err))');
    expect(source).toContain('data?.error?.message');
  });

  it('13. WebRTC Browser Voice path in MagloAiCallModal remains intact', () => {
    const modalPath = path.resolve(
      process.cwd(),
      '..',
      'Abhishek_Yadav_frontend_UAT11',
      'trainees-converiqoai-admin-Abhishek_Unified_SingleApp',
      'src',
      'app',
      '(crm)',
      'crm-leads',
      'components',
      'MagloAiCallModal.tsx'
    );
    const source = fs.readFileSync(modalPath, 'utf8');
    expect(source).toContain('callMode === "webrtc"');
    expect(source).toContain('In-Browser WebRTC LiveKit Mode');
    expect(source).toContain('window.speechSynthesis.speak');
  });
});
