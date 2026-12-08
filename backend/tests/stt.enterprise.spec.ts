import { describe, it, expect } from 'vitest';
import {
  mulawToPcm16Buffer,
  SarvamStreamingSttProvider,
} from '../src/modules/voice/providers/sarvam-streaming-stt.provider';
import { AssemblyAISttProvider } from '../src/modules/voice/providers/assemblyai-stt.provider';

describe('Enterprise Dual-Stream STT Providers', () => {
  it('decodes 8kHz G.711 mu-law frames into 16-bit PCM cleanly', () => {
    const mulawSilence = Buffer.from([0xff, 0xff, 0x7f, 0x00]);
    const pcm = mulawToPcm16Buffer(mulawSilence);
    expect(pcm.length).toBe(mulawSilence.length * 2);
    // 0xff / 0x7f in mu-law decode to 0 PCM16
    expect(pcm.readInt16LE(0)).toBe(0);
    expect(pcm.readInt16LE(4)).toBe(0);
  });

  it('registers SarvamStreamingSttProvider and AssemblyAISttProvider cleanly', () => {
    const sarvam = new SarvamStreamingSttProvider();
    const assembly = new AssemblyAISttProvider();
    expect(sarvam.name).toBe('sarvam-saaras-ws');
    expect(assembly.name).toBe('assemblyai');
  });
});
