import { YEARS_AHEAD } from "@/lib/readings/solar-return";
import type { Language } from "@/lib/language";
import { pageCopy } from "@/lib/page-copy";
import type { TransitInputField } from "@/types";

export type SolarReturnExtras =
  { year?: number; place: { lat: number; lon: number } | null } | { error: string; field?: TransitInputField };

/** The year and place a solar return request asks for, or the error to answer with. */
export function readSolarReturnExtras(
  body: unknown,
  birth: { birthDate: string; lat?: number; lon?: number },
  now: Date,
  language: Language
): SolarReturnExtras {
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
