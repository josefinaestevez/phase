import type { BirthData } from "@/types";

/** How far past the current year a solar return can be asked for (the API's limit). */
export const YEARS_AHEAD = 5;

/** The years a return can be cast for: after the birth year, up to five years from now, newest first. */
export function returnYears(birthDate: string, now: Date = new Date()): number[] {
  const first = Number(birthDate.slice(0, 4)) + 1;
  const last = now.getUTCFullYear() + YEARS_AHEAD;
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => last - i);
}

/** The /api/solar-return body: the birth details, plus the year and place when the reader picked them. */
export function solarReturnRequest(
  birthData: BirthData,
  year: number | undefined,
  place: { lat: number; lon: number } | null
) {
  return {
    ...birthData,
    ...(year === undefined ? {} : { year }),
    ...(place ? { returnLat: place.lat, returnLon: place.lon } : {}),
  };
}

/** The return moment as the people there would read it: their date, time and zone. */
export function formatReturnMoment(moment: string, timezone: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
    timeZoneName: "short",
  }).format(new Date(moment));
}

/** The return's date in the zone of its place (as the chart shows it), whoever is looking; UTC if the zone is unknown. */
export function formatReturnDate(moment: string, timezone: string, locale: string): string {
  const format = (timeZone: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone }).format(new Date(moment));
  try {
    return format(timezone);
  } catch {
    return format("UTC");
  }
}
