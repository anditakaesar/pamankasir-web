export interface LockoutLimiterOptions {
  maxFailures: number;
  windowMs: number;
  baseLockMs: number;
  maxLockMs: number;
  maxEntries?: number;
}

export interface LockoutCheckResult {
  allowed: boolean;
  retryAfterSec: number;
}

interface LockoutEntry {
  failures: number;
  windowStart: number;
  lockedUntil: number;
  lockCount: number;
}

export interface LockoutLimiter {
  check: (key: string, now?: number) => LockoutCheckResult;
  recordFailure: (key: string, now?: number) => LockoutCheckResult;
  reset: (key: string) => void;
  size: () => number;
}

export function createLockoutLimiter(
  options: LockoutLimiterOptions,
): LockoutLimiter {
  const maxEntries = options.maxEntries ?? 10_000;
  const entries = new Map<string, LockoutEntry>();

  const prune = (now: number) => {
    for (const [key, entry] of entries) {
      const windowExpired = now - entry.windowStart > options.windowMs;
      const lockExpired = entry.lockedUntil <= now;
      if (windowExpired && lockExpired) {
        entries.delete(key);
      }
    }

    while (entries.size >= maxEntries) {
      const oldestKey = entries.keys().next().value;
      if (oldestKey === undefined) break;
      entries.delete(oldestKey);
    }
  };

  const getOrRefresh = (key: string, now: number): LockoutEntry | null => {
    const existing = entries.get(key);
    if (!existing) return null;

    if (existing.lockedUntil > now) {
      return existing;
    }

    if (now - existing.windowStart > options.windowMs) {
      // Preserve lockCount briefly only if a lock recently expired inside an extra cooldown
      entries.delete(key);
      return null;
    }

    return existing;
  };

  return {
    check(key, now = Date.now()) {
      const entry = getOrRefresh(key, now);
      if (entry && entry.lockedUntil > now) {
        const retryAfterSec = Math.max(
          1,
          Math.ceil((entry.lockedUntil - now) / 1000),
        );
        return { allowed: false, retryAfterSec };
      }
      return { allowed: true, retryAfterSec: 0 };
    },

    recordFailure(key, now = Date.now()) {
      let entry = getOrRefresh(key, now);
      if (!entry) {
        if (entries.size >= maxEntries) {
          prune(now);
        }
        entry = {
          failures: 0,
          windowStart: now,
          lockedUntil: 0,
          lockCount: 0,
        };
      } else {
        // Re-insert to keep Map insertion order roughly LRU-recency ordered
        entries.delete(key);
      }

      if (entry.lockedUntil > now) {
        entries.set(key, entry);
        return {
          allowed: false,
          retryAfterSec: Math.max(
            1,
            Math.ceil((entry.lockedUntil - now) / 1000),
          ),
        };
      }

      entry.failures += 1;

      if (entry.failures >= options.maxFailures) {
        const lockDuration = Math.min(
          options.maxLockMs,
          options.baseLockMs * 2 ** entry.lockCount,
        );
        entry.lockCount += 1;
        entry.lockedUntil = now + lockDuration;
        entry.failures = 0;
        entry.windowStart = now;
        entries.set(key, entry);
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil(lockDuration / 1000)),
        };
      }

      entries.set(key, entry);
      return { allowed: true, retryAfterSec: 0 };
    },

    reset(key) {
      entries.delete(key);
    },

    size() {
      return entries.size;
    },
  };
}

export interface WindowLimiterOptions {
  maxRequests: number;
  windowMs: number;
  maxEntries?: number;
}

export interface WindowCheckResult {
  allowed: boolean;
  retryAfterSec: number;
}

export interface WindowLimiter {
  consume: (key: string, now?: number) => WindowCheckResult;
  reset: (key: string) => void;
  size: () => number;
}

export function createWindowLimiter(
  options: WindowLimiterOptions,
): WindowLimiter {
  const maxEntries = options.maxEntries ?? 10_000;
  const buckets = new Map<string, number[]>();

  const prune = (now: number) => {
    const cutoff = now - options.windowMs;
    for (const [key, timestamps] of buckets) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, fresh);
      }
    }

    while (buckets.size >= maxEntries) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  };

  return {
    consume(key, now = Date.now()) {
      const cutoff = now - options.windowMs;
      const existing = buckets.get(key);
      const fresh = existing ? existing.filter((t) => t > cutoff) : [];

      if (fresh.length >= options.maxRequests) {
        const oldest = fresh[0] ?? now;
        const retryAfterSec = Math.max(
          1,
          Math.ceil((oldest + options.windowMs - now) / 1000),
        );
        buckets.delete(key);
        buckets.set(key, fresh);
        return { allowed: false, retryAfterSec };
      }

      if (!existing && buckets.size >= maxEntries) {
        prune(now);
      }

      fresh.push(now);
      buckets.delete(key);
      buckets.set(key, fresh);
      return { allowed: true, retryAfterSec: 0 };
    },

    reset(key) {
      buckets.delete(key);
    },

    size() {
      return buckets.size;
    },
  };
}

/**
 * Extracts a client IP behind Caddy (or another reverse proxy).
 * Prefers `x-real-ip`; otherwise takes the rightmost non-empty `x-forwarded-for`
 * entry to resist client-prepended spoofing.
 */
export function extractClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return "unknown";
}
