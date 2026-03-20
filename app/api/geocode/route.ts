/**
 * Proxy for Nominatim (OpenStreetMap) place search.
 * Runs server-side to add the required User-Agent header and avoid CORS.
 */
import { NextRequest, NextResponse } from "next/server";

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  importance: number;
}

export interface GeocodeResult {
  displayName: string;
  lat: number;
  lon: number;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();

  if (!q || q.length < 2) {
    return NextResponse.json<GeocodeResult[]>([]);
  }

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "5");

  try {
    const res = await fetch(url.toString(), {
      headers: {
        // Nominatim ToS requires a descriptive User-Agent
        "User-Agent": "Phase Astrology App (https://github.com/josefinaestevez/phase)",
        "Accept-Language": "en",
      },
      // Cache for 60 seconds — same query typed by different users reuses the result
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      return NextResponse.json<GeocodeResult[]>([], { status: 502 });
    }

    const data: NominatimResult[] = await res.json();

    const results: GeocodeResult[] = data.map((item) => ({
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon),
    }));

    return NextResponse.json<GeocodeResult[]>(results);
  } catch {
    return NextResponse.json<GeocodeResult[]>([], { status: 502 });
  }
}
