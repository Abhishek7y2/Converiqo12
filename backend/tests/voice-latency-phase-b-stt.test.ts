import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';
import WebSocket from 'ws';
import { AssemblyAISttProvider } from '../src/modules/voice/providers/assemblyai-stt.provider';
import { twilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';

class MockWebSocket extends EventEmitter {
  public readyState: number = WebSocket.CONNECTING;
  public sent: any[] = [];
  public url: string;
  public closed = false;

  constructor(url: string) {
    super();
    this.url = url;
  }

  send(data: any) {
    this.sent.push(data);
  }

  close() {
    this.closed = true;
    this.readyState = WebSocket.CLOSED;
    this.emit('close', 1000, Buffer.from('normal'));
  }

  simulateOpen() {
    this.readyState = WebSocket.OPEN;
    this.emit('open');
  }
}

describe('Phase B — AssemblyAI Streaming STT Lifecycle & Buffering', () => {
  it('1. buffers initial mulaw frames during CONNECTING and replays them in FIFO order on open', () => {
    const provider = new AssemblyAISttProvider();
    let mockWs!: MockWebSocket;
    let opened = false;

    const stream = provider.openStream(
      {
        onOpen: () => {
          opened = true;
        },
        onSpeechStarted: vi.fn(),
        onError: vi.fn(),
        onClose: vi.fn(),
        onTranscript: vi.fn(),
      },
      {
        sampleRate: 8000,
        encoding: 'pcm_mulaw',
        wsFactory: (url) => {
          mockWs = new MockWebSocket(url);
          return mockWs as unknown as WebSocket;
        },
      }
    );

    expect(mockWs.url).toContain('sample_rate=8000');
    expect(mockWs.url).toContain('encoding=pcm_mulaw');

    const f1 = Buffer.from([1, 2, 3]);
    const f2 = Buffer.from([4, 5, 6]);
    stream.send(f1);
    stream.send(f2);
    expect(mockWs.sent.length).toBe(0); // Still CONNECTING

    mockWs.simulateOpen();
    expect(opened).toBe(true);
    expect(mockWs.sent).toEqual([f1, f2]);

    const life = stream.getLifecycle();
    expect(life.sttHandshakeCompletedAt).not.toBeNull();
    expect(life.firstAudioFrameSentAt).not.toBeNull();
    stream.close();
  });

  it('2. bounds pre-open buffer to 100 frames without unbounded memory growth', () => {
    const provider = new AssemblyAISttProvider();
    let mockWs!: MockWebSocket;

    const stream = provider.openStream(
      {
        onSpeechStarted: vi.fn(),
        onError: vi.fn(),
        onClose: vi.fn(),
        onTranscript: vi.fn(),
      },
      {
        wsFactory: (url) => {
          mockWs = new MockWebSocket(url);
          return mockWs as unknown as WebSocket;
        },
      }
    );

    for (let i = 0; i < 120; i++) {
      stream.send(Buffer.from([i]));
    }
    mockWs.simulateOpen();

    expect(mockWs.sent.length).toBe(100);
    expect(mockWs.sent[0]).toEqual(Buffer.from([20]));
    expect(stream.getLifecycle().bufferedFramesDropped).toBe(20);
    stream.close();
  });

  it('3. records partial and final transcript timestamps cleanly', () => {
    const provider = new AssemblyAISttProvider();
    let mockWs!: MockWebSocket;
    const transcripts: Array<{ text: string; isFinal: boolean }> = [];

    const stream = provider.openStream(
      {
        onSpeechStarted: vi.fn(),
        onError: vi.fn(),
        onClose: vi.fn(),
        onTranscript: (text, isFinal) => transcripts.push({ text, isFinal }),
      },
      {
        wsFactory: (url) => {
          mockWs = new MockWebSocket(url);
          return mockWs as unknown as WebSocket;
        },
      }
    );

    mockWs.simulateOpen();
    mockWs.emit(
      'message',
      Buffer.from(JSON.stringify({ type: 'Turn', transcript: 'paneer', end_of_turn: false }))
    );
    mockWs.emit(
      'message',
      Buffer.from(
        JSON.stringify({ type: 'Turn', transcript: 'paneer butter masala', end_of_turn: true })
      )
    );

    expect(transcripts).toEqual([
      { text: 'paneer', isFinal: false },
      { text: 'paneer butter masala', isFinal: true },
    ]);
    const life = stream.getLifecycle();
    expect(life.firstPartialTranscriptAt).not.toBeNull();
    expect(life.finalTranscriptAt).not.toBeNull();
    stream.close();
  });

  it('4. classifies STT fallback reasons accurately (timeout, auth, protocol, audio-format)', () => {
    const fn = (twilioStreamGateway as any).classifySttFallbackReason.bind(twilioStreamGateway);
    expect(fn(new Error('STT connect timeout (2500ms)'))).toBe('connect timeout');
    expect(fn(new Error('Unexpected server response: 401 Unauthorized'))).toBe('auth failure');
    expect(fn(new Error('Invalid encoding or sample_rate'))).toBe('audio-format error');
    expect(fn(new Error('WebSocket protocol error 1002'))).toBe('protocol error');
  });
});
