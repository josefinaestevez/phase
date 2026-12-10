import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { summaryForSelf, summaryLanguage } from "@/lib/language";
import { TtlCache } from "@/lib/rate-limit";
import { createIpLimit } from "@/lib/shared-limit";
import type { SummaryResponse } from "@/lib/schemas";
import { generateSummary, summaryCacheKey, summaryCacheTtlMs } from "@/lib/summary";
import { summaryErrorResponse, summaryUnavailable as unavailable } from "@/lib/summary-http";
import { fetchTransits } from "@/lib/transits";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";
import type { Transit } from "@/types";

const MAX_CACHED_SUMMARIES = 500;

const ipLimit = createIpLimit("summary", { windowMs: 60_000, limit: 10 });
// Entries expire after at most 3 h, and at the end of the UTC day they were generated for.
const cache = new TtlCache<SummaryResponse>(MAX_CACHED_SUMMARIES, 86_400_000);
const inFlight = new Map<string, Promise<SummaryResponse>>();

export async function POST(request: Request): Promise<NextResponse> {
  if (!isGeminiConfigured()) return unavailable();

  const body: unknown = await request.json().catch(() => undefined);
  const now = new Date();
  const validation = validateTransitRequest(body, now);
  const language = summaryLanguage(body);
  const forSelf = summaryForSelf(body);
  if (!validation.ok) {
    return NextResponse.json(validationErrorBody(validation), { status: 400 });
  }
  if (!language || forSelf === null) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // The transits are computed first so the cache key names the exact set the
  // summary describes.
  let transits: Transit[];
  try {
    ({ transits } = await fetchTransits(validation.data, now));
  } catch (err) {
    console.error("[/api/summary] Calculation failed:", err);
    return NextResponse.json({ error: "Failed to calculate transits. Please try again." }, { status: 500 });
  }
  if (transits.length === 0) return unavailable();

  // Repeats (including React StrictMode's double effect) are served from the
  // cache or joined to the pending call, so they cost no model quota.
  const key = summaryCacheKey(validation.data, transits, now, language, forSelf);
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
    pending ??= generateSummary(transits, undefined, language, forSelf)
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
