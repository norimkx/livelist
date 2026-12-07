/**
 * In-memory fixed-window counters for rate limiting.
 *
 * State lives in this process only — fine for the current single-replica
 * Railway deploy (railway.json's numReplicas: 1). If the app is ever scaled
 * out, each replica would count separately (limits effectively multiply by
 * the replica count) and this needs a shared store such as Redis.
 */

export type RateLimiterOptions = {
  /** Allowed count per window. */
  limit: number;
  windowMs: number;
  /** Upper bound on tracked keys, so a flood of distinct keys can't exhaust memory. */
  maxKeys?: number;
  /** Injectable clock for tests. */
  now?: () => number;
};

export type ConsumeResult = {
  allowed: boolean;
  /** Seconds until the current window resets (always >= 1). */
  retryAfterSec: number;
  /** True only for the call that pushed the key from allowed to over the limit — log/notify once per window. */
  crossed: boolean;
};

export type RateLimiter = {
  /** Counts `cost` uses for `key`; allowed while the window's total stays <= limit. */
  consume(key: string, cost?: number): ConsumeResult;
  /** For failure-counting limiters: blocked once `limit` failures were recorded in the window. Doesn't count anything. */
  isBlocked(key: string): { blocked: boolean; retryAfterSec: number };
  /** Records one failure; `nowBlocked` is true only for the failure that reached the limit. */
  recordFailure(key: string): { nowBlocked: boolean; retryAfterSec: number };
  clear(): void;
  size(): number;
};

const DEFAULT_MAX_KEYS = 10_000;

type Entry = { count: number; resetAt: number };

export function createRateLimiter({ limit, windowMs, maxKeys = DEFAULT_MAX_KEYS, now = Date.now }: RateLimiterOptions): RateLimiter {
  const entries = new Map<string, Entry>();

  function retryAfter(entry: Entry, t: number): number {
    return Math.max(1, Math.ceil((entry.resetAt - t) / 1000));
  }

  function sweep(t: number) {
    for (const [key, entry] of entries) {
      if (entry.resetAt <= t) entries.delete(key);
    }
    // Still full of live keys (e.g. a flood of distinct IPs): drop the oldest
    // inserted ones. Map iterates in insertion order.
    for (const key of entries.keys()) {
      if (entries.size < maxKeys) break;
      entries.delete(key);
    }
  }

  function current(key: string, t: number): Entry | undefined {
    const entry = entries.get(key);
    if (entry && entry.resetAt <= t) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  }

  function add(key: string, cost: number, t: number): { before: number; entry: Entry } {
    let entry = current(key, t);
    if (!entry) {
      if (entries.size >= maxKeys) sweep(t);
      entry = { count: 0, resetAt: t + windowMs };
      entries.set(key, entry);
    }
    const before = entry.count;
    entry.count += cost;
    return { before, entry };
  }

  return {
    consume(key, cost = 1) {
      const t = now();
      const { before, entry } = add(key, cost, t);
      const allowed = entry.count <= limit;
      return { allowed, retryAfterSec: retryAfter(entry, t), crossed: !allowed && before <= limit };
    },
    isBlocked(key) {
      const t = now();
      const entry = current(key, t);
      if (!entry || entry.count < limit) return { blocked: false, retryAfterSec: 0 };
      return { blocked: true, retryAfterSec: retryAfter(entry, t) };
    },
    recordFailure(key) {
      const t = now();
      const { before, entry } = add(key, 1, t);
      return { nowBlocked: before < limit && entry.count >= limit, retryAfterSec: retryAfter(entry, t) };
    },
    clear() {
      entries.clear();
    },
    size() {
      return entries.size;
    },
  };
}
