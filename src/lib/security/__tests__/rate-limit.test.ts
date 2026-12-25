import { describe, expect, test } from "bun:test";
import {
  createLockoutLimiter,
  createWindowLimiter,
  extractClientIp,
} from "../rate-limit";

describe("createLockoutLimiter", () => {
  test("locks out after maxFailures and escalates lock duration", () => {
    const limiter = createLockoutLimiter({
      maxFailures: 3,
      windowMs: 10_000,
      baseLockMs: 1_000,
      maxLockMs: 5_000,
    });

    const t0 = 1_000_000;
    expect(limiter.check("ip:user", t0).allowed).toBe(true);
    expect(limiter.recordFailure("ip:user", t0).allowed).toBe(true);
    expect(limiter.recordFailure("ip:user", t0 + 10).allowed).toBe(true);

    // 3rd failure triggers 1s lock
    const lock1 = limiter.recordFailure("ip:user", t0 + 20);
    expect(lock1.allowed).toBe(false);
    expect(lock1.retryAfterSec).toBe(1);
    expect(limiter.check("ip:user", t0 + 500).allowed).toBe(false);

    // After lock1 expires, next 3 failures trigger 2s lock
    const t1 = t0 + 2_000;
    expect(limiter.check("ip:user", t1).allowed).toBe(true);
    limiter.recordFailure("ip:user", t1);
    limiter.recordFailure("ip:user", t1 + 10);
    const lock2 = limiter.recordFailure("ip:user", t1 + 20);
    expect(lock2.allowed).toBe(false);
    expect(lock2.retryAfterSec).toBe(2);
  });

  test("reset clears failure count and active lock", () => {
    const limiter = createLockoutLimiter({
      maxFailures: 2,
      windowMs: 10_000,
      baseLockMs: 5_000,
      maxLockMs: 10_000,
    });

    limiter.recordFailure("key", 100);
    expect(limiter.recordFailure("key", 200).allowed).toBe(false);
    limiter.reset("key");
    expect(limiter.check("key", 250).allowed).toBe(true);
  });

  test("enforces maxEntries bound", () => {
    const limiter = createLockoutLimiter({
      maxFailures: 5,
      windowMs: 60_000,
      baseLockMs: 1_000,
      maxLockMs: 5_000,
      maxEntries: 3,
    });

    limiter.recordFailure("a", 100);
    limiter.recordFailure("b", 200);
    limiter.recordFailure("c", 300);
    limiter.recordFailure("d", 400);
    expect(limiter.size()).toBeLessThanOrEqual(3);
  });
});

describe("createWindowLimiter", () => {
  test("limits requests inside window and allows after expiry", () => {
    const limiter = createWindowLimiter({
      maxRequests: 2,
      windowMs: 1_000,
    });

    expect(limiter.consume("store-1", 100).allowed).toBe(true);
    expect(limiter.consume("store-1", 200).allowed).toBe(true);
    const blocked = limiter.consume("store-1", 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);

    // Other key is isolated
    expect(limiter.consume("store-2", 300).allowed).toBe(true);

    // Oldest entry expires after windowMs
    expect(limiter.consume("store-1", 1_150).allowed).toBe(true);
  });
});

describe("extractClientIp", () => {
  test("prefers x-real-ip over x-forwarded-for", () => {
    const headers = new Headers({
      "x-real-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.1, 10.0.0.1",
    });
    expect(extractClientIp(headers)).toBe("203.0.113.10");
  });

  test("uses rightmost x-forwarded-for entry and falls back to unknown", () => {
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4, 203.0.113.99 ",
    });
    expect(extractClientIp(headers)).toBe("203.0.113.99");
    expect(extractClientIp(new Headers())).toBe("unknown");
  });
});
