export const EARLIEST_BIRTH_DATE = "1800-01-01";
export type BirthDateRangeError = "tooEarly" | "future";

function todayInTimezone(now: Date, timezone?: string): string {
  if (!timezone) return now.toISOString().slice(0, 10);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

/** Call after validating the date and resolving an Intl-compatible timezone, if available. */
export function birthDateRangeError(
  birthDate: string,
  timezone?: string,
  now = new Date()
): BirthDateRangeError | undefined {
  if (birthDate < EARLIEST_BIRTH_DATE) return "tooEarly";
  if (birthDate > todayInTimezone(now, timezone)) return "future";
}
