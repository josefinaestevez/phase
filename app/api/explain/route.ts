import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import {
  explanationCacheKey,
  explanationCacheTtlMs,
  generateExplanation,
  resolveExplanation,
  type ExplainSource,
} from "@/lib/explain-ai";
import { explainRequestSchema, isTransitTarget } from "@/lib/explanations";
import { computeNatalChart } from "@/lib/natal/chart";
import { chartView, parseChartSettings } from "@/lib/natal/view";
import { TtlCache } from "@/lib/rate-limit";
import { createIpLimit } from "@/lib/shared-limit";
import type { ExplanationResponse } from "@/lib/schemas";
import { summaryErrorResponse, summaryUnavailable } from "@/lib/summary-http";
import { fetchTransits } from "@/lib/transits";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";

const MAX_CACHED_EXPLANATIONS = 2000;

// Same per-client limits as the summary routes. The app-wide Gemini caps in lib/gemini.ts are
// shared by all three, so this adds no extra model budget.
const ipLimit = createIpLimit("explain", { windowMs: 60_000, limit: 10 });
// Entries carry their own lifetime (explanationCacheTtlMs); this is only the longest.
const cache = new TtlCache<ExplanationResponse>(MAX_CACHED_EXPLANATIONS, 86_400_000);
const inFlight = new Map<string, Promise<ExplanationResponse>>();

/**
 * POST /api/explain — the personalised paragraph for one "Explain this" section (#23). Requested the
 * first time the reader opens that section, never on page load. The body names the section; its data
 * is recalculated here from the birth details, so the prompt holds only computed facts.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isGeminiConfigured()) return summaryUnavailable();

  const body: unknown = await request.json().catch(() => undefined);
  const now = new Date();
  const validation = validateTransitRequest(body, now);
  if (!validation.ok) {
    return NextResponse.json(validationErrorBody(validation), { status: 400 });
  }
  const parsed = explainRequestSchema.safeParse(body);
  const settings = parseChartSettings(body);
  if (!parsed.success || !settings) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { section: target, language, forSelf } = parsed.data;

  let source: ExplainSource;
  try {
    if (isTransitTarget(target)) {
      const result = await fetchTransits(validation.data, now);
      source = { kind: "transits", result, birthTimeKnown: Boolean(validation.data.birthTime) };
    } else {
      source = { kind: "chart", chart: chartView(computeNatalChart(validation.data), settings) };
    }
  } catch (err) {
    console.error("[/api/explain] Calculation failed:", err);
    return NextResponse.json({ error: "Failed to calculate your chart. Please try again." }, { status: 500 });
  }
  const resolved = resolveExplanation(target, source);
  if (!resolved) return NextResponse.json({ error: "Section not found" }, { status: 404 });

  // Reopening a section, or another reader with the same details, is served from the cache or
  // joined to the pending call, so it costs no model quota.
  const key = explanationCacheKey(validation.data, target, resolved, source, { language, forSelf, now });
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
    pending ??= generateExplanation(resolved, { language, forSelf })
      .then((explanation) => {
        cache.set(key, explanation, now.getTime(), explanationCacheTtlMs(source, now));
        return explanation;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }

  try {
    return NextResponse.json(await pending);
  } catch (err) {
    return summaryErrorResponse(err, "Explanation");
  }
}
