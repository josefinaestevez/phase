import { createHmac, randomUUID } from "node:crypto";
import type { NextResponse } from "next/server";
import { SlidingWindowLimiter, WindowRateLimiter, clientIp, tooManyRequests } from "@/lib/rate-limit";

/**
 * Sliding-window limits kept in Upstash Redis, so they hold across serverless
 * instances. Without the store's env vars, or when it fails or is slow, each
 * instance falls back to counting in memory. Same approach as Veyra's
 * `src/lib/shared-limit.ts`.
 */

export type Window = { windowMs: number; limit: number };

/** How long a request waits for the store before counting in memory instead. */
export const STORE_TIMEOUT_MS = 1_000;

/**
 * After this many failures in a row, an instance leaves the store alone for
 * STORE_PAUSE_MS, so an outage does not make every request pay the timeout. One
 * slow call is not enough: the in-memory counters start empty.
 */
export const STORE_FAILURES_TO_PAUSE = 3;
export const STORE_PAUSE_MS = 30_000;
let failures = 0;
let pausedUntil = 0;

/**
 * One sorted set of call times per window, and a call is recorded in all of
 * them only when all allow it, atomically. ARGV is now, a unique member, then
 * windowMs and limit for each key. Returns 0 when allowed, otherwise seconds
 * until retry.
 */
export const SLIDING_WINDOW_SCRIPT = `
local now = tonumber(ARGV[1])
local retry = 0
for i, key in ipairs(KEYS) do
  local window = tonumber(ARGV[2 * i + 1])
  redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
  if redis.call('ZCARD', key) >= tonumber(ARGV[2 * i + 2]) then
    local oldest = tonumber(redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')[2])
    retry = math.max(retry, math.ceil((oldest + window - now) / 1000))
  end
end
if retry > 0 then return retry end
for i, key in ipairs(KEYS) do
  redis.call('ZADD', key, now, ARGV[2])
  redis.call('PEXPIRE', key, ARGV[2 * i + 1])
end
return 0
`;

let warnedHalfConfigured = false;

/** The Vercel integration sets the KV_ names; Upstash's own console gives the UPSTASH_ ones. */
function storeConfig(): { url: string; token: string } | null {
  // Taken as pairs, so one database's URL is never sent another's token.
  const { env } = process;
  for (const [url, token] of [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ]) {
    if (url && token) return { url, token };
  }
  const partial =
    env.UPSTASH_REDIS_REST_URL || env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_URL || env.KV_REST_API_TOKEN;
  // Once per instance: this runs on every request.
  if (partial && !warnedHalfConfigured) {
    warnedHalfConfigured = true;
    console.warn("Rate limit store half configured, counting in memory");
  }
  return null;
}

/** Keys the store has refused, with when each is free again. */
type Blocked = Map<string, number>;
const MAX_BLOCKED = 10_000;

/**
 * Returns null when there is no store or it could not answer. A refusal is
 * remembered until its retry time, so a flood from one caller does not use up
 * the store's command quota.
 */
async function takeFromStore(name: string, windows: Window[], now: number, blocked: Blocked): Promise<number | null> {
  const store = storeConfig();
  if (!store) return null;

  const until = blocked.get(name) ?? 0;
  if (until > now) return Math.ceil((until - now) / 1000);
  blocked.delete(name);
  if (pausedUntil > now) return null;

  // Preview and local runs must not spend production's budget.
  const keys = windows.map(({ windowMs }) => `phase:${process.env.VERCEL_ENV ?? "local"}:${name}:${windowMs}`);
  const args = windows.flatMap(({ windowMs, limit }) => [windowMs, limit]);

  try {
    const response = await fetch(store.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${store.token}` },
      body: JSON.stringify(["EVAL", SLIDING_WINDOW_SCRIPT, keys.length, ...keys, now, randomUUID(), ...args]),
      cache: "no-store",
      signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
    });
    const body = (await response.json()) as { result?: unknown; error?: string };
    if (!response.ok || typeof body.result !== "number") {
      throw new Error(body.error ?? `Rate limit store answered ${response.status}`);
    }
    failures = 0;
    if (body.result > 0) {
      if (blocked.size >= MAX_BLOCKED) blocked.delete(blocked.keys().next().value!);
      blocked.set(name, now + body.result * 1000);
    }
    return body.result;
  } catch (err) {
    // Not reset by the pause, so one more failure after it pauses again.
    if (++failures >= STORE_FAILURES_TO_PAUSE) pausedUntil = now + STORE_PAUSE_MS;
    console.warn("Rate limit store unavailable, counting in memory:", err);
    return null;
  }
}

/**
 * Keyed hash of a caller's IP, so the store never holds the address itself.
 * Keyed with the store token because a plain hash of an IP is easy to reverse.
 */
function hashIp(ip: string): string {
  return createHmac("sha256", storeConfig()?.token ?? "local")
    .update(ip)
    .digest("hex");
}

/**
 * A budget shared by every caller, across several sliding windows (e.g. per
 * minute and per day). Resolves to 0 when allowed, otherwise seconds until
 * retry. A refused call uses up no budget in any window.
 */
export function createSharedCap(name: string, windows: Window[]) {
  const local = windows.map(({ windowMs, limit }) => new SlidingWindowLimiter(limit, windowMs));

  function takeLocal(now: number): number {
    const retryMs = Math.max(...local.map((limiter) => limiter.retryAfterMs(now)));
    if (retryMs > 0) return Math.ceil(retryMs / 1000);
    for (const limiter of local) limiter.tryAcquire(now);
    return 0;
  }

  const blocked: Blocked = new Map();
  return async (now = Date.now()): Promise<number> =>
    (await takeFromStore(name, windows, now, blocked)) ?? takeLocal(now);
}

/**
 * A per-IP limit for one route. Requests without an IP share one bucket (across
 * every instance when the store is configured), so they get `unidentifiedLimit`
 * (half the limit by default). On Vercel every request carries an IP. Resolves to a 429
 * response with `message` when the caller is over it, otherwise null.
 */
export function createIpLimit(
  name: string,
  { windowMs, limit, unidentifiedLimit = Math.ceil(limit / 2) }: Window & { unidentifiedLimit?: number },
  message = "Too many requests. Please try again in a moment."
) {
  const local = new WindowRateLimiter(limit, windowMs);
  const unidentifiedLocal = new WindowRateLimiter(unidentifiedLimit, windowMs);
  const blocked: Blocked = new Map();

  return async (request: Request): Promise<NextResponse | null> => {
    const now = Date.now();
    const ip = clientIp(request);
    const key = ip ? hashIp(ip) : "unknown";
    const windows = [{ windowMs, limit: ip ? limit : unidentifiedLimit }];

    const stored = await takeFromStore(`${name}:${key}`, windows, now, blocked);
    if (stored !== null) return stored > 0 ? tooManyRequests(message, stored * 1000) : null;

    const quota = ip ? local : unidentifiedLocal;
    return quota.tryAcquire(key, now) ? null : tooManyRequests(message, quota.retryAfterMs(key, now));
  };
}
