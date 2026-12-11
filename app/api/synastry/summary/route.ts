import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { summaryForSelf, summaryLanguage } from "@/lib/language";
import { parseChartSettings } from "@/lib/natal/view";
import { TtlCache } from "@/lib/rate-limit";
import { createIpLimit } from "@/lib/shared-limit";
import type { SummaryResponse } from "@/lib/schemas";
import { computeSynastry } from "@/lib/synastry";
import { synastryOverlay, type SynastryOverlay } from "@/lib/synastry-overlay";
import { synastryErrorBody, validateSynastryRequest } from "@/lib/synastry-request";
import { SYNASTRY_SUMMARY_CACHE_TTL_MS, generateSynastrySummary, synastryCacheKey } from "@/lib/synastry-summary";
import { summaryErrorResponse, summaryUnavailable } from "@/lib/summary-http";

const MAX_CACHED_SUMMARIES = 500;

// Same per-client limits as the other summary routes; the app-wide Gemini caps in lib/gemini.ts
// are shared by all of them, so this adds no extra budget.
const ipLimit = createIpLimit("synastry-summary", { windowMs: 60_000, limit: 10 });
const cache = new TtlCache<SummaryResponse>(MAX_CACHED_SUMMARIES, SYNASTRY_SUMMARY_CACHE_TTL_MS);
const inFlight = new Map<string, Promise<SummaryResponse>>();

/**
 * POST /api/synastry/summary: plain-language summary of two charts compared, for the same body as
 * /api/synastry plus the chart settings. Only requested when the reader asks for it. `forSelf` says
 * whether the first person is the reader.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isGeminiConfigured()) return summaryUnavailable();

  const body: unknown = await request.json().catch(() => undefined);
  const validation = validateSynastryRequest(body);
  const language = summaryLanguage(body);
  const forSelf = summaryForSelf(body);
  if (!validation.ok) {
    return NextResponse.json(synastryErrorBody(validation), { status: 400 });
  }
  const settings = parseChartSettings(body);
  if (!language || forSelf === null || !settings) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Casting both charts is cheap (milliseconds), and the cache key depends on the house systems actually used.
  let overlay: SynastryOverlay;
  try {
    overlay = synastryOverlay(computeSynastry(validation.a, validation.b), settings);
  } catch (err) {
    console.error("[/api/synastry/summary] Calculation failed:", err);
    return NextResponse.json({ error: "Failed to compare these charts. Please try again." }, { status: 500 });
  }
  const key = synastryCacheKey(validation.a, validation.b, overlay, language, forSelf);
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
    pending ??= generateSynastrySummary(overlay, undefined, language, forSelf)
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
    return summaryErrorResponse(err, "Synastry summary");
  }
}
