import { describe, it, expect } from 'vitest';
import WebSocket from 'ws';
import { twilioStreamGateway } from '../src/modules/voice/twilio-stream.gateway';
import { TurnFillerStateMachine } from '../src/modules/voice/humanize/filler-state-machine';

describe('Phase D — Filler Preemption & Playback Mark Ownership', () => {
  it('1. skips Twilio clear when main response is ready before filler starts', () => {
    const sent: string[] = [];
    const fakeWs = {
      readyState: WebSocket.OPEN,
      send: (msg: string) => sent.push(msg),
    } as unknown as WebSocket;

    const fillerSm = new TurnFillerStateMachine('gen-1');
    const session: any = {
      activeGenerationId: 'gen-1',
      streamSid: 'MZ-123',
      fillerOnlyPlaying: false,
      waitingAudioActive: false,
      playbackMarks: new Map(),
      spokenChunksByMark: new Map(),
    };

    const res = twilioStreamGateway.preemptFillerForMainResponse(fakeWs, session, 'gen-1', fillerSm);
    expect(res.preempted).toBe(false);
    expect(sent.length).toBe(0);
  });

  it('2. sends Twilio clear and marks filler marks as cleared while preserving main marks', () => {
    const sent: string[] = [];
    const fakeWs = {
      readyState: WebSocket.OPEN,
      send: (msg: string) => sent.push(msg),
    } as unknown as WebSocket;

    const fillerSm = new TurnFillerStateMachine('gen-2');
    fillerSm.startFiller(2000, 'filler:gen-2');

    const session: any = {
      activeGenerationId: 'gen-2',
      streamSid: 'MZ-456',
      fillerOnlyPlaying: true,
      waitingAudioActive: false,
      playbackMarks: new Map([
        ['filler:gen-2', { kind: 'filler', status: 'pending', generationId: 'gen-2', createdAt: Date.now() }],
        ['turn1:gen-2:1', { kind: 'main', status: 'pending', generationId: 'gen-2', createdAt: Date.now() }],
      ]),
      spokenChunksByMark: new Map([
        ['filler:gen-2', 'Rukiye ji'],
        ['turn1:gen-2:1', 'Paneer Butter Masala 280 rupaye ka hai.'],
      ]),
    };

    const res = twilioStreamGateway.preemptFillerForMainResponse(fakeWs, session, 'gen-2', fillerSm);
    expect(res.preempted).toBe(true);
    expect(res.clearedFillerMarks).toBe(1);
    expect(session.fillerOnlyPlaying).toBe(false);
    expect(session.playbackMarks.get('filler:gen-2').status).toBe('cleared');
    expect(session.spokenChunksByMark.has('filler:gen-2')).toBe(false);
    expect(session.playbackMarks.get('turn1:gen-2:1').status).toBe('pending');
    expect(session.spokenChunksByMark.has('turn1:gen-2:1')).toBe(true);
    expect(sent.length).toBe(1);
    expect(JSON.parse(sent[0])).toEqual({ event: 'clear', streamSid: 'MZ-456' });
  });

  it('3. prevents old generations from preempting newer playback state', () => {
    const sent: string[] = [];
    const fakeWs = {
      readyState: WebSocket.OPEN,
      send: (msg: string) => sent.push(msg),
    } as unknown as WebSocket;

    const session: any = {
      activeGenerationId: 'gen-new',
      streamSid: 'MZ-789',
      fillerOnlyPlaying: true,
      playbackMarks: new Map(),
      spokenChunksByMark: new Map(),
    };

    const res = twilioStreamGateway.preemptFillerForMainResponse(fakeWs, session, 'gen-old', null);
    expect(res.preempted).toBe(false);
    expect(session.fillerOnlyPlaying).toBe(true);
    expect(sent.length).toBe(0);
  });
});
