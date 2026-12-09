import { NextResponse } from "next/server";
import { buildBirthDate } from "@/lib/transits/ephemeris-provider";
import { computeSolarReturn, currentSolarReturnYear, type SolarReturn } from "@/lib/solar-return";
import { summaryLanguage, type Language } from "@/lib/language";
import { pageCopy } from "@/lib/page-copy";
import { validateTransitRequest, validationErrorBody } from "@/lib/validation";
import type { TransitInputField } from "@/types";

export interface SolarReturnResponse {
  data?: SolarReturn;
  error?: string;
  field?: TransitInputField;
}

/** How far past the current year a return may be asked for. */
const YEARS_AHEAD = 5;

type Extras =
  { year?: number; place: { lat: number; lon: number } | null } | { error: string; field?: TransitInputField };

function readExtras(
  body: unknown,
  birth: { birthDate: string; lat?: number; lon?: number },
  now: Date,
  language: Language
): Extras {
  const { year, returnLat, returnLon } = body as Record<string, unknown>;
  const copy = pageCopy[language].solarReturnErrors;
  const birthYear = Number(birth.birthDate.slice(0, 4));
  const latestYear = now.getUTCFullYear() + YEARS_AHEAD;
  // The return in the birth year is the birth itself, so the first one is the next year's.
  if (year != null && (!Number.isInteger(year) || (year as number) <= birthYear || (year as number) > latestYear)) {
    return { error: copy.year(birthYear, latestYear), field: "birthDate" };
  }
  if ((returnLat == null) !== (returnLon == null)) return { error: copy.placePair };
  if (returnLat != null) {
    const validLat = typeof returnLat === "number" && Math.abs(returnLat) <= 90;
    const validLon = typeof returnLon === "number" && Math.abs(returnLon) <= 180;
    if (!validLat || !validLon) return { error: copy.placeRange };
    return { year: year as number | undefined, place: { lat: returnLat, lon: returnLon } };
  }
  const place = birth.lat != null && birth.lon != null ? { lat: birth.lat, lon: birth.lon } : null;
  return { year: year as number | undefined, place };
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
  const extras = readExtras(body, validation.data, now, summaryLanguage(body) ?? "en");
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
