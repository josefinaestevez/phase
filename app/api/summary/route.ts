import { NextResponse } from "next/server";
import { isGeminiConfigured, isQuotaError, isTimeoutError, quotaRetryAfterMs } from "@/lib/gemini";
import { toBirthData } from "@/lib/geo/timezone";
import { TtlCache, WindowRateLimiter, rateLimit } from "@/lib/rate-limit";
import type { SummaryResponse } from "@/lib/schemas";
import { generateSummary, summaryCacheKey, summaryCacheTtlMs } from "@/lib/summary";
import { fetchTransits } from "@/lib/transits";
import { validateTransitRequest } from "@/lib/validation";

const MAX_CACHED_SUMMARIES = 500;

const limiter = new WindowRateLimiter(10, 60_000);
const unidentifiedLimiter = new WindowRateLimiter(5, 60_000);
// Entries expire after at most 3 h, and at the end of the UTC day they were generated for.
const cache = new TtlCache<SummaryResponse>(MAX_CACHED_SUMMARIES, 86_400_000);
const inFlight = new Map<string, Promise<SummaryResponse>>();

const unavailable = () => NextResponse.json({ error: "Summary unavailable" }, { status: 503 });

/** The model's quota is spent; the client hides the card and may ask again later. */
function resting(retryAfterMs: number): NextResponse {
  return NextResponse.json(
    { error: "Summaries are resting for now. Please try again later." },
    { status: 503, headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) } }
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isGeminiConfigured()) return unavailable();

  const validation = validateTransitRequest(await request.json().catch(() => undefined));
  if (!validation.ok) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // The transits are computed first so the cache key names the exact set the
  // summary describes. Sample data is never summarized.
  const now = new Date();
  const result = await fetchTransits(toBirthData(validation.data), now);
  if (result.provider !== "ephemeris" || result.transits.length === 0) return unavailable();
  const { transits } = result;

  // Repeats (including React StrictMode's double effect) are served from the
  // cache or joined to the pending call, so they cost no model quota.
  const key = summaryCacheKey(validation.data, transits, now);
  const cached = cache.get(key);
  if (cached) return NextResponse.json(cached);

  let pending = inFlight.get(key);
  if (!pending) {
    const limited = rateLimit(request, limiter, unidentifiedLimiter);
    if (limited) return limited;

    pending = generateSummary(transits)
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
    if (isQuotaError(err)) {
      console.warn("Summary skipped, Gemini quota reached");
      return resting(quotaRetryAfterMs(err));
    }
    if (isTimeoutError(err)) {
      console.warn("Summary generation timed out");
      return NextResponse.json({ error: "Summary timed out" }, { status: 504 });
    }
    console.error("Summary generation failed:", err);
    return NextResponse.json({ error: "Could not generate a summary" }, { status: 500 });
  }
}
