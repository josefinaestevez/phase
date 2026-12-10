import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { summaryForSelf, summaryLanguage } from "@/lib/language";
import { computeNatalChart } from "@/lib/natal/chart";
import { chartView, parseChartSettings } from "@/lib/natal/view";
import { NATAL_SUMMARY_CACHE_TTL_MS, generateNatalSummary, natalSummaryCacheKey } from "@/lib/natal/summary";
import { TtlCache } from "@/lib/rate-limit";
import { createIpLimit } from "@/lib/shared-limit";
import type { SummaryResponse } from "@/lib/schemas";
import { summaryErrorResponse, summaryUnavailable } from "@/lib/summary-http";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";

const MAX_CACHED_SUMMARIES = 500;

// Same per-client limits as /api/summary. The app-wide Gemini caps in
// lib/gemini.ts are shared by both routes, so this adds no extra budget.
const ipLimit = createIpLimit("chart-summary", { windowMs: 60_000, limit: 10 });
const cache = new TtlCache<SummaryResponse>(MAX_CACHED_SUMMARIES, NATAL_SUMMARY_CACHE_TTL_MS);
const inFlight = new Map<string, Promise<SummaryResponse>>();

/**
 * POST /api/chart/summary — plain-language summary of the natal chart. Only
 * requested when the reader asks for it, never on page load.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isGeminiConfigured()) return summaryUnavailable();

  const body: unknown = await request.json().catch(() => undefined);
  const validation = validateTransitRequest(body);
  const language = summaryLanguage(body);
  const forSelf = summaryForSelf(body);
  if (!validation.ok) {
    return NextResponse.json(validationErrorBody(validation), { status: 400 });
  }
  if (!language || forSelf === null) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // The reader's chart settings: defaults when missing, 400 when not allowed.
  const settings = parseChartSettings(body);
  if (!settings) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Computing the chart is cheap (milliseconds) and the cache key depends on
  // the house system actually used.
  let view: ReturnType<typeof chartView>;
  try {
    view = chartView(computeNatalChart(validation.data), settings);
  } catch (err) {
    console.error("[/api/chart/summary] Chart calculation failed:", err);
    return NextResponse.json({ error: "Failed to calculate your chart. Please try again." }, { status: 500 });
  }
  const key = natalSummaryCacheKey(validation.data, view, language, forSelf);
  const cached = cache.get(key);
  if (cached) return NextResponse.json(cached);

  let pending = inFlight.get(key);
  if (!pending) {
    const limited = await ipLimit(request);
    // The limit check waits for the shared store, so an identical request may have finished or started
    // meanwhile: serve or join it rather than refuse it or call the model again.
    const finished = cache.get(key);
    if (finished) return NextResponse.json(finished);
    pending = inFlight.get(key);
    if (!pending && limited) return limited;
    pending ??= generateNatalSummary(view, undefined, language, forSelf)
      .then((summary) => {
        cache.set(key, summary);
        return summary;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }

  try {
    return NextResponse.json(await pending);
  } catch (err) {
    return summaryErrorResponse(err, "Chart summary");
  }
}
