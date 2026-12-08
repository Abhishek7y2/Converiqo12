import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  VoiceTurnTracer,
  turnStageHistograms,
  tenantStageHistograms,
  TenantHistogramLru,
  getEventLoopP99Ms,
  logGreetingTrace,
} from '../src/modules/observability/voice-turn-tracer';
import { TwilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';

describe('Step 0: VoiceTurnTracer, Segmentation, & Event-Loop Monitoring', () => {
  beforeEach(() => {
    turnStageHistograms.reset();
    tenantStageHistograms.reset();
    delete process.env.VOICE_TURN_TRACER_ENABLED;
  });

  afterEach(() => {
    delete process.env.VOICE_TURN_TRACER_ENABLED;
    vi.restoreAllMocks();
  });

  it('records monotonic stage durations, endpointingMs, callerPerceivedMs, silenceToFinalMs, fillerPlayedMs, and p50/p95', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-1',
      tenantId: 'tenant-1',
      sessionId: 'sess-1',
      callSid: 'CA123',
      turnId: 'turn-1',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: 250,
      speechEndMs: 1000,
      lastVoicedFrameAt: 920,
    });

    tracer.mark('stt_final', 1180);
    tracer.mark('classify_done', 1190);
    tracer.mark('rag_start', 1192);
    tracer.mark('rag_done', 1312);
    tracer.mark('llm_request_sent', 1315);
    tracer.mark('llm_first_token', 1555);
    tracer.mark('first_clause_flushed', 1595);
    tracer.mark('tts_request_sent', 1596);
    tracer.mark('tts_first_byte', 1846);
    tracer.mark('first_frame_sent_to_twilio', 1850);
    tracer.addFillerPlayedMs(420);

    tracer.setProviders({ stt: 'sarvam-saaras-ws', llm: 'groq', tts: 'sarvam-bulbul-v3' });
    tracer.setFlags({ llmHedgeFired: true, sttFallbackFired: false, faqHit: false });

    const summary = tracer.finalize(false);
    expect(summary).not.toBeNull();
    expect(summary!.turnIndex).toBe(1);
    expect(summary!.sttPath).toBe('streaming');
    expect(summary!.endpointingMs).toBe(250);
    expect(summary!.durationsMs).toEqual({
      sttMs: 180,
      silenceToFinalMs: 260,
      classifyMs: 10,
      ragMs: 120,
      llmTtftMs: 240,
      firstClauseMs: 280,
      ttsFirstByteMs: 250,
      e2eMs: 850,
      callerPerceivedMs: 1100,
      fillerPlayedMs: 420,
    });
    expect(summary!.percentiles.e2eMs).toEqual({ count: 1, p50: 850, p95: 850 });
    expect(summary!.percentiles.callerPerceivedMs).toEqual({ count: 1, p50: 1100, p95: 1100 });
    expect(summary!.tenantPercentiles.callerPerceivedMs).toEqual({ count: 1, p50: 1100, p95: 1100 });
    expect(logSpy).toHaveBeenCalledTimes(1);
  });

  it('enforces first_frame_sent_to_twilio mark ordering after tts_first_byte', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-ord',
      tenantId: 'tenant-1',
      sessionId: 'sess-ord',
      callSid: 'CA_ORD',
      turnId: 'turn-ord',
      turnIndex: 2,
      sttPath: 'buffered',
      endpointingMs: 450,
      speechEndMs: 2000,
    });

    tracer.mark('tts_request_sent', 2300);
    tracer.mark('tts_first_byte', 2550);
    tracer.mark('first_frame_sent_to_twilio', 2575);
    const summary = tracer.finalize(false);

    expect(summary!.durationsMs.ttsFirstByteMs).toBe(250);
    expect(summary!.durationsMs.e2eMs).toBe(575);
    expect(summary!.durationsMs.callerPerceivedMs).toBe(1025);
  });

  it('evicts least-recently-used tenant histograms when bounded LRU exceeds maxTenants', () => {
    const lru = new TenantHistogramLru(3);
    lru.getOrCreate('t1').observe('e2eMs', 100);
    lru.getOrCreate('t2').observe('e2eMs', 200);
    lru.getOrCreate('t3').observe('e2eMs', 300);
    // Touch t1 so t2 becomes least-recently-used
    lru.getOrCreate('t1');
    lru.getOrCreate('t4').observe('e2eMs', 400);

    expect(lru.size()).toBe(3);
    expect(lru.has('t2')).toBe(false);
    expect(lru.has('t1')).toBe(true);
    expect(lru.has('t3')).toBe(true);
    expect(lru.has('t4')).toBe(true);
  });

  it('measures event-loop delay p99 > 50ms when blocked for ~100ms and resets after read', async () => {
    // Allow initial tick so libuv event-loop monitor is armed, then reset baseline
    await new Promise((resolve) => setTimeout(resolve, 25));
    getEventLoopP99Ms();

    // Block synchronously inside an event-loop callback, then yield >20ms resolution tick to record sample
    await new Promise<void>((resolve) => {
      setTimeout(() => {
        const start = performance.now();
        while (performance.now() - start < 110) {
          // Intentional synchronous block to simulate event-loop stall
        }
        setTimeout(() => resolve(), 25);
      }, 25);
    });

    const p99AfterBlock = getEventLoopP99Ms();
    expect(p99AfterBlock).not.toBeNull();
    expect(p99AfterBlock!).toBeGreaterThan(50);

    // Subsequent read without blocking should reflect reset window (< p99AfterBlock)
    await new Promise((resolve) => setTimeout(resolve, 25));
    const p99AfterReset = getEventLoopP99Ms();
    expect(p99AfterReset).not.toBeNull();
    expect(p99AfterReset!).toBeLessThan(p99AfterBlock!);
  });

  it('logs greeting trace with streamStartToFirstGreetingFrameMs, ttsProvider, and configLoadMs', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const res = logGreetingTrace({
      traceId: 'trace-g',
      tenantId: 'tenant-1',
      sessionId: 'sess-1',
      callSid: 'CA123',
      streamStartToFirstGreetingFrameMs: 18.4,
      cacheHit: true,
      wordCount: 11,
      ttsProvider: 'greeting-cache',
      configLoadMs: 3.2,
    });
    expect(res).not.toBeNull();
    expect(res!.event).toBe('VoiceGreetingTrace');
    expect(res!.streamStartToFirstGreetingFrameMs).toBe(18.4);
    expect(res!.ttsProvider).toBe('greeting-cache');
    expect(res!.configLoadMs).toBe(3.2);
    expect(logSpy).toHaveBeenCalledTimes(1);
  });

  it('respects VOICE_TURN_TRACER_ENABLED=false rollback flag', () => {
    process.env.VOICE_TURN_TRACER_ENABLED = 'false';
    const tracer = new VoiceTurnTracer({
      traceId: 'trace-off',
      tenantId: 'tenant-1',
      sessionId: 'sess-1',
      callSid: null,
      turnId: 'turn-off',
      turnIndex: 1,
      sttPath: 'buffered',
      endpointingMs: 450,
    });
    expect(tracer.finalize(false)).toBeNull();
    expect(
      logGreetingTrace({
        traceId: 'trace-off',
        tenantId: 'tenant-1',
        sessionId: 'sess-1',
        callSid: null,
        streamStartToFirstGreetingFrameMs: 10,
        cacheHit: false,
        wordCount: 5,
        ttsProvider: 'sarvam-bulbul-v3',
        configLoadMs: 2,
      })
    ).toBeNull();
  });

  it('omits transcript debug fields when VOICE_TRACE_TRANSCRIPTS is unset or false', () => {
    delete process.env.VOICE_TRACE_TRANSCRIPTS;
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-pii-off',
      tenantId: 'tenant-1',
      sessionId: 'sess-1',
      callSid: 'CA123',
      turnId: 'turn-1',
      turnIndex: 1,
      sttPath: 'streaming',
      endpointingMs: null,
    });
    tracer.setTranscriptDebug('Hello mera order status kya hai', 'transcript.final');
    const summary = tracer.finalize(false);

    expect(summary).not.toBeNull();
    expect(summary!.transcriptWords).toBeUndefined();
    expect(summary!.sttFinalSource).toBeUndefined();
    expect(summary!.transcriptPreview).toBeUndefined();
    expect(logSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.parse(logSpy.mock.calls[0][0] as string);
    expect('transcriptWords' in logged).toBe(false);
    expect('sttFinalSource' in logged).toBe(false);
    expect('transcriptPreview' in logged).toBe(false);
  });

  it('emits transcriptWords, sttFinalSource, and 80-char transcriptPreview when VOICE_TRACE_TRANSCRIPTS=true', () => {
    process.env.VOICE_TRACE_TRANSCRIPTS = 'true';
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const longTranscript =
      'Namaste ji mujhe apne order number 987654321 ke delivery status aur refund policy ke baare mein jaanna hai please help';

    const tracer = new VoiceTurnTracer({
      traceId: 'trace-pii-on',
      tenantId: 'tenant-1',
      sessionId: 'sess-1',
      callSid: 'CA123',
      turnId: 'turn-2',
      turnIndex: 2,
      sttPath: 'streaming',
      endpointingMs: null,
    });
    tracer.setTranscriptDebug(longTranscript, 'END_SPEECH_flush');
    const summary = tracer.finalize(false);

    expect(summary).not.toBeNull();
    expect(summary!.transcriptWords).toBe(20);
    expect(summary!.sttFinalSource).toBe('END_SPEECH_flush');
    expect(summary!.transcriptPreview).toBe(longTranscript.slice(0, 80));
    expect(summary!.transcriptPreview!.length).toBe(80);
    expect(logSpy).toHaveBeenCalledTimes(1);
    delete process.env.VOICE_TRACE_TRANSCRIPTS;
  });

  it('logs SttBufferedFallback WARN once per call with the classified reason', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const gw = Object.create(TwilioStreamGateway.prototype) as any;
    const routerMock = { recordSttStreamFailure: vi.fn() };
    const wsMock = { readyState: 1 };

    const makeSession = () => ({
      callSid: 'CA999',
      sessionId: 'sess-999',
      tenantId: 'tenant-1',
      sttFailoverActive: false,
      sttNoInterimTimer: null,
      sttProviderName: 'sarvam-saaras-ws',
      sttStream: { close: vi.fn() },
      recentSttAudioRing: [],
      mulawChunks: [],
      isAiSpeaking: false,
      playbackCooldownUntil: 0,
      silenceTimer: null,
    });

    // 1. connect timeout -> logs once, second call on same session does not log again
    const s1 = makeSession();
    gw.failoverSttToBuffered(wsMock, s1, routerMock, new Error('STT connect timeout (400ms)'));
    gw.failoverSttToBuffered(wsMock, s1, routerMock, new Error('STT WS error'));
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(warnSpy.mock.calls[0][0] as string)).toMatchObject({
      event: 'SttBufferedFallback',
      reason: 'connect timeout',
    });

    // 2. WS error, breaker open, concurrency limit on separate calls
    warnSpy.mockClear();
    gw.failoverSttToBuffered(wsMock, makeSession(), routerMock, new Error('WebSocket closed 1006'));
    gw.failoverSttToBuffered(wsMock, makeSession(), routerMock, new Error('Circuit breaker open'));
    gw.failoverSttToBuffered(wsMock, makeSession(), routerMock, new Error('429 concurrency limit reached'));

    expect(warnSpy).toHaveBeenCalledTimes(3);
    expect(JSON.parse(warnSpy.mock.calls[0][0] as string).reason).toBe('WS error');
    expect(JSON.parse(warnSpy.mock.calls[1][0] as string).reason).toBe('breaker open');
    expect(JSON.parse(warnSpy.mock.calls[2][0] as string).reason).toBe('concurrency limit');
  });
});
