/**
 * Proxy for Nominatim (OpenStreetMap) place search.
 * Runs server-side to set an identifying User-Agent, cache results and
 * keep upstream traffic within the Nominatim usage policy (max 1 req/s).
 * A per-client limit stops one caller from consuming the shared budget.
 */
import { NextRequest, NextResponse } from "next/server";
import { isLanguage, type Language } from "@/lib/language";
import {
  IntervalScheduler,
  TtlCache,
  WindowRateLimiter,
  clientIp,
  normalizeQuery,
  tooManyRequests,
} from "@/lib/rate-limit";

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  addresstype?: string;
}

export interface GeocodeResult {
  placeId: number;
  displayName: string;
  lat: number;
  lon: number;
  /** Nominatim's kind of place (city, province, state…), to tell same-named results apart. */
  kind?: string;
}

const MIN_QUERY_LENGTH = 3;
const ONE_DAY_SECONDS = 86_400;
// A hung upstream would otherwise keep its inFlight entry, and every identical search with it.
const UPSTREAM_TIMEOUT_MS = 8_000;

const cache = new TtlCache<GeocodeResult[]>(500, ONE_DAY_SECONDS * 1000);
const clientLimiter = new WindowRateLimiter(10, 60_000);
const unidentifiedClientLimiter = new WindowRateLimiter(5, 60_000);
const upstream = new IntervalScheduler(1_000, 1_000);
const inFlight = new Map<string, Promise<GeocodeResult[]>>();
const CACHE_HEADERS = { "Cache-Control": `public, s-maxage=${ONE_DAY_SECONDS}` };

function clientQuota(req: NextRequest): { limiter: WindowRateLimiter; key: string } {
  const ip = clientIp(req);
  return ip ? { limiter: clientLimiter, key: ip } : { limiter: unidentifiedClientLimiter, key: "unknown" };
}

async function lookup(query: string, language: Language, wait: number): Promise<GeocodeResult[]> {
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "5");

  const res = await fetch(url, {
    headers: {
      "User-Agent": "Phase/0.1 (+https://phase-sandy.vercel.app)",
      "Accept-Language": language,
    },
    next: { revalidate: ONE_DAY_SECONDS },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Nominatim responded ${res.status}`);

  const data: NominatimResult[] = await res.json();
  return data.map((item) => ({
    placeId: item.place_id,
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lon: parseFloat(item.lon),
    kind: item.addresstype,
  }));
}

async function respond(results: Promise<GeocodeResult[]>) {
  try {
    return NextResponse.json(await results, { headers: CACHE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Place search is unavailable." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  const query = q ? normalizeQuery(q) : "";
  const requestedLanguage = req.nextUrl.searchParams.get("language");
  const language = isLanguage(requestedLanguage) ? requestedLanguage : "en";
  const cacheKey = `${language}:${query}`;

  if (query.length < MIN_QUERY_LENGTH) {
    return NextResponse.json<GeocodeResult[]>([]);
  }

  const cached = cache.get(cacheKey);
  if (cached) return NextResponse.json(cached, { headers: CACHE_HEADERS });

  const pending = inFlight.get(cacheKey);
  if (pending) return respond(pending);

  const { limiter, key } = clientQuota(req);
  if (!limiter.tryAcquire(key)) {
    return tooManyRequests("Too many searches. Please try again in a moment.", limiter.retryAfterMs(key));
  }

  const wait = upstream.reserve();
  if (wait === null) {
    limiter.release(key);
    return tooManyRequests("Place search is busy — please try again in a moment.", upstream.pendingMs());
  }

  const results = lookup(query, language, wait)
    .then((places) => {
      cache.set(cacheKey, places);
      return places;
    })
    .finally(() => inFlight.delete(cacheKey));
  inFlight.set(cacheKey, results);
  return respond(results);
}
