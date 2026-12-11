/**
 * In-memory, per-process sliding-window rate limiter.
 *
 * This holds state in a module-scope `Map`, which is fine for a single
 * long-running Node.js server instance (the common case for a personal
 * portfolio) but is NOT shared across multiple serverless instances or
 * regions. A multi-instance production deployment would need a shared
 * store (e.g. Redis) instead — this is a deliberate, documented scope
 * limit, not an oversight.
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

/** Opportunistic cleanup so long-lived processes don't accumulate stale IP buckets forever. */
const SWEEP_INTERVAL_CALLS = 1000;
let callsSinceSweep = 0;

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterMs: number;
}

/**
 * Best-effort client IP for rate-limit bucketing. Takes a standard `Headers`
 * (not a Next-specific request type) so this stays usable from route
 * handlers and `src/proxy.ts` alike without importing `next/server` into a
 * framework-agnostic `lib` module.
 */
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  return headers.get("x-real-ip") ?? "unknown";
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();

  callsSinceSweep += 1;
  if (callsSinceSweep >= SWEEP_INTERVAL_CALLS) {
    callsSinceSweep = 0;
    for (const [bucketKey, bucket] of buckets) {
      bucket.timestamps = bucket.timestamps.filter((timestamp) => now - timestamp < windowMs);
      if (bucket.timestamps.length === 0) {
        buckets.delete(bucketKey);
      }
    }
  }

  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((timestamp) => now - timestamp < windowMs);

  if (bucket.timestamps.length >= limit) {
    buckets.set(key, bucket);
    const oldest = bucket.timestamps[0];
    return { allowed: false, remaining: 0, retryAfterMs: windowMs - (now - oldest) };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return { allowed: true, remaining: limit - bucket.timestamps.length, retryAfterMs: 0 };
}
