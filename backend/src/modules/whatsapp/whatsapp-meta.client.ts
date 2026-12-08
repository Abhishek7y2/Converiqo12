import { env } from '../../config/env';
import { vaultService } from '../vault/vault.service';

export interface MetaSendPayload {
  tenantId: string;
  phoneNumberId: string;
  toPhone: string;
  type: 'TEXT' | 'TEMPLATE' | 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT' | string;
  text?: string;
  mediaUrl?: string;
  templateName?: string;
  languageCode?: string;
  templateComponents?: unknown[];
}

export interface MetaSendResult {
  sent: boolean;
  configured: boolean;
  providerMessageId?: string;
  error?: string;
}

export class WhatsAppMetaClient {
  /**
   * Sends an outbound WhatsApp Cloud API message via Meta Graph API
   * using the tenant's envelope-encrypted WHATSAPP_META credential from Vault.
   */
  async sendMessage(payload: MetaSendPayload): Promise<MetaSendResult> {
    let secret: Record<string, string> | null = null;
    try {
      secret = await vaultService.getDecryptedSecretForProvider(payload.tenantId, 'WHATSAPP_META');
    } catch {
      return {
        sent: false,
        configured: false,
        error: 'Vault master key or WHATSAPP_META credential unavailable',
      };
    }

    const accessToken = secret?.accessToken || secret?.apiKey;
    const phoneNumberId = payload.phoneNumberId || secret?.phoneNumberId;

    if (!accessToken || !phoneNumberId) {
      return {
        sent: false,
        configured: false,
        error: 'WHATSAPP_META accessToken or phoneNumberId not configured in Vault',
      };
    }

    const graphVersion = env.META_GRAPH_API_VERSION || 'v21.0';
    const url = `https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`;

    const body: Record<string, unknown> = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: payload.toPhone.replace(/^\+/, ''),
    };

    const normalizedType = String(payload.type || 'TEXT').toUpperCase();
    if (normalizedType === 'TEMPLATE' && payload.templateName) {
      body.type = 'template';
      body.template = {
        name: payload.templateName,
        language: { code: payload.languageCode || 'en_US' },
        ...(Array.isArray(payload.templateComponents) && payload.templateComponents.length > 0
          ? { components: payload.templateComponents }
          : {}),
      };
    } else if (
      ['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT'].includes(normalizedType) &&
      payload.mediaUrl
    ) {
      const mediaKey = normalizedType.toLowerCase();
      body.type = mediaKey;
      body[mediaKey] = {
        link: payload.mediaUrl,
        ...(mediaKey !== 'audio' && payload.text ? { caption: payload.text } : {}),
      };
    } else {
      body.type = 'text';
      body.text = {
        preview_url: false,
        body: payload.text || '',
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!res.ok) {
      return {
        sent: false,
        configured: true,
        error: data?.error?.message || `Meta Graph API HTTP ${res.status}`,
      };
    }

    const providerMessageId = data?.messages?.[0]?.id;
    return {
      sent: true,
      configured: true,
      providerMessageId,
    };
  }
}

export const whatsAppMetaClient = new WhatsAppMetaClient();
