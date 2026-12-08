/**
 * STT Benchmark Script: Deepgram vs Sarvam Saarika WER comparison.
 *
 * Usage:
 *   npx tsx scripts/stt-benchmark.ts --dir ./recordings
 *   (Each recording <name>.wav/.ulaw pairs with <name>.txt ground-truth transcript)
 */
import fs from 'fs';
import path from 'path';
import { computeWordErrorRate } from '../src/modules/voice/testing/replay-harness';
import { sarvamVoiceService } from '../src/modules/voice/sarvam.service';

async function transcribeWithDeepgram(audio: Buffer, mimeType: string): Promise<string> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) return '';
  const res = await fetch(
    'https://api.deepgram.com/v1/listen?model=nova-2&language=multi&smart_format=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Token ${apiKey}`,
        'Content-Type': mimeType,
      },
      body: audio,
    }
  );
  if (!res.ok) return '';
  const data = (await res.json()) as {
    results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string }> }> };
  };
  return data.results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
}

async function main() {
  const dirArgIdx = process.argv.indexOf('--dir');
  const targetDir = dirArgIdx !== -1 ? process.argv[dirArgIdx + 1] : './recordings';
  const resolvedDir = path.resolve(process.cwd(), targetDir);

  if (!fs.existsSync(resolvedDir)) {
    console.log(`[stt-benchmark] Directory not found: ${resolvedDir}`);
    console.log('[stt-benchmark] Place paired .wav/.ulaw + .txt files and re-run.');
    return;
  }

  const audioFiles = fs
    .readdirSync(resolvedDir)
    .filter((f) => /\.(wav|ulaw|raw|mp3)$/i.test(f));

  const results: Array<{ file: string; deepgramWer: number | null; saarikaWer: number | null }> = [];

  for (const file of audioFiles) {
    const base = file.replace(/\.[^.]+$/, '');
    const txtPath = path.join(resolvedDir, `${base}.txt`);
    if (!fs.existsSync(txtPath)) continue;

    const reference = fs.readFileSync(txtPath, 'utf8').trim();
    const audio = fs.readFileSync(path.join(resolvedDir, file));
    const mime = file.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav';

    let deepgramWer: number | null = null;
    if (process.env.DEEPGRAM_API_KEY) {
      const dgText = await transcribeWithDeepgram(audio, mime);
      deepgramWer = computeWordErrorRate(reference, dgText);
    }

    let saarikaWer: number | null = null;
    if (sarvamVoiceService.isConfigured()) {
      const svRes = await sarvamVoiceService.transcribeAudio(audio, mime, 'hi-IN').catch(() => null);
      if (svRes) saarikaWer = computeWordErrorRate(reference, svRes.transcript);
    }

    results.push({ file, deepgramWer, saarikaWer });
  }

  console.table(results);
}

void main();
