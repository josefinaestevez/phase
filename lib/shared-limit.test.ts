import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let createIpLimit: typeof import("./shared-limit").createIpLimit;
let createSharedCap: typeof import("./shared-limit").createSharedCap;
let SLIDING_WINDOW_SCRIPT: string;

const MINUTE = { windowMs: 60_000, limit: 2 };
const LIMITED = "Too many requests. Please try again in a moment.";

/** Stands in for Upstash: one counter per key, shared by every limiter that calls it. */
function fakeStore() {
  const counts = new Map<string, number>();
  const commands: (string | number)[][] = [];
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const command = JSON.parse(init.body as string) as (string | number)[];
    commands.push(command);
    const [, , numKeys, ...rest] = command;
    const keys = rest.slice(0, numKeys as number) as string[];
    const limit = rest[(numKeys as number) + 3] as number;
    if (keys.some((key) => (counts.get(key) ?? 0) >= limit)) return Response.json({ result: 30 });
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    return Response.json({ result: 0 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { commands, fetchMock };
}

const requestFrom = (ip?: string) =>
  new Request("http://localhost/api/summary", { headers: ip ? { "x-real-ip": ip } : {} });

describe("shared limits", () => {
  beforeEach(async () => {
    // A fresh module each time: a failed store is left alone for a while.
    vi.resetModules();
    ({ createIpLimit, createSharedCap, SLIDING_WINDOW_SCRIPT } = await import("./shared-limit"));
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://store.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("holds one budget across instances", async () => {
    fakeStore();
    const first = createSharedCap("gemini", [MINUTE]);
    const second = createSharedCap("gemini", [MINUTE]);
    expect(await first()).toBe(0);
    expect(await second()).toBe(0);
    expect(await first()).toBe(30);
    expect(await second()).toBe(30);
  });

  it("sends the script with a key and limit for each window, per environment", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const { commands, fetchMock } = fakeStore();
    await createSharedCap("gemini", [MINUTE, { windowMs: 86_400_000, limit: 200 }])(1_000);

    expect(commands[0]).toEqual([
      "EVAL",
      SLIDING_WINDOW_SCRIPT,
      2,
      "phase:production:gemini:60000",
      "phase:production:gemini:86400000",
      1_000,
      expect.any(String),
      60_000,
      2,
      86_400_000,
      200,
    ]);
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: "Bearer token" });
  });

  it("returns 429 per IP without sending the address to the store", async () => {
    const { commands } = fakeStore();
    const limit = createIpLimit("summary", MINUTE);
    expect(await limit(requestFrom("203.0.113.7"))).toBeNull();
    expect(await limit(requestFrom("203.0.113.7"))).toBeNull();

    const response = await limit(requestFrom("203.0.113.7"));
    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBe("30");
    expect(await response?.json()).toEqual({ error: LIMITED });
    expect(await limit(requestFrom("203.0.113.8"))).toBeNull();
    expect(JSON.stringify(commands)).not.toContain("203.0.113");
  });

  it("gives callers without an IP one tighter bucket", async () => {
    const { commands } = fakeStore();
    const limit = createIpLimit("summary", MINUTE);
    expect(await limit(requestFrom())).toBeNull();
    expect((await limit(requestFrom()))?.status).toBe(429);
    expect(commands[0][3]).toBe("phase:local:summary:unknown:60000");
  });

  it("stops asking the store about a refused caller until the retry time", async () => {
    const { fetchMock } = fakeStore();
    const take = createSharedCap("gemini", [MINUTE]);
    await take(0);
    await take(0);
    expect(await take(0)).toBe(30);
    expect(await take(10_000)).toBe(20);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await take(30_000);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("never mixes one variable pair's URL with the other's token", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("KV_REST_API_URL", "https://kv.example");
    vi.stubEnv("KV_REST_API_TOKEN", "kv-token");
    const { fetchMock } = fakeStore();
    await createSharedCap("gemini", [MINUTE])();
    expect(fetchMock.mock.calls[0][0]).toBe("https://kv.example");
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: "Bearer kv-token" });
  });

  it("uses the route's own message and tighter limit for callers without an IP", async () => {
    const { commands } = fakeStore();
    const limit = createIpLimit("geocode", { windowMs: 60_000, limit: 4, unidentifiedLimit: 1 }, "Too many searches.");
    expect(await limit(requestFrom())).toBeNull();
    const refused = await limit(requestFrom());
    expect(refused?.status).toBe(429);
    expect(await refused?.json()).toEqual({ error: "Too many searches." });
    expect(commands[0].slice(-2)).toEqual([60_000, 1]);
  });

  it("counts per IP in memory without a store", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { fetchMock } = fakeStore();
    const limit = createIpLimit("summary", MINUTE);
    const status = async (ip?: string) => (await limit(requestFrom(ip)))?.status ?? 200;
    expect([await status("203.0.113.9"), await status("203.0.113.9"), await status("203.0.113.9")]).toEqual([
      200, 200, 429,
    ]);
    expect([await status(), await status()]).toEqual([200, 429]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("holds a multi-window cap in memory without spending budget on refusals", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const take = createSharedCap("gemini", [MINUTE, { windowMs: 86_400_000, limit: 3 }]);
    expect([await take(0), await take(0), await take(0)]).toEqual([0, 0, 60]);
    expect([await take(60_000), await take(60_000)]).toEqual([0, 86_340]);
  });

  it("reads the Vercel integration's variable names", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("KV_REST_API_URL", "https://kv.example");
    vi.stubEnv("KV_REST_API_TOKEN", "kv-token");
    const { fetchMock } = fakeStore();
    await createSharedCap("gemini", [MINUTE])();
    expect(fetchMock.mock.calls[0][0]).toBe("https://kv.example");
  });

  it("counts in memory without calling out when no store is configured", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { fetchMock } = fakeStore();
    const take = createSharedCap("gemini", [MINUTE]);
    expect([await take(0), await take(0), await take(0)]).toEqual([0, 0, 60]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith("Rate limit store half configured, counting in memory");
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the request fails", () => Promise.reject(new Error("network down"))],
    ["the store is over quota", () => Promise.resolve(Response.json({ error: "max requests" }, { status: 429 }))],
    ["the reply is not JSON", () => Promise.resolve(new Response("oops", { status: 502 }))],
  ])("falls back to memory when %s", async (_label, reply) => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(reply));
    const take = createSharedCap("gemini", [MINUTE]);
    expect([await take(0), await take(0), await take(0)]).toEqual([0, 0, 60]);
    expect(console.warn).toHaveBeenCalledTimes(3);
  });

  it("leaves the store alone for 30 seconds after 3 failures in a row, for every limiter", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const failing = vi.fn(() => Promise.reject(new Error("network down")));
    vi.stubGlobal("fetch", failing);
    const take = createSharedCap("gemini", [MINUTE]);
    const other = createSharedCap("other", [MINUTE]);
    for (const now of [0, 0, 0]) await take(now);
    await other(29_999);
    expect(failing).toHaveBeenCalledTimes(3);

    // Still failing after the pause: one call, then paused again.
    await other(30_000);
    await other(30_001);
    expect(failing).toHaveBeenCalledTimes(4);

    const { fetchMock } = fakeStore();
    expect(await take(60_000)).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("starts counting failures again after a success", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const down = () => Promise.reject(new Error("network down"));
    const up = () => Promise.resolve(Response.json({ result: 0 }));
    const fetchMock = vi.fn<() => Promise<Response>>(down);
    vi.stubGlobal("fetch", fetchMock);
    const take = createSharedCap("gemini", [MINUTE]);
    for (const reply of [down, down, up, down, down, up]) {
      fetchMock.mockImplementationOnce(reply);
      await take(0);
    }
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});
