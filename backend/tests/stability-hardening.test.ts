import crypto from 'crypto';
import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';
import { buildApp } from '../src/app';
import { env } from '../src/config/env';
import { parseUpgradeUrl } from '../src/utils/wsUpgrade';
import { wavPcmToMulaw8k, sarvamVoiceService } from '../src/modules/voice/sarvam.service';
import { resolveCartesiaModelId } from '../src/modules/voice/cartesia.service';
import { isRedisHealthy } from '../src/config/redis';
import { VoiceAgentController } from '../src/modules/voice/agent.controller';
import { ProseChunker } from '../src/modules/knowledge/chunking/prose.chunker';
import { actionDispatcher } from '../src/modules/automation/execution/action-dispatcher';
import { knowledgeService } from '../src/modules/knowledge/knowledge.service';
import { knowledgeOrchestrator } from '../src/modules/ai-orchestrator/orchestrator.service';
import { twilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';
import { VoiceTurnTracer, StageHistogramStore } from '../src/modules/observability/voice-turn-tracer';
import { ProviderRouter } from '../src/modules/voice/providers/provider-router';

describe('Master Stability Hardening Regression Tests', () => {
  it('parseUpgradeUrl safely destroys socket and returns null on malformed URLs', () => {
    const socket = new EventEmitter() as any;
    socket.destroy = vi.fn();

    const url = parseUpgradeUrl(
      { url: 'http://[::1', headers: { host: 'localhost:8000' } } as any,
      socket
    );

    expect(url).toBeNull();
    expect(socket.destroy).toHaveBeenCalledTimes(1);
  });

  it('parseUpgradeUrl parses valid relative upgrade URLs cleanly', () => {
    const socket = new EventEmitter() as any;
    socket.destroy = vi.fn();

    const url = parseUpgradeUrl(
      { url: '/api/v1/voice/twilio/stream?tenantId=t1', headers: { host: 'localhost:8000' } } as any,
      socket
    );

    expect(url).not.toBeNull();
    expect(url?.pathname).toBe('/api/v1/voice/twilio/stream');
    expect(url?.searchParams.get('tenantId')).toBe('t1');
    expect(socket.destroy).not.toHaveBeenCalled();
  });

  it('wavPcmToMulaw8k returns empty Buffer when sampleRate or numChannels is 0', () => {
    const wav = Buffer.alloc(46);
    wav.write('RIFF', 0, 'ascii');
    wav.writeUInt32LE(38, 4);
    wav.write('WAVE', 8, 'ascii');
    wav.write('fmt ', 12, 'ascii');
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); // PCM
    wav.writeUInt16LE(1, 22); // mono
    wav.writeUInt32LE(0, 24); // sampleRate = 0!
    wav.writeUInt16LE(16, 34); // bitsPerSample = 16
    wav.write('data', 36, 'ascii');
    wav.writeUInt32LE(2, 40);

    const out = wavPcmToMulaw8k(wav);
    expect(out.length).toBe(0);
  });

  it('VR-001: ProseChunker enforces 255-char heading limit for 255, 256, and 300 char headings', () => {
    const chunker = new ProseChunker();
    for (const len of [255, 256, 300]) {
      const heading = 'H'.repeat(len);
      const chunks = chunker.chunk(
        `# ${heading}\nThis is a valid section body with enough content to pass minimum chunk size.`,
        {},
        'test.md'
      );
      expect(chunks.length).toBeGreaterThan(0);
      expect((chunks[0].heading || '').length).toBe(Math.min(len, 255));
    }
  });

  it('AUD-001: unauthenticated requests to Voice LiveKit/Playground/Twilio status are rejected with 401', async () => {
    const app = buildApp();
    try {
      const checks = [
        app.inject({ method: 'GET', url: '/api/v1/voice/livekit/config' }),
        app.inject({ method: 'POST', url: '/api/v1/voice/livekit/token', payload: { roomName: 'r1' } }),
        app.inject({ method: 'POST', url: '/api/v1/voice/playground/token', payload: { roomName: 'r1' } }),
        app.inject({ method: 'POST', url: '/api/v1/voice/playground/chat', payload: { message: 'hi' } }),
        app.inject({ method: 'POST', url: '/api/v1/voice/playground/stt', payload: {} }),
        app.inject({ method: 'GET', url: '/api/v1/voice/telephony/twilio/status' }),
      ];
      const responses = await Promise.all(checks);
      for (const res of responses) {
        expect(res.statusCode).toBe(401);
      }
    } finally {
      await app.close();
    }
  });

  it('AUD-005: ActionDispatcher WEBHOOK blocks private RFC1918 and IPv6 loopback SSRF targets', async () => {
    const res1 = await actionDispatcher.dispatchAction(
      'WEBHOOK',
      { url: 'http://10.0.0.5:8080/internal', method: 'POST' },
      { tenantId: 't1' }
    );
    expect(res1.success).toBe(false);
    expect(res1.failureCode).toBe('SSRF_BLOCKED');

    const res2 = await actionDispatcher.dispatchAction(
      'WEBHOOK',
      { url: 'http://[::1]:6379/', method: 'GET' },
      { tenantId: 't1' }
    );
    expect(res2.success).toBe(false);
    expect(res2.failureCode).toBe('SSRF_BLOCKED');
  });

  it('VR-002: searchKnowledge isolates cache entries across assembleParentContext and Top-K settings', async () => {
    const resNoAssemble = await knowledgeService.searchKnowledge('tenant-vr002', {
      query: 'pricing policy',
      limit: 5,
      denseTopK: 10,
      lexicalTopK: 10,
      assembleParentContext: false,
      maxContextTokens: 1000,
    });
    expect(resNoAssemble.retrievalStages.contextAssemblyApplied).toBe(false);

    const resAssemble = await knowledgeService.searchKnowledge('tenant-vr002', {
      query: 'pricing policy',
      limit: 5,
      denseTopK: 10,
      lexicalTopK: 10,
      assembleParentContext: true,
      maxContextTokens: 2000,
    });
    expect(resAssemble.retrievalStages.contextAssemblyApplied).toBe(true);

    const resDifferentTopK = await knowledgeService.searchKnowledge('tenant-vr002', {
      query: 'pricing policy',
      limit: 5,
      denseTopK: 25,
      lexicalTopK: 25,
      assembleParentContext: false,
    });
    expect(resDifferentTopK).not.toBe(resNoAssemble);
  });

  it('VR-003: sanitizeStreamedTtsClause blocks ungrounded prices, secrets, and SKU leaks before TTS', () => {
    const clean = twilioStreamGateway.sanitizeStreamedTtsClause(
      'Ji, aapka order confirm ho gaya hai.',
      { preferredLanguage: 'hindi', evidenceTexts: ['Order confirmed'] }
    );
    expect(clean.blocked).toBe(false);
    expect(clean.text).toContain('order');

    const ungroundedPrice = twilioStreamGateway.sanitizeStreamedTtsClause(
      'Iska price ₹9999 hai.',
      { preferredLanguage: 'hindi', evidenceTexts: ['Plan price is ₹499'] }
    );
    expect(ungroundedPrice.blocked).toBe(true);
    expect(ungroundedPrice.text).not.toContain('9999');

    const skuLeak = twilioStreamGateway.sanitizeStreamedTtsClause(
      'Item SKU-1234-AB hai',
      { preferredLanguage: 'english', evidenceTexts: ['Menu item'] }
    );
    expect(skuLeak.text).not.toContain('SKU-1234-AB');
  });

  it('VR-006: resetTurnStateOnInterrupt aborts active LLM turn and clears playback/queue state', () => {
    const abortCtrl = new AbortController();
    const timer = setTimeout(() => {}, 10_000);
    const session: any = {
      state: 'PLAYING_AUDIO',
      isAiSpeaking: true,
      isProcessingTurn: true,
      playbackEndTimer: timer,
      activePlaybackMarkId: 'm1',
      queuedPlaybackBytes: 3200,
      playbackCooldownUntil: 999999,
      bargeInFrames: 12,
      bargeInDetectedAt: Date.now(),
      activeTurnId: 't1',
      activeGenerationId: 'g1',
      turnAbortController: abortCtrl,
      speculativeRagTimer: null,
      speculativeRag: null,
      pendingContinuationTimer: null,
      pendingTranscriptBuffer: 'hello',
      continuationExtensionCount: 1,
      continuationElapsedMs: 250,
      interimTranscript: 'hello',
      deepgramSpeechStarted: true,
      confirmedSpokenText: [],
      confirmedMarksBySeq: new Map(),
      spokenChunksByMark: new Map([['t1:g1:1', 'Hi']]),
      ttsWsSession: null,
    };

    const res = twilioStreamGateway.resetTurnStateOnInterrupt(session);
    expect(res.interruptedPartial).toBe(true);
    expect(abortCtrl.signal.aborted).toBe(true);
    expect(session.isAiSpeaking).toBe(false);
    expect(session.isProcessingTurn).toBe(false);
    expect(session.playbackEndTimer).toBeNull();
    expect(session.activePlaybackMarkId).toBeNull();
    expect(session.queuedPlaybackBytes).toBe(0);
    expect(session.spokenChunksByMark.size).toBe(0);
    expect(session.state).toBe('LISTENING');
  });

  it('VR-012: VoiceTurnTracer records all 15 stage timestamps, RAG sub-timings, fallbacks, and p99 percentiles', () => {
    const store = new StageHistogramStore();
    for (let i = 1; i <= 100; i++) store.observe('ttsFirstByteMs', i);
    const pct = store.getPercentiles('ttsFirstByteMs');
    expect(pct.count).toBe(100);
    expect(pct.p50).toBe(51);
    expect(pct.p95).toBe(96);
    expect(pct.p99).toBe(100);

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-vr012',
      tenantId: 't1',
      sessionId: 's1',
      callSid: 'CA123',
      turnId: 'turn-1',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
    });
    tracer.mark('speech_end', 1000);
    tracer.mark('stt_first_interim', 1050);
    tracer.mark('stt_final', 1120);
    tracer.mark('classification_complete', 1130);
    tracer.mark('rag_start', 1130);
    tracer.mark('embedding_complete', 1150);
    tracer.mark('vector_search_complete', 1170);
    tracer.mark('reranking_complete', 1185);
    tracer.mark('rag_context_complete', 1190);
    tracer.mark('llm_request_sent', 1195);
    tracer.mark('llm_first_token', 1320);
    tracer.mark('llm_complete', 1500);
    tracer.mark('first_clause_flushed', 1350);
    tracer.mark('tts_request_sent', 1350);
    tracer.mark('tts_first_byte', 1420);
    tracer.mark('first_frame_sent_to_twilio', 1425);
    tracer.mark('turn_complete', 1550);
    tracer.recordFallback('stt', 'deepgram-nova-2', 'assemblyai', 'ws close');

    const summary = tracer.finalize(false);
    expect(summary).not.toBeNull();
    expect(summary!.traceId).toBe('trace-vr012');
    expect(summary!.turnId).toBe('turn-1');
    expect(summary!.durationsMs.sttMs).toBe(120);
    expect(summary!.durationsMs.classifyMs).toBe(10);
    expect(summary!.durationsMs.embeddingMs).toBe(20);
    expect(summary!.durationsMs.vectorSearchMs).toBe(20);
    expect(summary!.durationsMs.rerankMs).toBe(15);
    expect(summary!.durationsMs.ragMs).toBe(60);
    expect(summary!.durationsMs.llmTtftMs).toBe(125);
    expect(summary!.durationsMs.llmCompleteMs).toBe(305);
    expect(summary!.durationsMs.ttsFirstByteMs).toBe(70);
    expect(summary!.durationsMs.e2eMs).toBe(425);
    expect(summary!.durationsMs.turnTotalMs).toBe(550);
    expect(summary!.fallbacks).toHaveLength(1);
  });

  it('VR-010: connectStreamingStt fails over Deepgram -> AssemblyAI -> Sarvam WS -> Buffered REST and prevents stale/duplicate turns', async () => {
    const openedProviders: string[] = [];
    const handlersByProvider = new Map<string, any>();

    const makeStreamProvider = (name: string) => ({
      name,
      isConfigured: () => true,
      openStream: (handlers: any) => {
        openedProviders.push(name);
        handlersByProvider.set(name, handlers);
        return { providerName: name, send: vi.fn(), close: vi.fn() };
      },
    });

    const router = new ProviderRouter({
      sttProviders: [
        makeStreamProvider('deepgram-nova-2'),
        makeStreamProvider('assemblyai'),
        makeStreamProvider('sarvam-saaras-ws'),
      ] as any,
      llmProviders: [],
      ttsProviders: [],
      config: { sttTimeoutMs: 500, llmFirstTokenTimeoutMs: 500, llmHedgeDelayMs: 200, ttsFirstByteTimeoutMs: 500 },
    });

    const twilioWs: any = { readyState: 1, send: vi.fn() };
    const session: any = {
      sessionId: 'sess-vr010',
      tenantId: 't1',
      state: 'LISTENING',
      sttFailoverActive: false,
      mulawChunks: [],
      recentSttAudioRing: [Buffer.from([0xff, 0xff])],
      history: [],
    };

    const ok1 = twilioStreamGateway.connectStreamingStt(twilioWs, session, router);
    expect(ok1).toBe(true);
    expect(session.sttProviderName).toBe('deepgram-nova-2');

    // Deepgram disconnects -> should fail over to AssemblyAI
    handlersByProvider.get('deepgram-nova-2').onError(new Error('dg drop'));
    expect(session.sttProviderName).toBe('assemblyai');

    // Stale Deepgram callback must NOT affect session
    handlersByProvider.get('deepgram-nova-2').onSpeechStarted();
    expect(session.deepgramSpeechStarted).toBeUndefined();

    // AssemblyAI disconnects -> should fail over to Sarvam WS
    handlersByProvider.get('assemblyai').onClose(1006, 'aai drop');
    expect(session.sttProviderName).toBe('sarvam-saaras-ws');

    // Sarvam WS disconnects -> all streaming providers exhausted -> buffered fallback active with ring buffer preserved
    handlersByProvider.get('sarvam-saaras-ws').onError(new Error('sarvam drop'));
    expect(session.sttFailoverActive).toBe(true);
    expect(openedProviders).toEqual(['deepgram-nova-2', 'assemblyai', 'sarvam-saaras-ws']);
    expect(session.mulawChunks.length).toBeGreaterThanOrEqual(1);
  });

  it('VR-005: Cartesia WS TTS synthesizes native pcm_mulaw 8kHz and falls back safely on empty/disconnect', async () => {
    const tWsStart = performance.now();
    const fakeWsSession: any = {
      isOpen: () => true,
      synthesizeClause: vi.fn(async () => Buffer.from([0xff, 0xfe, 0xfd, 0xfc])),
    };
    const wsOut = await (twilioStreamGateway as any).synthesizeMulaw8k(
      'Namaste ji',
      'priya',
      undefined,
      null,
      fakeWsSession,
      'turn-1:gen-1:1'
    );
    const wsLatencyMs = performance.now() - tWsStart;
    expect(wsOut.length).toBe(4);
    expect(fakeWsSession.synthesizeClause).toHaveBeenCalledTimes(1);
    expect(wsLatencyMs).toBeLessThan(500);

    // Empty / disconnected Cartesia WS should not throw and should cleanly return Buffer
    const failingWsSession: any = {
      isOpen: () => true,
      synthesizeClause: vi.fn(async () => Buffer.alloc(0)),
    };
    const fallbackOut = await (twilioStreamGateway as any).synthesizeMulaw8k(
      'Namaste ji',
      'priya',
      undefined,
      null,
      failingWsSession,
      'turn-1:gen-1:2'
    );
    expect(Buffer.isBuffer(fallbackOut)).toBe(true);
  });

  it('VR-STG-001: enforces Twilio X-Twilio-Signature against trusted origin and rejects missing/invalid signatures', () => {
    const controller = new VoiceAgentController();
    const origValidate = env.TWILIO_VALIDATE_SIGNATURE;
    const origToken = env.TWILIO_AUTH_TOKEN;
    const origPublicUrl = process.env.PUBLIC_URL;

    try {
      (env as any).TWILIO_VALIDATE_SIGNATURE = true;
      (env as any).TWILIO_AUTH_TOKEN = 'test-twilio-auth-secret';
      process.env.PUBLIC_URL = 'https://staging.converiqo.tech';

      const path = '/api/v1/voice/telephony/twilio/stream-twiml';
      const params = { CallSid: 'CA123', From: '+919999999999' };
      const sortedData = `${process.env.PUBLIC_URL}${path}CallSidCA123From+919999999999`;
      const validSig = crypto
        .createHmac('sha1', 'test-twilio-auth-secret')
        .update(sortedData, 'utf8')
        .digest('base64');

      const validReq: any = {
        method: 'POST',
        url: path,
        raw: { url: path },
        headers: {
          'x-twilio-signature': validSig,
          'x-forwarded-host': 'evil.attacker.com',
          host: 'evil.attacker.com',
        },
        body: params,
      };
      expect((controller as any).verifyTwilioSignature(validReq)).toBe(true);

      const missingSigReq: any = {
        ...validReq,
        headers: { host: 'staging.converiqo.tech' },
      };
      expect((controller as any).verifyTwilioSignature(missingSigReq)).toBe(false);

      // Signature computed against spoofed host must be rejected when PUBLIC_URL is configured
      const spoofedData = `https://evil.attacker.com${path}CallSidCA123From+919999999999`;
      const spoofedSig = crypto
        .createHmac('sha1', 'test-twilio-auth-secret')
        .update(spoofedData, 'utf8')
        .digest('base64');
      const spoofedReq: any = {
        ...validReq,
        headers: {
          'x-twilio-signature': spoofedSig,
          'x-forwarded-host': 'evil.attacker.com',
          host: 'evil.attacker.com',
        },
      };
      expect((controller as any).verifyTwilioSignature(spoofedReq)).toBe(false);
    } finally {
      (env as any).TWILIO_VALIDATE_SIGNATURE = origValidate;
      (env as any).TWILIO_AUTH_TOKEN = origToken;
      if (origPublicUrl === undefined) delete process.env.PUBLIC_URL;
      else process.env.PUBLIC_URL = origPublicUrl;
    }
  });

  it('VR-STG-002 & VR-STG-003: /metrics requires Bearer METRICS_AUTH_TOKEN and /ready redacts diagnostics publicly', async () => {
    const origInternal = env.METRICS_INTERNAL_ONLY;
    const origToken = env.METRICS_AUTH_TOKEN;

    (env as any).METRICS_INTERNAL_ONLY = true;
    (env as any).METRICS_AUTH_TOKEN = 'stg-metrics-secret-token';

    const app = await buildApp();
    try {
      const unauthMetrics = await app.inject({ method: 'GET', url: '/metrics' });
      expect(unauthMetrics.statusCode).toBe(401);

      const wrongMetrics = await app.inject({
        method: 'GET',
        url: '/api/v1/metrics',
        headers: { authorization: 'Bearer wrong-token' },
      });
      expect(wrongMetrics.statusCode).toBe(401);

      const authMetrics = await app.inject({
        method: 'GET',
        url: '/metrics',
        headers: { authorization: 'Bearer stg-metrics-secret-token' },
      });
      expect(authMetrics.statusCode).toBe(200);

      const publicReady = await app.inject({ method: 'GET', url: '/ready' });
      const publicBody = publicReady.json();
      expect(publicBody.checks.database).toBeDefined();
      expect(publicBody.checks.redis).toBeDefined();
      expect(publicBody.checks.draining).toBeDefined();
      expect(publicBody.checks.databaseLatencyMs).toBeUndefined();
      expect(publicBody.checks.activeVoiceSessions).toBeUndefined();
      expect(publicBody.checks.voiceProviders).toBeUndefined();
      expect(publicBody.checks.processUptimeSeconds).toBeUndefined();

      const authReady = await app.inject({
        method: 'GET',
        url: '/api/v1/health/ready',
        headers: { authorization: 'Bearer stg-metrics-secret-token' },
      });
      const authBody = authReady.json();
      expect(authBody.checks.databaseLatencyMs).toBeDefined();
      expect(authBody.checks.activeVoiceSessions).toBeDefined();
      expect(authBody.checks.voiceProviders).toBeDefined();
      expect(authBody.checks.processUptimeSeconds).toBeDefined();
    } finally {
      await app.close();
      (env as any).METRICS_INTERNAL_ONLY = origInternal;
      (env as any).METRICS_AUTH_TOKEN = origToken;
    }
  });

  it('VR-STG-004: resolves trusted wss:// URL in TwiML despite malicious Host/X-Forwarded-Host and blocks ws://localhost in makeTwilioCall', async () => {
    const controller = new VoiceAgentController();
    const origPublicUrl = process.env.PUBLIC_URL;
    const origWebhookUrl = process.env.TWILIO_WEBHOOK_URL;
    const origBackendUrl = process.env.BACKEND_BASE_URL;

    try {
      // 1. Staging PUBLIC_URL overrides malicious Host / X-Forwarded-Host and preserves streamToken
      process.env.PUBLIC_URL = 'https://py-adminabhishek.converiqo.tech';
      delete process.env.TWILIO_WEBHOOK_URL;

      let sentStatus = 0;
      let sentBody = '';
      const reply: any = {
        header: () => reply,
        status: (code: number) => {
          sentStatus = code;
          return reply;
        },
        send: (payload: string) => {
          sentBody = payload;
          return reply;
        },
      };
      const req: any = {
        headers: {
          host: 'evil.attacker.com',
          'x-forwarded-host': 'evil.attacker.com',
          'x-forwarded-proto': 'http',
        },
        protocol: 'http',
        query: { tenantId: 't1', agentName: 'Asha' },
        body: { CallSid: 'CA999', AccountSid: 'AC999', From: '+919999999999' },
      };

      await controller.handleTwilioStreamTwiml(req, reply);
      expect(sentStatus).toBe(200);
      expect(sentBody).toContain('url="wss://py-adminabhishek.converiqo.tech/ws/v1/twilio-stream"');
      expect(sentBody).not.toContain('evil.attacker.com');
      expect(sentBody).toContain('<Parameter name="streamToken" value="');

      // 2. Reverse-proxy fallback when no env URL is configured
      delete process.env.PUBLIC_URL;
      delete process.env.BACKEND_BASE_URL;
      const proxyUrl = await (controller as any).resolvePublicBaseUrl({
        headers: { 'x-forwarded-host': 'proxy.example.com', 'x-forwarded-proto': 'https' },
      });
      expect(proxyUrl).toBe('https://proxy.example.com');

      // 3. Local fallback produces http://localhost:8000
      const localUrl = await (controller as any).resolvePublicBaseUrl({
        headers: { host: 'localhost:8000' },
      });
      expect(localUrl).toBe('http://localhost:8000');
    } finally {
      if (origPublicUrl === undefined) delete process.env.PUBLIC_URL;
      else process.env.PUBLIC_URL = origPublicUrl;
      if (origWebhookUrl === undefined) delete process.env.TWILIO_WEBHOOK_URL;
      else process.env.TWILIO_WEBHOOK_URL = origWebhookUrl;
      if (origBackendUrl === undefined) delete process.env.BACKEND_BASE_URL;
      else process.env.BACKEND_BASE_URL = origBackendUrl;
    }
  });

  it('VR-STG-005: ProviderRouter.getHealthSnapshot distinguishes configured, quotaAvailable (Sarvam 402), and operational', () => {
    const quotaSpy = vi.spyOn(sarvamVoiceService, 'isQuotaPaused').mockReturnValue(true);
    try {
      const router = new ProviderRouter({
        sttProviders: [
          { name: 'deepgram', isConfigured: () => false, openStream: vi.fn() } as any,
          { name: 'sarvam-stt', isConfigured: () => true, openStream: vi.fn() } as any,
        ],
        llmProviders: [{ name: 'groq-llm', isConfigured: () => true, streamChat: vi.fn() } as any],
        ttsProviders: [
          { name: 'sarvam-tts', isConfigured: () => true, synthesize: vi.fn() } as any,
          { name: 'cartesia-tts', isConfigured: () => true, synthesize: vi.fn() } as any,
        ],
      });

      const snapshot = router.getHealthSnapshot();
      const deepgram = snapshot.providers.find((p) => p.provider === 'deepgram')!;
      const sarvamTts = snapshot.providers.find((p) => p.provider === 'sarvam-tts')!;
      const cartesiaTts = snapshot.providers.find((p) => p.provider === 'cartesia-tts')!;
      const groqLlm = snapshot.providers.find((p) => p.provider === 'groq-llm')!;

      expect(deepgram.configured).toBe(false);
      expect(deepgram.operational).toBe(false);

      expect(sarvamTts.configured).toBe(true);
      expect(sarvamTts.quotaAvailable).toBe(false);
      expect(sarvamTts.operational).toBe(false);

      expect(cartesiaTts.configured).toBe(true);
      expect(cartesiaTts.operational).toBe(true);

      expect(groqLlm.configured).toBe(true);
      expect(groqLlm.operational).toBe(true);
      expect(snapshot.healthy).toBe(true);
    } finally {
      quotaSpy.mockRestore();
    }
  });

  it('VR-PHASE3-002: guards sunsetted Cartesia model IDs and validates Gemini default model', () => {
    expect(resolveCartesiaModelId('sonic-english')).toBe('sonic-latest');
    expect(resolveCartesiaModelId('sonic-multilingual')).toBe('sonic-latest');
    expect(resolveCartesiaModelId('sonic-2024-12-12')).toBe('sonic-latest');
    expect(resolveCartesiaModelId('sonic-latest')).toBe('sonic-latest');
    expect(env.GEMINI_MODEL).toBeTruthy();
    expect(env.GEMINI_MODEL).not.toBe('gemini-3.8-flash');
    expect(env.GEMINI_MODEL).not.toBe('gemini-1.5-flash');
  });

  it('VR-PHASE3-003: missing Deepgram key falls back cleanly to AssemblyAI streaming STT with interim/final & cancellation', async () => {
    const deepgramStub: any = {
      name: 'deepgram-nova-2',
      isConfigured: () => false,
      openStream: vi.fn(),
    };

    let capturedHandlers: any = null;
    const assemblyClose = vi.fn();
    const assemblyStub: any = {
      name: 'assemblyai',
      isConfigured: () => true,
      openStream: vi.fn((handlers: any) => {
        capturedHandlers = handlers;
        return {
          send: vi.fn(),
          close: assemblyClose,
          isOpen: () => true,
        };
      }),
    };

    const router = new ProviderRouter({
      sttProviders: [deepgramStub, assemblyStub],
      llmProviders: [{ name: 'groq-llama-70b', isConfigured: () => true, streamChat: vi.fn() } as any],
      ttsProviders: [{ name: 'cartesia-sonic', isConfigured: () => true, synthesize: vi.fn() } as any],
    });

    const transcripts: Array<{ text: string; isFinal: boolean }> = [];
    const opened = router.openSttStream({
      onSpeechStarted: vi.fn(),
      onError: vi.fn(),
      onClose: vi.fn(),
      onTranscript: (text, isFinal) => transcripts.push({ text, isFinal }),
    });

    expect(opened).not.toBeNull();
    expect(opened!.provider).toBe('assemblyai');
    expect(deepgramStub.openStream).not.toHaveBeenCalled();
    expect(assemblyStub.openStream).toHaveBeenCalledTimes(1);

    capturedHandlers.onTranscript('namaste', false, false);
    capturedHandlers.onTranscript('namaste sir', true, true);
    expect(transcripts).toEqual([
      { text: 'namaste', isFinal: false },
      { text: 'namaste sir', isFinal: true },
    ]);

    opened!.session.close();
    expect(assemblyClose).toHaveBeenCalledTimes(1);
  });

  it('VR-PHASE3-005: isRedisHealthy fails safely without crashing when Redis is unavailable', async () => {
    const healthy = await isRedisHealthy();
    expect(typeof healthy).toBe('boolean');
  });

  it('SPRINT-3: call lifecycle, duplicate turn protection, barge-in cancellation, and idempotent cleanup work safely across concurrent sessions', async () => {
    const makeSession = (id: string, tenantId: string): any => ({
      sessionId: id,
      streamSid: `MZ-${id}`,
      callSid: `CA-${id}`,
      tenantId,
      state: 'LISTENING',
      isAiSpeaking: true,
      isProcessingTurn: false,
      activeTurnId: `turn-${id}`,
      activeGenerationId: `gen-${id}`,
      spokenChunksByMark: new Map([['m1', 'Namaste']]),
      confirmedSpokenText: [],
      deepgramWs: null,
      mulawChunks: [],
      silenceTimer: null,
      pendingContinuationTimer: null,
      pendingTranscriptBuffer: '',
      history: [{ role: 'user', content: 'Hello' }],
      turnAbortController: new AbortController(),
      bargeInFrames: 5,
      bargeInDetectedAt: Date.now() - 20,
      callTraceId: `trace-${id}`,
      callSpan: null,
      activeCallCounted: false,
      sttFinalMs: null,
      audioBytesInTurn: 0,
      deepgramSpeechStarted: true,
      deepgramSpeechStartedAt: Date.now(),
      interimTranscript: 'ruko',
      pendingInterruptCheck: null,
      continuationExtensionCount: 0,
      continuationElapsedMs: 0,
      confirmedMarksBySeq: new Map(),
      callerSilenceWatchdog: null,
      silencePromptCount: 0,
      lastCallerActivityAt: Date.now(),
      previousTurnEndedWithFiller: false,
      callStartedAt: Date.now(),
      concurrencySlotCallId: null,
      sttStream: { send: vi.fn(), close: vi.fn(), isOpen: () => true },
      sttProviderName: 'assemblyai',
      sttFailoverActive: false,
      recentSttAudioRing: [],
      sttNoInterimTimer: null,
      sttFirstSpeechFrameAt: null,
      sttFirstInterimRecorded: false,
      speculativeRagTimer: null,
      speculativeRag: null,
      ttsWsSession: { cancelContext: vi.fn(), close: vi.fn(), isOpen: () => true },
      turnCount: 0,
      lastVoicedFrameAt: null,
      streamStartedMonotonic: null,
    });

    const s1 = makeSession('s1', 'tenant-alpha');
    const s2 = makeSession('s2', 'tenant-beta');

    // 1. Barge-in cancels s1 TTS/LLM and restores LISTENING without affecting s2
    const abortS1 = s1.turnAbortController;
    const interruptRes = twilioStreamGateway.resetTurnStateOnInterrupt(s1);
    expect(interruptRes.interruptedPartial).toBe(true);
    expect(abortS1.signal.aborted).toBe(true);
    expect(s1.ttsWsSession.cancelContext).toHaveBeenCalledWith('turn-s1:gen-s1');
    expect(s1.state).toBe('LISTENING');
    expect(s1.history).toHaveLength(1);
    expect(s2.turnAbortController.signal.aborted).toBe(false);

    // 2. Rapid repeated interrupt on s1 is safe and idempotent
    const secondInterrupt = twilioStreamGateway.resetTurnStateOnInterrupt(s1);
    expect(secondInterrupt.interruptedPartial).toBe(false);
    expect(s1.state).toBe('LISTENING');

    // 3. Duplicate turn within 1500ms is ignored
    const mockWs: any = { readyState: 1, send: vi.fn() };
    s1.lastProcessedTurnText = 'price kya hai';
    s1.lastProcessedTurnAt = Date.now();
    await twilioStreamGateway.handleUserTranscriptTurn(mockWs, s1, 'Price kya hai');
    expect(s1.turnCount).toBe(0);

    // 4. Cleanup is idempotent across stop/close/error
    (twilioStreamGateway as any).cleanupSession(s1);
    expect(s1.cleanedUp).toBe(true);
    expect(s1.state).toBe('COMPLETED');
    expect(s1.sttStream).toBeNull();
    expect(s1.ttsWsSession).toBeNull();
    (twilioStreamGateway as any).cleanupSession(s1); // second call is a safe no-op
    expect(s1.state).toBe('COMPLETED');
    expect(s2.state).toBe('LISTENING'); // concurrent session s2 unaffected
  });

  it('SPRINT-3: KnowledgeOrchestrator preserves Hindi/Hinglish language & tenant isolation and VoiceTurnTracer records Sprint 3.5 metrics', async () => {
    const searchSpy = vi.spyOn(knowledgeService, 'searchKnowledge').mockResolvedValue({
      results: [
        {
          chunkId: 'c1',
          documentId: 'd1',
          fileName: 'Pricing Guide',
          heading: 'Plans',
          content: 'Starter plan ₹999 per month hai.',
          similarity: 0.91,
        },
      ],
    } as any);

    try {
      const ctx = await knowledgeOrchestrator.prepareVoiceTurnContext({
        tenantId: 'tenant-hindi-1',
        query: 'Starter plan ka price kya hai?',
        channel: 'VOICE',
        agentName: 'Asha',
      });
      expect(ctx.preferredLanguage).toBe('hindi');
      expect(ctx.evidenceTexts.some((t) => t.includes('999'))).toBe(true);
      expect(ctx.validCitationIds.length).toBeGreaterThan(0);
      expect(searchSpy).toHaveBeenCalledWith(
        'tenant-hindi-1',
        expect.objectContaining({ query: expect.stringContaining('Starter plan') })
      );
    } finally {
      searchSpy.mockRestore();
    }

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-s3',
      tenantId: 'tenant-hindi-1',
      sessionId: 'sess-s3',
      callSid: 'CA-S3',
      callId: 'CA-S3',
      callSetupMs: 85,
      turnId: 'turn-s3',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
    });
    tracer.mark('speech_end', 1000);
    tracer.mark('stt_final', 1050);
    tracer.mark('first_frame_sent_to_twilio', 1350);
    tracer.mark('turn_complete', 1400);
    tracer.recordBargeInCancel(12.5);
    tracer.recordErrorCategory('tts_error');

    const summary = tracer.finalize(false);
    expect(summary).not.toBeNull();
    expect(summary!.callId).toBe('CA-S3');
    expect(summary!.errorCategory).toBe('tts_error');
    expect(summary!.durationsMs.callSetupMs).toBe(85);
    expect(summary!.durationsMs.bargeInCancelMs).toBe(12.5);
  });
});
