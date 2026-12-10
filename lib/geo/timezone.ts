/**
 * Resolves a timezone and UTC offset from geographic coordinates + a moment in time.
 * Uses geo-tz (offline IANA database) + Intl to handle historical DST correctly.
 */
import { find } from "geo-tz";
import type { BirthData, TransitRequest } from "@/types";

/** Returns an IANA timezone string (e.g. "America/New_York") from lat/lon. */
export function resolveTimezone(lat: number, lon: number): string {
  const zones = find(lat, lon);
  return zones[0] ?? "UTC";
}

/** A place's timezone, if usable. `failed` means the lookup itself broke, so nothing is known about the place. */
function lookupTimezone(lat: number, lon: number): { timezone?: string; failed: boolean } {
  let timezone: string;
  try {
    timezone = resolveTimezone(lat, lon);
  } catch (err) {
    console.error("[timezone] Lookup failed:", err);
    return { failed: true };
  }
  try {
    // The boundary data can know a zone the runtime's ICU version doesn't.
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch (err) {
    console.error("[timezone] Unknown zone:", err);
    return { failed: false };
  }
  return { timezone, failed: false };
}

/** The timezone of a place, or undefined if the lookup fails or the runtime doesn't know the zone. */
export function usableTimezone(lat: number, lon: number): string | undefined {
  return lookupTimezone(lat, lon).timezone;
}

/** Adds the birthplace timezone to validated input, and says whether looking it up broke. */
export function readBirthData(input: TransitRequest): { data: BirthData; lookupFailed: boolean } {
  const { lat, lon } = input;
  if (lat == null || lon == null) return { data: { ...input }, lookupFailed: false };
  const { timezone, failed } = lookupTimezone(lat, lon);
  return { data: timezone ? { ...input, timezone } : { ...input }, lookupFailed: failed };
}

/** Adds the birthplace timezone to validated input; leaves it unset if there is none to use. */
export function toBirthData(input: TransitRequest): BirthData {
  return readBirthData(input).data;
}

/**
 * Returns the UTC offset in hours for a given IANA timezone at a specific moment.
 * Handles historical DST — e.g. America/New_York is -5 in winter, -4 in summer.
 */
export function getUtcOffsetHours(timezone: string, date: Date): number {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    timeZoneName: "shortOffset",
  }).formatToParts(date);

  const offsetStr = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  if (offsetStr === "GMT") return 0;

  // Format is "GMT+5:30", "GMT-5", "GMT-0:44:30", etc.
  const match = offsetStr.match(/GMT([+-])(\d+)(?::(\d+))?(?::(\d+))?/);
  if (!match) return 0;

  const sign = match[1] === "+" ? 1 : -1;
  const hours = parseInt(match[2], 10);
  const minutes = parseInt(match[3] ?? "0", 10);
  const seconds = parseInt(match[4] ?? "0", 10);
  return sign * (hours + minutes / 60 + seconds / 3600);
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Converts a wall-clock date ("YYYY-MM-DD") and time ("HH:MM") in an IANA
 * timezone to the UTC instant it denotes, using the offsets in effect a day
 * either side so that a DST transition on that date is detected.
 * - Ambiguous times (clocks fall back) resolve to the earlier instant.
 * - Skipped times (clocks spring forward) shift forward by the gap,
 *   e.g. 02:30 on a US spring-forward day becomes 03:30 daylight time.
 */
export function zonedTimeToUtc(date: string, time: string, timezone: string): Date {
  const wallClock = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (ms: number) => Math.round(getUtcOffsetHours(timezone, new Date(ms)) * HOUR_MS);
  const isValid = (instant: number) => instant + offsetAt(instant) === wallClock;

  const before = wallClock - offsetAt(wallClock - DAY_MS);
  const after = wallClock - offsetAt(wallClock + DAY_MS);
  return new Date(!isValid(before) && isValid(after) ? after : before);
}
