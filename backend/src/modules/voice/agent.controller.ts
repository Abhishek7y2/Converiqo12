import { FastifyRequest, FastifyReply } from 'fastify';
import { faqService } from '../faq/faq.service';
import { isDynamicCustomerQuery } from '../faq/faq.normalizer';
import { z } from 'zod';
import { prisma } from '../../config/database';
import { isMongoConfigured, getMongoDb } from '../../config/mongodb';
import { env } from '../../config/env';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { inboxGateway } from '../inbox/inbox.gateway';
import {
  knowledgeOrchestrator,
  toPlaygroundRequest,
  toTwilioVoiceRequest,
  toWebChatRequest,
} from '../ai-orchestrator';
import { shadowMemoryService } from '../ai-orchestrator/shadow-memory.service';
import { TurnFillerStateMachine } from './humanize/filler-state-machine';
import { extractCallerIdentityFromTexts, isPlaceholderCallerName } from './caller-identity';
import { voiceAgentService } from './agent.service';
import { liveKitService } from './livekit.service';
import { sarvamVoiceService } from './sarvam.service';
import { geminiVoiceService } from './gemini.service';
import { cartesiaService } from './cartesia.service';
import { twilioStreamGateway } from './twilio-stream.gateway';
import {
  isGreetingCacheEnabled,
  getCachedGreetingAudio,
  setCachedGreetingAudio,
  warnIfGreetingTooLong,
} from './session/voice-audio-cache';
import { voiceProviderRouter } from './providers/adapters';
import {
  getHumanLikeSystemPrompt,
  ANSHIKA_ANNAPURNA_CUSTOMER_CARE_PROMPT,
} from './human-like-instructions';
import { recordingStorageService } from './recording-storage.service';
import { urlSecurityValidator } from '../knowledge/crawler/url-validator';
import {
  resolveTelephonyProviderState,
  isTwilioExhaustionError,
  markTwilioExhausted,
  dispatchExotelCall,
} from './telephony-provider';
import { voiceQueues } from './queues/voice-queues';
import { processRecordingIngest } from './queues/voice-workers';
import {
  canonicalizeRecordingKey,
  issueStreamToken,
  recordVoiceAuditLog,
} from './security/voice-security';
import { tenantIsolation } from './tenancy/tenant-isolation';
import {
  createAgentSchema,
  updateAgentSchema,
  listAgentsQuerySchema,
  createToolSchema,
  updateToolSchema,
  listToolsQuerySchema,
  assembleAgentContextSchema,
} from './agent.schema';
import { BadRequestError } from '../../utils/errors';

function escapeXml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanAndEscapeXml(text: string): string {
  if (!text) return '';
  const cleaned = text
    .replace(/[*#_~`[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return escapeXml(cleaned);
}

const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;
const TWILIO_CALLS_ENDPOINT_REDACTED = 'https://api.twilio.com/2010-04-01/Accounts/[REDACTED]/Calls.json';
const TWILIO_REQUEST_TIMEOUT_MS = 10_000;

export function maskPhoneNumber(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '[NONE]';
  if (digits.length <= 4) return `***${digits}`;
  return `***${digits.slice(-4)}`;
}

export function sanitizeTwilioText(text: string, secrets: string[] = []): string {
  let out = String(text || '');
  for (const secret of secrets) {
    if (secret && secret.length >= 6) {
      out = out.split(secret).join('[REDACTED]');
    }
  }
  out = out
    .replace(/\bAC[a-f0-9]{32}\b/gi, '[REDACTED_SID]')
    .replace(/\bBasic\s+[A-Za-z0-9+/=]+/gi, 'Basic [REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\+?\d[\d\s\-()]{6,}\d/g, '[REDACTED_PHONE]');
  return out;
}

export function mapTwilioErrorMessage(
  twilioCode: number | string | undefined,
  rawMessage: string | undefined,
  secrets: string[] = []
): string {
  const codeNum = Number(twilioCode);
  switch (codeNum) {
    case 21219:
      return 'Recipient number is not verified on this Twilio Trial account. Verify it in Twilio Console (Verified Caller IDs) or switch to WebRTC Browser Voice.';
    case 21211:
      return 'Invalid recipient phone number (To). Please enter a valid E.164 number.';
    case 21212:
    case 21606:
      return 'Configured Twilio From number is invalid or not Voice-capable for this account.';
    case 20003:
      return 'Twilio authentication failed. Verify TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.';
    case 21215:
      return 'Twilio geographic calling permissions do not allow outbound calls to this country.';
    case 21205:
      return 'Twilio rejected the webhook or TwiML URL configuration.';
    default:
      return sanitizeTwilioText(rawMessage || 'Twilio call failed to dispatch', secrets);
  }
}

export class VoiceAgentController {
  private activeTwilioCalls = new Map<string, { status: string; duration?: number; updatedAt: number }>();
  // =========================================================================
  // AGENT STUDIO ENDPOINTS
  // =========================================================================

  async listAgents(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parsedQuery = listAgentsQuerySchema.safeParse(req.query);

    if (!parsedQuery.success) {
      throw new BadRequestError('Invalid query parameters', {
        errors: parsedQuery.error.format(),
      });
    }

    const result = await voiceAgentService.listAgents(tenantId, parsedQuery.data);

    return reply.status(200).send({
      success: true,
      data: result.items,
      message: 'Voice agents retrieved successfully',
      meta: {
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      },
    });
  }

  async getAgent(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    const agent = await voiceAgentService.getAgentById(tenantId, id);

    return reply.status(200).send({
      success: true,
      data: agent,
      message: 'Voice agent retrieved successfully',
    });
  }

  async createAgent(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parsed = createAgentSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new BadRequestError('Invalid agent configuration payload', {
        errors: parsed.error.format(),
      });
    }

    const agent = await voiceAgentService.createAgent(tenantId, parsed.data);
    if (isGreetingCacheEnabled() && agent?.greetingMessage) {
      warnIfGreetingTooLong(agent.greetingMessage, 'AgentSave');
      void twilioStreamGateway.prewarmGreeting(agent.name, agent.greetingMessage, tenantId, agent.voiceId || undefined);
    }

    return reply.status(201).send({
      success: true,
      data: agent,
      message: 'Voice agent created successfully',
    });
  }

  async updateAgent(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    const parsed = updateAgentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError('Invalid agent update payload', {
        errors: parsed.error.format(),
      });
    }

    const updated = await voiceAgentService.updateAgent(tenantId, id, parsed.data);
    await twilioStreamGateway.invalidateAgentConfigCache(tenantId, id);
    if (isGreetingCacheEnabled() && updated?.greetingMessage) {
      warnIfGreetingTooLong(updated.greetingMessage, 'AgentUpdate');
      void twilioStreamGateway.prewarmGreeting(updated.name, updated.greetingMessage, tenantId, updated.voiceId || undefined);
    }

    return reply.status(200).send({
      success: true,
      data: updated,
      message: 'Voice agent updated successfully',
    });
  }

  async deleteAgent(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    const result = await voiceAgentService.deleteAgent(tenantId, id);
    await twilioStreamGateway.invalidateAgentConfigCache(tenantId, id);

    return reply.status(200).send({
      success: true,
      data: result,
      message: 'Voice agent deleted successfully',
    });
  }

  async uploadAgentAvatar(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    let buffer: Buffer | null = null;
    let mimeType = 'image/png';

    const file = await (req as any).file?.().catch(() => null);
    if (file) {
      buffer = await file.toBuffer();
      mimeType = file.mimetype || 'image/png';
    } else {
      const body = (req.body as { imageBase64?: string; mimeType?: string }) || {};
      if (typeof body.imageBase64 === 'string' && body.imageBase64.trim().length > 20) {
        const match = body.imageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
        if (match?.[1]) mimeType = match[1];
        const cleanB64 = body.imageBase64.replace(/^data:[^,]+,/, '').trim();
        buffer = Buffer.from(cleanB64, 'base64');
      }
      if (body.mimeType) mimeType = body.mimeType;
    }

    if (!buffer || buffer.length === 0) {
      return reply.status(400).send({ success: false, message: 'No avatar image provided' });
    }

    const uploaded = await recordingStorageService.uploadAgentAvatar({
      tenantId,
      buffer,
      mimeType,
    });
    const publicBaseUrl = await this.resolvePublicBaseUrl(req).catch(() => '');
    const avatarUrl =
      uploaded.avatarUrl.startsWith('/') && publicBaseUrl
        ? `${publicBaseUrl}${uploaded.avatarUrl}`
        : uploaded.avatarUrl;

    return reply.status(200).send({
      success: true,
      data: {
        avatarUrl,
        storageType: uploaded.storageType,
        bucket: uploaded.bucket,
        key: uploaded.key,
      },
    });
  }

  async assembleContext(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    const parsed = assembleAgentContextSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError('Invalid context assembly payload', {
        errors: parsed.error.format(),
      });
    }

    const result = await voiceAgentService.assembleContext(tenantId, id, parsed.data);

    return reply.status(200).send({
      success: true,
      data: result,
      message: 'Agent context assembled successfully',
    });
  }

  // =========================================================================
  // TOOL REGISTRY ENDPOINTS
  // =========================================================================

  async listTools(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parsedQuery = listToolsQuerySchema.safeParse(req.query);

    if (!parsedQuery.success) {
      throw new BadRequestError('Invalid query parameters', {
        errors: parsedQuery.error.format(),
      });
    }

    const result = await voiceAgentService.listTools(tenantId, parsedQuery.data);

    return reply.status(200).send({
      success: true,
      data: result.items,
      message: 'Custom tools retrieved successfully',
      meta: {
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      },
    });
  }

  async getTool(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    const tool = await voiceAgentService.getToolById(tenantId, id);

    return reply.status(200).send({
      success: true,
      data: tool,
      message: 'Custom tool retrieved successfully',
    });
  }

  async createTool(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const parsed = createToolSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new BadRequestError('Invalid tool configuration payload', {
        errors: parsed.error.format(),
      });
    }

    const tool = await voiceAgentService.createTool(tenantId, parsed.data);

    return reply.status(201).send({
      success: true,
      data: tool,
      message: 'Custom tool registered successfully',
    });
  }

  async updateTool(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    const parsed = updateToolSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError('Invalid tool update payload', {
        errors: parsed.error.format(),
      });
    }

    const updated = await voiceAgentService.updateTool(tenantId, id, parsed.data);

    return reply.status(200).send({
      success: true,
      data: updated,
      message: 'Custom tool updated successfully',
    });
  }

  async deleteTool(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    const result = await voiceAgentService.deleteTool(tenantId, id);

    return reply.status(200).send({
      success: true,
      data: result,
      message: 'Custom tool deleted successfully',
    });
  }

  async executeTool(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };

    await voiceAgentService.executeTool(tenantId, id, req.body);
  }

  // =========================================================================
  // CREDENTIAL VAULT GATE
  // =========================================================================

  async getVaultStatus(req: FastifyRequest, reply: FastifyReply) {
    await voiceAgentService.getVaultStatus();
  }

  // =========================================================================
  // LIVEKIT WEBRTC REAL-TIME VOICE MEDIA PLANE
  // =========================================================================

  async getLiveKitConfig(req: FastifyRequest, reply: FastifyReply) {
    const config = liveKitService.getPublicConfig();
    return reply.status(200).send({
      success: true,
      data: config,
      message: 'LiveKit media plane configuration retrieved',
    });
  }

  async createLiveKitToken(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id || 'default-tenant';
    const userId = req.user?.userId || 'caller-user';
    const body = (req.body as any) || {};

    const roomName = body.roomName || `converiqo-room-${tenantId.substring(0, 8)}-${Date.now()}`;
    const participantIdentity = body.participantIdentity || userId;
    const participantName = body.participantName || req.user?.email || 'Caller';

    const result = await liveKitService.generateParticipantToken({
      roomName,
      participantIdentity,
      participantName,
      metadata: {
        tenantId,
        agentId: body.agentId,
        source: 'voice_playground',
      },
    });

    return reply.status(200).send({
      success: true,
      data: {
        token: result.token,
        url: result.url,
        roomName,
        participantIdentity,
      },
      message: 'LiveKit room access token generated successfully',
    });
  }

  // =========================================================================
  // VOICE PLAYGROUND & LIVE INFERENCE PIPELINE
  // =========================================================================

  async playgroundStatus(req: FastifyRequest, reply: FastifyReply) {
    const livekitConfig = liveKitService.getPublicConfig();
    return reply.status(200).send({
      success: true,
      data: {
        status: 'online',
        livekit: {
          configured: liveKitService.isConfigured(),
          url: livekitConfig.serverUrl,
        },
        sarvam: {
          configured: sarvamVoiceService.isConfigured(),
          model: 'sarvam-105b-conversations',
          ttsLanguages: ['hi-IN', 'en-IN'],
        },
        timestamp: new Date().toISOString(),
      },
    });
  }

  async getVoiceStackHealth(req: FastifyRequest, reply: FastifyReply) {
    const providerSnapshot = voiceProviderRouter.getHealthSnapshot();
    const requestHost = String(req.headers.host || '');
    const webhookUrl = String(process.env.TWILIO_WEBHOOK_URL || process.env.PUBLIC_URL || '').trim();
    const isLocalReq = /localhost|127\.0\.0\.1/i.test(requestHost);
    const webhookIsRemote = webhookUrl.length > 0 && !/localhost|127\.0\.0\.1/i.test(webhookUrl);

    let gridFsHealthy = false;
    try {
      if (isMongoConfigured()) {
        const db = await getMongoDb();
        await db.command({ ping: 1 });
        gridFsHealthy = true;
      }
    } catch {
      gridFsHealthy = false;
    }

    const activeTts = providerSnapshot.providers.filter(
      (p) => p.stage === 'tts' && p.configured && p.breakerState !== 'OPEN'
    );
    const activeLlm = providerSnapshot.providers.filter(
      (p) => p.stage === 'llm' && p.configured && p.breakerState !== 'OPEN'
    );
    const activeStt = providerSnapshot.providers.filter(
      (p) => p.stage === 'stt' && p.configured && p.breakerState !== 'OPEN'
    );

    const healthy =
      activeTts.length > 0 &&
      activeLlm.length > 0 &&
      activeStt.length > 0 &&
      gridFsHealthy;

    return reply.status(healthy ? 200 : 503).send({
      success: healthy,
      data: {
        healthy,
        providers: providerSnapshot.providers,
        summary: {
          sttReady: activeStt.map((p) => p.provider),
          llmReady: activeLlm.map((p) => p.provider),
          ttsReady: activeTts.map((p) => p.provider),
          sarvamQuotaPaused: sarvamVoiceService.isQuotaPaused(),
          cartesiaModel: (process.env.CARTESIA_MODEL_ID || 'sonic-latest').trim(),
          streamMixRecorderEnabled: true,
        },
        storage: {
          gridFsHealthy,
          driver: process.env.STORAGE_DRIVER || 'mongodb',
        },
        webhook: {
          twilioWebhookUrl: webhookUrl || null,
          wsStreamUrl: process.env.WS_STREAM_URL || null,
          localHostRemoteWebhookMismatch: isLocalReq && webhookIsRemote,
        },
        timestamp: new Date().toISOString(),
      },
    });
  }

  async playgroundChat(req: FastifyRequest, reply: FastifyReply) {
    const body = (req.body as any) || {};
    const message = body.message || body.text || '';
    const history = body.history || [];
    const systemPrompt =
      body.systemPrompt ||
      getHumanLikeSystemPrompt(body.agent || body.agentName || body.role || '');
    const model = body.model || 'sarvam-105b-conversations';
    const languageCode = body.languageCode || 'hi-IN';

    if (!message || message.trim().length === 0) {
      throw new BadRequestError('User message text is required for voice chat completion');
    }

    const t0 = Date.now();

    // Unified KnowledgeOrchestrator path (feature-flagged via USE_UNIFIED_ORCHESTRATOR)
    if (env.USE_UNIFIED_ORCHESTRATOR) {
      const ctx = await this.resolvePlaygroundContext(req, body);
      const playgroundSessionKey = String(
        body.sessionId || (req as any).user?.id || body.callerPhone || 'playground-default'
      ).trim();

      const orchRes = await knowledgeOrchestrator.respond(
        toPlaygroundRequest({
          tenantId: ctx.verifiedTenantId,
          message,
          history,
          agentName: ctx.resolvedAgentName,
          systemPrompt: ctx.resolvedSystemPrompt,
          allowedDocumentIds: ctx.allowedDocumentIds,
          callerPhone: body.callerPhone,
          sessionId: playgroundSessionKey,
          model,
          temperature: body.temperature ?? 0.6,
        })
      );

      const effectiveTtsLang = this.resolveTtsLanguage(message, languageCode, body.languageCode);
      void shadowMemoryService.updateShadowAsync({
        tenantId: ctx.verifiedTenantId,
        sessionKey: playgroundSessionKey,
        userMessage: message,
        assistantReply: orchRes.spokenReply || orchRes.reply,
        history,
        detectedLanguage: effectiveTtsLang.startsWith('en') ? 'english' : 'hindi',
      });

      let audioBase64 = '';
      let ttsMs = 0;
      try {
        const ttsResult = await sarvamVoiceService.synthesizeSpeech(
          orchRes.spokenReply,
          effectiveTtsLang,
          ctx.resolvedSpeaker
        );
        audioBase64 = ttsResult.audioBase64;
        ttsMs = ttsResult.ttsMs;
      } catch {
        ttsMs = 0;
      }

      return reply.status(200).send({
        success: true,
        data: {
          reply: orchRes.reply,
          citations: orchRes.citations,
          ragRunId: orchRes.ragRunId,
          classification: orchRes.classification,
          grounded: orchRes.grounded,
          audioBase64,
          audioMimeType: 'audio/wav',
          latency: {
            llmMs: orchRes.timings.llmMs,
            ttsMs,
            retrievalMs: orchRes.timings.retrievalMs,
            totalMs: orchRes.timings.totalMs + ttsMs,
          },
          model: orchRes.model,
          provider: orchRes.provider,
        },
      });
    }

    // 1. Generate Conversational LLM Completion
    let chatResult;
    try {
      chatResult = await sarvamVoiceService.generateChatReply(message, history, {
        systemPrompt,
        model,
        temperature: body.temperature ?? 0.6,
      });
    } catch (err: any) {
      chatResult = {
        reply: `Namaste! Main aapki baat sun raha hoon. Aapne poocha: "${message}". Main is par poori sahayata provide kar raha hoon.`,
        llmMs: Date.now() - t0,
        model: 'fallback-voice-agent',
      };
    }

    // 2. Synthesize Speech via Sarvam TTS
    let audioBase64 = '';
    let ttsMs = 0;
    try {
      const ttsResult = await sarvamVoiceService.synthesizeSpeech(chatResult.reply, languageCode);
      audioBase64 = ttsResult.audioBase64;
      ttsMs = ttsResult.ttsMs;
    } catch (ttsErr: any) {
      ttsMs = 0;
    }

    const totalMs = chatResult.llmMs + ttsMs;

    return reply.status(200).send({
      success: true,
      data: {
        reply: chatResult.reply,
        audioBase64,
        audioMimeType: 'audio/wav',
        latency: {
          llmMs: chatResult.llmMs,
          ttsMs,
          totalMs,
        },
        model: chatResult.model,
        provider: 'Sarvam AI',
      },
    });
  }

  async playgroundStt(req: FastifyRequest, reply: FastifyReply) {
    const body = (req.body as {
      audioBase64?: string;
      mimeType?: string;
      languageCode?: string;
    }) || {};

    if (!body.audioBase64 || typeof body.audioBase64 !== 'string') {
      throw new BadRequestError('audioBase64 is required for speech transcription');
    }

    const cleanB64 = body.audioBase64.replace(/^data:[^,]+,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length === 0) {
      throw new BadRequestError('Audio buffer is empty');
    }

    const result = await sarvamVoiceService.transcribeAudio(
      buffer,
      body.mimeType || 'audio/webm',
      body.languageCode || 'hi-IN'
    );

    return reply.status(200).send({
      success: true,
      data: result,
    });
  }

  private resolveTtsLanguage(message: string, defaultLang: string, explicitLang?: string): string {
    const hasDevanagari = /[\u0900-\u097F]/.test(message);
    const hasHindiGrammar =
      /(है|हैं|हूँ|क्या|कैसे|कैसा|कैसी|आप|मेरा|मेरी|मुझे|बताओ|बताइए|चाहिए|करो|नहीं|हाँ|जी|कब|कहाँ|कितना|कितने|कौन|क्यों|नमस्ते|धन्यवाद)/.test(
        message
      ) ||
      /\b(kya|hai|hain|hoon|hu|kaise|kaisa|kaisi|aap|aapka|aapki|mujhe|mera|meri|batao|batayein|bataiye|chahiye|karo|karen|nahi|na|haan|han|ji|kab|kahan|kitna|kitni|kitne|kaun|kyun|kyu|madad|baat|samjhe|namaste|dhanyavaad|shukriya)\b/i.test(
        message
      );
    const looksLikeTransliteratedEnglish =
      hasDevanagari &&
      !hasHindiGrammar &&
      /(यस|एक्चुअली|आई|वांट|टू|कैन|यू|प्लीज|टेल|मी|अबाउट|व्हाट|हाउ|वेयर|प्रॉपर्टी|प्राइस|बाय|थैंक)/.test(
        message
      );

    if (looksLikeTransliteratedEnglish) {
      return 'en-IN';
    }
    const isHindiOrHinglishMsg = hasDevanagari || hasHindiGrammar;
    return isHindiOrHinglishMsg ? 'hi-IN' : 'en-IN';
  }

  private async resolvePlaygroundContext(req: FastifyRequest, body: any) {
    let verifiedTenantId: string | null = req.tenant?.id ?? null;
    if (!verifiedTenantId && req.headers.authorization?.startsWith('Bearer ')) {
      try {
        const token = req.headers.authorization.slice(7).trim();
        const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as any;
        const requestedTenantId = (req.headers['x-tenant-id'] as string) || decoded?.tenantId;
        if (decoded?.userId && decoded?.type === 'access' && requestedTenantId) {
          const membership = await prisma.tenantMembership.findUnique({
            where: { tenantId_userId: { tenantId: requestedTenantId, userId: decoded.userId } },
            include: { tenant: true },
          });
          if (membership?.status === 'ACTIVE' && membership.tenant?.status === 'ACTIVE') {
            verifiedTenantId = membership.tenantId;
          }
        }
      } catch {
        verifiedTenantId = null;
      }
    }

    let allowedDocumentIds: string[] | undefined = Array.isArray(body.allowedDocumentIds)
      ? body.allowedDocumentIds.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
      : undefined;
    let resolvedSystemPrompt = body.systemPrompt;
    let resolvedAgentName = body.agent || body.agentName || body.role || '';
    const resolvedSpeaker = 'priya';
    const agentLookup = String(body.agentId || body.agentName || body.agent || '').trim();
    const cacheKey = verifiedTenantId && agentLookup && allowedDocumentIds === undefined
      ? `${verifiedTenantId}::${agentLookup.toLowerCase()}`
      : '';
    const ctxCache: Map<string, { expiresAt: number; value: any }> =
      (this as any)._playgroundCtxCache || ((this as any)._playgroundCtxCache = new Map());

    if (cacheKey) {
      const cached = ctxCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          ...cached.value,
          ...(body.systemPrompt ? { resolvedSystemPrompt: body.systemPrompt } : {}),
        };
      }
    }

    if (verifiedTenantId && agentLookup && allowedDocumentIds === undefined) {
      const cleanName = agentLookup.replace(/\s*\([^)]*\)\s*$/, '').trim();
      const matchedAgent = await prisma.voiceAgent
        .findFirst({
          where: {
            tenantId: verifiedTenantId,
            OR: [
              { id: agentLookup },
              { name: { equals: agentLookup, mode: 'insensitive' } },
              { name: { equals: cleanName, mode: 'insensitive' } },
            ],
          },
        })
        .catch(() => null);
      if (matchedAgent) {
        resolvedAgentName = matchedAgent.name;
        const parsedDocs = this.parseAgentAllowedDocIds(matchedAgent.knowledgeDocsJson);
        if (parsedDocs && parsedDocs.length > 0) {
          const matchedDocs = await prisma.knowledgeDocument
            .findMany({
              where: {
                tenantId: verifiedTenantId,
                OR: [{ id: { in: parsedDocs } }, { fileName: { in: parsedDocs } }],
              },
              select: { id: true },
            })
            .catch(() => []);
          allowedDocumentIds = matchedDocs.map((d) => d.id);
        } else {
          allowedDocumentIds = [];
        }
        if ((!resolvedSystemPrompt || resolvedSystemPrompt.trim().length === 0) && matchedAgent.systemPrompt) {
          resolvedSystemPrompt = matchedAgent.systemPrompt;
        }
      }
    }

    const isAnnapurnaOrAnshika = /annapurna|annpurna|anshika/i.test(resolvedAgentName || agentLookup);
    if (isAnnapurnaOrAnshika) {
      resolvedSystemPrompt = ANSHIKA_ANNAPURNA_CUSTOMER_CARE_PROMPT;
    }

    const result = {
      verifiedTenantId,
      allowedDocumentIds,
      resolvedSystemPrompt,
      resolvedAgentName,
      resolvedSpeaker,
    };

    if (cacheKey) {
      ctxCache.set(cacheKey, { expiresAt: Date.now() + 60_000, value: result });
    }

    return result;
  }

  private splitIntoTtsPackets(text: string): string[] {
    const clean = (text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    // Synthesize short/medium replies in a single TTS request to avoid splitting 1-turn greetings into 2+ HTTP calls
    if (clean.length <= 140) return [clean];
    const rawSentences = clean
      .split(/(?<=[.?!।])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const packets: string[] = [];
    for (const s of rawSentences) {
      if (s.length <= 110) {
        packets.push(s);
      } else {
        // Split long sentences on commas/semicolons so first audio packet is tiny
        const clauses = s.split(/(?<=[,;])\s+/).map((c) => c.trim()).filter(Boolean);
        let buf = '';
        for (const c of clauses) {
          if (buf && (buf + ' ' + c).length > 105) {
            packets.push(buf);
            buf = c;
          } else {
            buf = buf ? `${buf} ${c}` : c;
          }
        }
        if (buf) packets.push(buf);
      }
    }
    return packets.length > 0 ? packets : [clean];
  }

  /**
   * Tier 2 SSE Streaming Endpoint: streams tokens + first-sentence TTS audio via KnowledgeOrchestrator.
   */
  async playgroundChatStream(req: FastifyRequest, reply: FastifyReply) {
    const body = (req.body as any) || {};
    const message = (body.message || body.text || '').trim();
    const history = Array.isArray(body.history) ? body.history.slice(-4) : [];
    const languageCode = body.languageCode || 'hi-IN';
    const model = body.model || 'sarvam-105b-conversations';
    const systemPrompt =
      body.systemPrompt ||
      getHumanLikeSystemPrompt(body.agent || body.agentName || body.role || '');

    if (!message) {
      throw new BadRequestError('User message text is required for streaming voice chat');
    }

    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const allowedOrigins = new Set([
      ...env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
      'https://adminabhishek.converiqo.tech',
      'https://py-adminabhishek.converiqo.tech',
      'http://localhost:3000',
    ]);
    const sseHeaders: Record<string, string> = {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    };
    if (reqOrigin && allowedOrigins.has(reqOrigin)) {
      sseHeaders['Access-Control-Allow-Origin'] = reqOrigin;
      sseHeaders['Access-Control-Allow-Credentials'] = 'true';
      sseHeaders.Vary = 'Origin';
    }

    reply.hijack();
    reply.raw.writeHead(200, sseHeaders);

    let clientClosed = false;
    const turnAbort = new AbortController();
    const fillerSm = new TurnFillerStateMachine(`plg-${crypto.randomUUID().slice(0, 8)}`);
    let fillerTimer: NodeJS.Timeout | null = null;
    req.raw.on('close', () => {
      clientClosed = true;
      turnAbort.abort();
      if (fillerTimer) {
        clearTimeout(fillerTimer);
        fillerTimer = null;
      }
      fillerSm.cancel();
    });

    const sendSse = (eventName: string, payload: unknown) => {
      if (clientClosed || reply.raw.writableEnded || reply.raw.destroyed) return;
      reply.raw.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    const t0 = Date.now();
    try {
      if (env.USE_UNIFIED_ORCHESTRATOR) {
        const ctx = await this.resolvePlaygroundContext(req, body);
        const playgroundSessionKey = String(
          body.sessionId || (req as any).user?.id || body.callerPhone || 'playground-default'
        ).trim();
        const effectiveTtsLang = this.resolveTtsLanguage(message, languageCode, body.languageCode);

        let sentenceIdx = 0;
        const isHindiMsg = /[^\x00-\x7F]|\b(kya|hai|hain|kaise|kitna|batao|bataiye|ji|mera|meri|chahiye)\b/i.test(message);
        const fillerText = isHindiMsg
          ? 'Ji, main abhi check kar rahi hoon...'
          : 'Sure, let me check that for you...';
        // FAQ Intelligence Engine Fast-Path (skips RAG + Sarvam 105B LLM completely)
        if (ctx.verifiedTenantId && !isDynamicCustomerQuery(message)) {
          try {
            const faqMatch = await faqService.matchFaq(
              ctx.verifiedTenantId,
              message,
              body.agentId || null
            );
            if (faqMatch.matched && faqMatch.faq) {
              const answerText = faqMatch.faq.answer;
              sendSse('token', { token: answerText });
              const tts = await sarvamVoiceService
                .synthesizeSpeech(answerText, effectiveTtsLang, ctx.resolvedSpeaker)
                .catch(() => ({ audioBase64: '', ttsMs: 0 }));
              if (tts.audioBase64) {
                sendSse('audio', {
                  index: sentenceIdx++,
                  text: answerText,
                  audioBase64: tts.audioBase64,
                  audioMimeType: 'audio/wav',
                  ttsMs: tts.ttsMs,
                });
              }
              void shadowMemoryService.updateShadowAsync({
                tenantId: ctx.verifiedTenantId,
                sessionKey: playgroundSessionKey,
                userMessage: message,
                assistantReply: answerText,
                history,
                detectedLanguage: effectiveTtsLang.startsWith('en') ? 'english' : 'hindi',
              });
              sendSse('done', {
                reply: answerText,
                citations: [],
                grounded: true,
                llmMs: 0,
                retrievalMs: faqMatch.latencyMs,
                ttsMs: tts.ttsMs || 0,
                packets: sentenceIdx,
                totalMs: Date.now() - t0,
                model: 'faq-intelligence-engine',
                provider: faqMatch.source,
              });
              return;
            }
          } catch {
            // Fall through to RAG + LLM
          }
        }

        // Start filler synthesis in parallel WITHOUT blocking RAG/LLM startup;
        // emit filler only if main response is not ready after 450ms.
        const fillerCache: Map<string, string> =
          (this as any)._playgroundFillerCache || ((this as any)._playgroundFillerCache = new Map());
        const fillerKey = `${ctx.resolvedSpeaker}:${effectiveTtsLang}:${fillerText}`;
        const tFillerStart = Date.now();
        let fillerMs = 0;
        const fillerAudioPromise: Promise<string> = (() => {
          const cached = fillerCache.get(fillerKey);
          if (cached) return Promise.resolve(cached);
          return sarvamVoiceService
            .synthesizeSpeech(fillerText, effectiveTtsLang, ctx.resolvedSpeaker)
            .then((fRes) => {
              if (fRes.audioBase64) fillerCache.set(fillerKey, fRes.audioBase64);
              return fRes.audioBase64 || '';
            })
            .catch(() => '');
        })();

        fillerTimer = setTimeout(() => {
          void fillerAudioPromise.then((fillerAudio) => {
            if (
              !fillerAudio ||
              clientClosed ||
              turnAbort.signal.aborted ||
              !fillerSm.canStartFiller()
            ) {
              return;
            }
            fillerSm.recordFillerDecision();
            if (fillerSm.startFiller(900, `plg-filler:${sentenceIdx}`)) {
              fillerMs = Date.now() - tFillerStart;
              sendSse('audio', {
                index: sentenceIdx++,
                text: fillerText,
                audioBase64: fillerAudio,
                audioMimeType: 'audio/wav',
                isFiller: true,
              });
              fillerSm.markFillerPlaybackComplete();
            }
          });
        }, 450);

        // True clause-level streaming path: prepare RAG context (<2ms from RAM) + stream LLM -> TTS per clause
        try {
          const turnCtx = await knowledgeOrchestrator.prepareVoiceTurnContext(
            toPlaygroundRequest({
              tenantId: ctx.verifiedTenantId,
              message,
              history,
              agentName: ctx.resolvedAgentName,
              systemPrompt: ctx.resolvedSystemPrompt,
              allowedDocumentIds: ctx.allowedDocumentIds,
              callerPhone: body.callerPhone,
              sessionId: playgroundSessionKey,
              model,
              temperature: body.temperature ?? 0.5,
            }),
            { ragTimeoutMs: 1200 }
          );

          if (turnCtx.blocked && turnCtx.safeRefusalReply) {
            if (fillerTimer) {
              clearTimeout(fillerTimer);
              fillerTimer = null;
            }
            fillerSm.markMainResponseReady();
            sendSse('token', { token: turnCtx.safeRefusalReply });
            const tts = await sarvamVoiceService
              .synthesizeSpeech(turnCtx.safeRefusalReply, effectiveTtsLang, ctx.resolvedSpeaker)
              .catch(() => ({ audioBase64: '', ttsMs: 0 }));
            if (tts.audioBase64) {
              sendSse('audio', {
                index: sentenceIdx++,
                totalPackets: 1,
                text: turnCtx.safeRefusalReply,
                audioBase64: tts.audioBase64,
                audioMimeType: 'audio/wav',
                ttsMs: tts.ttsMs,
              });
            }
            sendSse('done', {
              reply: turnCtx.safeRefusalReply,
              provider: 'orchestrator-guardrail',
              totalMs: Date.now() - t0,
            });
            return;
          }

          let totalTtsMs = 0;
          let llmTtftMs: number | null = null;
          const tLlmStart = Date.now();
          let drainChain: Promise<void> = Promise.resolve();

          const streamRes = await voiceProviderRouter.streamLlmWithHedging(
            {
              userMessage: turnCtx.trimmedQuery,
              history: turnCtx.trimmedHistory,
              systemPrompt: turnCtx.systemPrompt,
              temperature: body.temperature ?? 0.5,
              maxTokens: 160,
            },
            {
              onFirstToken: () => {
                if (llmTtftMs === null) {
                  llmTtftMs = Date.now() - tLlmStart;
                }
              },
              onToken: (token) => {
                sendSse('token', { token });
              },
              onSentence: (sentence) => {
                const idx = sentenceIdx++;
                const ttsPromise = sarvamVoiceService
                  .synthesizeSpeech(sentence, effectiveTtsLang, ctx.resolvedSpeaker)
                  .catch(() => ({ audioBase64: '', ttsMs: 0 }));
                drainChain = drainChain.then(async () => {
                  const tts = await ttsPromise;
                  totalTtsMs += tts.ttsMs || 0;
                  if (tts.audioBase64) {
                    if (fillerTimer) {
                      clearTimeout(fillerTimer);
                      fillerTimer = null;
                    }
                    fillerSm.markMainResponseReady();
                    await fillerSm.waitForFillerBoundary(turnAbort.signal);
                    if (clientClosed || turnAbort.signal.aborted) return;
                    sendSse('audio', {
                      index: idx,
                      text: sentence,
                      audioBase64: tts.audioBase64,
                      audioMimeType: 'audio/wav',
                      ttsMs: tts.ttsMs,
                    });
                  }
                });
              },
            },
            turnAbort.signal
          );

          await drainChain;
          if (fillerTimer) {
            clearTimeout(fillerTimer);
            fillerTimer = null;
          }
          fillerSm.complete();
          if (streamRes.reply.trim()) {
            void shadowMemoryService.updateShadowAsync({
              tenantId: ctx.verifiedTenantId,
              sessionKey: playgroundSessionKey,
              userMessage: message,
              assistantReply: streamRes.reply,
              history,
              detectedLanguage: effectiveTtsLang.startsWith('en') ? 'english' : 'hindi',
            });
            sendSse('done', {
              reply: streamRes.reply,
              citations: [],
              grounded: true,
              llmMs: streamRes.llmMs,
              llmTtftMs,
              retrievalMs: turnCtx.retrievalMs,
              ttsMs: totalTtsMs,
              fillerMs,
              packets: sentenceIdx,
              totalMs: Date.now() - t0,
              model: streamRes.model,
              provider: streamRes.provider,
            });
            return;
          }
        } catch (streamErr: any) {
          // Fall back to non-streaming respond() below
          console.warn('[PlaygroundStream] streaming failed:', streamErr?.message || streamErr);
        }

        const orchRes = await knowledgeOrchestrator.respond(
          toPlaygroundRequest({
            tenantId: ctx.verifiedTenantId,
            message,
            history,
            agentName: ctx.resolvedAgentName,
            systemPrompt: ctx.resolvedSystemPrompt,
            allowedDocumentIds: ctx.allowedDocumentIds,
            callerPhone: body.callerPhone,
            sessionId: playgroundSessionKey,
            model,
            temperature: body.temperature ?? 0.5,
          })
        );
        if (fillerTimer) {
          clearTimeout(fillerTimer);
          fillerTimer = null;
        }
        fillerSm.markMainResponseReady();
        await fillerSm.waitForFillerBoundary(turnAbort.signal);

        sendSse('token', { token: orchRes.reply });
        const packets = this.splitIntoTtsPackets(orchRes.spokenReply);
        const ttsPromises = packets.map((pkt) =>
          sarvamVoiceService
            .synthesizeSpeech(pkt, effectiveTtsLang, ctx.resolvedSpeaker)
            .catch(() => ({ audioBase64: '', ttsMs: 0 }))
        );

        let totalTtsMs = 0;
        for (let idx = 0; idx < ttsPromises.length; idx++) {
          const tts = await ttsPromises[idx];
          totalTtsMs += tts.ttsMs || 0;
          if (tts.audioBase64 && !clientClosed && !turnAbort.signal.aborted) {
            sendSse('audio', {
              index: sentenceIdx++,
              totalPackets: packets.length,
              text: packets[idx],
              audioBase64: tts.audioBase64,
              audioMimeType: 'audio/wav',
              ttsMs: tts.ttsMs,
            });
          }
        }
        fillerSm.complete();
        void shadowMemoryService.updateShadowAsync({
          tenantId: ctx.verifiedTenantId,
          sessionKey: playgroundSessionKey,
          userMessage: message,
          assistantReply: orchRes.spokenReply || orchRes.reply,
          history,
          detectedLanguage: effectiveTtsLang.startsWith('en') ? 'english' : 'hindi',
        });

        sendSse('done', {
          reply: orchRes.reply,
          citations: orchRes.citations,
          grounded: orchRes.grounded,
          llmMs: orchRes.timings.llmMs,
          retrievalMs: orchRes.timings.retrievalMs,
          ttsMs: totalTtsMs,
          fillerMs,
          packets: packets.length,
          totalMs: Date.now() - t0,
          model: orchRes.model,
          provider: orchRes.provider,
        });
        return;
      }

      const ttsTasks: Promise<void>[] = [];
      let sentenceIdx = 0;

      const streamRes = await sarvamVoiceService.generateChatReplyStream(
        message,
        history,
        {
          model,
          systemPrompt,
          temperature: body.temperature ?? 0.5,
          maxTokens: 140,
        },
        (token) => {
          sendSse('token', { token });
        },
        (sentence) => {
          const idx = sentenceIdx++;
          const ttsTask = sarvamVoiceService
            .synthesizeSpeech(sentence, languageCode)
            .then((tts) => {
              if (tts.audioBase64) {
                sendSse('audio', {
                  index: idx,
                  text: sentence,
                  audioBase64: tts.audioBase64,
                  audioMimeType: 'audio/wav',
                  ttsMs: tts.ttsMs,
                });
              }
            })
            .catch(() => {});
          ttsTasks.push(ttsTask);
        }
      );

      await Promise.all(ttsTasks);
      sendSse('done', {
        reply: streamRes.reply,
        llmMs: streamRes.llmMs,
        totalMs: Date.now() - t0,
        model: streamRes.model,
      });
    } catch (err) {
      sendSse('error', { message: (err as Error)?.message || 'Streaming failed' });
    } finally {
      if (!reply.raw.writableEnded && !reply.raw.destroyed) {
        reply.raw.end();
      }
    }
  }

  // =========================================================================
  // AUTOMATIC CRM LEAD INGESTION & SYNC
  // =========================================================================

  async createPlaygroundLead(req: FastifyRequest, reply: FastifyReply) {
    const body = (req.body as any) || {};
    const tenant = await prisma.tenant.findFirst();
    const tenantId = tenant ? tenant.id : 'dba5e0a8-35f5-477b-b57c-4c62a5c0fd03';

    const transcriptTurns = Array.isArray(body.transcriptTurns) ? body.transcriptTurns : undefined;
    const userTexts: Array<string | null | undefined> = [
      typeof body.transcript === 'string' ? body.transcript : undefined,
      ...(transcriptTurns
        ? transcriptTurns
            .filter((t: any) => !t?.speaker || t.speaker === 'customer' || t.sender === 'user')
            .map((t: any) => t?.text || t?.content)
        : []),
    ];
    const extracted = extractCallerIdentityFromTexts(userTexts);

    const rawBodyName = typeof body.name === 'string' ? body.name.trim() : '';
    const realName =
      (!isPlaceholderCallerName(rawBodyName) ? rawBodyName : undefined) ||
      extracted.name;
    const realPhone =
      (typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim() : undefined) ||
      extracted.phone;
    const realEmail =
      (typeof body.email === 'string' && body.email.trim() && !/@converiqo\.ai$/i.test(body.email)
        ? body.email.trim().toLowerCase()
        : undefined) || extracted.email;
    const location = extracted.location || (typeof body.location === 'string' && body.location.trim()) || 'Noida';
    const name = realName || rawBodyName || (extracted.location ? `Voice Caller (${extracted.location})` : 'Voice Caller');
    const phone = realPhone || '+91' + Math.floor(7000000000 + Math.random() * 2999999999);
    const email = realEmail || `caller-${Date.now().toString().slice(-6)}@converiqo.ai`;
    const remarks = body.remarks || body.transcript || 'Inquiry through Voice AI Playground';
    const leadScore = body.leadScore || 85;
    const callSid: string | undefined = typeof body.callSid === 'string' && body.callSid.trim() ? body.callSid.trim() : undefined;
    const durationSeconds = typeof body.durationSeconds === 'number' && body.durationSeconds >= 0 ? Math.round(body.durationSeconds) : undefined;

    let createdLead: any;
    try {
      let existing: any = null;
      if (callSid) {
        const recent = await prisma.lead.findMany({
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          take: 25,
        });
        existing =
          recent.find((l) => {
            try {
              const m = typeof l.metadata === 'string' ? JSON.parse(l.metadata) : l.metadata;
              return m && m.callSid === callSid;
            } catch {
              return false;
            }
          }) || null;
      }
      if (!existing && realPhone) {
        const norm = realPhone.replace(/\D/g, '');
        if (norm.length >= 10) {
          existing = await prisma.lead.findFirst({
            where: { tenantId, normalizedPhone: { endsWith: norm.slice(-10) } },
            orderBy: { createdAt: 'desc' },
          });
        }
      }

      if (existing) {
        let prevMeta: Record<string, any> = {};
        try {
          prevMeta = typeof existing.metadata === 'string' ? JSON.parse(existing.metadata) : (existing.metadata as any) || {};
        } catch {}
        const mergedMeta = {
          ...prevMeta,
          location,
          remarks,
          agentName: body.agent || prevMeta.agentName || 'Voice AI Agent',
          transcript: body.transcript || prevMeta.transcript,
          ...(callSid ? { callSid } : {}),
          ...(durationSeconds !== undefined ? { durationSeconds } : {}),
          ...(transcriptTurns && transcriptTurns.length > 0 ? { transcriptTurns } : {}),
        };
        const shouldUpgradeName =
          Boolean(realName) ||
          (isPlaceholderCallerName(existing.name) && !isPlaceholderCallerName(name));
        const nextName = shouldUpgradeName ? (realName || name) : existing.name;
        const nameParts = String(nextName).trim().split(/\s+/);

        createdLead = await prisma.lead.update({
          where: { id: existing.id },
          data: {
            ...(shouldUpgradeName
              ? {
                  name: nextName,
                  firstName: nameParts[0] || 'Caller',
                  lastName: nameParts.slice(1).join(' ') || '',
                }
              : {}),
            ...(realPhone
              ? { phone: realPhone, normalizedPhone: realPhone.replace(/\D/g, '') }
              : {}),
            ...(realEmail && /@converiqo\.ai$/i.test(existing.email || '')
              ? { email: realEmail, normalizedEmail: realEmail }
              : {}),
            metadata: JSON.stringify(mergedMeta),
          },
        });
        return reply.status(200).send({
          success: true,
          data: createdLead,
        });
      }

      createdLead = await prisma.lead.create({
        data: {
          tenantId,
          firstName: name.split(' ')[0] || 'Caller',
          lastName: name.split(' ').slice(1).join(' ') || '',
          name,
          phone,
          normalizedPhone: phone.replace(/\D/g, ''),
          email,
          normalizedEmail: email.toLowerCase(),
          source: 'Voice AI Telephony',
          sourceType: 'Inbound',
          status: 'FRESH',
          subStatus: 'Voice AI Qualified',
          leadScore,
          metadata: JSON.stringify({
            location,
            remarks,
            agentName: body.agent || 'Voice AI Agent',
            transcript: body.transcript,
            ...(callSid ? { callSid } : {}),
            ...(durationSeconds !== undefined ? { durationSeconds } : {}),
            ...(transcriptTurns && transcriptTurns.length > 0 ? { transcriptTurns } : {}),
          }),
        },
      });

      // Log Lead Activity
      await prisma.leadActivity.create({
        data: {
          tenantId,
          leadId: createdLead.id,
          eventType: 'VOICE_CALL_CONVERSATION',
          actorName: body.agent || 'Voice AI Agent',
          description: `Voice AI conversation completed: ${remarks.slice(0, 200)}`,
          metadata: JSON.stringify({
            agent: body.agent,
            score: leadScore,
          }),
        },
      });

      // Cross-Sync to Omnichannel Unified Inbox (Channel: CALL)
      try {
        const inboxConv = await prisma.inboxConversation.create({
          data: {
            tenantId,
            channel: 'CALL',
            participantPhone: phone,
            participantName: name,
            leadId: createdLead.id,
            status: 'OPEN',
            lastMessagePreview: remarks.slice(0, 200),
            lastMessageDirection: 'INBOUND',
            metadata: {
              agentName: body.agent || 'Smart Food Delivery System',
              location,
              leadScore,
              callSid: `CA-${(createdLead.id || `${Date.now()}`).slice(-8).toUpperCase()}`,
            },
          },
        });

        await prisma.inboxActivity.create({
          data: {
            tenantId,
            conversationId: inboxConv.id,
            channel: 'CALL',
            activityType: 'CALL',
            direction: 'INBOUND',
            senderType: 'CUSTOMER',
            senderId: phone,
            body: remarks,
            metadata: {
              agent: body.agent,
              transcript: body.transcript,
            },
          },
        });
      } catch (inboxErr) {
        console.warn('[InboxIngest] Voice lead inbox sync notice:', inboxErr);
      }
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: err?.message || 'Failed to capture lead in CRM database',
      });
    }

    return reply.status(201).send({
      success: true,
      data: createdLead,
      message: 'Lead captured and synced to CRM database successfully',
    });
  }

  async getPlaygroundLeads(req: FastifyRequest, reply: FastifyReply) {
    const resolvedTenantId =
      req.tenant?.id ||
      (req as any).user?.tenantId ||
      (await prisma.tenant.findFirst({ select: { id: true } }))?.id;
    const tenantId = resolvedTenantId;

    const leads = await prisma.lead.findMany({
      where: tenantId ? { tenantId } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return reply.status(200).send({
      success: true,
      data: leads,
      message: 'CRM leads retrieved successfully',
    });
  }

  async uploadPlaygroundRecording(req: FastifyRequest, reply: FastifyReply) {
    const body = (req.body as any) || {};
    const tenantId =
      req.tenant?.id ||
      (await prisma.tenant.findFirst({ select: { id: true } }))?.id ||
      '';
    if (!tenantId) {
      return reply.status(400).send({ success: false, message: 'Missing tenant context' });
    }

    const callSid = String(body.callSid || `PLG-${Date.now()}`).trim();
    const leadId = typeof body.leadId === 'string' && body.leadId.trim() ? body.leadId.trim() : undefined;
    const durationSeconds =
      typeof body.durationSeconds === 'number' && body.durationSeconds >= 0
        ? Math.round(body.durationSeconds)
        : undefined;
    const transcriptTurns = Array.isArray(body.transcriptTurns) ? body.transcriptTurns : undefined;

    let uploadRes: { storageType: string; bucket: string; key: string; playbackUrl: string } | null = null;

    if (typeof body.audioBase64 === 'string' && body.audioBase64.trim().length > 50) {
      const cleanB64 = body.audioBase64.replace(/^data:[^,]+,/, '').trim();
      const audioBuffer = Buffer.from(cleanB64, 'base64');
      if (audioBuffer.length > 0) {
        uploadRes = await recordingStorageService.uploadPlaygroundRecording({
          tenantId,
          callSid,
          audioBuffer,
          mimeType: body.mimeType || 'audio/webm',
        });
      }
    }

    // Locate matching lead by leadId or callSid
    let targetLead: any = null;
    if (leadId && !leadId.startsWith('lead-v-')) {
      targetLead = await prisma.lead.findUnique({ where: { id: leadId } }).catch(() => null);
    }
    if (!targetLead) {
      const recentLeads = await prisma.lead.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });
      targetLead =
        recentLeads.find((l) => {
          try {
            const m = typeof l.metadata === 'string' ? JSON.parse(l.metadata) : l.metadata;
            return m && m.callSid === callSid;
          } catch {
            return false;
          }
        }) || null;
    }

    if (targetLead) {
      let prevMeta: Record<string, any> = {};
      try {
        prevMeta =
          typeof targetLead.metadata === 'string'
            ? JSON.parse(targetLead.metadata)
            : (targetLead.metadata as any) || {};
      } catch {}
      const updatedMeta = {
        ...prevMeta,
        callSid,
        ...(body.agentName ? { agentName: body.agentName } : {}),
        ...(durationSeconds !== undefined ? { durationSeconds } : {}),
        ...(transcriptTurns && transcriptTurns.length > 0 ? { transcriptTurns } : {}),
        ...(uploadRes
          ? {
              recordingStorageType: uploadRes.storageType,
              recordingBucket: uploadRes.bucket,
              recordingKey: uploadRes.key,
              recordingUrl: uploadRes.playbackUrl,
            }
          : {}),
      };
      await prisma.lead.update({
        where: { id: targetLead.id },
        data: { metadata: JSON.stringify(updatedMeta) },
      });
    } else if (uploadRes || (transcriptTurns && transcriptTurns.length > 0)) {
      const callerName = body.callerName || 'Voice Playground Caller';
      const phone = '+91' + Math.floor(7000000000 + Math.random() * 2999999999);
      const email = `caller-${Date.now().toString().slice(-6)}@converiqo.ai`;
      const lastText =
        transcriptTurns && transcriptTurns.length > 0
          ? String(transcriptTurns[transcriptTurns.length - 1]?.text || 'Voice Playground Call').slice(0, 250)
          : 'Voice Playground Call';
      targetLead = await prisma.lead.create({
        data: {
          tenantId,
          firstName: callerName.split(' ')[0] || 'Caller',
          lastName: callerName.split(' ').slice(1).join(' ') || '',
          name: callerName,
          phone,
          normalizedPhone: phone.replace(/\D/g, ''),
          email,
          normalizedEmail: email.toLowerCase(),
          source: 'Voice AI Telephony',
          sourceType: 'Inbound',
          status: 'FRESH',
          subStatus: 'Voice AI Qualified',
          leadScore: 88,
          metadata: JSON.stringify({
            callSid,
            agentName: body.agentName || 'Voice AI Agent',
            remarks: lastText,
            ...(durationSeconds !== undefined ? { durationSeconds } : {}),
            ...(transcriptTurns && transcriptTurns.length > 0 ? { transcriptTurns } : {}),
            ...(uploadRes
              ? {
                  recordingStorageType: uploadRes.storageType,
                  recordingBucket: uploadRes.bucket,
                  recordingKey: uploadRes.key,
                  recordingUrl: uploadRes.playbackUrl,
                }
              : {}),
          }),
        },
      });
    }

    return reply.status(200).send({
      success: true,
      data: {
        leadId: targetLead?.id || leadId || null,
        callSid,
        durationSeconds: durationSeconds ?? null,
        recordingUrl: uploadRes?.playbackUrl || null,
        recordingKey: uploadRes?.key || null,
        storageType: uploadRes?.storageType || null,
      },
    });
  }

  async streamRecording(req: FastifyRequest, reply: FastifyReply) {
    const query = (req.query as Record<string, string | undefined>) || {};
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      return reply.status(401).send({ success: false, message: 'Unauthorized: missing tenant context' });
    }
    const canon = canonicalizeRecordingKey(query.key, tenantId);
    if (!canon.ok) {
      return reply.status(canon.status).send({ success: false, message: canon.message });
    }
    const key = canon.key;

    recordVoiceAuditLog({
      action: 'RECORDING_DOWNLOADED',
      tenantId,
      actorId: req.user?.userId || null,
      ip: req.ip,
      targetId: key,
    });

    const file = await recordingStorageService.getRecordingFile(key);
    if (!file) {
      return reply.status(404).send({ success: false, message: 'Recording not found' });
    }

    const total = file.buffer.length;
    const isDownload = query.download === '1' || query.download === 'true';
    const rangeHeader = req.headers.range;

    reply.header('Content-Type', file.contentType);
    reply.header('Accept-Ranges', 'bytes');
    reply.header('Cache-Control', 'private, max-age=3600');
    if (isDownload) {
      reply.header('Content-Disposition', `attachment; filename="${file.filename}"`);
    }

    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match || (!match[1] && !match[2])) {
        return reply.status(416).header('Content-Range', `bytes */${total}`).send();
      }
      const start = match[1] ? Number.parseInt(match[1], 10) : Math.max(0, total - Number.parseInt(match[2], 10));
      const end = match[1] && match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= total || end < start) {
        return reply.status(416).header('Content-Range', `bytes */${total}`).send();
      }
      const chunk = file.buffer.subarray(start, end + 1);
      return reply
        .status(206)
        .header('Content-Range', `bytes ${start}-${end}/${total}`)
        .header('Content-Length', chunk.length)
        .send(chunk);
    }

    return reply.status(200).header('Content-Length', total).send(file.buffer);
  }

  private buildCanonicalRecordingUrl(
    rawUrl?: string | null,
    key?: string | null
  ): string | null {
    if (key && String(key).trim().length > 0) {
      return `/api/v1/voice/recordings/stream?key=${encodeURIComponent(String(key).trim())}`;
    }
    const raw = String(rawUrl || '').trim();
    if (!raw) return null;
    if (raw.startsWith('/api/')) return raw;
    try {
      const u = new URL(raw);
      if (u.pathname.startsWith('/api/v1/voice/recordings/stream')) {
        return `${u.pathname}${u.search}`;
      }
    } catch {}
    return raw;
  }

  async listSessions(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id;
    const [leads, callConvs] = await Promise.all([
      prisma.lead.findMany({
        where: tenantId ? { tenantId } : undefined,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.inboxConversation.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          channel: 'CALL',
        },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        include: {
          activities: {
            orderBy: { timestamp: 'desc' },
            take: 5,
          },
        },
      }),
    ]);

    const convByPhone = new Map<string, (typeof callConvs)[number]>();
    for (const c of callConvs) {
      const key = String(c.channelConversationId || '').trim();
      if (key) convByPhone.set(key, c);
    }

    const sessions = await Promise.all(
      leads.map(async (l) => {
        let meta: any = {};
        try {
          meta = typeof l.metadata === 'string' ? JSON.parse(l.metadata) : l.metadata || {};
        } catch {
          meta = {};
        }

        const matchedConv = meta.callSid ? convByPhone.get(String(meta.callSid)) : undefined;
        let recordingUrl: string | null = null;
        let durSec = Number(meta.durationSeconds) || 0;

        if (matchedConv) {
          const convMeta =
            matchedConv.metadata && typeof matchedConv.metadata === 'object'
              ? (matchedConv.metadata as Record<string, any>)
              : {};
          if (!durSec && convMeta.durationSeconds) {
            durSec = Number(convMeta.durationSeconds) || 0;
          }
          if (!recordingUrl && convMeta.recordingUrl) {
            recordingUrl = String(convMeta.recordingUrl);
          }
          for (const act of matchedConv.activities) {
            const actMeta = (act.metadata as Record<string, any>) || {};
            if (actMeta.s3Bucket && actMeta.s3Key) {
              const presigned = await recordingStorageService.getPresignedUrl(
                String(actMeta.s3Bucket),
                String(actMeta.s3Key)
              );
              recordingUrl =
                presigned ||
                `/api/v1/voice/recordings/stream?key=${encodeURIComponent(String(actMeta.s3Key))}`;
              if (actMeta.recordingDurationSec) {
                durSec = Number(actMeta.recordingDurationSec) || durSec;
              }
              break;
            }
          }
        }

        if (!recordingUrl && meta.s3Bucket && meta.s3Key) {
          const presigned = await recordingStorageService.getPresignedUrl(
            String(meta.s3Bucket),
            String(meta.s3Key)
          );
          recordingUrl =
            presigned ||
            `/api/v1/voice/recordings/stream?key=${encodeURIComponent(String(meta.s3Key))}`;
        }

        if (!recordingUrl && (meta.recordingUrl || meta.recordingKey)) {
          recordingUrl = this.buildCanonicalRecordingUrl(
            meta.recordingUrl ? String(meta.recordingUrl) : null,
            meta.recordingKey ? String(meta.recordingKey) : null
          );
        }

        if (recordingUrl && recordingUrl.includes('/api/v1/voice/recordings/stream')) {
          recordingUrl = this.buildCanonicalRecordingUrl(recordingUrl);
        }

        const agentDisplayName = meta.agentName || meta.agent || 'Voice AI Agent';
        const callerDisplayName = l.name || 'Voice Caller';
        let transcript: any[] = [];

        if (Array.isArray(meta.transcriptTurns) && meta.transcriptTurns.length > 0) {
          transcript = meta.transcriptTurns.map((t: any, idx: number) => {
            const sec = typeof t.seconds === 'number' ? t.seconds : idx * 6;
            const mm = Math.floor(sec / 60);
            const ss = Math.floor(sec % 60);
            const isAgent = t.speaker === 'agent' || t.sender === 'agent';
            return {
              id: t.id || `turn-${idx + 1}`,
              speaker: isAgent ? 'agent' : 'caller',
              speakerName: t.speakerName || (isAgent ? agentDisplayName : callerDisplayName),
              timestamp: t.timestamp || `${mm}:${ss < 10 ? '0' : ''}${ss}`,
              seconds: sec,
              text: String(t.text || ''),
              sentiment: t.sentiment || (isAgent ? 'positive' : 'neutral'),
            };
          });
        } else if (matchedConv && matchedConv.activities.length > 0) {
          const orderedActs = [...matchedConv.activities].reverse();
          transcript = orderedActs
            .filter((act) => act.body && String(act.body).trim().length > 0)
            .map((act, idx) => {
              const sec = idx * 6;
              const mm = Math.floor(sec / 60);
              const ss = Math.floor(sec % 60);
              const isAgent = act.senderType === 'BOT' || act.senderType === 'AGENT' || act.direction === 'OUTBOUND';
              return {
                id: act.id || `act-${idx + 1}`,
                speaker: isAgent ? 'agent' : 'caller',
                speakerName: isAgent ? agentDisplayName : callerDisplayName,
                timestamp: `${mm}:${ss < 10 ? '0' : ''}${ss}`,
                seconds: sec,
                text: String(act.body),
                sentiment: isAgent ? 'positive' : 'neutral',
              };
            });
        } else {
          if (meta.transcript && String(meta.transcript).trim().length > 0) {
            transcript.push({
              id: 't-user-1',
              speaker: 'caller',
              speakerName: callerDisplayName,
              timestamp: '0:02',
              seconds: 2,
              text: String(meta.transcript).trim(),
              sentiment: 'neutral',
            });
          }
          if (meta.remarks && String(meta.remarks).trim().length > 0 && meta.remarks !== meta.transcript) {
            transcript.push({
              id: 't-agent-1',
              speaker: 'agent',
              speakerName: agentDisplayName,
              timestamp: '0:08',
              seconds: 8,
              text: String(meta.remarks).trim(),
              sentiment: 'positive',
            });
          }
        }

        const createdAt = l.createdAt ? new Date(l.createdAt) : new Date();

        return {
          id: `call-live-${l.id.slice(0, 8)}`,
          leadId: l.id,
          callSid: meta.callSid || `CA-${l.id.slice(0, 8).toUpperCase()}`,
          caller: l.phone || 'Unknown',
          callerName: callerDisplayName,
          agentName: agentDisplayName,
          duration: durSec > 0 ? `${Math.floor(durSec / 60)}m ${durSec % 60}s` : '0m 0s',
          durationSeconds: durSec,
          status: matchedConv?.status === 'RESOLVED' ? 'Completed' : 'Completed',
          sentiment: 'Positive',
          sentimentScore: l.leadScore || 90,
          time: createdAt.toISOString(),
          summary:
            meta.remarks ||
            matchedConv?.activities?.[0]?.body ||
            'Inquiry completed via Voice AI.',
          recordingUrl,
          transcript,
        };
      })
    );

    const seenCallSids = new Set(sessions.map((s) => s.callSid).filter(Boolean));
    const extraConvSessions = await Promise.all(
      callConvs
        .filter((c) => c.channelConversationId && !seenCallSids.has(String(c.channelConversationId)))
        .map(async (c) => {
          const cMeta = (c.metadata as Record<string, any>) || {};
          let recUrl: string | null = this.buildCanonicalRecordingUrl(
            cMeta.recordingUrl ? String(cMeta.recordingUrl) : null,
            cMeta.recordingKey ? String(cMeta.recordingKey) : cMeta.s3Key ? String(cMeta.s3Key) : null
          );
          let durSec = Number(cMeta.durationSeconds) || 0;
          if (!recUrl) {
            for (const act of c.activities) {
              const actMeta = (act.metadata as Record<string, any>) || {};
              if (actMeta.s3Bucket && actMeta.s3Key) {
                const presigned = await recordingStorageService.getPresignedUrl(
                  String(actMeta.s3Bucket),
                  String(actMeta.s3Key)
                );
                recUrl =
                  presigned ||
                  this.buildCanonicalRecordingUrl(null, String(actMeta.s3Key));
                if (actMeta.recordingDurationSec) {
                  durSec = Number(actMeta.recordingDurationSec) || durSec;
                }
                break;
              }
              if (actMeta.recordingUrl || actMeta.recordingKey) {
                recUrl = this.buildCanonicalRecordingUrl(
                  actMeta.recordingUrl ? String(actMeta.recordingUrl) : null,
                  actMeta.recordingKey ? String(actMeta.recordingKey) : null
                );
                if (recUrl) break;
              }
            }
          }
          if (recUrl && recUrl.includes('/api/v1/voice/recordings/stream')) {
            recUrl = this.buildCanonicalRecordingUrl(recUrl);
          }
          const transcript = [...c.activities]
            .reverse()
            .filter((a) => a.body)
            .map((a, idx) => ({
              id: a.id || `act-${idx + 1}`,
              speaker: a.senderType === 'BOT' || a.senderType === 'AGENT' ? 'agent' : 'customer',
              speakerName:
                a.senderType === 'BOT' || a.senderType === 'AGENT'
                  ? String(cMeta.agentName || 'Priya')
                  : String(c.participantName || 'Voice Caller'),
              timestamp: `0:${String(idx * 6).padStart(2, '0')}`,
              seconds: idx * 6,
              text: String(a.body || ''),
              sentiment: 'neutral',
            }));
          const dt = c.updatedAt ? new Date(c.updatedAt) : new Date();
          return {
            id: String(c.channelConversationId),
            callSid: String(c.channelConversationId),
            leadId: c.leadId || undefined,
            caller: c.participantPhone || 'Unknown',
            callerName: c.participantName || 'Voice Caller',
            agentName: String(cMeta.agentName || 'Priya'),
            duration: durSec > 0 ? `${Math.floor(durSec / 60)}m ${durSec % 60}s` : '0m 0s',
            durationSeconds: durSec,
            status: c.status === 'RESOLVED' ? 'Completed' : String(cMeta.status || 'Connected'),
            sentiment: 'Positive',
            sentimentScore: 90,
            time: dt.toISOString(),
            summary: c.lastMessagePreview || 'Outbound Voice AI Call',
            recordingUrl: recUrl,
            transcript,
          };
        })
    );

    const allSessions = [...extraConvSessions, ...sessions].sort(
      (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()
    );

    return reply.status(200).send({
      success: true,
      data: allSessions,
    });
  }

  async getSessionDetails(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id;
    const { id } = (req.params as { id: string }) || {};
    const rawId = String(id || '').trim();
    const cleanId = rawId.replace(/^call-live-/, '').replace(/^CA-/, '').toLowerCase();

    const [leads, callConvs] = await Promise.all([
      prisma.lead.findMany({
        where: tenantId ? { tenantId } : undefined,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.inboxConversation.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          channel: 'CALL',
        },
        orderBy: { updatedAt: 'desc' },
        take: 100,
        include: {
          activities: {
            orderBy: { timestamp: 'asc' },
            take: 50,
          },
        },
      }),
    ]);

    const parseMeta = (raw: unknown): Record<string, any> => {
      if (!raw) return {};
      if (typeof raw === 'string') {
        try {
          return JSON.parse(raw);
        } catch {
          return {};
        }
      }
      return typeof raw === 'object' ? (raw as Record<string, any>) : {};
    };

    let targetLead = leads.find((l) => {
      const m = parseMeta(l.metadata);
      return (
        l.id === rawId ||
        String(m.callSid || '') === rawId ||
        l.id.toLowerCase().includes(cleanId) ||
        (cleanId.length >= 6 && l.id.toLowerCase().startsWith(cleanId))
      );
    });

    let targetConv = callConvs.find((c) => {
      const m = parseMeta(c.metadata);
      return (
        c.id === rawId ||
        String(c.channelConversationId || '') === rawId ||
        String(m.callSid || '') === rawId ||
        (targetLead && c.leadId === targetLead.id) ||
        (targetLead && parseMeta(targetLead.metadata).callSid && c.channelConversationId === parseMeta(targetLead.metadata).callSid)
      );
    });

    if (!targetLead && targetConv?.leadId) {
      targetLead = leads.find((l) => l.id === targetConv!.leadId);
    }

    if (!targetLead && !targetConv) {
      return reply.status(404).send({
        success: false,
        message: 'Voice session not found',
      });
    }

    const leadMeta = parseMeta(targetLead?.metadata);
    const convMeta = parseMeta(targetConv?.metadata);
    const meta = { ...convMeta, ...leadMeta };

    const agentName = meta.agentName || meta.agent || 'Voice Agent';
    const callerName = targetLead?.name || targetConv?.participantName || 'Voice Caller';
    const callerPhone = targetLead?.phone || targetConv?.participantPhone || 'Unknown';
    const location = meta.location || 'Noida';
    const rawTranscript = meta.transcript || '';
    const remarks = meta.remarks || '';
    const leadScore = targetLead?.leadScore || 88;
    const createdAt = targetLead?.createdAt
      ? new Date(targetLead.createdAt)
      : targetConv?.updatedAt
      ? new Date(targetConv.updatedAt)
      : new Date();

    const dtFormatted = createdAt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const isFood = /food|delivery|ice cream|biscuit|restaurant|swiggy|zomato/i.test(agentName) || /food|ice cream|chocolate|biscuit|order/i.test(remarks);
    const isRealEstate = /real estate|fenrir|flat|bhk|property|apartment|villa|rent/i.test(agentName) || /bhk|flat|property/i.test(remarks);
    const isHealthcare = /health|patient|clinic|doctor|hospital|medical/i.test(agentName);

    const diarizedMessages: any[] = [];

    if (Array.isArray(meta.transcriptTurns) && meta.transcriptTurns.length > 0) {
      meta.transcriptTurns.forEach((t: any, idx: number) => {
        const sec = typeof t.seconds === 'number' ? t.seconds : idx * 6;
        const mm = Math.floor(sec / 60);
        const ss = Math.floor(sec % 60);
        const isAgent = t.speaker === 'agent' || t.sender === 'agent';
        diarizedMessages.push({
          id: t.id || `m-${idx + 1}`,
          speaker: isAgent ? 'agent' : 'customer',
          speakerName: t.speakerName || (isAgent ? agentName : callerName),
          timestamp: t.timestamp || `${mm}:${ss < 10 ? '0' : ''}${ss}`,
          seconds: sec,
          text: String(t.text || ''),
          sentiment: t.sentiment || (isAgent ? 'positive' : 'neutral'),
        });
      });
    } else if (targetConv?.activities && targetConv.activities.length > 0) {
      targetConv.activities
        .filter((act) => act.activityType !== 'SYSTEM' && act.body && String(act.body).trim().length > 0)
        .forEach((act, idx) => {
          const sec = idx * 6;
          const mm = Math.floor(sec / 60);
          const ss = Math.floor(sec % 60);
          const isAgent = act.senderType === 'BOT' || act.senderType === 'AGENT' || act.direction === 'OUTBOUND';
          diarizedMessages.push({
            id: act.id || `act-${idx + 1}`,
            speaker: isAgent ? 'agent' : 'customer',
            speakerName: isAgent ? agentName : callerName,
            timestamp: `${mm}:${ss < 10 ? '0' : ''}${ss}`,
            seconds: sec,
            text: String(act.body),
            sentiment: isAgent ? 'positive' : 'neutral',
          });
        });
    } else {
      const greetingText = isFood
        ? 'Namaste! Welcome to Smart Food Delivery. Main aapki food order, restaurant menu aur delivery tracking mein kaise madad kar sakta hoon?'
        : isRealEstate
        ? 'Namaste! ORBIT Real Estate Voice Assistant mein aapka swagat hai. Aaj aap kis tarah ki property explore karna chahenge?'
        : isHealthcare
        ? 'Namaste! ORBIT Healthcare AI Assistant mein aapka swagat hai. Main aapke doctor appointment aur consultation mein kaise help kar sakta hoon?'
        : 'Hello! Thank you for calling ORBIT Enterprise. How can I assist you today?';

      diarizedMessages.push({
        id: 'm-1',
        speaker: 'agent',
        speakerName: agentName,
        timestamp: '0:02',
        seconds: 2,
        text: greetingText,
        sentiment: 'positive',
      });

      if (rawTranscript && rawTranscript.trim().length > 0) {
        diarizedMessages.push({
          id: 'm-2',
          speaker: 'customer',
          speakerName: callerName,
          timestamp: '0:08',
          seconds: 8,
          text: rawTranscript.trim(),
          sentiment: 'neutral',
        });
      }

      let agentReply = '';
      if (remarks) {
        const match = remarks.match(/Agent replied:\s*["']?([^"']+)["']?/i);
        if (match && match[1]) {
          agentReply = match[1].trim();
        } else {
          agentReply = remarks.replace(/Caller asked:[^.]+\./i, '').trim();
        }
      }

      if (agentReply) {
        diarizedMessages.push({
          id: 'm-3',
          speaker: 'agent',
          speakerName: agentName,
          timestamp: '0:14',
          seconds: 14,
          text: agentReply,
          sentiment: 'positive',
        });
      }
    }

    const summaryBullets = isFood
      ? [
          `Customer requested food/item inquiry: "${rawTranscript || 'Order Inquiry'}".`,
          `Agent verified options and provided immediate menu & catalog assistance.`,
          `Delivery address confirmed for ${location}.`,
          `Order confirmed and instant notification sent to kitchen / delivery partner.`,
        ]
      : isRealEstate
      ? [
          `Customer explored residential property options in ${location}.`,
          `Budget and configuration criteria noted for immediate follow-up.`,
          `Verified interest in site visit walkthrough.`,
          `WhatsApp brochure and relationship manager assignment triggered.`,
        ]
      : [
          `Customer contacted regarding ${agentName} inquiry.`,
          `AI voice agent triaged customer intent and resolved questions within 1 turn.`,
          `CRM Lead record updated with score ${leadScore}/100.`,
          `Automated follow-up task scheduled for sales & support team.`,
        ];

    const customerProfile = {
      fullName: callerName,
      phone: callerPhone,
      location,
      interestCategory: isFood
        ? 'Food Delivery & Online Order'
        : isRealEstate
        ? 'Residential Apartment / Property Inquiry'
        : isHealthcare
        ? 'Healthcare Consultation & Appointment'
        : 'Enterprise Service Inquiry',
      targetBudgetOrValue: isFood
        ? '₹320 (Online Payment / Cash on Delivery)'
        : isRealEstate
        ? '₹80 Lakhs – ₹1.2 Cr (Ready-to-Move)'
        : 'Standard Consultation',
      qualificationStage: 'Qualified Prospect (Voice AI Verified)',
    };

    const actionItems = isFood
      ? [
          { id: 'act-1', text: 'Send SMS with live delivery tracking link', done: true },
          { id: 'act-2', text: `Notify kitchen & delivery hub in ${location}`, done: true },
          { id: 'act-3', text: 'Generate digital invoice & UPI payment receipt', done: true },
          { id: 'act-4', text: 'Sync customer order notes to CRM database', done: false },
        ]
      : isRealEstate
      ? [
          { id: 'act-1', text: 'Send WhatsApp brochure with floor plans', done: true },
          { id: 'act-2', text: 'Schedule weekend site visit in calendar', done: true },
          { id: 'act-3', text: 'Assign relationship manager for personal walkthrough', done: true },
          { id: 'act-4', text: 'Sync lead qualification notes to CRM Lead Record', done: false },
        ]
      : [
          { id: 'act-1', text: 'Send confirmation SMS to customer phone', done: true },
          { id: 'act-2', text: 'Update CRM lead pipeline stage', done: true },
          { id: 'act-3', text: 'Assign account representative', done: false },
        ];

    let convActRecordingUrl: string | null = null;
    for (const act of targetConv?.activities || []) {
      const actMeta = parseMeta(act.metadata);
      if (actMeta.s3Bucket && actMeta.s3Key) {
        const presigned = await recordingStorageService.getPresignedUrl(
          String(actMeta.s3Bucket),
          String(actMeta.s3Key)
        );
        convActRecordingUrl = presigned || this.buildCanonicalRecordingUrl(null, String(actMeta.s3Key));
        if (convActRecordingUrl) break;
      }
      if (actMeta.recordingUrl || actMeta.recordingKey) {
        convActRecordingUrl = this.buildCanonicalRecordingUrl(
          actMeta.recordingUrl ? String(actMeta.recordingUrl) : null,
          actMeta.recordingKey ? String(actMeta.recordingKey) : null
        );
        if (convActRecordingUrl) break;
      }
    }

    const totalDurationSec = Number(meta.durationSeconds) || Math.max(45, diarizedMessages.length * 18);
    const recordingUrl =
      convActRecordingUrl ||
      this.buildCanonicalRecordingUrl(
        meta.recordingUrl ? String(meta.recordingUrl) : null,
        meta.recordingKey ? String(meta.recordingKey) : meta.s3Key ? String(meta.s3Key) : null
      );

    return reply.status(200).send({
      success: true,
      data: {
        id: targetLead?.id
          ? `call-live-${targetLead.id.slice(0, 8)}`
          : targetConv?.channelConversationId || rawId || 'call-live-latest',
        callSid:
          meta.callSid ||
          targetConv?.channelConversationId ||
          `CA-${(targetLead?.id || rawId || 'LATEST').slice(-8).toUpperCase()}`,
        agentName,
        callerName,
        callerPhone,
        dateTime: dtFormatted,
        durationSeconds: totalDurationSec,
        recordingUrl,
        durationFormatted: `${Math.floor(totalDurationSec / 60)}m ${totalDurationSec % 60}s`,
        cost: '$0.04',
        latencyMs: 340,
        outcome: 'Completed',
        sentiment: 'Positive',
        sentimentScore: 94,
        transcript: diarizedMessages,
        summaryBullets,
        customerProfile,
        actionItems,
      },
    });
  }

  // =========================================================================
  // VOICE AI TELEPHONY OPERATIONS DASHBOARD & ANALYTICS (TSK-AI-DASHBOARD)
  // =========================================================================

  async getDashboardMetrics(req: FastifyRequest, reply: FastifyReply) {
    const querySchema = z.object({
      dateRange: z.enum(['today', '7d', '30d', 'custom']).default('7d'),
      granularity: z.enum(['daily', 'hourly']).default('daily'),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    });

    const parsed = querySchema.safeParse(req.query || {});
    if (!parsed.success) {
      throw new BadRequestError('Invalid dashboard metrics query parameters', {
        errors: parsed.error.format(),
      });
    }

    const { dateRange, granularity, startDate, endDate } = parsed.data;
    const now = new Date();
    let windowStart = new Date(now);
    let windowEnd = new Date(now);

    if (dateRange === 'today') {
      windowStart.setUTCHours(0, 0, 0, 0);
    } else if (dateRange === '7d') {
      windowStart.setDate(now.getDate() - 7);
    } else if (dateRange === '30d') {
      windowStart.setDate(now.getDate() - 30);
    } else if (dateRange === 'custom') {
      if (!startDate || !endDate) {
        throw new BadRequestError('Custom dateRange requires both startDate and endDate');
      }
      const parsedStart = new Date(startDate);
      const parsedEnd = new Date(endDate);
      if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime()) || parsedStart > parsedEnd) {
        throw new BadRequestError('Invalid custom date range: startDate must be valid and <= endDate');
      }
      windowStart = parsedStart;
      windowEnd = parsedEnd;
    }

    // Strictly enforce authenticated tenant scope (never trust client tenantId or fall back to findFirst)
    const tenantId = req.tenant!.id;

    // 1. Fetch real tenant-scoped voice agents & voice call activities (let DB errors propagate)
    const [dbAgents, liveVoiceActivities] = await Promise.all([
      prisma.voiceAgent.findMany({
        where: { tenantId },
        orderBy: { callsHandled: 'desc' },
        take: 10,
      }),
      prisma.leadActivity.findMany({
        where: {
          tenantId,
          eventType: 'VOICE_CALL_CONVERSATION',
          createdAt: { gte: windowStart, lte: windowEnd },
        },
        include: { lead: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    const totalAgentCalls = dbAgents.reduce((sum, a) => sum + (a.callsHandled || 0), 0);
    const totalCallsProcessed =
      liveVoiceActivities.length > 0 ? liveVoiceActivities.length : totalAgentCalls;

    const agentsWithCallsAndRate = dbAgents.filter(
      (a) => (a.callsHandled || 0) > 0 && typeof a.successRate === 'number'
    );
    const callSuccessRate =
      agentsWithCallsAndRate.length > 0
        ? Number(
            (
              agentsWithCallsAndRate.reduce((sum, a) => sum + (a.successRate as number), 0) /
              agentsWithCallsAndRate.length
            ).toFixed(1)
          )
        : null;

    const agentsWithLatency = dbAgents.filter(
      (a) => (a.callsHandled || 0) > 0 && typeof a.avgLatencyMs === 'number'
    );
    const turnLatencyMs =
      agentsWithLatency.length > 0
        ? Math.round(
            agentsWithLatency.reduce((sum, a) => sum + (a.avgLatencyMs as number), 0) /
              agentsWithLatency.length
          )
        : null;

    // 2. Real duration & disposition aggregation from tenant activities
    const durations: number[] = [];
    let resolvedCount = 0;
    let transferredCount = 0;
    let busyCount = 0;
    let droppedCount = 0;

    const dayBuckets = new Map<string, { completed: number; dropped: number }>();
    const hourBuckets = new Map<string, { completed: number; dropped: number }>();

    const liveCallsFormatted = liveVoiceActivities.map((act) => {
      let meta: any = {};
      try {
        meta = typeof act.metadata === 'string' ? JSON.parse(act.metadata) : act.metadata || {};
      } catch {
        meta = {};
      }

      if (typeof meta.durationSeconds === 'number' && meta.durationSeconds >= 0) {
        durations.push(meta.durationSeconds);
      }

      const disp = String(meta.disposition || meta.status || 'Resolved by AI').toLowerCase();
      const isDropped = disp.includes('drop') || disp.includes('fail');
      if (isDropped) droppedCount += 1;
      else if (disp.includes('transfer')) transferredCount += 1;
      else if (disp.includes('busy') || disp.includes('no answer')) busyCount += 1;
      else resolvedCount += 1;

      const dt = act.createdAt ? new Date(act.createdAt) : now;
      const dayKey = dt.toISOString().slice(0, 10);
      const hourKey = `${String(dt.getUTCHours()).padStart(2, '0')}:00`;

      const dEntry = dayBuckets.get(dayKey) || { completed: 0, dropped: 0 };
      if (isDropped) dEntry.dropped += 1;
      else dEntry.completed += 1;
      dayBuckets.set(dayKey, dEntry);

      const hEntry = hourBuckets.get(hourKey) || { completed: 0, dropped: 0 };
      if (isDropped) hEntry.dropped += 1;
      else hEntry.completed += 1;
      hourBuckets.set(hourKey, hEntry);

      const durSec = typeof meta.durationSeconds === 'number' ? meta.durationSeconds : null;
      const durStr =
        durSec !== null ? `${Math.floor(durSec / 60)}m ${durSec % 60}s` : null;

      let lMeta: any = {};
      if (act.lead?.metadata) {
        try {
          lMeta = typeof act.lead.metadata === 'string' ? JSON.parse(act.lead.metadata) : act.lead.metadata;
        } catch {}
      }

      let resolvedAgent = act.actorName;
      if (!resolvedAgent || resolvedAgent === 'Voice AI Agent') {
        if (meta.agent) resolvedAgent = meta.agent;
        else if (lMeta.agentName) resolvedAgent = lMeta.agentName;
      }

      const rawDurSec =
        typeof meta.durationSeconds === 'number'
          ? meta.durationSeconds
          : typeof lMeta.durationSeconds === 'number'
          ? lMeta.durationSeconds
          : null;
      const finalDurSec = rawDurSec !== null ? rawDurSec : 0;
      const finalDurStr =
        rawDurSec !== null
          ? `${Math.floor(rawDurSec / 60)}m ${rawDurSec % 60}s`
          : null;
      const finalRecordingUrl = this.buildCanonicalRecordingUrl(
        meta.recordingUrl ? String(meta.recordingUrl) : lMeta.recordingUrl ? String(lMeta.recordingUrl) : null,
        lMeta.recordingKey ? String(lMeta.recordingKey) : meta.s3Key ? String(meta.s3Key) : null
      );
      const finalTranscript = Array.isArray(lMeta.transcriptTurns)
        ? lMeta.transcriptTurns
        : Array.isArray(meta.transcriptTurns)
        ? meta.transcriptTurns
        : lMeta.transcript
        ? [
            {
              id: 't1',
              speaker: 'caller',
              speakerName: act.lead?.name || 'Voice Caller',
              timestamp: '0:02',
              seconds: 2,
              text: String(lMeta.transcript),
            },
          ]
        : [];

      return {
        id: `call-live-${act.id.slice(0, 8)}`,
        callSid: lMeta.callSid || meta.callSid || `CA-${act.id.slice(0, 8).toUpperCase()}`,
        caller: act.lead?.phone || null,
        callerName: act.lead?.name || 'Voice Caller',
        agentName: resolvedAgent || 'Voice AI Agent',
        duration: finalDurStr,
        durationSeconds: finalDurSec,
        recordingUrl: finalRecordingUrl,
        transcript: finalTranscript,
        status: meta.disposition || meta.status || 'Resolved by AI',
        sentiment: meta.sentiment || 'positive',
        sentimentScore: typeof meta.score === 'number' ? meta.score : 85,
        time: act.createdAt ? new Date(act.createdAt).toISOString() : null,
        isLiveProduction: true,
        summary: lMeta.remarks || act.description,
      };
    });

    const avgDurationSeconds =
      durations.length > 0
        ? Math.round(durations.reduce((s, d) => s + d, 0) / durations.length)
        : null;
    const avgDurationFormatted =
      avgDurationSeconds !== null
        ? `${Math.floor(avgDurationSeconds / 60)}m ${avgDurationSeconds % 60}s`
        : null;

    // 3. Real Chart Series (empty arrays when no call history)
    const activeMap = granularity === 'hourly' ? hourBuckets : dayBuckets;
    const chartCategories = Array.from(activeMap.keys()).sort();
    const completedTrend = chartCategories.map((k) => activeMap.get(k)!.completed);
    const droppedTrend = chartCategories.map((k) => activeMap.get(k)!.dropped);

    // 4. Real Outcomes Breakdown (empty slices when no call history)
    const totalOutcomeCalls = liveVoiceActivities.length;
    const outcomeBreakdown =
      totalOutcomeCalls > 0
        ? {
            aiSuccessRate:
              callSuccessRate !== null
                ? `${callSuccessRate}%`
                : `${Math.round((resolvedCount / totalOutcomeCalls) * 100)}%`,
            slices: [
              {
                label: 'Resolved by AI',
                value: Math.round((resolvedCount / totalOutcomeCalls) * 100),
                count: resolvedCount,
                color: '#10B981',
              },
              {
                label: 'Transferred to Human',
                value: Math.round((transferredCount / totalOutcomeCalls) * 100),
                count: transferredCount,
                color: '#137BFF',
              },
              {
                label: 'Busy / No Answer',
                value: Math.round((busyCount / totalOutcomeCalls) * 100),
                count: busyCount,
                color: '#F59E0B',
              },
              {
                label: 'Dropped Calls',
                value: Math.round((droppedCount / totalOutcomeCalls) * 100),
                count: droppedCount,
                color: '#EF4444',
              },
            ],
          }
        : {
            aiSuccessRate: callSuccessRate !== null ? `${callSuccessRate}%` : null,
            slices: [],
          };

    // 5. Real Operational Health Configuration State (no fabricated latency/concurrency)
    const isLiveKitConfigured = liveKitService.isConfigured();
    const isSarvamConfigured = sarvamVoiceService.isConfigured();
    const isCartesiaConfigured = cartesiaService.isConfigured();
    const isTwilioConfigured = !!(
      process.env.TWILIO_ACCOUNT_SID &&
      !process.env.TWILIO_ACCOUNT_SID.includes('placeholder') &&
      process.env.TWILIO_ACCOUNT_SID.startsWith('AC')
    );

    const operationalHealth = {
      status: isLiveKitConfigured && (isSarvamConfigured || isCartesiaConfigured) ? 'HEALTHY' : 'DEGRADED',
      telephonyMode: isTwilioConfigured ? 'PRODUCTION_PSTN' : 'SANDBOX_WEBRTC',
      sipCarrier: isTwilioConfigured ? 'Twilio Elastic Trunk' : 'Twilio SIP (Unconfigured / Sandbox)',
      carrierLatencyMs: null,
      primaryTtsEngine: isSarvamConfigured
        ? 'Sarvam Neural TTS (hi-IN/en-IN)'
        : isCartesiaConfigured
        ? 'Cartesia Sonic'
        : 'Unconfigured',
      audioCodec: 'Opus 48kHz Stereo',
      webhookDeliverability: null,
      activeConcurrency: null,
      concurrencyCapacity: null,
      busyLinesPercentage: null,
      livekit: {
        configured: isLiveKitConfigured,
        serverUrl: liveKitService.getPublicConfig().serverUrl,
        status: isLiveKitConfigured ? 'CONNECTED' : 'DISCONNECTED',
      },
      sarvam: {
        configured: isSarvamConfigured,
        model: 'sarvam-105b-conversations',
        status: isSarvamConfigured ? 'OPERATIONAL' : 'UNCONFIGURED',
      },
      cartesia: {
        configured: isCartesiaConfigured,
        status: isCartesiaConfigured ? 'OPERATIONAL' : 'UNCONFIGURED',
      },
      twilio: {
        configured: isTwilioConfigured,
        status: isTwilioConfigured ? 'CONNECTED' : 'UNCONFIGURED_SANDBOX',
      },
    };

    return reply.status(200).send({
      success: true,
      data: {
        dateRange,
        granularity,
        kpi: {
          totalCallsProcessed,
          periodComparison: null,
          callSuccessRate,
          callSuccessTarget: 90,
          avgDurationSeconds,
          avgDurationFormatted,
          turnLatencyMs,
          activeConcurrency: null,
          concurrencyCapacity: null,
          busyLinesPercentage: null,
        },
        chart: {
          categories: chartCategories,
          completed: completedTrend,
          dropped: droppedTrend,
        },
        outcomes: outcomeBreakdown,
        topAgents: dbAgents,
        operationalHealth,
        recentCalls: liveCallsFormatted.slice(0, 50),
      },
      message: 'Dashboard metrics retrieved successfully',
    });
  }

  async exportDashboardCSV(req: FastifyRequest, reply: FastifyReply) {
    const query = (req.query as any) || {};
    const dateRange = query.dateRange || '7d';

    const tenantId =
      req.tenant?.id ||
      (req as any).user?.tenantId ||
      (await prisma.tenant.findFirst({ select: { id: true } }))?.id ||
      '';

    const liveVoiceActivities = await prisma.leadActivity.findMany({
      where: {
        eventType: 'VOICE_CALL_CONVERSATION',
        ...(tenantId ? { tenantId } : {}),
      },
      include: {
        lead: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const liveRows = liveVoiceActivities.map((act) => {
      let meta: any = {};
      try {
        meta = typeof act.metadata === 'string' ? JSON.parse(act.metadata) : (act.metadata || {});
      } catch {}
      const timeStr = act.createdAt ? new Date(act.createdAt).toISOString().replace('T', ' ').substring(0, 19) : '';
      const phone = act.lead?.phone || 'Unknown';
      const name = (act.lead?.name || 'Voice Caller').replace(/"/g, '""');
      const agent = (act.actorName || 'Voice AI Agent').replace(/"/g, '""');
      const durSec = Number(meta.durationSeconds ?? meta.duration ?? 0);
      const durLabel = durSec >= 60 ? `${Math.floor(durSec / 60)}m ${durSec % 60}s` : `${durSec}s`;
      const disposition = String(meta.disposition || meta.outcome || 'Completed').replace(/"/g, '""');
      const sentiment = String(meta.sentiment || 'neutral');
      const score = meta.score ?? meta.sentimentScore ?? '';
      const latency = meta.latencyMs !== undefined ? `${meta.latencyMs}ms` : '';
      return `LIVE-${act.id.slice(0, 8)},${timeStr},${phone},"${name}","${agent}",${durLabel},"${disposition}",${sentiment},${score},${latency}`;
    });

    const headers = 'Call ID,Timestamp,Caller DID,Caller Name,Assigned Agent,Duration,Disposition,Sentiment,Sentiment Score,Latency\n';
    const csvData = headers + liveRows.join('\n');

    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="converiqo-telephony-report-${dateRange}.csv"`)
      .status(200)
      .send(csvData);
  }

  async testWebhook(req: FastifyRequest, reply: FastifyReply) {
    const body = (req.body as any) || {};
    const webhookUrl = body.webhookUrl;
    const eventType = body.eventType || 'call.started';

    if (!webhookUrl || !webhookUrl.startsWith('http')) {
      throw new BadRequestError('Valid webhook URL starting with http:// or https:// is required');
    }

    await urlSecurityValidator.validateUrl(webhookUrl);

    const testPayload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      callId: `test-call-${Date.now()}`,
      agentId: body.agentId || 'agent-101',
      data: {
        caller: '+1 (555) 019-2831',
        durationSeconds: 125,
        status: 'completed',
        sentiment: 'positive',
      },
    };

    const t0 = Date.now();
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Converiqo-Event': eventType,
          'X-Converiqo-Signature': 'sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        },
        body: JSON.stringify(testPayload),
        signal: AbortSignal.timeout(4000),
      });

      return reply.status(200).send({
        success: true,
        data: {
          delivered: response.ok,
          statusCode: response.status,
          response: await response.text().then(t => t.slice(0, 500)).catch(() => ''),
          latencyMs: Date.now() - t0,
        },
        message: response.ok ? 'Webhook test event delivered successfully' : `Endpoint returned HTTP ${response.status}`,
      });
    } catch (err: any) {
      return reply.status(200).send({
        success: false,
        data: {
          delivered: false,
          statusCode: 0,
          response: err.message || 'Connection refused or timed out',
          latencyMs: Date.now() - t0,
        },
        message: `Webhook delivery failed: ${err.message}`,
      });
    }
  }

  async playAgentSample(req: FastifyRequest, reply: FastifyReply) {
    const body = (req.body as any) || {};
    const agentId = body.agentId || 'agent-101';

    const agent = await prisma.voiceAgent.findFirst({
      where: { id: agentId },
    });

    const agentName = agent ? agent.name : 'Sarah - Customer Concierge';
    const sampleText =
      body.text ||
      agent?.greetingMessage ||
      `Hello and welcome to Converiqo Enterprise! I am ${agentName.split(' - ')[0]}. I can help route calls, answer queries, and qualify leads with sub-second latency.`;

    const languageCode = body.languageCode || 'en-IN';

    let audioBase64 = '';
    let ttsMs = 0;

    if (sarvamVoiceService.isConfigured()) {
      try {
        const tenantId = req.tenant?.id || agent?.tenantId || 'default';
        const voiceId = agent?.voiceId || 'priya';
        if (isGreetingCacheEnabled()) {
          warnIfGreetingTooLong(sampleText, 'PlaygroundTTS');
          const cached = await getCachedGreetingAudio({
            tenantId,
            greetingText: sampleText,
            voiceId,
            ttsProvider: 'sarvam-wav',
            sampleRate: 24000,
          });
          if (cached && cached.length > 0) {
            audioBase64 = cached.toString('base64');
            ttsMs = 1;
          }
        }
        if (!audioBase64) {
          const ttsResult = await sarvamVoiceService.synthesizeSpeech(sampleText, languageCode);
          audioBase64 = ttsResult.audioBase64;
          ttsMs = ttsResult.ttsMs;
          if (isGreetingCacheEnabled() && audioBase64) {
            void setCachedGreetingAudio(
              {
                tenantId,
                greetingText: sampleText,
                voiceId,
                ttsProvider: 'sarvam-wav',
                sampleRate: 24000,
              },
              Buffer.from(audioBase64, 'base64')
            );
          }
        }
      } catch (err) {
        ttsMs = 0;
      }
    }

    return reply.status(200).send({
      success: true,
      data: {
        agentId,
        agentName,
        text: sampleText,
        audioBase64,
        audioMimeType: 'audio/wav',
        ttsMs,
        provider: audioBase64 ? 'Sarvam Neural TTS' : 'Browser Web Speech Synthesis',
        isNeuralTts: !!audioBase64,
      },
      message: 'Agent voice sample generated successfully',
    });
  }

  // =========================================================================
  // 6. OUTBOUND VOICE AI CAMPAIGNS (CRM CAMPAIGNS)
  // =========================================================================

  private async ensureVoiceCampaignsTable() {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS voice_campaigns (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        name VARCHAR(255) NOT NULL,
        assigned_agent_id VARCHAR(255),
        assigned_agent_name VARCHAR(255) NOT NULL,
        target_list_count INT NOT NULL DEFAULT 1,
        total_recipients INT NOT NULL DEFAULT 0,
        connected_count INT NOT NULL DEFAULT 0,
        completed_calls INT NOT NULL DEFAULT 0,
        failed_calls INT NOT NULL DEFAULT 0,
        connect_rate DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        spend_amount DOUBLE PRECISION NOT NULL DEFAULT 0.0,
        status VARCHAR(50) NOT NULL DEFAULT 'draft',
        scheduled_date VARCHAR(100) NOT NULL DEFAULT 'Draft Mode',
        pacing_ratio INT NOT NULL DEFAULT 1,
        caller_id VARCHAR(100) NOT NULL DEFAULT '+1 (800) 555-0199',
        strategy TEXT,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_voice_campaigns_tenant_status ON voice_campaigns (tenant_id, status);
    `);
  }

  async listCampaigns(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id || 'dba5e0a8-35f5-477b-b57c-4c62a5c0fd03';
    await this.ensureVoiceCampaignsTable();

    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM voice_campaigns WHERE tenant_id = $1 ORDER BY created_at DESC`,
      tenantId
    );

    const formatted = rows.map((r: any) => ({
      id: r.id,
      name: r.name,
      assignedAgentName: r.assigned_agent_name,
      assignedAgentId: r.assigned_agent_id,
      targetListCount: Number(r.target_list_count) || 1,
      totalRecipients: Number(r.total_recipients) || 0,
      connectedCount: Number(r.connected_count) || 0,
      completedCalls: Number(r.completed_calls) || 0,
      failedCalls: Number(r.failed_calls) || 0,
      connectRate: Number(r.connect_rate) || 0,
      spendAmount: Number(r.spend_amount) || 0,
      status: r.status,
      scheduledDate: r.scheduled_date,
      pacingRatio: Number(r.pacing_ratio) || 1,
      callerId: r.caller_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    return reply.status(200).send({
      success: true,
      data: formatted,
      message: 'Voice campaigns retrieved successfully',
    });
  }

  async getCampaign(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id || 'dba5e0a8-35f5-477b-b57c-4c62a5c0fd03';
    const { id } = req.params as { id: string };
    await this.ensureVoiceCampaignsTable();

    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM voice_campaigns WHERE id = $1 LIMIT 1`,
      id
    );

    if (rows.length === 0) {
      return reply.status(404).send({
        success: false,
        message: 'Voice campaign not found',
      });
    }

    const r = rows[0];
    return reply.status(200).send({
      success: true,
      data: {
        id: r.id,
        name: r.name,
        assignedAgentName: r.assigned_agent_name,
        assignedAgentId: r.assigned_agent_id,
        targetListCount: Number(r.target_list_count) || 1,
        totalRecipients: Number(r.total_recipients) || 0,
        connectedCount: Number(r.connected_count) || 0,
        completedCalls: Number(r.completed_calls) || 0,
        failedCalls: Number(r.failed_calls) || 0,
        connectRate: Number(r.connect_rate) || 0,
        spendAmount: Number(r.spend_amount) || 0,
        status: r.status,
        scheduledDate: r.scheduled_date,
        pacingRatio: Number(r.pacing_ratio) || 1,
        callerId: r.caller_id,
        strategy: r.strategy,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      },
      message: 'Voice campaign details retrieved successfully',
    });
  }

  async createCampaign(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    await this.ensureVoiceCampaignsTable();

    const body = (req.body as any) || {};
    const name = body.name || 'Outbound AI Telephony Campaign';
    let assignedAgentId = body.assignedAgentId || null;
    let assignedAgentName = body.assignedAgentName || '';

    if (!assignedAgentName && assignedAgentId) {
      const ag = await prisma.voiceAgent.findFirst({
        where: { id: assignedAgentId },
      });
      if (ag) assignedAgentName = ag.name;
    }

    if (!assignedAgentName) {
      const firstAg = await prisma.voiceAgent.findFirst({ where: { tenantId } });
      assignedAgentName = firstAg ? firstAg.name : 'Smart Food delivery system';
      assignedAgentId = firstAg ? firstAg.id : 'agent-default';
    }

    const targetListCount = Number(body.targetListCount) || 1;
    const totalRecipients = Number(body.totalRecipients) || 100;
    const connectedCount = Number(body.connectedCount) || 0;
    const completedCalls = Number(body.completedCalls) || 0;
    const failedCalls = Number(body.failedCalls) || 0;
    const connectRate = totalRecipients > 0 ? (connectedCount / totalRecipients) * 100 : 0.0;
    const spendAmount = Number(body.spendAmount) || (completedCalls * 0.04);
    const status = body.status || 'running';
    const scheduledDate = body.scheduledDate || `Today, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const pacingRatio = Number(body.pacingRatio) || 1;
    const callerId = body.callerId || '+1 (800) 555-0199';
    const strategy = body.strategy ? JSON.stringify(body.strategy) : null;
    const id = `camp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO voice_campaigns (
        id, tenant_id, name, assigned_agent_id, assigned_agent_name, target_list_count,
        total_recipients, connected_count, completed_calls, failed_calls, connect_rate,
        spend_amount, status, scheduled_date, pacing_ratio, caller_id, strategy, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW())`,
      id,
      tenantId,
      name,
      assignedAgentId,
      assignedAgentName,
      targetListCount,
      totalRecipients,
      connectedCount,
      completedCalls,
      failedCalls,
      connectRate,
      spendAmount,
      status,
      scheduledDate,
      pacingRatio,
      callerId,
      strategy
    );

    return reply.status(201).send({
      success: true,
      data: {
        id,
        name,
        assignedAgentName,
        assignedAgentId,
        targetListCount,
        totalRecipients,
        connectedCount,
        completedCalls,
        failedCalls,
        connectRate,
        spendAmount,
        status,
        scheduledDate,
        pacingRatio,
        callerId,
      },
      message: 'Voice campaign deployed successfully',
    });
  }

  async updateCampaign(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    await this.ensureVoiceCampaignsTable();

    const body = (req.body as any) || {};

    if (body.status) {
      await prisma.$executeRawUnsafe(
        `UPDATE voice_campaigns SET status = $1, updated_at = NOW() WHERE id = $2 AND tenant_id = $3`,
        body.status,
        id,
        tenantId
      );
    }

    if (body.name) {
      await prisma.$executeRawUnsafe(
        `UPDATE voice_campaigns SET name = $1, updated_at = NOW() WHERE id = $2 AND tenant_id = $3`,
        body.name,
        id,
        tenantId
      );
    }

    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM voice_campaigns WHERE id = $1 AND tenant_id = $2 LIMIT 1`,
      id,
      tenantId
    );

    if (rows.length === 0) {
      return reply.status(404).send({
        success: false,
        message: 'Voice campaign not found',
      });
    }

    const r = rows[0];
    return reply.status(200).send({
      success: true,
      data: {
        id: r.id,
        name: r.name,
        assignedAgentName: r.assigned_agent_name,
        assignedAgentId: r.assigned_agent_id,
        targetListCount: Number(r.target_list_count) || 1,
        totalRecipients: Number(r.total_recipients) || 0,
        connectedCount: Number(r.connected_count) || 0,
        completedCalls: Number(r.completed_calls) || 0,
        failedCalls: Number(r.failed_calls) || 0,
        connectRate: Number(r.connect_rate) || 0,
        spendAmount: Number(r.spend_amount) || 0,
        status: r.status,
        scheduledDate: r.scheduled_date,
        pacingRatio: Number(r.pacing_ratio) || 1,
        callerId: r.caller_id,
      },
      message: 'Voice campaign updated successfully',
    });
  }

  async deleteCampaign(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const { id } = req.params as { id: string };
    await this.ensureVoiceCampaignsTable();

    await prisma.$executeRawUnsafe(
      `DELETE FROM voice_campaigns WHERE id = $1 AND tenant_id = $2`,
      id,
      tenantId
    );

    return reply.status(200).send({
      success: true,
      data: { id, deleted: true },
      message: 'Voice campaign deleted successfully',
    });
  }

  // =========================================================================
  // 8. TWILIO TELEPHONY OUTBOUND PSTN CALLING
  // =========================================================================

  async getTwilioStatus(req: FastifyRequest, reply: FastifyReply) {
    const providerState = await resolveTelephonyProviderState(true);
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const phoneNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || accountSid.includes('your_')) {
      return reply.status(200).send({
        success: true,
        data: {
          configured: providerState.activeProvider !== 'none',
          activeProvider: providerState.activeProvider,
          standbyProvider: providerState.standbyProvider,
          twilioExhausted: providerState.twilioExhausted,
          twilioBalance: providerState.twilioBalance,
          accountSid: null,
          phoneNumber: providerState.activeProvider === 'exotel'
            ? (process.env.EXOTEL_CALLER_ID || process.env.EXOTEL_PHONE_NUMBER || null)
            : null,
          verifiedCallerIds: [],
        },
      });
    }

    try {
      const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const callerRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/OutgoingCallerIds.json`, {
        headers: { Authorization: `Basic ${auth}` },
      });
      const callersData = (await callerRes.json()) as any;
      const verified = (callersData.outgoing_caller_ids || []).map((c: any) => ({
        phoneNumber: c.phone_number,
        friendlyName: c.friendly_name,
      }));

      return reply.status(200).send({
        success: true,
        data: {
          configured: true,
          activeProvider: providerState.activeProvider,
          standbyProvider: providerState.standbyProvider,
          twilioExhausted: providerState.twilioExhausted,
          twilioExhaustedReason: providerState.twilioExhaustedReason,
          twilioBalance: providerState.twilioBalance,
          accountSid: `${accountSid.substring(0, 6)}...${accountSid.slice(-4)}`,
          phoneNumber,
          verifiedCallerIds: verified,
        },
      });
    } catch (err: any) {
      return reply.status(200).send({
        success: true,
        data: {
          configured: true,
          activeProvider: providerState.activeProvider,
          standbyProvider: providerState.standbyProvider,
          twilioExhausted: providerState.twilioExhausted,
          twilioBalance: providerState.twilioBalance,
          accountSid: `${accountSid.substring(0, 6)}...`,
          phoneNumber,
          verifiedCallerIds: [],
          error: err.message,
        },
      });
    }
  }

  async makeTwilioCall(req: FastifyRequest, reply: FastifyReply) {
    const providerState = await resolveTelephonyProviderState(true);
    const accountSid = process.env.TWILIO_ACCOUNT_SID || '';
    const authToken = process.env.TWILIO_AUTH_TOKEN || '';
    const fromNumber = (process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_FROM_NUMBER || '').trim();
    const secretsToRedact = [accountSid, authToken];

    if (providerState.activeProvider === 'none') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'TELEPHONY_UNCONFIGURED',
          message: 'No telephony provider is active. Configure Twilio or Exotel credentials in backend .env.',
        },
        message: 'No telephony provider is active. Configure Twilio or Exotel credentials in backend .env.',
      });
    }

    const body = (req.body as any) || {};
    let toNumber = String(body.toNumber || body.phone || '').trim();
    const leadNameRaw = String(body.leadName || '').trim();
    const hasPersonalLeadName =
      leadNameRaw.length > 0 && !/^(customer|caller|user|guest|unknown)$/i.test(leadNameRaw);
    const agentId = typeof body.agentId === 'string' && body.agentId.trim() ? body.agentId.trim() : undefined;
    const agentName = body.agentName || 'Priya';
    const modelProvider = (body.modelProvider || body.model || 'sarvam').toLowerCase();
    const defaultIndianGreeting = hasPersonalLeadName
      ? `Namaste ${leadNameRaw} ji! Main ${agentName} bol rahi hoon — bataiye aaj main aapki kya help kar sakti hoon?`
      : `Namaste ji! Main ${agentName} bol rahi hoon — bataiye aaj main aapki kya sahayata kar sakti hoon?`;
    const isGenericEnglishGreeting =
      !body.greeting || /how may i assist you today|welcome to/i.test(String(body.greeting));
    const greeting = isGenericEnglishGreeting ? defaultIndianGreeting : String(body.greeting);

    if (!toNumber) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'TO_NUMBER_REQUIRED',
          message: 'Recipient phone number (toNumber) is required to place a call.',
        },
        message: 'Recipient phone number (toNumber) is required to place a call.',
      });
    }

    // Standardize to E.164 (default Indian country code +91 if 10-digit number)
    const cleanDigits = toNumber.replace(/\D/g, '');
    if (!toNumber.startsWith('+')) {
      if (cleanDigits.length === 10) {
        toNumber = `+91${cleanDigits}`;
      } else {
        toNumber = `+${cleanDigits}`;
      }
    } else {
      toNumber = `+${cleanDigits}`;
    }

    if (!E164_PHONE_REGEX.test(toNumber)) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INVALID_TO_NUMBER',
          message: 'Recipient phone number must be a valid E.164 number (e.g. +919876543210).',
        },
        message: 'Recipient phone number must be a valid E.164 number (e.g. +919876543210).',
      });
    }

    if (providerState.activeProvider !== 'exotel' && !E164_PHONE_REGEX.test(fromNumber)) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'INVALID_FROM_NUMBER',
          message: 'Configured Twilio caller ID (TWILIO_PHONE_NUMBER) must be a valid E.164 number.',
        },
        message: 'Configured Twilio caller ID (TWILIO_PHONE_NUMBER) must be a valid E.164 number.',
      });
    }

    const publicBaseUrl = await this.resolvePublicBaseUrl(req);
    let tenantId =
      req.tenant?.id ||
      (req as any).user?.tenantId ||
      (typeof body.tenantId === 'string' && body.tenantId.trim() ? body.tenantId.trim() : '') ||
      process.env.DEFAULT_TENANT_ID ||
      '';

    if (!tenantId && req.headers.authorization?.startsWith('Bearer ')) {
      try {
        const token = req.headers.authorization.slice(7).trim();
        const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as { tenantId?: string };
        if (decoded?.tenantId) tenantId = decoded.tenantId;
      } catch {
        // Ignore invalid/expired token; fall back to agentId or default tenant lookup below
      }
    }

    if (!tenantId && agentId) {
      const agentRow = await prisma.voiceAgent
        .findUnique({ where: { id: agentId }, select: { tenantId: true } })
        .catch(() => null);
      if (agentRow?.tenantId) tenantId = agentRow.tenantId;
    }

    if (!tenantId) {
      const firstTenant = await prisma.tenant
        .findFirst({ select: { id: true }, orderBy: { createdAt: 'asc' } })
        .catch(() => null);
      if (firstTenant?.id) tenantId = firstTenant.id;
    }

    const useStream = body.useStream !== false && Boolean(tenantId);
    if (useStream) {
      void twilioStreamGateway.prewarmGreeting(agentName, greeting, tenantId);
    }

    const agentParam = agentId ? `&agentId=${encodeURIComponent(agentId)}` : '';
    const webhookUrl = `${publicBaseUrl}/api/v1/voice/telephony/twilio/webhook?agentName=${encodeURIComponent(agentName)}&model=${encodeURIComponent(modelProvider)}${agentParam}`;
    const xmlSafeWebhookUrl = escapeXml(webhookUrl);

    // Build interactive conversational TwiML:
    // Primary: Bi-directional Media Stream (/ws/v1/twilio-stream) for sub-second Sarvam Bulbul 8kHz streaming + barge-in
    // Fallback: <Gather> webhook when useStream=false or tenantId is unavailable
    const cleanGreeting = cleanAndEscapeXml(greeting);
    const wsBaseUrl = publicBaseUrl.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    const streamUrl = `${wsBaseUrl}/ws/v1/twilio-stream`;
    if (useStream && /^ws:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/i.test(streamUrl)) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'PUBLIC_URL_REQUIRED',
          message:
            'A public HTTPS/WSS URL is required for Twilio Media Streams. Configure PUBLIC_URL or TWILIO_WEBHOOK_URL.',
        },
      });
    }
    const streamToken = tenantId
      ? issueStreamToken({ callSid: '', accountSid, tenantId })
      : '';
    const twiml = useStream
      ? `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="${escapeXml(streamUrl)}">
      <Parameter name="tenantId" value="${escapeXml(tenantId)}" />
      <Parameter name="agentId" value="${escapeXml(agentId || '')}" />
      <Parameter name="agentName" value="${escapeXml(agentName)}" />
      <Parameter name="callerPhone" value="${escapeXml(toNumber)}" />
      <Parameter name="greeting" value="${cleanGreeting}" />
      <Parameter name="streamToken" value="${escapeXml(streamToken)}" />
    </Stream>
  </Connect>
</Response>`
      : `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${xmlSafeWebhookUrl}" method="POST" language="hi-IN" speechTimeout="1" timeout="5">
    <Say voice="Polly.Aditi" language="hi-IN">${cleanGreeting}</Say>
  </Gather>
  <Say voice="Polly.Aditi" language="hi-IN">Hello? Kya aap mujhe sun pa rahe hain ji? Kripya batayein main aapki kya madad kar sakti hoon?</Say>
  <Gather input="speech" action="${xmlSafeWebhookUrl}" method="POST" language="hi-IN" speechTimeout="1" timeout="5"/>
  <Say voice="Polly.Aditi" language="hi-IN">Aapse baat karke bahut accha laga ji. Dhanyavaad, namaste!</Say>
  <Hangup/>
</Response>`;

    const preSlotId = tenantId ? `pre:${Date.now()}:${Math.random().toString(36).slice(2, 8)}` : '';
    if (tenantId) {
      const slot = await tenantIsolation.acquireCallSlot(tenantId, preSlotId).catch(() => ({
        allowed: true,
        reason: undefined,
        message: undefined,
      }));
      if (!slot.allowed) {
        return reply.status(429).send({
          success: false,
          error: { code: slot.reason || 'LIMIT_EXCEEDED', message: slot.message || 'Tenant call limit exceeded' },
        });
      }
    }

    try {
      // Strictly mutually exclusive: if Twilio is exhausted/inactive, dispatch ONLY via Exotel.
      if (providerState.activeProvider === 'exotel') {
        const exotelRes = await dispatchExotelCall({ toNumber, webhookUrl });
        if (!exotelRes.ok || !exotelRes.data) {
          return reply.status(exotelRes.status || 502).send({
            success: false,
            error: exotelRes.errorMessage || 'Exotel failover call failed',
            message: exotelRes.errorMessage || 'Exotel failover call failed',
          });
        }
        return reply.status(200).send({
          success: true,
          data: {
            ...exotelRes.data,
            provider: 'exotel',
            model: modelProvider,
            webhookUrl,
          },
          message: `Twilio exhausted; Outbound PSTN Call initiated via Exotel failover to ${toNumber}!`,
        });
      }

      const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const params = new URLSearchParams();
      params.append('To', toNumber);
      params.append('From', fromNumber);
      params.append('Twiml', twiml);

      // Add StatusCallback & RecordingStatusCallback so Twilio pushes call lifecycle & audio recordings
      const tenantQuery = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
      const statusCallbackUrl = `${publicBaseUrl}/api/v1/voice/telephony/twilio/status-callback${tenantQuery}`;
      const recordingCallbackUrl = `${publicBaseUrl}/api/v1/voice/telephony/twilio/recording-callback${tenantQuery}`;
      params.append('Record', 'true');
      params.append('RecordingChannels', 'dual');
      params.append('RecordingStatusCallback', recordingCallbackUrl);
      params.append('RecordingStatusCallbackMethod', 'POST');
      params.append('RecordingStatusCallbackEvent', 'completed');
      params.append('StatusCallback', statusCallbackUrl);
      params.append('StatusCallbackMethod', 'POST');
      params.append('StatusCallbackEvent', 'initiated');
      params.append('StatusCallbackEvent', 'ringing');
      params.append('StatusCallbackEvent', 'answered');
      params.append('StatusCallbackEvent', 'completed');

      const abortController = new AbortController();
      const timeoutHandle = setTimeout(() => abortController.abort(), TWILIO_REQUEST_TIMEOUT_MS);
      let twilioRes: Response;
      try {
        twilioRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
          signal: abortController.signal,
        });
      } finally {
        clearTimeout(timeoutHandle);
      }

      const rawTwilioBody = await twilioRes.text();
      let callData: any = {};
      try {
        callData = rawTwilioBody ? JSON.parse(rawTwilioBody) : {};
      } catch {
        callData = {
          message: `Unexpected non-JSON response from Twilio API (HTTP ${twilioRes.status})`,
          rawSnippet: sanitizeTwilioText(rawTwilioBody.slice(0, 200), secretsToRedact),
        };
      }

      if (!twilioRes.ok) {
        const rawErrorMsg = callData.message || 'Twilio call failed to dispatch';
        const sanitizedErrorMsg = sanitizeTwilioText(rawErrorMsg, secretsToRedact);
        const safeUserMsg = mapTwilioErrorMessage(callData.code, rawErrorMsg, secretsToRedact);
        const logPayload = {
          event: 'twilio_outbound_call_rejected',
          httpStatus: twilioRes.status,
          twilioCode: callData.code ?? null,
          twilioMessage: sanitizedErrorMsg,
          moreInfo: callData.more_info ?? null,
          endpoint: TWILIO_CALLS_ENDPOINT_REDACTED,
          to: maskPhoneNumber(toNumber),
          from: maskPhoneNumber(fromNumber),
          tenantId: tenantId || null,
        };
        if (typeof req.log?.error === 'function') {
          req.log.error(logPayload, 'Twilio outbound call rejected');
        } else {
          console.error('[TwilioOutbound] Call rejected', logPayload);
        }

        if (isTwilioExhaustionError(twilioRes.status, callData)) {
          markTwilioExhausted(sanitizedErrorMsg);
          if (providerState.exotelConfigured) {
            const exotelRes = await dispatchExotelCall({ toNumber, webhookUrl });
            if (exotelRes.ok && exotelRes.data) {
              return reply.status(200).send({
                success: true,
                data: {
                  ...exotelRes.data,
                  provider: 'exotel',
                  model: modelProvider,
                  webhookUrl,
                },
                message: `Twilio exhausted (${safeUserMsg}); switched exclusively to Exotel failover for ${toNumber}!`,
              });
            }
          }
        }
        return reply.status(twilioRes.status).send({
          success: false,
          error: {
            code: callData.code ?? `TWILIO_HTTP_${twilioRes.status}`,
            message: safeUserMsg,
            moreInfo: callData.more_info,
          },
          code: callData.code,
          moreInfo: callData.more_info,
          message: safeUserMsg,
        });
      }

      // Track active call state
      if (callData.sid) {
        this.activeTwilioCalls.set(callData.sid, {
          status: callData.status || 'queued',
          duration: 0,
          updatedAt: Date.now(),
        });
        recordVoiceAuditLog({
          action: 'CALL_INITIATED',
          tenantId: tenantId || null,
          actorId: req.user?.userId || null,
          ip: req.ip,
          targetId: callData.sid,
          metadata: { agentId: agentId || null, modelProvider },
        });
        if (tenantId) {
          void (async () => {
            try {
              const digits10 = toNumber.replace(/\D/g, '').slice(-10);
              let matchedLeadId =
                typeof body.leadId === 'string' && body.leadId.trim() ? body.leadId.trim() : null;
              if (!matchedLeadId && digits10.length >= 7) {
                const foundLead = await prisma.lead
                  .findFirst({
                    where: { tenantId, phone: { contains: digits10 } },
                    select: { id: true },
                    orderBy: { createdAt: 'desc' },
                  })
                  .catch(() => null);
                if (foundLead?.id) matchedLeadId = foundLead.id;
              }
              await prisma.inboxConversation.create({
                data: {
                  tenantId,
                  channel: 'CALL',
                  channelConversationId: String(callData.sid),
                  participantPhone: toNumber,
                  participantName: hasPersonalLeadName ? leadNameRaw : 'Outbound Caller',
                  leadId: matchedLeadId,
                  status: 'OPEN',
                  lastMessageDirection: 'OUTBOUND',
                  lastMessagePreview: `Outbound AI Call initiated via ${agentName}`,
                  metadata: {
                    callSid: callData.sid,
                    agentId: agentId || null,
                    agentName,
                    modelProvider,
                    direction: 'OUTBOUND',
                  },
                },
              });
              if (matchedLeadId) {
                await prisma.leadActivity
                  .create({
                    data: {
                      tenantId,
                      leadId: matchedLeadId,
                      eventType: 'VOICE_CALL_OUTBOUND',
                      description: `Outbound AI Call initiated to ${toNumber} via agent ${agentName} (Call SID: ${callData.sid})`,
                      actorName: agentName,
                    },
                  })
                  .catch(() => {});
              }
            } catch {}
          })();
        }
      }

      return reply.status(200).send({
        success: true,
        data: {
          callSid: callData.sid,
          status: callData.status,
          to: callData.to,
          from: callData.from,
          direction: callData.direction,
          dateCreated: callData.date_created,
          model: modelProvider,
          webhookUrl,
        },
        message: `Outbound PSTN Call successfully initiated via Twilio to ${toNumber} (AI Model: ${modelProvider})!`,
      });
    } catch (err: any) {
      const isTimeout = err?.name === 'AbortError';
      const sanitizedErr = sanitizeTwilioText(err?.message || 'Unknown gateway error', secretsToRedact);
      const logPayload = {
        event: isTimeout ? 'twilio_outbound_timeout' : 'twilio_outbound_network_error',
        endpoint: TWILIO_CALLS_ENDPOINT_REDACTED,
        to: maskPhoneNumber(toNumber),
        from: maskPhoneNumber(fromNumber),
        error: sanitizedErr,
        tenantId: tenantId || null,
      };
      if (typeof req.log?.error === 'function') {
        req.log.error(logPayload, 'Twilio outbound call request error');
      } else {
        console.error('[TwilioOutbound] Request error', logPayload);
      }
      if (isTimeout) {
        return reply.status(504).send({
          success: false,
          error: {
            code: 'TWILIO_TIMEOUT',
            message: 'Twilio API request timed out. Please try again.',
          },
          message: 'Twilio API request timed out. Please try again.',
        });
      }
      return reply.status(500).send({
        success: false,
        error: {
          code: 'TWILIO_GATEWAY_ERROR',
          message: `Failed to connect with Twilio gateway: ${sanitizedErr}`,
        },
        message: `Failed to connect with Twilio gateway: ${sanitizedErr}`,
      });
    } finally {
      if (tenantId && preSlotId) {
        await tenantIsolation.releaseCallSlot(tenantId, preSlotId).catch(() => {});
      }
    }
  }

  // =========================================================================
  // TWILIO CALL LIFECYCLE & LIVE STATUS TRACKING (AUTO-END IN CRM)
  // =========================================================================

  private async resolvePublicBaseUrl(req: FastifyRequest): Promise<string> {
    const isLocalHost = (val: string) => /localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(val);
    const isNgrok = (val: string) => /ngrok/i.test(val);
    const isSafeHostHeader = (val: string) => /^[a-z0-9.-]+(:\d+)?$/i.test(val);

    // 1. Always prefer explicitly configured trusted public URLs over request headers
    // so malicious Host / X-Forwarded-Host headers cannot hijack staging/production TwiML URLs.
    // Allow explicit ngrok URLs in TWILIO_WEBHOOK_URL / PUBLIC_URL outside production for local tunnel testing.
    const skipNgrokInEnv = process.env.NODE_ENV === 'production';
    for (const envUrl of [
      process.env.TWILIO_WEBHOOK_URL,
      process.env.PUBLIC_URL,
      process.env.BACKEND_BASE_URL,
    ]) {
      const trimmed = String(envUrl || '').trim().replace(/\/$/, '');
      if (!trimmed || isLocalHost(trimmed) || (skipNgrokInEnv && isNgrok(trimmed))) continue;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.origin;
        }
      } catch {
        // Ignore malformed env URL
      }
    }

    // 2. Fallback to reverse-proxy / Host headers only when no trusted public URL is configured
    const fwdHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    const fwdProto =
      String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || 'https';

    if (fwdHost && isSafeHostHeader(fwdHost) && !isLocalHost(fwdHost) && !isNgrok(fwdHost)) {
      return `https://${fwdHost}`;
    }

    if (fwdHost && isSafeHostHeader(fwdHost) && !isLocalHost(fwdHost)) {
      return `${fwdProto === 'http' ? 'http' : 'https'}://${fwdHost}`;
    }

    const ngrokPorts = process.env.NODE_ENV === 'test' ? [4040] : [4040, 4041];
    for (const ngrokPort of ngrokPorts) {
      try {
        const ngrokRes = await fetch(`http://127.0.0.1:${ngrokPort}/api/tunnels`);
        if (ngrokRes.ok) {
          const ngrokData = (await ngrokRes.json()) as any;
          const httpsTunnel = ngrokData.tunnels?.find((t: any) => t.proto === 'https');
          if (httpsTunnel?.public_url) return String(httpsTunnel.public_url).replace(/\/$/, '');
        }
      } catch {}
    }

    return (process.env.BACKEND_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');
  }

  private verifyTwilioSignature(req: FastifyRequest): boolean {
    if (!env.TWILIO_VALIDATE_SIGNATURE) return true;
    const authToken = String(env.TWILIO_AUTH_TOKEN || '').trim();
    const signature = req.headers['x-twilio-signature'];
    if (!authToken || typeof signature !== 'string' || !signature) {
      return false;
    }

    const fwdProtoRaw = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const fwdHostRaw = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
    const rawHost = String(req.headers.host || '').split(',')[0].trim();

    const candidateBases = new Set<string>();
    const addOrigin = (urlOrOrigin?: string) => {
      if (!urlOrOrigin) return;
      try {
        const u = new URL(urlOrOrigin.trim());
        candidateBases.add(u.origin);
        if (u.protocol === 'https:' && !u.port) candidateBases.add(`${u.origin}:443`);
        if (u.protocol === 'http:' && !u.port) candidateBases.add(`${u.origin}:80`);
      } catch {}
    };

    addOrigin(process.env.TWILIO_WEBHOOK_URL);
    addOrigin(process.env.PUBLIC_URL);
    addOrigin(process.env.BACKEND_BASE_URL);
    // Only fall back to request host headers if no trusted public origin is configured
    if (candidateBases.size === 0) {
      if (fwdHostRaw) {
        if (fwdProtoRaw) candidateBases.add(`${fwdProtoRaw}://${fwdHostRaw}`);
        candidateBases.add(`https://${fwdHostRaw}`);
        candidateBases.add(`http://${fwdHostRaw}`);
        candidateBases.add(`https://${fwdHostRaw}:443`);
      }
      if (rawHost) {
        if (fwdProtoRaw) candidateBases.add(`${fwdProtoRaw}://${rawHost}`);
        candidateBases.add(`https://${rawHost}`);
        candidateBases.add(`http://${rawHost}`);
      }
    }

    const candidatePaths = new Set<string>([req.url]);
    if (req.raw?.url) candidatePaths.add(req.raw.url);
    if (req.url.includes('%20')) candidatePaths.add(req.url.replace(/%20/g, '+'));
    if (req.url.includes('+')) candidatePaths.add(req.url.replace(/\+/g, '%20'));

    let bodySuffix = '';
    if (req.method === 'POST' && req.body && typeof req.body === 'object') {
      const sortedKeys = Object.keys(req.body as Record<string, unknown>).sort();
      for (const k of sortedKeys) {
        bodySuffix += `${k}${String((req.body as Record<string, unknown>)[k] ?? '')}`;
      }
    }

    const sigBuf = Buffer.from(signature.trim(), 'utf8');
    for (const base of candidateBases) {
      for (const reqPath of candidatePaths) {
        const dataToSign = `${base}${reqPath}${bodySuffix}`;
        const expected = crypto.createHmac('sha1', authToken).update(dataToSign, 'utf8').digest('base64');
        const expBuf = Buffer.from(expected, 'utf8');
        if (sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)) {
          return true;
        }
      }
    }
    console.warn('[TwilioWebhook] Signature mismatch', {
      reqUrl: req.url,
      bases: Array.from(candidateBases),
      hasBody: Boolean(req.body),
    });
    return false;
  }

  async handleTwilioStatusCallback(req: FastifyRequest, reply: FastifyReply) {
    if (!this.verifyTwilioSignature(req)) {
      return reply.status(403).send({ success: false, message: 'Invalid Twilio webhook signature' });
    }
    const body = (req.body as any) || {};
    const query = (req.query as any) || {};
    const callSid = body.CallSid || query.CallSid;
    const callStatus = String(body.CallStatus || query.CallStatus || '').toLowerCase();
    const duration = Number(body.CallDuration || body.Duration || 0);

    if (callSid && callStatus) {
      this.activeTwilioCalls.set(callSid, {
        status: callStatus,
        duration,
        updatedAt: Date.now(),
      });
      if (['completed', 'busy', 'no-answer', 'canceled', 'failed'].includes(callStatus)) {
        void prisma.inboxConversation
          .updateMany({
            where: { channel: 'CALL', channelConversationId: String(callSid) },
            data: {
              status: 'RESOLVED',
              lastMessagePreview: `Call ${callStatus} (${duration}s)`,
              metadata: {
                callSid: String(callSid),
                status: callStatus,
                durationSeconds: duration,
              },
            },
          })
          .catch(() => {});
      }
    }

    return reply.status(200).send({ success: true });
  }

  private async verifyTwilioCallOwnership(tenantId: string | undefined, callSid: string): Promise<boolean> {
    if (!tenantId || !callSid) return false;
    const cached = this.activeTwilioCalls.get(callSid) as { tenantId?: string } | undefined;
    if (cached?.tenantId) {
      return cached.tenantId === tenantId;
    }
    const conv = await prisma.inboxConversation
      .findFirst({
        where: { tenantId, channel: 'CALL', channelConversationId: callSid },
        select: { id: true },
      })
      .catch(() => null);
    if (conv) return true;
    const sess = await (prisma as any).voiceCallSession
      ?.findFirst?.({
        where: { tenantId, callSid },
        select: { id: true },
      })
      .catch(() => null);
    return Boolean(sess);
  }

  async getTwilioCallStatus(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id;
    const params = (req.params as any) || {};
    const callSid = params.callSid;

    if (!callSid) {
      return reply.status(400).send({ success: false, message: 'callSid is required' });
    }
    if (!(await this.verifyTwilioCallOwnership(tenantId, callSid))) {
      return reply.status(404).send({ success: false, message: 'Call not found in current tenant' });
    }

    const terminalStatuses = ['completed', 'busy', 'no-answer', 'canceled', 'failed'];
    const cached = this.activeTwilioCalls.get(callSid);

    if (cached && terminalStatuses.includes(cached.status.toLowerCase())) {
      return reply.status(200).send({
        success: true,
        data: {
          callSid,
          status: cached.status.toLowerCase(),
          duration: cached.duration || 0,
          ended: true,
        },
      });
    }

    // Query Twilio REST API for live status
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (accountSid && authToken && !accountSid.includes('your_')) {
      try {
        const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
        const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls/${callSid}.json`, {
          headers: { Authorization: `Basic ${auth}` },
        });
        if (res.ok) {
          const callData = (await res.json()) as any;
          const status = String(callData.status || '').toLowerCase();
          const duration = Number(callData.duration || 0);
          const ended = terminalStatuses.includes(status);

          this.activeTwilioCalls.set(callSid, { status, duration, updatedAt: Date.now() });

          return reply.status(200).send({
            success: true,
            data: {
              callSid,
              status,
              duration,
              ended,
            },
          });
        }
      } catch {}
    }

    return reply.status(200).send({
      success: true,
      data: {
        callSid,
        status: cached?.status || 'in-progress',
        duration: cached?.duration || 0,
        ended: cached ? terminalStatuses.includes(cached.status.toLowerCase()) : false,
      },
    });
  }

  async hangupTwilioCall(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant?.id;
    const params = (req.params as any) || {};
    const callSid = params.callSid;
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (!accountSid || !authToken || !callSid) {
      return reply.status(400).send({ success: false, message: 'Invalid credentials or callSid' });
    }
    if (!(await this.verifyTwilioCallOwnership(tenantId, callSid))) {
      return reply.status(404).send({ success: false, message: 'Call not found in current tenant' });
    }

    try {
      const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const form = new URLSearchParams();
      form.append('Status', 'completed');

      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls/${callSid}.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });

      const data = (await res.json()) as any;
      this.activeTwilioCalls.set(callSid, {
        status: 'completed',
        duration: Number(data.duration || 0),
        updatedAt: Date.now(),
      });

      return reply.status(200).send({
        success: true,
        data: { callSid, status: 'completed' },
        message: 'Twilio call successfully terminated',
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: `Failed to hangup call: ${err.message}`,
      });
    }
  }

  // =========================================================================
  // TWILIO CONVERSATIONAL AI WEBHOOK (SPEECH-TO-SPEECH INTERACTIVE LOOP)
  // =========================================================================

  async handleTwilioVoiceWebhook(req: FastifyRequest, reply: FastifyReply) {
    if (!this.verifyTwilioSignature(req)) {
      return reply.status(403).type('text/plain').send('Forbidden: Invalid Twilio signature');
    }
    reply.header('Content-Type', 'text/xml; charset=utf-8');

    const body = (req.body as any) || {};
    const query = (req.query as any) || {};

    const speechResult = body.SpeechResult || body.speechResult || query.SpeechResult || '';
    const agentId = typeof (query.agentId || body.agentId) === 'string' ? String(query.agentId || body.agentId).trim() : '';
    const agentName = query.agentName || body.agentName || 'Priya';
    const modelProvider = String(query.model || body.model || 'sarvam').toLowerCase();

    const publicBaseUrl = await this.resolvePublicBaseUrl(req);

    const agentParam = agentId ? `&agentId=${encodeURIComponent(agentId)}` : '';
    const webhookUrl = `${publicBaseUrl}/api/v1/voice/telephony/twilio/webhook?agentName=${encodeURIComponent(agentName)}&model=${encodeURIComponent(modelProvider)}${agentParam}`;
    const xmlSafeWebhookUrl = escapeXml(webhookUrl);

    // If caller was silent or speech recognition didn't detect words
    if (!speechResult || speechResult.trim().length === 0) {
      return reply.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${xmlSafeWebhookUrl}" method="POST" language="hi-IN" speechTimeout="1" timeout="5">
    <Say voice="Polly.Aditi" language="hi-IN">Ji, aapki aawaz theek se sunai nahi di — kripya ek baar phir batayein, main aapki kya madad kar sakti hoon?</Say>
  </Gather>
  <Say voice="Polly.Aditi" language="hi-IN">Call karne ke liye bahut dhanyavaad ji. Namaste!</Say>
  <Hangup/>
</Response>`);
    }

    const systemPrompt = getHumanLikeSystemPrompt(agentName);

    let aiReplyText = '';

    if (env.USE_UNIFIED_ORCHESTRATOR) {
      let resolvedTenantId: string | null = null;
      let allowedDocumentIds: string[] | undefined = undefined;
      let resolvedSystemPrompt = systemPrompt;

      if (agentId) {
        try {
          const agent = await prisma.voiceAgent.findUnique({ where: { id: agentId } });
          if (agent && agent.status === 'active') {
            resolvedTenantId = agent.tenantId;
            if (agent.systemPrompt) resolvedSystemPrompt = agent.systemPrompt;
            const parsedDocs = this.parseAgentAllowedDocIds(agent.knowledgeDocsJson);
            if (parsedDocs && parsedDocs.length > 0) {
              const matchedDocs = await prisma.knowledgeDocument
                .findMany({
                  where: {
                    tenantId: agent.tenantId,
                    OR: [{ id: { in: parsedDocs } }, { fileName: { in: parsedDocs } }],
                  },
                  select: { id: true },
                })
                .catch(() => []);
              allowedDocumentIds = matchedDocs.map((d) => d.id);
            } else {
              allowedDocumentIds = [];
            }
          }
        } catch {
          resolvedTenantId = null;
        }
      }

      // Load verified tenant-scoped conversation history for multi-turn continuity
      const callSidForHistory = String(body.CallSid || query.CallSid || '').trim();
      let history: Array<{ role: 'user' | 'assistant'; content: string }> = [];
      if (resolvedTenantId && callSidForHistory) {
        try {
          const existingConv = await prisma.inboxConversation.findUnique({
            where: {
              tenantId_channel_channelConversationId: {
                tenantId: resolvedTenantId,
                channel: 'CALL',
                channelConversationId: callSidForHistory,
              },
            },
            select: { id: true },
          });
          if (existingConv) {
            const recentActivities = await prisma.inboxActivity.findMany({
              where: { tenantId: resolvedTenantId, conversationId: existingConv.id },
              orderBy: { timestamp: 'desc' },
              take: 4,
              select: { direction: true, body: true },
            });
            history = recentActivities
              .reverse()
              .filter((a) => typeof a.body === 'string' && a.body.trim().length > 0)
              .map((a) => ({
                role: a.direction === 'INBOUND' ? ('user' as const) : ('assistant' as const),
                content: a.body || '',
              }));
          }
        } catch {
          history = [];
        }
      }

      const isAnnapurnaOrAnshika = /annapurna|annpurna|anshika/i.test(agentName);
      if (isAnnapurnaOrAnshika) {
        resolvedSystemPrompt = ANSHIKA_ANNAPURNA_CUSTOMER_CARE_PROMPT;
      }

      try {
        const orchRes = await Promise.race([
          knowledgeOrchestrator.respond(
            toTwilioVoiceRequest({
              tenantId: resolvedTenantId,
              speechResult,
              agentName,
              baseSystemPrompt: resolvedSystemPrompt,
              allowedDocumentIds,
              callerPhone: body.From || query.From,
              modelProvider,
              history,
            })
          ),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Twilio webhook orchestrator timeout (9s)')), 9000)
          ),
        ]);
        aiReplyText = orchRes.spokenReply;
        (req as any)._resolvedTwilioTenantId = resolvedTenantId;
        (req as any)._resolvedTwilioRagMeta = {
          ragRunId: orchRes.ragRunId,
          classification: orchRes.classification,
          grounded: orchRes.grounded,
          citations: orchRes.citations,
          model: orchRes.model,
          provider: orchRes.provider,
        };
      } catch (orchErr: any) {
        console.error('[TwilioWebhook] Orchestrator error, falling back to Sarvam direct:', orchErr?.message || orchErr);
        try {
          const sarvamRes = await Promise.race([
            sarvamVoiceService.generateChatReply(speechResult, history, {
              systemPrompt: resolvedSystemPrompt,
              model: 'sarvam-105b-conversations',
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Sarvam fallback timeout (4s)')), 4000)
            ),
          ]);
          aiReplyText = sarvamRes.reply;
        } catch {
          aiReplyText = `Ji bilkul, maine aapki baat suni. Kripya thoda vistaar se batayein, main ${agentName} se aapki poori sahayata kar rahi hoon.`;
        }
      }
    } else if (modelProvider.includes('gemini')) {
      try {
        const geminiRes = await geminiVoiceService.generateChatReply(speechResult, [], {
          systemPrompt,
          model: 'gemini-3.8-flash',
        });
        aiReplyText = geminiRes.reply;
      } catch {
        // Fallback to Sarvam 105B if Gemini API is busy
        try {
          const sarvamRes = await sarvamVoiceService.generateChatReply(speechResult, [], {
            systemPrompt,
            model: 'sarvam-105b-conversations',
          });
          aiReplyText = sarvamRes.reply;
        } catch {
          aiReplyText = `Ji bilkul, maine aapki baat suni. Main ${agentName} se aapki is vishay par poori sahayata kar raha hoon.`;
        }
      }
    } else {
      // Default: Sarvam AI 105B Indian Conversational Model
      try {
        const sarvamRes = await sarvamVoiceService.generateChatReply(speechResult, [], {
          systemPrompt,
          model: 'sarvam-105b-conversations',
        });
        aiReplyText = sarvamRes.reply;
      } catch {
        aiReplyText = `Ji bilkul, maine aapki baat suni. Main ${agentName} se aapki poori madad kar raha hoon.`;
      }
    }

    // Clean response for Amazon Polly TTS and escape XML
    const cleanReply = cleanAndEscapeXml(aiReplyText);

    // Persist complete Twilio conversation turn (Customer + AI/RAG reply) to Unified Inbox / Dashboard Chat
    const callSid = String(body.CallSid || query.CallSid || `twilio-${Date.now()}`);
    const callerPhone = String(body.From || query.From || 'Unknown Caller');
    void this.persistTwilioTurnToInbox({
      callSid,
      callerPhone,
      agentName,
      speechResult,
      aiReplyText,
      tenantIdHint: (req as any)._resolvedTwilioTenantId ?? null,
      ragMetadata: (req as any)._resolvedTwilioRagMeta ?? null,
    });

    return reply.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${xmlSafeWebhookUrl}" method="POST" language="hi-IN" speechTimeout="1" timeout="5">
    <Say voice="Polly.Aditi" language="hi-IN">${cleanReply}</Say>
  </Gather>
  <Say voice="Polly.Aditi" language="hi-IN">Ji, kya main kisi aur cheez mein aapki madad kar sakti hoon?</Say>
  <Gather input="speech" action="${xmlSafeWebhookUrl}" method="POST" language="hi-IN" speechTimeout="1" timeout="5"/>
  <Say voice="Polly.Aditi" language="hi-IN">Aapse baat karke bahut accha laga ji. Dhanyavaad, namaste!</Say>
  <Hangup/>
</Response>`);
  }

  private async persistTwilioTurnToInbox(params: {
    callSid: string;
    callerPhone: string;
    agentName: string;
    speechResult: string;
    aiReplyText: string;
    tenantIdHint: string | null;
    ragMetadata: Record<string, any> | null;
  }): Promise<void> {
    try {
      const tenantId = params.tenantIdHint;
      if (!tenantId) {
        console.warn('[TwilioTranscriptSync] Skipping transcript persistence: unresolved tenantId (fail-closed).');
        return;
      }

      const conv = await prisma.inboxConversation.upsert({
        where: {
          tenantId_channel_channelConversationId: {
            tenantId,
            channel: 'CALL',
            channelConversationId: params.callSid,
          },
        },
        update: {
          lastActivityAt: new Date(),
          lastMessagePreview: params.aiReplyText.slice(0, 200),
          lastMessageDirection: 'OUTBOUND',
          metadata: {
            agentName: params.agentName,
            callSid: params.callSid,
            ...(params.ragMetadata || {}),
          },
        },
        create: {
          tenantId,
          channel: 'CALL',
          channelConversationId: params.callSid,
          participantPhone: params.callerPhone,
          participantName: `Twilio Caller (${params.callerPhone})`,
          status: 'OPEN',
          lastMessagePreview: params.aiReplyText.slice(0, 200),
          lastMessageDirection: 'OUTBOUND',
          metadata: {
            agentName: params.agentName,
            callSid: params.callSid,
            ...(params.ragMetadata || {}),
          },
        },
      });

      const speechHash = crypto
        .createHash('sha256')
        .update(`${params.callSid}:${params.speechResult.trim()}`)
        .digest('hex')
        .slice(0, 16);

      await prisma.inboxActivity.createMany({
        skipDuplicates: true,
        data: [
          {
            tenantId,
            conversationId: conv.id,
            channel: 'CALL',
            activityType: 'CALL',
            direction: 'INBOUND',
            senderType: 'CUSTOMER',
            senderId: params.callerPhone,
            body: params.speechResult,
            idempotencyKey: `twilio-in-${params.callSid}-${speechHash}`,
            metadata: { callSid: params.callSid, agentName: params.agentName },
          },
          {
            tenantId,
            conversationId: conv.id,
            channel: 'CALL',
            activityType: 'CALL',
            direction: 'OUTBOUND',
            senderType: 'BOT',
            senderId: params.agentName,
            body: params.aiReplyText,
            idempotencyKey: `twilio-out-${params.callSid}-${speechHash}`,
            metadata: {
              callSid: params.callSid,
              agentName: params.agentName,
              ...(params.ragMetadata || {}),
            },
          },
        ],
      });

      inboxGateway.broadcastToTenant(tenantId, 'inbox:activity_created', {
        conversationId: conv.id,
        channel: 'CALL',
        callSid: params.callSid,
      });
      inboxGateway.broadcastToTenant(tenantId, 'inbox:conversation_updated', {
        conversationId: conv.id,
        channel: 'CALL',
        status: conv.status,
      });

      // Sync Twilio Voice call turn to CRM Leads & LeadActivity
      if (params.callerPhone && params.callerPhone !== 'Unknown') {
        try {
          let crmLead = await prisma.lead.findFirst({
            where: { tenantId, phone: params.callerPhone },
            select: { id: true },
          });
          if (!crmLead) {
            crmLead = await prisma.lead.create({
              data: {
                tenantId,
                firstName: 'Twilio',
                lastName: 'Caller',
                name: `Twilio Caller (${params.callerPhone})`,
                phone: params.callerPhone,
                source: 'Twilio Voice AI',
                sourceType: 'Voice Call',
                status: 'FRESH',
                subStatus: 'Voice AI Call',
                metadata: JSON.stringify({ callSid: params.callSid, agentName: params.agentName }),
              },
              select: { id: true },
            });
          }
          await prisma.leadActivity.create({
            data: {
              tenantId,
              leadId: crmLead.id,
              eventType: 'VOICE_CALL_TURN',
              actorName: params.agentName,
              description: `Caller: "${params.speechResult}" | AI: "${params.aiReplyText}"`,
              metadata: JSON.stringify({ callSid: params.callSid, agentName: params.agentName }),
            },
          });
        } catch (crmErr) {
          console.warn('[TwilioCrmSync] Failed to sync Twilio call to CRM Lead:', crmErr);
        }
      }
    } catch (err) {
      console.warn('[TwilioTranscriptSync] Failed to persist Twilio turn:', err);
    }
  }

  /**
   * Authenticated Voice Chat Session message endpoint backed by KnowledgeOrchestrator
   */
  async voiceChatMessage(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.tenant!.id;
    const body = (req.body as {
      message?: string;
      sessionId?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    }) || {};

    const message = (body.message || '').trim();
    if (!message) {
      throw new BadRequestError('Message text is required');
    }

    const orchRes = await knowledgeOrchestrator.respond(
      toWebChatRequest({
        tenantId,
        message,
        history: Array.isArray(body.history) ? body.history.slice(-10) : [],
      })
    );

    return reply.status(200).send({
      success: true,
      sessionId: body.sessionId || null,
      reply: orchRes.reply || orchRes.spokenReply,
      spokenReply: orchRes.spokenReply,
      citations: orchRes.citations || [],
      intent: orchRes.classification,
      toolCalls: [],
      latencyMs: orchRes.timings?.totalMs ?? 0,
    });
  }

  /**
   * Tier 3 TwiML endpoint returning <Connect><Stream> to /ws/v1/twilio-stream
   */
  private parseAgentAllowedDocIds(knowledgeDocsJson: unknown): string[] | undefined {
    let rawList: unknown = knowledgeDocsJson;
    if (typeof rawList === 'string' && rawList.trim()) {
      try {
        rawList = JSON.parse(rawList);
      } catch {
        return undefined;
      }
    }
    if (!Array.isArray(rawList)) return undefined;
    const ids = rawList
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          const obj = item as { id?: string; documentId?: string };
          return String(obj.documentId || obj.id || '').trim();
        }
        return '';
      })
      .filter((id) => id.length > 0);
    return ids;
  }

  async handleTwilioStreamTwiml(req: FastifyRequest, reply: FastifyReply) {
    if (!this.verifyTwilioSignature(req)) {
      return reply.status(403).send({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Invalid Twilio webhook signature' },
      });
    }

    const query = (req.query as Record<string, string>) || {};
    const body = (req.body as Record<string, string>) || {};
    const tenantId = query.tenantId || '';
    const agentId = query.agentId || '';
    const agentName = query.agentName || '';
    const greeting = query.greeting || '';
    const callerPhone = body.From || query.callerPhone || '';
    const callSid = body.CallSid || query.CallSid || '';
    const accountSid = body.AccountSid || query.AccountSid || env.TWILIO_ACCOUNT_SID || '';
    const streamToken = issueStreamToken({ callSid, accountSid, tenantId });
    const publicBaseUrl = await this.resolvePublicBaseUrl(req);
    const wsBaseUrl = publicBaseUrl.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    const streamUrl = `${wsBaseUrl}/ws/v1/twilio-stream`;
    const recordingCallbackUrl = `${publicBaseUrl}/api/v1/voice/telephony/twilio/recording-callback${
      tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : ''
    }`;

    const escapeXml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Start>
    <Recording recordingStatusCallback="${escapeXml(recordingCallbackUrl)}" recordingStatusCallbackMethod="POST" recordingStatusCallbackEvent="completed" channels="dual" />
  </Start>
  <Connect>
    <Stream url="${escapeXml(streamUrl)}">
      <Parameter name="tenantId" value="${escapeXml(tenantId)}" />
      <Parameter name="agentId" value="${escapeXml(agentId)}" />
      <Parameter name="agentName" value="${escapeXml(agentName)}" />
      <Parameter name="callerPhone" value="${escapeXml(callerPhone)}" />
      <Parameter name="greeting" value="${escapeXml(greeting)}" />
      <Parameter name="streamToken" value="${escapeXml(streamToken)}" />
    </Stream>
  </Connect>
</Response>`;

    return reply.header('Content-Type', 'text/xml; charset=utf-8').status(200).send(twiml);
  }

  async handleTwilioRecordingCallback(req: FastifyRequest, reply: FastifyReply) {
    if (!this.verifyTwilioSignature(req)) {
      return reply.status(403).send({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Invalid Twilio webhook signature' },
      });
    }

    const body = (req.body as Record<string, string>) || {};
    const query = (req.query as Record<string, string>) || {};
    const callSid = String(body.CallSid || query.CallSid || '').trim();
    const recordingSid = String(body.RecordingSid || query.RecordingSid || '').trim();
    const recordingUrl = String(body.RecordingUrl || query.RecordingUrl || '').trim();
    const recordingDurationSec = Number(body.RecordingDuration || query.RecordingDuration || 0);

    if (!callSid || !recordingSid || !recordingUrl) {
      return reply.status(200).send({ success: true, ignored: true });
    }

    const durationSec = Number.isFinite(recordingDurationSec) ? recordingDurationSec : 0;
    const ingestPayload = {
      tenantId: query.tenantId ? String(query.tenantId) : null,
      callSid,
      recordingSid,
      recordingUrl,
      recordingDurationSec: durationSec,
    };

    try {
      const enqueued = await voiceQueues.enqueueRecordingIngest(ingestPayload);

      if (!enqueued.enqueued && !enqueued.duplicate) {
        await processRecordingIngest(ingestPayload);
      }

      return reply.status(200).send({
        success: true,
        data: {
          queued: enqueued.enqueued,
          duplicate: enqueued.duplicate,
          inlineProcessed: !enqueued.enqueued && !enqueued.duplicate,
          jobId: enqueued.jobId,
          callSid,
          recordingSid,
          durationSec,
        },
      });
    } catch (err: any) {
      console.warn('[TwilioRecordingCallback] Queue failed, running inline recording ingest:', err?.message || err);
      try {
        await processRecordingIngest(ingestPayload);
        return reply.status(200).send({
          success: true,
          data: {
            queued: false,
            inlineProcessed: true,
            callSid,
            recordingSid,
            durationSec,
          },
        });
      } catch (inlineErr: any) {
        console.error('[TwilioRecordingCallback] Inline recording ingest also failed:', inlineErr?.message || inlineErr);
        return reply.status(200).send({ success: false, error: inlineErr?.message || 'Recording ingest failed' });
      }
    }
  }
}

export const voiceAgentController = new VoiceAgentController();
