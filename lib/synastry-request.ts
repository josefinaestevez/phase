/**
 * Reads a synastry request: `{ a, b }`, each with the same birth details as /api/chart, and an optional
 * `language` for the error messages. Each person's details are validated as /api/chart validates them,
 * and a rejection names whose details (`person`) as well as the field.
 */
import { summaryLanguage } from "@/lib/language";
import { validateTransitRequest, validationErrorBody, type ValidationResult } from "@/lib/validation";
import type { BirthData } from "@/types";

export type SynastryPerson = "a" | "b";
export const SYNASTRY_PEOPLE: readonly SynastryPerson[] = ["a", "b"];

export type SynastryValidation =
  { ok: true; a: BirthData; b: BirthData } | (Extract<ValidationResult, { ok: false }> & { person?: SynastryPerson });

export function validateSynastryRequest(body: unknown, now = new Date()): SynastryValidation {
  if (typeof body !== "object" || body === null) return { ok: false, error: "Invalid request body." };
  // Error messages follow the request's language; an unknown one falls back to English here.
  const language = summaryLanguage(body) ?? "en";
  const valid: Partial<Record<SynastryPerson, BirthData>> = {};
  for (const person of SYNASTRY_PEOPLE) {
    const details: unknown = (body as Record<string, unknown>)[person];
    if (typeof details !== "object" || details === null) {
      return { ok: false, error: `Birth details for person ${person} are required.`, person };
    }
    const result = validateTransitRequest({ ...details, language }, now);
    if (!result.ok) return { ...result, person };
    valid[person] = result.data;
  }
  return { ok: true, a: valid.a!, b: valid.b! };
}

/** The 400 body for a rejected synastry request: the usual error body, plus whose details were rejected. */
export function synastryErrorBody(result: Extract<SynastryValidation, { ok: false }>) {
  return { ...validationErrorBody(result), ...(result.person && { person: result.person }) };
}
