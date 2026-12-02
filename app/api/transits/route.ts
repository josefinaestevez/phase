import { NextRequest, NextResponse } from "next/server";
import { fetchTransits } from "@/lib/transits";
import { resolveTimezone, getUtcOffsetHours } from "@/lib/geo/timezone";
import { validateTransitRequest } from "@/lib/validation";
import type { TransitResponse, BirthData } from "@/types";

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

  // Resolve UTC offset from coordinates if a birth time was provided.
  // Without a time, the offset doesn't matter (we default to noon UTC).
  let utcOffset: number | undefined;
  if (birthTime && lat != null && lon != null) {
    const timezone = resolveTimezone(lat, lon);
    // Use a rough birth moment (ignoring offset for now) to look up DST-aware offset
    const roughBirthMoment = new Date(`${birthDate}T${birthTime}:00`);
    utcOffset = getUtcOffsetHours(timezone, roughBirthMoment);
  }

  const birthData: BirthData = {
    birthDate,
    birthPlace,
    birthTime,
    lat,
    lon,
    utcOffset,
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
