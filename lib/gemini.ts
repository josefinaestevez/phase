import { GoogleGenAI } from "@google/genai";
import { SlidingWindowLimiter } from "@/lib/rate-limit";

const MODEL = "gemini-3.5-flash-lite";

/** Per-attempt cap; the SDK aborts a single call after this. */
export const GEMINI_TIMEOUT_MS = 15_000;

/**
 * Overall budget for one generation, covering every attempt and retry, so the
 * route answers before the client gives up (22 s in SummaryCard).
 */
export const GEMINI_DEADLINE_MS = 18_000;

/** Pause before the single retry after a transient upstream error. */
export const TRANSIENT_RETRY_DELAY_MS = 800;

/**
 * An attempt (including a retry) is only started if at least this much of the
 * deadline is left (after the transient pause), so it is not sent when it
 * cannot realistically finish but would still spend call budget.
 */
export const MIN_ATTEMPT_MS = 5_000;

/**
 * Instance-wide caps on model calls, kept below the Gemini free tier
 * (~10 requests/min) on top of the per-client limits in each route. They are
 * sliding windows, so no 60 s (or 24 h) span ever holds more calls than the
 * cap. State is in memory, so each server instance enforces its own budget.
 */
export const GEMINI_CALLS_PER_MINUTE = 8;
export const GEMINI_CALLS_PER_DAY = 200;

/** Fallback Retry-After when the upstream quota error carries no hint. */
const QUOTA_RETRY_AFTER_MS = 60_000;

const minuteBudget = new SlidingWindowLimiter(GEMINI_CALLS_PER_MINUTE, 60_000);
const dayBudget = new SlidingWindowLimiter(GEMINI_CALLS_PER_DAY, 86_400_000);

let client: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

/** Thrown without calling the model when this instance's call budget is spent. */
export class GeminiBudgetExceededError extends Error {
  constructor(readonly retryAfterMs: number) {
    super("Gemini call budget exhausted for this instance");
    this.name = "GeminiBudgetExceededError";
  }
}

/**
 * True when Gemini (or our own instance budget) refused the call for quota
 * reasons: HTTP 429 / RESOURCE_EXHAUSTED, or 402 when billing is required.
 * These are not worth retrying until the Retry-After has passed.
 */
export function isQuotaError(err: unknown): boolean {
  if (err instanceof GeminiBudgetExceededError) return true;
  if (typeof err !== "object" || err === null) return false;
  const status = (err as { status?: unknown }).status;
  if (status === 429 || status === 402) return true;
  const message = (err as { message?: unknown }).message;
  return typeof message === "string" && message.includes("RESOURCE_EXHAUSTED");
}

/** How long to wait before asking again after a quota error. */
export function quotaRetryAfterMs(err: unknown): number {
  return err instanceof GeminiBudgetExceededError ? err.retryAfterMs : QUOTA_RETRY_AFTER_MS;
}

/**
 * True for upstream hiccups worth one quick retry: HTTP 503 UNAVAILABLE (e.g.
 * "The model is currently experiencing high demand") or 500 INTERNAL. Quota
 * errors are never transient.
 */
export function isTransientError(err: unknown): boolean {
  if (isQuotaError(err) || typeof err !== "object" || err === null) return false;
  const status = (err as { status?: unknown }).status;
  if (status === 503 || status === 500) return true;
  const message = (err as { message?: unknown }).message;
  return (
    typeof message === "string" &&
    (/"status":\s*"(UNAVAILABLE|INTERNAL)"/.test(message) || /high demand/i.test(message))
  );
}

/** True when the call was aborted by the request timeout. */
export function isTimeoutError(err: unknown): boolean {
  return err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
}

/** Reserves one call from both instance-wide budgets, or throws if either is spent. */
function acquireCall(now = Date.now()): void {
  if (!minuteBudget.tryAcquire(now)) {
    throw new GeminiBudgetExceededError(minuteBudget.retryAfterMs(now));
  }
  if (!dayBudget.tryAcquire(now)) {
    minuteBudget.release();
    throw new GeminiBudgetExceededError(dayBudget.retryAfterMs(now));
  }
}

/**
 * Strips code fences, which models sometimes emit despite JSON mode. Trailing
 * commas are only removed if the text does not parse as-is, because the
 * cleanup regex cannot tell commas inside string values from structural ones.
 */
export function parseModelJson(raw: string): unknown {
  const unfenced = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(unfenced);
  } catch {
    return JSON.parse(unfenced.replace(/,(\s*[}\]])/g, "$1"));
  }
}

/** Starts the overall deadline for one generation (an absolute epoch-ms time). */
export function geminiDeadline(now = Date.now()): number {
  return now + GEMINI_DEADLINE_MS;
}

function deadlineExceeded(): DOMException {
  return new DOMException("Gemini deadline exceeded", "TimeoutError");
}

/**
 * Time the next attempt may take: the per-attempt cap, shortened to what is
 * left before `deadline`. Throws a TimeoutError when too little is left.
 */
export function attemptTimeoutMs(deadline: number, now = Date.now()): number {
  const remaining = deadline - now;
  if (remaining < MIN_ATTEMPT_MS) throw deadlineExceeded();
  return Math.min(GEMINI_TIMEOUT_MS, remaining);
}

/**
 * Calls the model and returns parsed JSON. `deadline` (epoch ms, default
 * GEMINI_DEADLINE_MS from now) bounds the whole call; pass the same value to
 * every attempt of one generation so retries share a single overall budget.
 * A transient upstream error is retried once after TRANSIENT_RETRY_DELAY_MS,
 * if the deadline leaves room; quota errors are never retried.
 */
export async function generateJson(options: {
  prompt: string;
  systemInstruction: string;
  temperature: number;
  deadline?: number;
}): Promise<unknown> {
  const deadline = options.deadline ?? geminiDeadline();
  try {
    return await callModel(options, deadline);
  } catch (err) {
    const roomForRetry = deadline - Date.now() >= TRANSIENT_RETRY_DELAY_MS + MIN_ATTEMPT_MS;
    if (!isTransientError(err) || !roomForRetry) throw err;
    console.warn("Gemini temporarily unavailable, retrying once:", err);
    await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS));
    return callModel(options, deadline);
  }
}

async function callModel(
  options: { prompt: string; systemInstruction: string; temperature: number },
  deadline: number
): Promise<unknown> {
  const genai = getClient();
  const timeout = attemptTimeoutMs(deadline);
  acquireCall();
  const result = await genai.models.generateContent({
    model: MODEL,
    contents: options.prompt,
    config: {
      systemInstruction: options.systemInstruction,
      responseMimeType: "application/json",
      temperature: options.temperature,
      httpOptions: { timeout },
    },
  });
  return parseModelJson(result.text ?? "");
}
