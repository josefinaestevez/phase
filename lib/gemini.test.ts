import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "@/lib/zod";

const sdk = vi.hoisted(() => ({ generateContent: vi.fn() }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: sdk.generateContent };
  },
}));

import {
  GEMINI_CALLS_PER_DAY,
  GEMINI_DEADLINE_MS,
  GEMINI_CALLS_PER_MINUTE,
  GEMINI_TIMEOUT_MS,
  GeminiBudgetExceededError,
  MAX_RETRIES,
  MIN_ATTEMPT_MS,
  TRANSIENT_RETRY_DELAY_MS,
  attemptTimeoutMs,
  generateJson,
  isQuotaError,
  isTimeoutError,
  isTransientError,
  parseModelJson,
  quotaRetryAfterMs,
} from "./gemini";

const OPTIONS = { prompt: "p", systemInstruction: "s", temperature: 0.5, schema: z.object({ ok: z.boolean() }) };

describe("parseModelJson", () => {
  it("parses plain JSON", () => {
    expect(parseModelJson('{"questions":["a"]}')).toEqual({ questions: ["a"] });
  });

  it("strips code fences", () => {
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseModelJson('```\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("removes trailing commas", () => {
    expect(parseModelJson('{"a":[1,2,],"b":{"c":3,},}')).toEqual({ a: [1, 2], b: { c: 3 } });
  });

  it("leaves string values containing comma-bracket sequences intact", () => {
    expect(parseModelJson('{"a":"x, ]","b":["y ,}"]}')).toEqual({ a: "x, ]", b: ["y ,}"] });
  });

  it("throws on non-JSON output", () => {
    expect(() => parseModelJson("Sorry, I can't help with that.")).toThrow(SyntaxError);
  });
});

describe("isQuotaError", () => {
  it.each([
    ["HTTP 429", Object.assign(new Error("Too Many Requests"), { status: 429 })],
    ["HTTP 402", Object.assign(new Error("Payment Required"), { status: 402 })],
    ["RESOURCE_EXHAUSTED", new Error('{"error":{"status":"RESOURCE_EXHAUSTED"}}')],
    ["the instance budget", new GeminiBudgetExceededError(1_000)],
  ])("recognises %s", (_case, err) => {
    expect(isQuotaError(err)).toBe(true);
  });

  it.each([
    ["HTTP 500", Object.assign(new Error("Internal"), { status: 500 })],
    ["a timeout", Object.assign(new Error("aborted"), { name: "AbortError" })],
    ["a non-error", "429"],
  ])("ignores %s", (_case, err) => {
    expect(isQuotaError(err)).toBe(false);
  });

  it("uses the budget's own retry hint, else a minute", () => {
    expect(quotaRetryAfterMs(new GeminiBudgetExceededError(5_000))).toBe(5_000);
    expect(quotaRetryAfterMs(Object.assign(new Error(), { status: 429 }))).toBe(60_000);
  });
});

const HIGH_DEMAND = Object.assign(
  new Error(
    'got status: 503 Service Unavailable. {"error":{"code":503,"message":"The model is currently experiencing high demand. Please try again later.","status":"UNAVAILABLE"}}'
  ),
  { status: 503 }
);
const QUOTA = Object.assign(new Error('{"error":{"status":"RESOURCE_EXHAUSTED"}}'), { status: 429 });

describe("isTransientError", () => {
  it.each([
    ["503 high demand", HIGH_DEMAND],
    ["HTTP 500", Object.assign(new Error("Internal"), { status: 500 })],
    ["UNAVAILABLE without a status", new Error('{"error":{"status":"UNAVAILABLE"}}')],
    ["INTERNAL without a status", new Error('{"error":{"status": "INTERNAL"}}')],
    ["high demand without a status", new Error("model is currently experiencing high demand")],
  ])("recognises %s", (_case, err) => {
    expect(isTransientError(err)).toBe(true);
  });

  it.each([
    ["HTTP 429", QUOTA],
    ["HTTP 402", Object.assign(new Error("Payment Required"), { status: 402 })],
    ["the instance budget", new GeminiBudgetExceededError(1_000)],
    ["HTTP 400", Object.assign(new Error("Bad Request"), { status: 400 })],
    ["a timeout", new DOMException("aborted", "AbortError")],
    ["a non-error", "503"],
  ])("ignores %s", (_case, err) => {
    expect(isTransientError(err)).toBe(false);
  });
});

describe("isTimeoutError", () => {
  it("recognises aborted requests", () => {
    expect(isTimeoutError(new DOMException("aborted", "AbortError"))).toBe(true);
    expect(isTimeoutError(new DOMException("timed out", "TimeoutError"))).toBe(true);
    expect(isTimeoutError(new Error("other"))).toBe(false);
  });
});

describe("attemptTimeoutMs", () => {
  it("caps each attempt and shortens it to the time left before the deadline", () => {
    expect(GEMINI_DEADLINE_MS).toBeGreaterThan(GEMINI_TIMEOUT_MS);
    expect(attemptTimeoutMs(1_000 + GEMINI_DEADLINE_MS, 1_000)).toBe(GEMINI_TIMEOUT_MS);
    expect(attemptTimeoutMs(10_000, 5_000)).toBe(5_000);
  });

  it("refuses to start an attempt with less than MIN_ATTEMPT_MS left", () => {
    expect(MIN_ATTEMPT_MS).toBe(5_000);
    for (const now of [5_001, 9_500, 10_000, 12_000]) {
      const err = (() => {
        try {
          attemptTimeoutMs(10_000, now);
        } catch (e) {
          return e;
        }
      })();
      expect(isTimeoutError(err)).toBe(true);
    }
  });
});

describe("generateJson", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.useFakeTimers();
    sdk.generateContent.mockResolvedValue({ text: '{"ok":true}' });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  // The budgets are module state shared by these tests, so each one starts a
  // day after the previous to begin with fresh windows.
  let day = 0;
  const startFreshDay = () => vi.setSystemTime(Date.UTC(2030, 0, 1) + ++day * 2 * 86_400_000);

  it("passes the request timeout to the SDK", async () => {
    startFreshDay();
    await expect(generateJson(OPTIONS)).resolves.toEqual({ ok: true });
    const [{ config }] = sdk.generateContent.mock.calls[0];
    expect(config.httpOptions).toEqual({ timeout: GEMINI_TIMEOUT_MS });
  });

  it("gives a late attempt only the time left before the deadline", async () => {
    startFreshDay();
    await generateJson({ ...OPTIONS, deadline: Date.now() + 6_000 });
    const [{ config }] = sdk.generateContent.mock.calls[0];
    expect(config.httpOptions).toEqual({ timeout: 6_000 });
  });

  it("times out without calling the model or spending budget once the deadline has passed", async () => {
    startFreshDay();
    const err = await generateJson({ ...OPTIONS, deadline: Date.now() - 1 }).catch((e) => e);
    expect(isTimeoutError(err)).toBe(true);
    expect(sdk.generateContent).not.toHaveBeenCalled();
    for (let i = 0; i < GEMINI_CALLS_PER_MINUTE; i++) await generateJson(OPTIONS);
    expect(sdk.generateContent).toHaveBeenCalledTimes(GEMINI_CALLS_PER_MINUTE);
  });

  it("retries once after a pause on a transient error", async () => {
    startFreshDay();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    sdk.generateContent.mockRejectedValueOnce(HIGH_DEMAND);
    const call = generateJson(OPTIONS);
    await vi.advanceTimersByTimeAsync(TRANSIENT_RETRY_DELAY_MS - 1);
    expect(sdk.generateContent).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(call).resolves.toEqual({ ok: true });
    expect(sdk.generateContent).toHaveBeenCalledTimes(2);
  });

  it("gives up after a second transient error", async () => {
    startFreshDay();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    sdk.generateContent.mockRejectedValue(HIGH_DEMAND);
    const call = generateJson(OPTIONS).catch((e) => e);
    await vi.advanceTimersByTimeAsync(TRANSIENT_RETRY_DELAY_MS);
    expect(await call).toBe(HIGH_DEMAND);
    expect(sdk.generateContent).toHaveBeenCalledTimes(2);
  });

  it("retries once on malformed or off-schema output", async () => {
    startFreshDay();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    sdk.generateContent.mockResolvedValueOnce({ text: "not json" }).mockResolvedValueOnce({ text: '{"ok":"yes"}' });
    await expect(generateJson(OPTIONS)).rejects.toBeInstanceOf(z.ZodError);
    expect(sdk.generateContent).toHaveBeenCalledTimes(2);
  });

  it("shares one retry between a transient error and bad output (at most 2 calls)", async () => {
    startFreshDay();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(MAX_RETRIES).toBe(1);
    sdk.generateContent.mockRejectedValueOnce(HIGH_DEMAND).mockResolvedValueOnce({ text: "not json" });
    const call = generateJson(OPTIONS).catch((e) => e);
    await vi.runAllTimersAsync();
    expect(await call).toBeInstanceOf(SyntaxError);
    expect(sdk.generateContent).toHaveBeenCalledTimes(2);
  });

  it("shares one retry between bad output and a transient error (at most 2 calls)", async () => {
    startFreshDay();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    sdk.generateContent.mockResolvedValueOnce({ text: "not json" }).mockRejectedValueOnce(HIGH_DEMAND);
    const call = generateJson(OPTIONS).catch((e) => e);
    await vi.runAllTimersAsync();
    expect(await call).toBe(HIGH_DEMAND);
    expect(sdk.generateContent).toHaveBeenCalledTimes(2);
  });

  it("does not retry bad output when less than MIN_ATTEMPT_MS is left", async () => {
    startFreshDay();
    const deadline = Date.now() + 10_000;
    sdk.generateContent.mockImplementation(async () => {
      vi.setSystemTime(deadline - MIN_ATTEMPT_MS + 1);
      return { text: "not json" };
    });
    const err = await generateJson({ ...OPTIONS, deadline }).catch((e) => e);
    expect(err).toBeInstanceOf(SyntaxError);
    expect(sdk.generateContent).toHaveBeenCalledTimes(1);
  });

  it("never retries a quota error", async () => {
    startFreshDay();
    sdk.generateContent.mockRejectedValue(QUOTA);
    expect(await generateJson(OPTIONS).catch((e) => e)).toBe(QUOTA);
    expect(sdk.generateContent).toHaveBeenCalledTimes(1);
  });

  it("does not retry a transient error when less than MIN_ATTEMPT_MS is left after the pause", async () => {
    startFreshDay();
    sdk.generateContent.mockRejectedValue(HIGH_DEMAND);
    const deadline = Date.now() + MIN_ATTEMPT_MS + TRANSIENT_RETRY_DELAY_MS - 1;
    const err = await generateJson({ ...OPTIONS, deadline }).catch((e) => e);
    expect(err).toBe(HIGH_DEMAND);
    expect(sdk.generateContent).toHaveBeenCalledTimes(1);
  });

  it("propagates a timeout abort from the SDK", async () => {
    startFreshDay();
    sdk.generateContent.mockRejectedValue(new DOMException("aborted", "AbortError"));
    const err = await generateJson(OPTIONS).catch((e) => e);
    expect(isTimeoutError(err)).toBe(true);
    expect(isQuotaError(err)).toBe(false);
  });

  it("caps calls per minute without reaching the model", async () => {
    startFreshDay();
    for (let i = 0; i < GEMINI_CALLS_PER_MINUTE; i++) await generateJson(OPTIONS);

    const err = await generateJson(OPTIONS).catch((e) => e);
    expect(err).toBeInstanceOf(GeminiBudgetExceededError);
    expect(isQuotaError(err)).toBe(true);
    expect(quotaRetryAfterMs(err)).toBeGreaterThan(0);
    expect(quotaRetryAfterMs(err)).toBeLessThanOrEqual(60_000);
    expect(sdk.generateContent).toHaveBeenCalledTimes(GEMINI_CALLS_PER_MINUTE);

    vi.advanceTimersByTime(60_000);
    await expect(generateJson(OPTIONS)).resolves.toEqual({ ok: true });
  });

  it("rejects a burst straddling a minute boundary", async () => {
    startFreshDay();
    vi.advanceTimersByTime(59_900);
    for (let i = 0; i < GEMINI_CALLS_PER_MINUTE; i++) await generateJson(OPTIONS);
    vi.advanceTimersByTime(200);
    for (let i = 0; i < GEMINI_CALLS_PER_MINUTE; i++) {
      await expect(generateJson(OPTIONS)).rejects.toBeInstanceOf(GeminiBudgetExceededError);
    }
    expect(sdk.generateContent).toHaveBeenCalledTimes(GEMINI_CALLS_PER_MINUTE);
  });

  it("takes the budget from the shared store when one is configured", async () => {
    startFreshDay();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://store.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    const store = vi.fn(async () => Response.json({ result: 30 }));
    vi.stubGlobal("fetch", store);
    try {
      const err = await generateJson(OPTIONS).catch((e) => e);
      expect(err).toBeInstanceOf(GeminiBudgetExceededError);
      expect(quotaRetryAfterMs(err)).toBe(30_000);
      expect(store).toHaveBeenCalledTimes(1);
      expect(sdk.generateContent).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("takes the time spent waiting for the shared store out of the attempt", async () => {
    startFreshDay();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://store.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        vi.advanceTimersByTime(900);
        return Response.json({ result: 0 });
      })
    );
    try {
      await generateJson({ ...OPTIONS, deadline: Date.now() + 6_000 });
      const [{ config }] = sdk.generateContent.mock.calls[0];
      expect(config.httpOptions).toEqual({ timeout: 5_100 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("caps calls per day across minutes", async () => {
    startFreshDay();
    for (let i = 0; i < GEMINI_CALLS_PER_DAY; i++) {
      if (i > 0 && i % GEMINI_CALLS_PER_MINUTE === 0) vi.advanceTimersByTime(60_000);
      await generateJson(OPTIONS);
    }
    vi.advanceTimersByTime(60_000);

    const err = await generateJson(OPTIONS).catch((e) => e);
    expect(err).toBeInstanceOf(GeminiBudgetExceededError);
    expect(quotaRetryAfterMs(err)).toBeGreaterThan(60_000);
    expect(sdk.generateContent).toHaveBeenCalledTimes(GEMINI_CALLS_PER_DAY);
  });
});
