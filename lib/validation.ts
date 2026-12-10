import type { BirthData, BirthPlaceError, TransitInputField } from "@/types";
import { birthDateRangeError, type BirthDateRangeError } from "@/lib/birth-date";
import { resolveTimezone, toBirthData } from "@/lib/geo/timezone";
import { summaryLanguage } from "@/lib/language";
import { pageCopy } from "@/lib/page-copy";

export type ValidationResult =
  | { ok: true; data: BirthData }
  | {
      ok: false;
      error: string;
      field?: TransitInputField;
      birthDateError?: BirthDateRangeError;
      birthPlaceError?: BirthPlaceError;
    };

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidCalendarDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;

  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isCoordinate(value: unknown, limit: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;
}

/** The 400 body for rejected birth details: the message, the field to highlight and any specific reason. */
export function validationErrorBody(result: Extract<ValidationResult, { ok: false }>) {
  const { error, field, birthDateError, birthPlaceError } = result;
  return { error, field, birthDateError, birthPlaceError };
}

function lookupFails(lat: number, lon: number): boolean {
  try {
    resolveTimezone(lat, lon);
    return false;
  } catch {
    return true;
  }
}

export function validateTransitRequest(body: unknown, now = new Date()): ValidationResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Invalid request body." };
  }

  const { birthDate, birthPlace, birthTime, lat, lon } = body as Record<string, unknown>;

  if (typeof birthDate !== "string") {
    return { ok: false, error: "birthDate and birthPlace are required.", field: "birthDate" };
  }
  if (typeof birthPlace !== "string" || !birthPlace.trim()) {
    return { ok: false, error: "birthDate and birthPlace are required.", field: "birthPlace" };
  }
  if (!isValidCalendarDate(birthDate)) {
    return { ok: false, error: "birthDate must be a valid date in YYYY-MM-DD format.", field: "birthDate" };
  }
  if (birthTime != null && (typeof birthTime !== "string" || !TIME_PATTERN.test(birthTime))) {
    return { ok: false, error: "birthTime must be in HH:MM format (00:00–23:59).", field: "birthTime" };
  }
  if ((lat == null) !== (lon == null)) {
    return { ok: false, error: "lat and lon must be provided together.", field: "birthPlace" };
  }
  if (lat != null && !isCoordinate(lat, 90)) {
    return { ok: false, error: "lat must be a number between -90 and 90.", field: "birthPlace" };
  }
  if (lon != null && !isCoordinate(lon, 180)) {
    return { ok: false, error: "lon must be a number between -180 and 180.", field: "birthPlace" };
  }

  const data = toBirthData({
    birthDate,
    birthPlace,
    birthTime: birthTime ?? undefined,
    lat: lat ?? undefined,
    lon: lon ?? undefined,
  });
  const birthDateError = birthDateRangeError(birthDate, data.timezone, now);
  if (birthDateError) {
    return {
      ok: false,
      error: pageCopy[summaryLanguage(body) ?? "en"].birthDateRange[birthDateError],
      field: "birthDate",
      birthDateError,
    };
  }

  // Without the zone a birth time can't be placed, and the Moon, Ascendant and houses would be missing.
  if (data.birthTime && data.lat != null && data.lon != null && !data.timezone) {
    // A broken lookup isn't the place's fault: with no field, the form offers to try again.
    if (lookupFails(data.lat, data.lon)) {
      return { ok: false, error: pageCopy[summaryLanguage(body) ?? "en"].birthDetailsCheckFailed };
    }
    return {
      ok: false,
      error: pageCopy[summaryLanguage(body) ?? "en"].birthPlaceError.noTimezone,
      field: "birthPlace",
      birthPlaceError: "noTimezone",
    };
  }

  return { ok: true, data };
}
