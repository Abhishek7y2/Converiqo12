export type ActiveTelephonyProvider = 'twilio' | 'exotel' | 'none';

export interface TelephonyProviderState {
  activeProvider: ActiveTelephonyProvider;
  standbyProvider: ActiveTelephonyProvider;
  twilioConfigured: boolean;
  exotelConfigured: boolean;
  twilioExhausted: boolean;
  twilioExhaustedReason: string | null;
  twilioBalance: { amount: number; currency: string } | null;
}

const BALANCE_CHECK_TTL_MS = 30_000;
const TWILIO_EXHAUSTION_CODES = new Set([20003, 20005, 20008, 20403, 13227, 21606, 30002]);
const TWILIO_EXHAUSTION_MSG_RE =
  /insufficient funds|balance|exhausted|suspended|trial.*(limit|expired|ended)|credit|payment required|account.*not active/i;

let twilioExhausted = false;
let twilioExhaustedReason: string | null = null;
let lastBalanceCheckAt = 0;
let cachedBalance: { amount: number; currency: string } | null = null;

export function isTwilioConfigured(): boolean {
  const sid = process.env.TWILIO_ACCOUNT_SID || '';
  const token = process.env.TWILIO_AUTH_TOKEN || '';
  const from = process.env.TWILIO_PHONE_NUMBER || '';
  return Boolean(
    sid &&
      token &&
      from &&
      !sid.includes('your_') &&
      !sid.includes('placeholder') &&
      sid.startsWith('AC')
  );
}

export function isExotelConfigured(): boolean {
  const sid = process.env.EXOTEL_SID || process.env.EXOTEL_ACCOUNT_SID || '';
  const key = process.env.EXOTEL_API_KEY || '';
  const token = process.env.EXOTEL_API_TOKEN || '';
  const callerId = process.env.EXOTEL_CALLER_ID || process.env.EXOTEL_PHONE_NUMBER || '';
  return Boolean(sid && key && token && callerId);
}

export function isTwilioExhaustionError(httpStatus: number, callData: any): boolean {
  if (httpStatus === 401 || httpStatus === 402 || httpStatus === 403) return true;
  const code = Number(callData?.code);
  if (Number.isFinite(code) && TWILIO_EXHAUSTION_CODES.has(code)) return true;
  const msg = String(callData?.message || callData?.error || '');
  return TWILIO_EXHAUSTION_MSG_RE.test(msg);
}

export function markTwilioExhausted(reason: string): void {
  twilioExhausted = true;
  twilioExhaustedReason = reason;
}

export function resetTwilioExhaustedState(): void {
  twilioExhausted = false;
  twilioExhaustedReason = null;
  lastBalanceCheckAt = 0;
  cachedBalance = null;
}

export async function refreshTwilioBalanceIfNeeded(force = false): Promise<{ amount: number; currency: string } | null> {
  if (!isTwilioConfigured()) return null;
  if (!force && Date.now() - lastBalanceCheckAt < BALANCE_CHECK_TTL_MS && cachedBalance) {
    return cachedBalance;
  }

  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');

  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Balance.json`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (res.status === 401 || res.status === 402 || res.status === 403) {
      markTwilioExhausted(`Twilio account unauthorized/suspended (HTTP ${res.status})`);
      return null;
    }
    if (!res.ok) return cachedBalance;
    const data = (await res.json()) as any;
    const amount = Number.parseFloat(String(data?.balance ?? ''));
    const currency = String(data?.currency || 'USD');
    if (Number.isFinite(amount)) {
      cachedBalance = { amount, currency };
      lastBalanceCheckAt = Date.now();
      if (amount <= 0) {
        markTwilioExhausted(`Twilio balance depleted (${amount} ${currency})`);
      } else if (twilioExhausted && twilioExhaustedReason?.startsWith('Twilio balance depleted')) {
        twilioExhausted = false;
        twilioExhaustedReason = null;
      }
    }
    return cachedBalance;
  } catch {
    return cachedBalance;
  }
}

/**
 * Strictly mutually exclusive provider resolver:
 * - Active is 'twilio' while Twilio is configured AND not exhausted.
 * - Active switches to 'exotel' ONLY when Twilio is missing or exhausted.
 * - Both providers are NEVER active at the same time.
 */
export async function resolveTelephonyProviderState(checkBalance = false): Promise<TelephonyProviderState> {
  const twilioConfigured = isTwilioConfigured();
  const exotelConfigured = isExotelConfigured();

  let balance: { amount: number; currency: string } | null = cachedBalance;
  if (twilioConfigured && checkBalance) {
    balance = await refreshTwilioBalanceIfNeeded(false);
  }

  let activeProvider: ActiveTelephonyProvider = 'none';
  let standbyProvider: ActiveTelephonyProvider = 'none';

  if (twilioConfigured && !twilioExhausted) {
    activeProvider = 'twilio';
    standbyProvider = exotelConfigured ? 'exotel' : 'none';
  } else if (exotelConfigured) {
    activeProvider = 'exotel';
    standbyProvider = 'none';
  }

  return {
    activeProvider,
    standbyProvider,
    twilioConfigured,
    exotelConfigured,
    twilioExhausted,
    twilioExhaustedReason,
    twilioBalance: balance,
  };
}

export async function dispatchExotelCall(input: {
  toNumber: string;
  webhookUrl: string;
}): Promise<{
  ok: boolean;
  status: number;
  data?: {
    callSid: string;
    status: string;
    to: string;
    from: string;
    direction: string;
    dateCreated: string;
  };
  errorMessage?: string;
}> {
  const sid = process.env.EXOTEL_SID || process.env.EXOTEL_ACCOUNT_SID || '';
  const apiKey = process.env.EXOTEL_API_KEY || '';
  const apiToken = process.env.EXOTEL_API_TOKEN || '';
  const callerId = process.env.EXOTEL_CALLER_ID || process.env.EXOTEL_PHONE_NUMBER || '';
  const subdomain = process.env.EXOTEL_SUBDOMAIN || 'api.exotel.com';
  const flowId = process.env.EXOTEL_VOICE_FLOW_ID;

  if (!sid || !apiKey || !apiToken || !callerId) {
    return { ok: false, status: 400, errorMessage: 'Exotel failover credentials are incomplete in backend .env.' };
  }

  const auth = Buffer.from(`${apiKey}:${apiToken}`).toString('base64');
  const params = new URLSearchParams();
  params.append('From', input.toNumber);
  params.append('CallerId', callerId);
  params.append('CallType', 'trans');
  if (flowId && flowId !== 'default_flow') {
    params.append('Url', `http://my.exotel.com/${sid}/exoml/start_voice/${flowId}`);
  } else {
    params.append('Url', input.webhookUrl);
  }

  const res = await fetch(`https://${subdomain}/v1/Accounts/${sid}/Calls/connect.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  const payload = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    const errorMessage =
      payload?.RestException?.Message || payload?.message || `Exotel call failed with HTTP ${res.status}`;
    return { ok: false, status: res.status, errorMessage };
  }

  const callObj = payload?.Call || payload;
  return {
    ok: true,
    status: 200,
    data: {
      callSid: callObj?.Sid || `exotel-${Date.now()}`,
      status: callObj?.Status || 'queued',
      to: callObj?.To || input.toNumber,
      from: callObj?.PhoneNumberSid || callerId,
      direction: callObj?.Direction || 'outbound-api',
      dateCreated: callObj?.DateCreated || new Date().toISOString(),
    },
  };
}
