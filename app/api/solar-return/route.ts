import { NextResponse } from "next/server";
import { buildBirthDate } from "@/lib/transits/ephemeris-provider";
import { computeSolarReturn, currentSolarReturnYear, type SolarReturnReading } from "@/lib/solar-return";
import { compareWithBirthChart } from "@/lib/solar-return-comparison";
import { readSolarReturnExtras } from "@/lib/solar-return-request";
import { summaryLanguage } from "@/lib/language";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";
import type { TransitInputField } from "@/types";

export interface SolarReturnResponse {
  data?: SolarReturnReading;
  error?: string;
  field?: TransitInputField;
}

/**
 * POST /api/solar-return: the solar return chart for the same birth details as /api/chart, plus an
 * optional `year` (default: the current solar year) and `returnLat`/`returnLon` (default: the birthplace).
 * The answer includes the birth chart and the return's aspects to it, to read the two together (#22).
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
    const solarReturn = computeSolarReturn(validation.data, year, extras.place);
    const comparison = compareWithBirthChart(validation.data, solarReturn.chart);
    return NextResponse.json<SolarReturnResponse>({ data: { ...solarReturn, comparison } });
  } catch (err) {
    console.error("[/api/solar-return] Calculation failed:", err);
    return NextResponse.json<SolarReturnResponse>(
      { error: "Failed to calculate your solar return. Please try again." },
      { status: 500 }
    );
  }
}
