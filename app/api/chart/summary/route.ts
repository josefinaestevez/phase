import { NextResponse } from "next/server";
import { SHOW_CHART_SUMMARY } from "@/lib/features";
import { isGeminiConfigured } from "@/lib/gemini";
import { summaryLanguage } from "@/lib/language";
import { computeNatalChart } from "@/lib/natal/chart";
import { chartView, parseChartSettings } from "@/lib/natal/view";
import {
  NATAL_SUMMARY_CACHE_TTL_MS,
  generateNatalSummary,
  natalSummaryCacheKey,
} from "@/lib/natal/summary";
import { TtlCache, WindowRateLimiter, rateLimit } from "@/lib/rate-limit";
import type { SummaryResponse } from "@/lib/schemas";
import { summaryErrorResponse, summaryUnavailable } from "@/lib/summary-http";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";

const MAX_CACHED_SUMMARIES = 500;

// Same per-client limits as /api/summary. The instance-wide Gemini caps in
// lib/gemini.ts are shared by both routes, so this adds no extra budget.
const limiter = new WindowRateLimiter(10, 60_000);
const unidentifiedLimiter = new WindowRateLimiter(5, 60_000);
const cache = new TtlCache<SummaryResponse>(MAX_CACHED_SUMMARIES, NATAL_SUMMARY_CACHE_TTL_MS);
const inFlight = new Map<string, Promise<SummaryResponse>>();

/**
 * POST /api/chart/summary — plain-language summary of the natal chart. Only
 * requested when the reader asks for it, never on page load.
 */
export async function POST(request: Request): Promise<NextResponse> {
  // Hidden features answer like missing routes, so nobody spends the Gemini quota on them.
  if (!SHOW_CHART_SUMMARY) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGeminiConfigured()) return summaryUnavailable();

  const body: unknown = await request.json().catch(() => undefined);
  const validation = validateTransitRequest(body);
  const language = summaryLanguage(body);
  if (!validation.ok && validation.birthDateError) {
    return NextResponse.json(validationErrorBody(validation), { status: 400 });
  }
  if (!validation.ok || !language) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // The reader's chart settings: defaults when missing, 400 when not allowed.
  const settings = parseChartSettings(body);
  if (!settings) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Computing the chart is cheap (milliseconds) and the cache key depends on
  // the house system actually used.
  const view = chartView(computeNatalChart(validation.data), settings);
  const key = natalSummaryCacheKey(validation.data, view, language);
  const cached = cache.get(key);
  if (cached) return NextResponse.json(cached);

  let pending = inFlight.get(key);
  if (!pending) {
    const limited = rateLimit(request, limiter, unidentifiedLimiter);
    if (limited) return limited;

    pending = generateNatalSummary(view, undefined, language)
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
