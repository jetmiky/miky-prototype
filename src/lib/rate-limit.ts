export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check: (key: string, now?: number) => RateLimitResult;
  reset: () => void;
}

const STALE_SWEEP_THRESHOLD = 1000;
const registeredLimiters = new Set<RateLimiter>();

/**
 * Resets all rate limiters created via `createRateLimiter` (intended for tests).
 */
export function resetAllRateLimitersForTests(): void {
  for (const limiter of registeredLimiters) {
    limiter.reset();
  }
}

/**
 * Extracts client IP from trusted proxy headers (`x-real-ip` first, then the
 * rightmost `x-forwarded-for` entry to resist client-spoofed left entries,
 * falling back to `'unknown'`).
 */
export function getClientIp(headers: Headers): string {
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }

  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const entries = forwardedFor
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
    const rightmostIp = entries.at(-1);
    if (rightmostIp) {
      return rightmostIp;
    }
  }

  return 'unknown';
}

/**
 * Creates an in-memory sliding-window rate limiter keyed by client identifier.
 */
export function createRateLimiter({ windowMs, maxRequests }: RateLimiterOptions): RateLimiter {
  const timestampsByKey = new Map<string, Array<number>>();

  function pruneStaleKeys(windowStart: number): void {
    for (const [entryKey, timestamps] of timestampsByKey.entries()) {
      const latest = timestamps.at(-1);
      if (latest === undefined || latest <= windowStart) {
        timestampsByKey.delete(entryKey);
      }
    }
  }

  const limiter: RateLimiter = {
    check(key: string, now: number = Date.now()): RateLimitResult {
      const windowStart = now - windowMs;
      if (timestampsByKey.size > STALE_SWEEP_THRESHOLD) {
        pruneStaleKeys(windowStart);
      }

      const existing = timestampsByKey.get(key) ?? [];
      const active = existing.filter((ts) => ts > windowStart);

      if (active.length >= maxRequests) {
        if (active.length > 0) {
          timestampsByKey.set(key, active);
        } else {
          timestampsByKey.delete(key);
        }

        const oldest = active[0] ?? now;
        const retryAfterMs = Math.max(0, oldest + windowMs - now);
        const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      active.push(now);
      timestampsByKey.set(key, active);

      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSeconds: 0,
      };
    },

    reset(): void {
      timestampsByKey.clear();
    },
  };

  registeredLimiters.add(limiter);
  return limiter;
}
