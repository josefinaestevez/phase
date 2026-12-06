/**
 * In-memory caching and rate limiting for API routes.
 * State lives per server instance, so limits are best-effort on serverless.
 */
import { NextResponse } from "next/server";

export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Cache with per-entry expiry and a hard size cap; evicts the least recently used entry. */
export class TtlCache<V> {
  private entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(
    private maxEntries: number,
    private ttlMs: number
  ) {}

  get(key: string, now = Date.now()): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    if (entry.expiresAt <= now) return undefined;
    this.entries.set(key, entry);
    return entry.value;
  }

  /** `ttlMs` overrides the cache's default lifetime for this entry. */
  set(key: string, value: V, now = Date.now(), ttlMs = this.ttlMs): void {
    this.entries.delete(key);
    if (this.entries.size >= this.maxEntries) evictOldest(this.entries);
    this.entries.set(key, { value, expiresAt: now + ttlMs });
  }

  get size(): number {
    return this.entries.size;
  }
}

/** Fixed-window counter allowing `limit` hits per key per `windowMs`, tracking at most `maxKeys` keys. */
export class WindowRateLimiter {
  private windows = new Map<string, { count: number; resetAt: number }>();
  private lastSweepAt = 0;

  constructor(
    private limit: number,
    private windowMs: number,
    private maxKeys = 10_000
  ) {}

  tryAcquire(key: string, now = Date.now()): boolean {
    const window = this.windows.get(key);
    if (window && window.resetAt > now) {
      if (window.count >= this.limit) return false;
      window.count++;
      return true;
    }

    this.windows.delete(key);
    if (this.windows.size >= this.maxKeys) this.makeRoom(now);
    this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
    return true;
  }

  release(key: string, now = Date.now()): void {
    const window = this.windows.get(key);
    if (window && window.resetAt > now && window.count > 0) window.count--;
  }

  retryAfterMs(key: string, now = Date.now()): number {
    const window = this.windows.get(key);
    return window ? Math.max(0, window.resetAt - now) : 0;
  }

  get size(): number {
    return this.windows.size;
  }

  private makeRoom(now: number): void {
    if (now - this.lastSweepAt >= this.windowMs) {
      this.lastSweepAt = now;
      for (const [key, window] of this.windows) {
        if (window.resetAt <= now) this.windows.delete(key);
      }
    }
    if (this.windows.size >= this.maxKeys) evictOldest(this.windows);
  }
}

/**
 * Sliding-window budget for one caller: at most `limit` hits in any span of
 * `windowMs`, so a burst straddling a window boundary cannot exceed it. Keeps
 * a log of hit timestamps, never more than `limit` entries. Pruning filters the
 * whole log, so it stays correct when wall-clock jumps leave timestamps out of
 * order.
 */
export class SlidingWindowLimiter {
  private hits: number[] = [];

  constructor(
    private limit: number,
    private windowMs: number
  ) {}

  tryAcquire(now = Date.now()): boolean {
    this.prune(now);
    if (this.hits.length >= this.limit) return false;
    this.hits.push(now);
    return true;
  }

  /** Returns the most recent hit, e.g. when a paired budget refused the call. */
  release(): void {
    this.hits.pop();
  }

  /** Time until the oldest logged hit leaves the window and frees a slot (0 if one is free). */
  retryAfterMs(now = Date.now()): number {
    this.prune(now);
    return this.hits.length < this.limit ? 0 : Math.min(...this.hits) + this.windowMs - now;
  }

  /**
   * Full filter rather than trimming the front: if the wall clock jumps back,
   * hits are no longer in order and expired ones can sit anywhere in the log.
   */
  private prune(now: number): void {
    this.hits = this.hits.filter((time) => time + this.windowMs > now);
  }
}

function evictOldest(map: Map<string, unknown>): void {
  const oldest = map.keys().next();
  if (!oldest.done) map.delete(oldest.value);
}

/**
 * Spaces calls at least `intervalMs` apart. `reserve` returns how long the
 * caller must wait for its slot, or null if that exceeds `maxWaitMs`;
 * `pendingMs` is how long until the queue drains.
 */
export class IntervalScheduler {
  private nextSlotAt = 0;

  constructor(
    private intervalMs: number,
    private maxWaitMs: number
  ) {}

  reserve(now = Date.now()): number | null {
    const wait = Math.max(0, this.nextSlotAt - now);
    if (wait > this.maxWaitMs) return null;
    this.nextSlotAt = now + wait + this.intervalMs;
    return wait;
  }

  pendingMs(now = Date.now()): number {
    return Math.max(0, this.nextSlotAt - now);
  }
}

/**
 * Assumes Vercel, which sets x-real-ip to the client address and overwrites
 * any client-supplied value. x-forwarded-for is a fallback for other hosts,
 * but it is only trustworthy behind a proxy that overwrites it.
 */
export function clientIp(request: Request): string | null {
  return (
    request.headers.get("x-real-ip")?.trim() || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || null
  );
}

export function tooManyRequests(error: string, retryAfterMs: number): NextResponse {
  return NextResponse.json(
    { error },
    { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) } }
  );
}

/**
 * Returns a 429 response when the caller is over its quota, otherwise null.
 * Requests without an IP share one bucket, so pass a tighter limiter for them.
 */
export function rateLimit(
  request: Request,
  limiter: WindowRateLimiter,
  unidentifiedLimiter: WindowRateLimiter
): NextResponse | null {
  const ip = clientIp(request);
  const [quota, key] = ip ? [limiter, ip] : [unidentifiedLimiter, "unknown"];
  if (quota.tryAcquire(key)) return null;
  return tooManyRequests("Too many requests. Please try again in a moment.", quota.retryAfterMs(key));
}
