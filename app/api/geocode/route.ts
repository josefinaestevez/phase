/**
 * Proxy for Nominatim (OpenStreetMap) place search.
 * Runs server-side to set an identifying User-Agent, cache results and
 * keep upstream traffic within the Nominatim usage policy (max 1 req/s).
 */
import { NextRequest, NextResponse } from "next/server";

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export interface GeocodeResult {
  placeId: number;
  displayName: string;
  lat: number;
  lon: number;
}

const MIN_QUERY_LENGTH = 3;

const ONE_DAY_SECONDS = 86_400;
const MIN_UPSTREAM_INTERVAL_MS = 1_000;

// Best-effort: per server instance, not shared across serverless instances.
let lastUpstreamRequestAt = 0;

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();

  if (!q || q.length < MIN_QUERY_LENGTH) {
    return NextResponse.json<GeocodeResult[]>([]);
  }

  const now = Date.now();
  if (now - lastUpstreamRequestAt < MIN_UPSTREAM_INTERVAL_MS) {
    return NextResponse.json(
      { error: "Too many searches. Please try again in a moment." },
      { status: 429, headers: { "Retry-After": "1" } }
    );
  }
  lastUpstreamRequestAt = now;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "5");

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Phase/0.1 (+https://github.com/josefinaestevez/phase)",
        "Accept-Language": "en",
      },
      next: { revalidate: ONE_DAY_SECONDS },
    });

    if (!res.ok) {
      return NextResponse.json({ error: "Place search is unavailable." }, { status: 502 });
    }

    const data: NominatimResult[] = await res.json();
    const results: GeocodeResult[] = data.map((item) => ({
      placeId: item.place_id,
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon),
    }));

    return NextResponse.json(results, {
      headers: { "Cache-Control": `public, s-maxage=${ONE_DAY_SECONDS}` },
    });
  } catch {
    return NextResponse.json({ error: "Place search is unavailable." }, { status: 502 });
  }
}
