import { NextRequest, NextResponse } from "next/server";
import { fetchTransits } from "@/lib/transits";
import { resolveTimezone, getUtcOffsetHours } from "@/lib/geo/timezone";
import type { TransitRequest, TransitResponse, BirthData } from "@/types";

export async function POST(req: NextRequest) {
  let body: TransitRequest;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json<TransitResponse>(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const { birthDate, birthPlace, birthTime, lat, lon } = body;

  if (!birthDate || !birthPlace) {
    return NextResponse.json<TransitResponse>(
      { error: "birthDate and birthPlace are required." },
      { status: 400 }
    );
  }

  const parsed = new Date(birthDate);
  if (isNaN(parsed.getTime())) {
    return NextResponse.json<TransitResponse>(
      { error: "Invalid birthDate format. Use YYYY-MM-DD." },
      { status: 400 }
    );
  }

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
