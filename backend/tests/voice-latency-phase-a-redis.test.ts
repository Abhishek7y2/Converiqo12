import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getOrCreateSharedRedisClient,
  createDedicatedRedisConnection,
  getRedisConnectionMetrics,
  resetRedisConnectionMetricsForTest,
  runNonCriticalCacheOp,
  closeAllOwnedRedisClients,
} from '../src/config/redis';

describe('Phase A — Redis Connection Factory & Safe Cache Degradation', () => {
  beforeEach(async () => {
    await closeAllOwnedRedisClients();
    resetRedisConnectionMetricsForTest();
  });

  it('1. returns null cleanly in Vitest/test environment without opening live sockets', () => {
    const cacheClient = getOrCreateSharedRedisClient('cache');
    const workerClient = createDedicatedRedisConnection('test-worker');
    expect(cacheClient).toBeNull();
    expect(workerClient).toBeNull();
  });

  it('2. runNonCriticalCacheOp returns value when cache succeeds and resets circuit', async () => {
    const res = await runNonCriticalCacheOp(async () => ({ hit: true, answer: 'ok' }), null);
    expect(res.bypassed).toBe(false);
    expect(res.value).toEqual({ hit: true, answer: 'ok' });
    expect(getRedisConnectionMetrics().cacheCircuitOpen).toBe(false);
  });

  it('3. runNonCriticalCacheOp safely bypasses after timeout/error and opens short circuit breaker', async () => {
    const r1 = await runNonCriticalCacheOp(async () => {
      throw new Error('Command timed out');
    }, null);
    expect(r1.bypassed).toBe(true);
    expect(r1.value).toBeNull();

    const r2 = await runNonCriticalCacheOp(async () => {
      throw new Error('Command timed out');
    }, null);
    expect(r2.bypassed).toBe(true);
    expect(getRedisConnectionMetrics().commandTimeouts).toBe(2);
    expect(getRedisConnectionMetrics().cacheCircuitOpen).toBe(true);

    // Subsequent call while circuit is open bypasses immediately without invoking op
    const spy = vi.fn(async () => 'should-not-run');
    const r3 = await runNonCriticalCacheOp(spy, 'fallback');
    expect(spy).not.toHaveBeenCalled();
    expect(r3.bypassed).toBe(true);
    expect(r3.value).toBe('fallback');
  });

  it('4. graceful shutdown resets active connection metrics cleanly', async () => {
    await closeAllOwnedRedisClients();
    const metrics = getRedisConnectionMetrics();
    expect(metrics.activeConnections).toBe(0);
  });
});
