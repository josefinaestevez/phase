/**
 * Responses shared by the Gemini summary routes (/api/summary and
 * /api/chart/summary), so both fail the same way and the client can hide the
 * card on any non-2xx answer.
 */
import { NextResponse } from "next/server";
import { SHOW_CHART_SUMMARY, SHOW_DAY_SUMMARY } from "@/lib/features";
import { isQuotaError, isTimeoutError, quotaRetryAfterMs } from "@/lib/gemini";

export const summaryUnavailable = () =>
  NextResponse.json({ error: "Summary unavailable" }, { status: 503 });

/**
 * A 404 while the summary's feature flag is off, so a hidden summary looks like a missing route
 * and nobody spends the Gemini quota on it. Every summary route calls this first.
 */
export function hiddenSummaryResponse(summary: "day" | "chart"): NextResponse | null {
  const shown = summary === "day" ? SHOW_DAY_SUMMARY : SHOW_CHART_SUMMARY;
  return shown ? null : NextResponse.json({ error: "Not found" }, { status: 404 });
}

/** The model's quota is spent; the client hides the card and may ask again later. */
function resting(retryAfterMs: number): NextResponse {
  return NextResponse.json(
    { error: "Summaries are resting for now. Please try again later." },
    { status: 503, headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) } }
  );
}

/** Maps a failed generation to quota (503 + Retry-After), timeout (504) or a generic 500. */
export function summaryErrorResponse(err: unknown, label = "Summary"): NextResponse {
  if (isQuotaError(err)) {
    console.warn(`${label} skipped, Gemini quota reached`);
    return resting(quotaRetryAfterMs(err));
  }
  if (isTimeoutError(err)) {
    console.warn(`${label} generation timed out`);
    return NextResponse.json({ error: "Summary timed out" }, { status: 504 });
  }
  console.error(`${label} generation failed:`, err);
  return NextResponse.json({ error: "Could not generate a summary" }, { status: 500 });
}
