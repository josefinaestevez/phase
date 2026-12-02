/**
 * In-memory helpers that keep geocoding within Nominatim's usage policy.
 * State lives per server instance, so limits are best-effort on serverless.
 */

export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Cache with per-entry expiry and a hard size cap; evicts the least recently used entry. */
export class TtlCache<V> {
  private entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(private maxEntries: number, private ttlMs: number) {}

  get(key: string, now = Date.now()): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    if (entry.expiresAt <= now) return undefined;
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, now = Date.now()): void {
    this.entries.delete(key);
    if (this.entries.size >= this.maxEntries) evictOldest(this.entries);
    this.entries.set(key, { value, expiresAt: now + this.ttlMs });
  }

  get size(): number {
    return this.entries.size;
  }
}

/** Fixed-window counter allowing `limit` hits per key per `windowMs`, tracking at most `maxKeys` keys. */
export class WindowRateLimiter {
  private windows = new Map<string, { count: number; resetAt: number }>();
  private lastSweepAt = 0;

  constructor(private limit: number, private windowMs: number, private maxKeys = 10_000) {}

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

  constructor(private intervalMs: number, private maxWaitMs: number) {}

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
