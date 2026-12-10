/**
 * Proxy for Open-Meteo's place search (GeoNames data), which is built for search-as-you-type and
 * lists towns and cities only. Runs server-side to cache results and share identical searches; a
 * per-client limit stops one caller from consuming the shared budget.
 */
import { NextRequest, NextResponse } from "next/server";
import { isLanguage, type Language } from "@/lib/language";
import { TtlCache, normalizeQuery } from "@/lib/rate-limit";
import { createIpLimit } from "@/lib/shared-limit";

interface OpenMeteoPlace {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  admin2?: string;
  country?: string;
}

export interface GeocodeResult {
  placeId: number;
  displayName: string;
  lat: number;
  lon: number;
}

const MIN_QUERY_LENGTH = 3;
const ONE_DAY_SECONDS = 86_400;
// A hung upstream would otherwise keep its inFlight entry, and every identical search with it.
const UPSTREAM_TIMEOUT_MS = 8_000;

const cache = new TtlCache<GeocodeResult[]>(500, ONE_DAY_SECONDS * 1000);
// Searches run as the reader types, so a client gets more of them than with an explicit Search.
const ipLimit = createIpLimit(
  "geocode",
  { windowMs: 60_000, limit: 40 },
  "Too many searches. Please try again in a moment."
);
const inFlight = new Map<string, Promise<GeocodeResult[]>>();
const CACHE_HEADERS = { "Cache-Control": `public, s-maxage=${ONE_DAY_SECONDS}` };

/** "Córdoba, Andalucía, España": the name, then its region and country, without repeating a part. */
function displayName(place: OpenMeteoPlace): string {
  const parts = [place.name, place.admin1, place.admin2, place.country].filter((part): part is string => Boolean(part));
  return parts.filter((part, index) => parts.indexOf(part) === index).join(", ");
}

async function lookup(query: string, language: Language): Promise<GeocodeResult[]> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "6");
  url.searchParams.set("language", language);
  url.searchParams.set("format", "json");

  const res = await fetch(url, {
    headers: { "User-Agent": "Phase/0.1 (+https://phase-sandy.vercel.app)" },
    next: { revalidate: ONE_DAY_SECONDS },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Open-Meteo responded ${res.status}`);

  // No matches: the answer has no `results` at all.
  const data: { results?: OpenMeteoPlace[] } = await res.json();
  const places = (data.results ?? []).map((item) => ({
    placeId: item.id,
    displayName: displayName(item),
    lat: item.latitude,
    lon: item.longitude,
  }));
  // Places that read the same (two "San José" in one province) get their coordinates, to tell them apart.
  return places.map((place) =>
    places.filter((other) => other.displayName === place.displayName).length > 1
      ? { ...place, displayName: `${place.displayName} (${place.lat.toFixed(2)}, ${place.lon.toFixed(2)})` }
      : place
  );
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

  const limited = await ipLimit(req);
  // The limit check waits for the shared store, so an identical search may have finished or started
  // meanwhile: serve or join it rather than refuse it or search again.
  const finished = cache.get(cacheKey);
  if (finished) return NextResponse.json(finished, { headers: CACHE_HEADERS });
  const joined = inFlight.get(cacheKey);
  if (joined) return respond(joined);
  if (limited) return limited;

  const results = lookup(query, language)
    .then((places) => {
      cache.set(cacheKey, places);
      return places;
    })
    .finally(() => inFlight.delete(cacheKey));
  inFlight.set(cacheKey, results);
  return respond(results);
}
