import { NextResponse } from "next/server";
import { buildBirthDate } from "@/lib/transits/ephemeris-provider";
import { computeSolarReturn, currentSolarReturnYear, type SolarReturn } from "@/lib/solar-return";
import { readSolarReturnExtras } from "@/lib/solar-return-request";
import { summaryLanguage } from "@/lib/language";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";
import type { TransitInputField } from "@/types";

export interface SolarReturnResponse {
  data?: SolarReturn;
  error?: string;
  field?: TransitInputField;
}

/**
 * POST /api/solar-return: the solar return chart for the same birth details as /api/chart, plus an
 * optional `year` (default: the current solar year) and `returnLat`/`returnLon` (default: the birthplace).
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => undefined);
  const validation = validateTransitRequest(body);
  if (!validation.ok) {
    return NextResponse.json<SolarReturnResponse>(validationErrorBody(validation), { status: 400 });
  }

  const now = new Date();
  const extras = readSolarReturnExtras(body, validation.data, now, summaryLanguage(body) ?? "en");
  if ("error" in extras) {
    return NextResponse.json<SolarReturnResponse>({ error: extras.error, field: extras.field }, { status: 400 });
  }

  try {
    const year = extras.year ?? currentSolarReturnYear(buildBirthDate(validation.data), now);
    return NextResponse.json<SolarReturnResponse>({ data: computeSolarReturn(validation.data, year, extras.place) });
  } catch (err) {
    console.error("[/api/solar-return] Calculation failed:", err);
    return NextResponse.json<SolarReturnResponse>(
      { error: "Failed to calculate your solar return. Please try again." },
      { status: 500 }
    );
  }
}
