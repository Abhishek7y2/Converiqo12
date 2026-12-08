import { Agent } from 'undici';

export function isWarmConnectionsEnabled(): boolean {
  return process.env.VOICE_WARM_CONNECTIONS === 'true';
}

let sharedVoiceAgent: Agent | null = null;

export function getWarmHttpDispatcher(): Agent {
  if (!sharedVoiceAgent) {
    sharedVoiceAgent = new Agent({
      connections: 16,
      pipelining: 1,
      keepAliveTimeout: 60_000,
      keepAliveMaxTimeout: 120_000,
      allowH2: true,
    });
  }
  return sharedVoiceAgent;
}

export async function warmFetch(
  url: string,
  init: RequestInit & { dispatcher?: unknown } = {}
): Promise<Response> {
  if (isWarmConnectionsEnabled()) {
    return fetch(url, {
      ...init,
      dispatcher: getWarmHttpDispatcher(),
    } as unknown as RequestInit);
  }
  return fetch(url, init);
}
