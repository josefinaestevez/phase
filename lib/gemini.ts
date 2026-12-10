import { GoogleGenAI } from "@google/genai";
import { z } from "@/lib/zod";
import { createSharedCap } from "@/lib/shared-limit";

const MODEL = "gemini-3.5-flash-lite";

/** Per-attempt cap; the SDK aborts a single call after this. */
export const GEMINI_TIMEOUT_MS = 15_000;

/**
 * Overall budget for one generation, covering every attempt and retry, so the
 * route answers before the client gives up (22 s in SummaryCard).
 */
export const GEMINI_DEADLINE_MS = 18_000;

/**
 * Retries allowed per generation, shared by every retry reason (bad output or
 * a transient error), so one generation makes at most MAX_RETRIES + 1 model
 * calls.
 */
export const MAX_RETRIES = 1;

/** Pause before retrying after a transient upstream error. */
export const TRANSIENT_RETRY_DELAY_MS = 800;

/**
 * An attempt (including a retry) is only started if at least this much of the
 * deadline is left (after the transient pause), so it is not sent when it
 * cannot realistically finish but would still spend call budget.
 */
export const MIN_ATTEMPT_MS = 5_000;

/**
 * App-wide caps on model calls, kept below the Gemini free tier
 * (~10 requests/min) on top of the per-client limits in each route. They are
 * sliding windows, so no 60 s (or 24 h) span ever holds more calls than the
 * cap. Counted in the shared store when it is configured (lib/shared-limit),
 * otherwise per server instance.
 */
export const GEMINI_CALLS_PER_MINUTE = 8;
export const GEMINI_CALLS_PER_DAY = 200;

/** Fallback Retry-After when the upstream quota error carries no hint. */
const QUOTA_RETRY_AFTER_MS = 60_000;

const takeBudget = createSharedCap("gemini", [
  { windowMs: 60_000, limit: GEMINI_CALLS_PER_MINUTE },
  { windowMs: 86_400_000, limit: GEMINI_CALLS_PER_DAY },
]);

let client: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  // @google/genai 3.x defaults the Gemini Developer API to v1; keep v1beta, the version used before the upgrade.
  client ??= new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  return client;
}

/** Thrown without calling the model when the app's call budget is spent. */
export class GeminiBudgetExceededError extends Error {
  constructor(readonly retryAfterMs: number) {
    super("Gemini call budget exhausted");
    this.name = "GeminiBudgetExceededError";
  }
}

/**
 * True when Gemini (or our own call budget) refused the call for quota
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

/** Reserves one call from both app-wide budgets, or throws if either is spent. */
async function acquireCall(): Promise<void> {
  const retryAfterSeconds = await takeBudget();
  if (retryAfterSeconds > 0) throw new GeminiBudgetExceededError(retryAfterSeconds * 1000);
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
 * Calls the model and validates its JSON output against `schema`. `deadline`
 * (epoch ms, default GEMINI_DEADLINE_MS from now) bounds the whole call,
 * retries included. Each generation gets at most one retry (MAX_RETRIES), for
 * whichever comes first: malformed or off-schema output, or a transient
 * upstream error (after TRANSIENT_RETRY_DELAY_MS). So the worst case is two
 * model calls. Quota errors are never retried, and a retry that would not
 * have at least MIN_ATTEMPT_MS left is skipped and the last error is thrown.
 */
export async function generateJson<T>(options: {
  prompt: string;
  systemInstruction: string;
  temperature: number;
  schema: z.ZodType<T>;
  deadline?: number;
}): Promise<T> {
  const deadline = options.deadline ?? geminiDeadline();
  let retriesLeft = MAX_RETRIES;

  for (;;) {
    try {
      return options.schema.parse(await callModel(options, deadline));
    } catch (err) {
      const badOutput = err instanceof SyntaxError || err instanceof z.ZodError;
      const transient = !badOutput && isTransientError(err);
      if (!badOutput && !transient) throw err;
      const pauseMs = transient ? TRANSIENT_RETRY_DELAY_MS : 0;
      if (retriesLeft <= 0 || deadline - Date.now() - pauseMs < MIN_ATTEMPT_MS) throw err;
      retriesLeft--;
      if (transient) {
        console.warn("Gemini temporarily unavailable, retrying:", err);
        await new Promise((resolve) => setTimeout(resolve, pauseMs));
      } else {
        console.warn("Gemini output failed to parse, retrying:", err);
      }
    }
  }
}

async function callModel(
  options: { prompt: string; systemInstruction: string; temperature: number },
  deadline: number
): Promise<unknown> {
  const genai = getClient();
  // Checked before and after the budget, which can wait up to a second for the shared store:
  // a call past its deadline spends no budget, and the wait comes out of the attempt's time.
  attemptTimeoutMs(deadline);
  await acquireCall();
  const timeout = attemptTimeoutMs(deadline);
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
