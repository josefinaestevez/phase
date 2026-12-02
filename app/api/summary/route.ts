import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/gemini";
import { toBirthData } from "@/lib/geo/timezone";
import { WindowRateLimiter, rateLimit } from "@/lib/rate-limit";
import { generateSummary } from "@/lib/summary";
import { fetchTransits } from "@/lib/transits";
import { validateTransitRequest } from "@/lib/validation";

const limiter = new WindowRateLimiter(10, 60_000);
const unidentifiedLimiter = new WindowRateLimiter(5, 60_000);

const unavailable = () => NextResponse.json({ error: "Summary unavailable" }, { status: 503 });

export async function POST(request: Request): Promise<NextResponse> {
  if (!isGeminiConfigured()) return unavailable();

  const limited = rateLimit(request, limiter, unidentifiedLimiter);
  if (limited) return limited;

  const validation = validateTransitRequest(await request.json().catch(() => undefined));
  if (!validation.ok) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    const result = await fetchTransits(toBirthData(validation.data));
    if (result.provider !== "ephemeris" || result.transits.length === 0) return unavailable();

    return NextResponse.json(await generateSummary(result.transits));
  } catch (err) {
    console.error("Summary generation failed:", err);
    return NextResponse.json({ error: "Could not generate a summary" }, { status: 500 });
  }
}
