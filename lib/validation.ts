import type { TransitRequest } from "@/types";

export type ValidationResult =
  | { ok: true; data: TransitRequest }
  | { ok: false; error: string };

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidCalendarDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;

  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isCoordinate(value: unknown, limit: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;
}

export function validateTransitRequest(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Invalid request body." };
  }

  const { birthDate, birthPlace, birthTime, lat, lon } = body as Record<string, unknown>;

  if (typeof birthDate !== "string" || typeof birthPlace !== "string" || !birthPlace.trim()) {
    return { ok: false, error: "birthDate and birthPlace are required." };
  }
  if (!isValidCalendarDate(birthDate)) {
    return { ok: false, error: "birthDate must be a valid date in YYYY-MM-DD format." };
  }
  if (birthTime != null && (typeof birthTime !== "string" || !TIME_PATTERN.test(birthTime))) {
    return { ok: false, error: "birthTime must be in HH:MM format (00:00–23:59)." };
  }
  if ((lat == null) !== (lon == null)) {
    return { ok: false, error: "lat and lon must be provided together." };
  }
  if (lat != null && !isCoordinate(lat, 90)) {
    return { ok: false, error: "lat must be a number between -90 and 90." };
  }
  if (lon != null && !isCoordinate(lon, 180)) {
    return { ok: false, error: "lon must be a number between -180 and 180." };
  }

  return {
    ok: true,
    data: {
      birthDate,
      birthPlace,
      birthTime: birthTime ?? undefined,
      lat: lat ?? undefined,
      lon: lon ?? undefined,
    },
  };
}
