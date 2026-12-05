import { NextResponse } from "next/server";
import { SHOW_DAY_SUMMARY } from "@/lib/features";
import { isGeminiConfigured } from "@/lib/gemini";
import { summaryLanguage } from "@/lib/language";
import { TtlCache, WindowRateLimiter, rateLimit } from "@/lib/rate-limit";
import type { SummaryResponse } from "@/lib/schemas";
import { generateSummary, summaryCacheKey, summaryCacheTtlMs } from "@/lib/summary";
import { summaryErrorResponse, summaryUnavailable as unavailable } from "@/lib/summary-http";
import { fetchTransits } from "@/lib/transits";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";

const MAX_CACHED_SUMMARIES = 500;

const limiter = new WindowRateLimiter(10, 60_000);
const unidentifiedLimiter = new WindowRateLimiter(5, 60_000);
// Entries expire after at most 3 h, and at the end of the UTC day they were generated for.
const cache = new TtlCache<SummaryResponse>(MAX_CACHED_SUMMARIES, 86_400_000);
const inFlight = new Map<string, Promise<SummaryResponse>>();

export async function POST(request: Request): Promise<NextResponse> {
  // Hidden features answer like missing routes, so nobody spends the Gemini quota on them.
  if (!SHOW_DAY_SUMMARY) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGeminiConfigured()) return unavailable();

  const body: unknown = await request.json().catch(() => undefined);
  const now = new Date();
  const validation = validateTransitRequest(body, now);
  const language = summaryLanguage(body);
  if (!validation.ok && validation.birthDateError) {
    return NextResponse.json(validationErrorBody(validation), { status: 400 });
  }
  if (!validation.ok || !language) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // The transits are computed first so the cache key names the exact set the
  // summary describes. Sample data is never summarized.
  const result = await fetchTransits(validation.data, now);
  if (result.provider !== "ephemeris" || result.transits.length === 0) return unavailable();
  const { transits } = result;

  // Repeats (including React StrictMode's double effect) are served from the
  // cache or joined to the pending call, so they cost no model quota.
  const key = summaryCacheKey(validation.data, transits, now, language);
  const cached = cache.get(key);
  if (cached) return NextResponse.json(cached);

  let pending = inFlight.get(key);
  if (!pending) {
    const limited = rateLimit(request, limiter, unidentifiedLimiter);
    if (limited) return limited;

    pending = generateSummary(transits, undefined, language)
      .then((summary) => {
        cache.set(key, summary, now.getTime(), summaryCacheTtlMs(now));
        return summary;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }

  try {
    return NextResponse.json(await pending);
  } catch (err) {
    return summaryErrorResponse(err);
  }
}
