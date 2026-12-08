/**
 * Manual Voice WebSocket Load Test Script.
 * Simulates N parallel calls to /ws/v1/twilio-stream and reports:
 *   - p50 / p95 / p99 first_audio_out latency
 *   - Event-loop lag (p95 ms)
 *   - CPU & RSS memory usage
 *   - Error rate
 *
 * Usage:
 *   npx tsx scripts/voice-load-test.ts --calls 20 --url ws://localhost:8000/ws/v1/twilio-stream --tenant tenant-load
 */
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { WebSocket } from 'ws';
import { createMulawSpeechBuffer } from '../src/modules/voice/testing/replay-harness';

function getArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

async function simulateSingleCall(url: string, tenantId: string, idx: number): Promise<{
  ok: boolean;
  firstAudioOutMs: number | null;
}> {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    const streamSid = `MZ_LOAD_${idx}_${Date.now()}`;
    const callSid = `CA_LOAD_${idx}_${Date.now()}`;
    let sentAt = 0;
    let firstAudioOutMs: number | null = null;
    let settled = false;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      try {
        ws.close();
      } catch {}
      resolve({ ok, firstAudioOutMs });
    };

    const timeout = setTimeout(() => finish(firstAudioOutMs !== null), 10_000);

    ws.on('open', () => {
      ws.send(
        JSON.stringify({
          event: 'start',
          start: {
            streamSid,
            callSid,
            customParameters: { tenantId, agentName: 'LoadTester' },
          },
        })
      );
      sentAt = Date.now();
      const speech = createMulawSpeechBuffer(400);
      for (let off = 0; off < speech.length; off += 160) {
        ws.send(
          JSON.stringify({
            event: 'media',
            media: { payload: speech.subarray(off, off + 160).toString('base64') },
          })
        );
      }
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { event?: string };
        if (msg.event === 'media' && firstAudioOutMs === null && sentAt > 0) {
          firstAudioOutMs = Date.now() - sentAt;
          clearTimeout(timeout);
          finish(true);
        }
      } catch {}
    });

    ws.on('error', () => {
      clearTimeout(timeout);
      finish(false);
    });
  });
}

async function main() {
  const calls = Number(getArg('--calls', '10'));
  const url = getArg('--url', 'ws://localhost:8000/ws/v1/twilio-stream');
  const tenantId = getArg('--tenant', 'load-test-tenant');

  const loopMonitor = monitorEventLoopDelay({ resolution: 10 });
  loopMonitor.enable();
  const cpuStart = process.cpuUsage();

  const results = await Promise.all(
    Array.from({ length: calls }, (_, i) => simulateSingleCall(url, tenantId, i))
  );

  loopMonitor.disable();
  const cpuDiff = process.cpuUsage(cpuStart);
  const mem = process.memoryUsage();

  const latencies = results
    .map((r) => r.firstAudioOutMs)
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);
  const errors = results.filter((r) => !r.ok).length;

  console.log(
    JSON.stringify(
      {
        calls,
        errors,
        errorRate: Math.round((errors / Math.max(1, calls)) * 10000) / 10000,
        firstAudioOutMs: {
          p50: percentile(latencies, 50),
          p95: percentile(latencies, 95),
          p99: percentile(latencies, 99),
        },
        eventLoopLagP95Ms: Math.round((loopMonitor.percentile(95) / 1e6) * 100) / 100,
        cpuUserMs: Math.round(cpuDiff.user / 1000),
        cpuSystemMs: Math.round(cpuDiff.system / 1000),
        rssMb: Math.round((mem.rss / (1024 * 1024)) * 100) / 100,
      },
      null,
      2
    )
  );
}

void main();
