import { NextRequest, NextResponse } from "next/server";
import { fetchTransits } from "@/lib/transits";
import type { TransitRequest, TransitResponse } from "@/types";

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

  const { birthDate, birthPlace } = body;

  if (!birthDate || !birthPlace) {
    return NextResponse.json<TransitResponse>(
      { error: "birthDate and birthPlace are required." },
      { status: 400 }
    );
  }

  // Basic date validation
  const parsed = new Date(birthDate);
  if (isNaN(parsed.getTime())) {
    return NextResponse.json<TransitResponse>(
      { error: "Invalid birthDate format. Use YYYY-MM-DD." },
      { status: 400 }
    );
  }

  try {
    const result = await fetchTransits({ birthDate, birthPlace });
    return NextResponse.json<TransitResponse>({ data: result });
  } catch (err) {
    console.error("[/api/transits] Unhandled error:", err);
    return NextResponse.json<TransitResponse>(
      { error: "Failed to calculate transits. Please try again." },
      { status: 500 }
    );
  }
}
