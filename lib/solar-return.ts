/**
 * Solar return (revolución solar): the chart for the exact moment each year when the Sun comes
 * back to its natal longitude, cast for the place the person is on that day. Pure calculation,
 * no I/O; callers validate input first.
 *
 * The return moment is found by Newton's method on the Sun's longitude, which moves about one
 * degree a day, so a few steps settle it to well under a second.
 */
import type { BirthData, NatalChart, SolarReturnComparison } from "@/types";
import { PLANET_TO_BODY, buildBirthDate, getEclipticLongitude } from "@/lib/transits/ephemeris-provider";
import { usableTimezone } from "@/lib/geo/timezone";
import { castChart } from "@/lib/natal/chart";

const DAY_MS = 86_400_000;
/** The Sun's mean motion, in degrees a day, which is all Newton's method needs to converge. */
const SUN_DEGREES_PER_DAY = 0.9856;
const TOLERANCE_DEGREES = 1e-6;
const MAX_STEPS = 12;

const sunLongitude = (moment: Date) => getEclipticLongitude(PLANET_TO_BODY.Sun, moment);

/** The shortest signed distance from `from` to `to` along the ecliptic, in (-180, 180]. */
function signedDifference(to: number, from: number): number {
  const diff = ((((to - from) % 360) + 540) % 360) - 180;
  return diff === -180 ? 180 : diff;
}

/** The moment in `year` when the Sun is at its natal longitude, starting from the birthday. Throws if it doesn't settle. */
export function solarReturnMoment(birthMoment: Date, year: number): Date {
  const target = sunLongitude(birthMoment);
  const guess = new Date(birthMoment);
  guess.setUTCFullYear(year);
  let time = guess.getTime();
  for (let step = 0; step < MAX_STEPS; step++) {
    const diff = signedDifference(target, sunLongitude(new Date(time)));
    if (Math.abs(diff) < TOLERANCE_DEGREES) return new Date(time);
    time += (diff / SUN_DEGREES_PER_DAY) * DAY_MS;
  }
  throw new Error(`Solar return for ${year} did not converge`);
}

/**
 * The year of the solar return that began the current solar year: this year's if the birthday
 * has passed, otherwise last year's.
 */
export function currentSolarReturnYear(birthMoment: Date, now: Date = new Date()): number {
  const year = now.getUTCFullYear();
  return solarReturnMoment(birthMoment, year) <= now ? year : year - 1;
}

export interface SolarReturn {
  year: number;
  /** The exact return moment, as a UTC ISO timestamp. */
  moment: string;
  /** The IANA zone of the return place, to show the moment in local time. */
  timezone: string;
  /** The chart cast for the return moment and place. */
  chart: NatalChart;
  /** True when the birth time is unknown, so the natal Sun, and the moment, are only close. */
  approximate: boolean;
}

/** What /api/solar-return answers: the return and how it compares with the birth chart. */
export interface SolarReturnReading extends SolarReturn {
  comparison: SolarReturnComparison;
}

/**
 * The solar return for `year`, cast for `place` (where the person is on their birthday; usually
 * the birthplace or where they live). Without a place the chart has planets but no angles or houses.
 */
export function computeSolarReturn(
  birthData: BirthData,
  year: number,
  place: { lat: number; lon: number } | null
): SolarReturn {
  const moment = solarReturnMoment(buildBirthDate(birthData), year);
  return {
    year,
    moment: moment.toISOString(),
    timezone: (place && usableTimezone(place.lat, place.lon)) || "UTC",
    chart: castChart(moment, place, Boolean(birthData.birthTime)),
    approximate: !birthData.birthTime,
  };
}
