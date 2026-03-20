/**
 * Resolves a timezone and UTC offset from geographic coordinates + a moment in time.
 * Uses geo-tz (offline IANA database) + Intl to handle historical DST correctly.
 */
import { find } from "geo-tz";

/** Returns an IANA timezone string (e.g. "America/New_York") from lat/lon. */
export function resolveTimezone(lat: number, lon: number): string {
  const zones = find(lat, lon);
  return zones[0] ?? "UTC";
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

  // Format is "GMT+5:30", "GMT-5", etc.
  const match = offsetStr.match(/GMT([+-])(\d+)(?::(\d+))?/);
  if (!match) return 0;

  const sign = match[1] === "+" ? 1 : -1;
  const hours = parseInt(match[2], 10);
  const minutes = parseInt(match[3] ?? "0", 10);
  return sign * (hours + minutes / 60);
}
