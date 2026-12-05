import { NextResponse } from "next/server";
import { computeNatalChart } from "@/lib/natal/chart";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";
import type { ChartResponse } from "@/types";

/** POST /api/chart — the natal chart for the same birth details as /api/transits. */
export async function POST(request: Request) {
  const validation = validateTransitRequest(await request.json().catch(() => undefined));
  if (!validation.ok) {
    return NextResponse.json<ChartResponse>(validationErrorBody(validation), { status: 400 });
  }

  try {
    return NextResponse.json<ChartResponse>({ data: computeNatalChart(validation.data) });
  } catch (err) {
    console.error("[/api/chart] Chart calculation failed:", err);
    return NextResponse.json<ChartResponse>(
      { error: "Failed to calculate your chart. Please try again." },
      { status: 500 }
    );
  }
}
