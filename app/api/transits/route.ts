import { NextRequest, NextResponse } from "next/server";
import { fetchTransits } from "@/lib/transits";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";
import type { TransitResponse } from "@/types";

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
    return NextResponse.json<TransitResponse>(validationErrorBody(validation), { status: 400 });
  }

  try {
    const result = await fetchTransits(validation.data);
    return NextResponse.json<TransitResponse>({ data: result });
  } catch (err) {
    console.error("[/api/transits] Unhandled error:", err);
    return NextResponse.json<TransitResponse>(
      { error: "Failed to calculate transits. Please try again." },
      { status: 500 }
    );
  }
}
