import { describe, expect, it } from "vitest";
import {
  IntervalScheduler,
  SlidingWindowLimiter,
  TtlCache,
  WindowRateLimiter,
  normalizeQuery,
} from "./rate-limit";

describe("normalizeQuery", () => {
  it("trims, lowercases and collapses whitespace", () => {
    expect(normalizeQuery("  Buenos   Aires\t")).toBe("buenos aires");
  });
});

describe("TtlCache", () => {
  it("returns values until they expire", () => {
    const cache = new TtlCache<number>(10, 1_000);
    cache.set("a", 1, 0);
    expect(cache.get("a", 999)).toBe(1);
    expect(cache.get("a", 1_000)).toBeUndefined();
  });

  it("evicts the least recently used entry when full", () => {
    const cache = new TtlCache<number>(2, 1_000);
    cache.set("a", 1, 0);
    cache.set("b", 2, 0);
    cache.get("a", 0);
    cache.set("c", 3, 0);
    expect(cache.get("a", 0)).toBe(1);
    expect(cache.get("b", 0)).toBeUndefined();
    expect(cache.get("c", 0)).toBe(3);
  });

  it("accepts a per-entry lifetime", () => {
    const cache = new TtlCache<number>(10, 1_000);
    cache.set("a", 1, 0, 50);
    expect(cache.get("a", 49)).toBe(1);
    expect(cache.get("a", 50)).toBeUndefined();
  });

  it("never grows beyond its capacity", () => {
    const cache = new TtlCache<number>(3, 1_000);
    for (let i = 0; i < 10; i++) cache.set(`key-${i}`, i, 0);
    expect(cache.size).toBe(3);
    expect(cache.get("key-6", 0)).toBeUndefined();
    expect(cache.get("key-9", 0)).toBe(9);
  });
});

describe("WindowRateLimiter", () => {
  it("limits each key independently and resets after the window", () => {
    const limiter = new WindowRateLimiter(2, 60_000);
    expect(limiter.tryAcquire("ip-1", 0)).toBe(true);
    expect(limiter.tryAcquire("ip-1", 0)).toBe(true);
    expect(limiter.tryAcquire("ip-1", 0)).toBe(false);
    expect(limiter.tryAcquire("ip-2", 0)).toBe(true);
    expect(limiter.tryAcquire("ip-1", 60_000)).toBe(true);
  });

  it("returns a released hit to the window", () => {
    const limiter = new WindowRateLimiter(1, 60_000);
    expect(limiter.tryAcquire("ip-1", 0)).toBe(true);
    limiter.release("ip-1", 0);
    expect(limiter.tryAcquire("ip-1", 0)).toBe(true);
    expect(limiter.tryAcquire("ip-1", 0)).toBe(false);
  });

  it("reports the time left in the current window", () => {
    const limiter = new WindowRateLimiter(1, 60_000);
    limiter.tryAcquire("ip-1", 0);
    expect(limiter.retryAfterMs("ip-1", 45_000)).toBe(15_000);
    expect(limiter.retryAfterMs("ip-2", 45_000)).toBe(0);
  });

  it("sweeps expired keys before evicting live ones at capacity", () => {
    const limiter = new WindowRateLimiter(1, 60_000, 2);
    limiter.tryAcquire("expired", 0);
    limiter.tryAcquire("live", 30_000);
    expect(limiter.tryAcquire("new", 60_000)).toBe(true);
    expect(limiter.size).toBe(2);
    expect(limiter.tryAcquire("live", 60_000)).toBe(false);
  });

  it("evicts the oldest key when still at capacity after sweeping", () => {
    const limiter = new WindowRateLimiter(1, 60_000, 2);
    limiter.tryAcquire("a", 0);
    limiter.tryAcquire("b", 0);
    limiter.tryAcquire("c", 0);
    expect(limiter.size).toBe(2);
    expect(limiter.tryAcquire("b", 0)).toBe(false);
    expect(limiter.tryAcquire("a", 0)).toBe(true);
  });
});

describe("SlidingWindowLimiter", () => {
  it("rejects a burst that straddles a fixed-window boundary", () => {
    const limiter = new SlidingWindowLimiter(8, 60_000);
    for (let i = 0; i < 8; i++) expect(limiter.tryAcquire(59_900)).toBe(true);
    for (let i = 0; i < 8; i++) expect(limiter.tryAcquire(60_100)).toBe(false);
    expect(limiter.tryAcquire(119_899)).toBe(false);
    expect(limiter.tryAcquire(119_900)).toBe(true);
  });

  it("frees slots one by one as hits age out", () => {
    const limiter = new SlidingWindowLimiter(2, 1_000);
    expect(limiter.tryAcquire(0)).toBe(true);
    expect(limiter.tryAcquire(500)).toBe(true);
    expect(limiter.retryAfterMs(600)).toBe(400);
    expect(limiter.tryAcquire(1_000)).toBe(true);
    expect(limiter.tryAcquire(1_000)).toBe(false);
    expect(limiter.retryAfterMs(1_000)).toBe(500);
  });

  it("prunes expired hits even when they are out of order", () => {
    const limiter = new SlidingWindowLimiter(2, 60_000);
    expect(limiter.tryAcquire(100_000)).toBe(true);
    // Wall clock jumps back: the log is now [100_000, 30_000].
    expect(limiter.tryAcquire(30_000)).toBe(true);
    // At 95_000 only 30_000 has expired; it sits behind a live hit.
    expect(limiter.tryAcquire(95_000)).toBe(true);
    expect(limiter.tryAcquire(96_000)).toBe(false);
    expect(limiter.retryAfterMs(96_000)).toBe(95_000 + 60_000 - 96_000);
  });

  it("reports no wait while a slot is free and returns a released hit", () => {
    const limiter = new SlidingWindowLimiter(1, 1_000);
    expect(limiter.retryAfterMs(0)).toBe(0);
    expect(limiter.tryAcquire(0)).toBe(true);
    limiter.release();
    expect(limiter.tryAcquire(1)).toBe(true);
  });
});

describe("IntervalScheduler", () => {
  it("spaces slots by the interval and rejects waits beyond the maximum", () => {
    const scheduler = new IntervalScheduler(1_000, 1_000);
    expect(scheduler.reserve(0)).toBe(0);
    expect(scheduler.reserve(200)).toBe(800);
    expect(scheduler.reserve(300)).toBeNull();
    expect(scheduler.reserve(2_000)).toBe(0);
  });

  it("reports how long until the queue drains", () => {
    const scheduler = new IntervalScheduler(1_000, 1_000);
    expect(scheduler.pendingMs(0)).toBe(0);
    scheduler.reserve(0);
    scheduler.reserve(200);
    expect(scheduler.pendingMs(300)).toBe(1_700);
    expect(scheduler.pendingMs(5_000)).toBe(0);
  });
});
