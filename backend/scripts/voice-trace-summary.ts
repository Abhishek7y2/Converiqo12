import fs from 'fs';
import path from 'path';

interface TraceLine {
  event: string;
  [key: string]: any;
}

function extractJsonObjects(raw: string): TraceLine[] {
  const out: TraceLine[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf('{');
    if (idx === -1) continue;
    if (!line.includes('VoiceTurnTrace') && !line.includes('VoiceGreetingTrace')) continue;
    try {
      const parsed = JSON.parse(line.slice(idx)) as TraceLine;
      if (parsed.event === 'VoiceTurnTrace' || parsed.event === 'VoiceGreetingTrace') {
        out.push(parsed);
      }
    } catch {
      // Ignore malformed lines
    }
  }
  return out;
}

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

function fmt(v: unknown): string {
  return typeof v === 'number' && Number.isFinite(v) ? String(v) : '-';
}

function main() {
  const fileArg = process.argv[2];
  if (!fileArg) {
    console.error('Usage: npx tsx scripts/voice-trace-summary.ts <path-to-log-file>');
    process.exit(1);
  }
  const absPath = path.resolve(process.cwd(), fileArg);
  const content = fs.readFileSync(absPath, 'utf8');
  const events = extractJsonObjects(content);

  const turns = events.filter((e) => e.event === 'VoiceTurnTrace');
  const greetings = events.filter((e) => e.event === 'VoiceGreetingTrace');

  const rows = turns.map((t) => {
    const d = t.durationsMs || {};
    const f = t.flags || {};
    const fallbacks = [
      f.sttFallbackFired ? 'stt' : null,
      f.llmHedgeFired ? 'llm' : null,
      f.ttsFallbackFired ? 'tts' : null,
      f.aborted ? 'aborted' : null,
    ]
      .filter(Boolean)
      .join(',') || 'none';

    return {
      callSid: t.callSid || '-',
      turnIndex: t.turnIndex ?? '-',
      sttPath: t.sttPath || '-',
      faqHit: Boolean(f.faqHit),
      sttMs: d.sttMs ?? null,
      ragMs: d.ragMs ?? null,
      llmTtftMs: d.llmTtftMs ?? null,
      ttsFirstByteMs: d.ttsFirstByteMs ?? null,
      e2eMs: d.e2eMs ?? null,
      callerPerceivedMs: d.callerPerceivedMs ?? null,
      fillerPlayedMs: d.fillerPlayedMs ?? 0,
      fallbacks,
    };
  });

  const slowest5 = [...rows]
    .sort((a, b) => Number(b.callerPerceivedMs ?? b.e2eMs ?? 0) - Number(a.callerPerceivedMs ?? a.e2eMs ?? 0))
    .slice(0, 5);

  const e2eVals = rows.map((r) => r.e2eMs).filter((v): v is number => typeof v === 'number');
  const perceivedVals = rows
    .map((r) => r.callerPerceivedMs)
    .filter((v): v is number => typeof v === 'number');

  const summary = {
    totalTurns: rows.length,
    totalGreetings: greetings.length,
    e2eMs: {
      p50: percentile(e2eVals, 50),
      p95: percentile(e2eVals, 95),
    },
    callerPerceivedMs: {
      p50: percentile(perceivedVals, 50),
      p95: percentile(perceivedVals, 95),
    },
    slowest5,
    greetings: greetings.map((g) => ({
      callSid: g.callSid || '-',
      streamStartToFirstGreetingFrameMs: g.streamStartToFirstGreetingFrameMs ?? null,
      cacheHit: Boolean(g.cacheHit),
      wordCount: g.wordCount ?? null,
      ttsProvider: g.ttsProvider || '-',
      configLoadMs: g.configLoadMs ?? null,
    })),
  };

  console.log('\n=== 1. PER-TURN TABLE ===');
  console.log(
    'turnIdx | sttPath   | faq   | sttMs | ragMs | llmTtft | ttsByte | e2eMs | perceivedMs | fillerMs | fallbacks'
  );
  for (const r of rows) {
    console.log(
      `${String(r.turnIndex).padEnd(7)} | ${String(r.sttPath).padEnd(9)} | ${String(r.faqHit).padEnd(5)} | ${fmt(r.sttMs).padEnd(5)} | ${fmt(r.ragMs).padEnd(5)} | ${fmt(r.llmTtftMs).padEnd(7)} | ${fmt(r.ttsFirstByteMs).padEnd(7)} | ${fmt(r.e2eMs).padEnd(5)} | ${fmt(r.callerPerceivedMs).padEnd(11)} | ${fmt(r.fillerPlayedMs).padEnd(8)} | ${r.fallbacks}`
    );
  }

  console.log('\n=== 2. 5 SLOWEST TURNS ===');
  console.log(JSON.stringify(slowest5, null, 2));

  console.log('\n=== 3. OVERALL p50 / p95 ===');
  console.log(`e2eMs            -> p50: ${fmt(summary.e2eMs.p50)}ms, p95: ${fmt(summary.e2eMs.p95)}ms`);
  console.log(
    `callerPerceivedMs -> p50: ${fmt(summary.callerPerceivedMs.p50)}ms, p95: ${fmt(summary.callerPerceivedMs.p95)}ms`
  );

  console.log('\n=== 4. GREETING TRACE SUMMARY ===');
  console.log(JSON.stringify(summary.greetings, null, 2));

  console.log('\n=== 5. JSON SUMMARY ===');
  console.log(JSON.stringify({ summary, turns: rows }, null, 2));
}

main();
