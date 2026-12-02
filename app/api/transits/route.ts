import { NextRequest, NextResponse } from "next/server";
import { fetchTransits } from "@/lib/transits";
import { resolveTimezone } from "@/lib/geo/timezone";
import { validateTransitRequest } from "@/lib/validation";
import type { TransitResponse, BirthData } from "@/types";

function timezoneAt(lat: number, lon: number): string | undefined {
  try {
    return resolveTimezone(lat, lon);
  } catch (err) {
    console.error("[/api/transits] Timezone lookup failed:", err);
    return undefined;
  }
}

export async function POST(req: NextRequest) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json<TransitResponse>(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const validation = validateTransitRequest(body);
  if (!validation.ok) {
    return NextResponse.json<TransitResponse>(
      { error: validation.error },
      { status: 400 }
    );
  }

  const { birthDate, birthPlace, birthTime, lat, lon } = validation.data;

  const birthData: BirthData = {
    birthDate,
    birthPlace,
    birthTime,
    lat,
    lon,
    timezone: lat != null && lon != null ? timezoneAt(lat, lon) : undefined,
  };

  try {
    const result = await fetchTransits(birthData);
    return NextResponse.json<TransitResponse>({ data: result });
  } catch (err) {
    console.error("[/api/transits] Unhandled error:", err);
    return NextResponse.json<TransitResponse>(
      { error: "Failed to calculate transits. Please try again." },
      { status: 500 }
    );
  }
}
