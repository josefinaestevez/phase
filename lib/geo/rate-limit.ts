/**
 * In-memory helpers that keep geocoding within Nominatim's usage policy.
 * State lives per server instance, so limits are best-effort on serverless.
 */

export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Bounded cache with per-entry expiry; evicts the least recently used entry. */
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
    this.entries.set(key, { value, expiresAt: now + this.ttlMs });
    if (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value!);
    }
  }
}

/** Fixed-window counter: allows `limit` hits per key per `windowMs`. */
export class WindowRateLimiter {
  private windows = new Map<string, { count: number; resetAt: number }>();

  constructor(private limit: number, private windowMs: number) {}

  tryAcquire(key: string, now = Date.now()): boolean {
    const window = this.windows.get(key);
    if (!window || window.resetAt <= now) {
      if (this.windows.size >= 10_000) this.sweep(now);
      this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    if (window.count >= this.limit) return false;
    window.count++;
    return true;
  }

  private sweep(now: number): void {
    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) this.windows.delete(key);
    }
  }
}

/**
 * Spaces calls at least `intervalMs` apart. `reserve` returns how long the
 * caller must wait for its slot, or null if that exceeds `maxWaitMs`.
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
}
