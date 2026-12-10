import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { summaryForSelf, summaryLanguage } from "@/lib/language";
import { chartView, parseChartSettings } from "@/lib/natal/view";
import { TtlCache } from "@/lib/rate-limit";
import { createIpLimit } from "@/lib/shared-limit";
import type { SummaryResponse } from "@/lib/schemas";
import { computeSolarReturn, currentSolarReturnYear } from "@/lib/solar-return";
import { compareWithBirthChart } from "@/lib/solar-return-comparison";
import { returnOverlay, type ReturnOverlay } from "@/lib/solar-return-overlay";
import { readSolarReturnExtras } from "@/lib/solar-return-request";
import {
  SOLAR_RETURN_SUMMARY_CACHE_TTL_MS,
  generateSolarReturnSummary,
  solarReturnSummaryCacheKey,
} from "@/lib/solar-return-summary";
import { summaryErrorResponse, summaryUnavailable } from "@/lib/summary-http";
import { buildBirthDate } from "@/lib/transits/ephemeris-provider";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";

const MAX_CACHED_SUMMARIES = 500;

// Same per-client limits as the other summary routes; the app-wide Gemini caps in lib/gemini.ts
// are shared by all of them, so this adds no extra budget.
const ipLimit = createIpLimit("solar-return-summary", { windowMs: 60_000, limit: 10 });
const cache = new TtlCache<SummaryResponse>(MAX_CACHED_SUMMARIES, SOLAR_RETURN_SUMMARY_CACHE_TTL_MS);
const inFlight = new Map<string, Promise<SummaryResponse>>();

/**
 * POST /api/solar-return/summary: plain-language summary of a solar return, for the same body as
 * /api/solar-return plus the chart settings. Only requested when the reader asks for it.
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
  const settings = parseChartSettings(body);
  if (!settings) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const now = new Date();
  const extras = readSolarReturnExtras(body, validation.data, now, language);
  if ("error" in extras) {
    return NextResponse.json({ error: extras.error, field: extras.field }, { status: 400 });
  }

  // Casting the return is cheap (milliseconds), and the cache key depends on the house system actually used.
  let year: number;
  let view: ReturnType<typeof chartView>;
  let overlay: ReturnOverlay;
  try {
    year = extras.year ?? currentSolarReturnYear(buildBirthDate(validation.data), now);
    const solarReturn = computeSolarReturn(validation.data, year, extras.place);
    view = chartView(solarReturn.chart, settings);
    // Read against the birth chart, as the page shows it; the birth details fix it, so the key needn't change.
    overlay = returnOverlay(view, compareWithBirthChart(validation.data, solarReturn.chart), settings);
  } catch (err) {
    console.error("[/api/solar-return/summary] Calculation failed:", err);
    return NextResponse.json({ error: "Failed to calculate your solar return. Please try again." }, { status: 500 });
  }
  const key = solarReturnSummaryCacheKey(validation.data, year, extras.place, view, language, forSelf);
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
    pending ??= generateSolarReturnSummary(view, year, undefined, language, forSelf, overlay)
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
    return summaryErrorResponse(err, "Solar return summary");
  }
}
