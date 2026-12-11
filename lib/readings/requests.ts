/** The readings pages' requests, each answering with an outcome the page switches on. */
import type { BirthDateRangeError } from "@/lib/birth-date";
import {
  birthDetailsKey,
  readingDateSchema,
  readingSnapshotSchema,
  savedChartSummarySchema,
  solarReturnId,
  solarReturnSnapshotSchema,
  synastrySnapshotSchema,
  type SolarReturnSnapshot,
  type SynastrySnapshot,
} from "@/lib/journal";
import type { Language } from "@/lib/language";
import { READING_REQUEST_TIMEOUT_MS } from "@/lib/reading-request";
import { savedReadingFits } from "@/lib/readings/birth-time";
import { getChartSummary } from "@/lib/supabase/profiles";
import { findLatestReading, getReading } from "@/lib/supabase/readings";
import type { BirthData, BirthPlaceError, TransitInputField, TransitResponse, TransitResult } from "@/types";

/** How long to look for a saved reading before going on without it. */
const SAVED_LOOKUP_MS = 2500;

/** A rejected field is "invalid": the reader has to change it, retrying can't help. */
export type DetailsCheck =
  | { status: "ok" }
  | {
      status: "invalid";
      field: TransitInputField;
      birthDateError?: BirthDateRangeError;
      birthPlaceError?: BirthPlaceError;
    }
  | { status: "failed" };

export async function checkBirthDetails(data: BirthData, language: Language): Promise<DetailsCheck> {
  try {
    const response = await fetch("/api/birth-details", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, language }),
      signal: AbortSignal.timeout(READING_REQUEST_TIMEOUT_MS),
    });
    const checked: {
      field?: TransitInputField;
      birthDateError?: BirthDateRangeError;
      birthPlaceError?: BirthPlaceError;
    } = await response.json();
    if (response.status === 400 && checked.field) {
      const { field, birthDateError, birthPlaceError } = checked;
      return { status: "invalid", field, birthDateError, birthPlaceError };
    }
    return { status: response.ok ? "ok" : "failed" };
  } catch {
    return { status: "failed" };
  }
}

export type TransitsOutcome =
  { status: "ok"; result: TransitResult } | { status: "invalid"; field: TransitInputField } | { status: "failed" };

export async function requestTransits(data: BirthData): Promise<TransitsOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), READING_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch("/api/transits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    const json = (await response.json().catch(() => null)) as TransitResponse | null;
    if (response.status === 400 && json?.field) return { status: "invalid", field: json.field };
    if (!response.ok || !json?.data) return { status: "failed" };
    return { status: "ok", result: json.data };
  } catch {
    return { status: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

/** The person's reading saved earlier today for these details, if any. Failures just mean "recalculate". */
export async function findSavedToday(owner: string, profileId: string, birthData: BirthData) {
  // Never hold up the calculation: after SAVED_LOOKUP_MS, just calculate.
  const data = await findLatestReading(owner, profileId, AbortSignal.timeout(SAVED_LOOKUP_MS));
  const date = readingDateSchema.safeParse(data?.calculated_for);
  const reading = readingSnapshotSchema.safeParse(data?.reading);
  if (!data || !date.success || !reading.success) return null;
  // Calculated for other details (e.g. before a birth time was added): calculate anew.
  if (!savedReadingFits(reading.data, birthData)) return null;
  // "Today" in the reader's own timezone, like the results title.
  if (new Date(date.data).toDateString() !== new Date().toDateString()) return null;
  return { id: String(data.id), calculatedFor: date.data, reading: reading.data };
}

/** A solar return's journal entry: what it holds that the page may not show, and the person it links. */
export type SavedReturn = { summary: SolarReturnSnapshot["summary"]; profileId?: string };

/** The journal entry of this solar return, if it was saved. Failures just mean "not saved". */
export async function findSavedReturn(
  owner: string,
  shown: Parameters<typeof solarReturnId>[1]
): Promise<(SavedReturn & { snapshot: SolarReturnSnapshot }) | null> {
  const data = await getReading(owner, solarReturnId(owner, shown), AbortSignal.timeout(SAVED_LOOKUP_MS));
  const saved = solarReturnSnapshotSchema.safeParse(data?.reading);
  if (!data || !saved.success) return null;
  return { snapshot: saved.data, summary: saved.data.summary, profileId: data.profileId };
}

/** The summary kept on a saved synastry (journal row `id`), if any. Failures just mean "none". */
export async function findSavedSynastrySummary(owner: string, id: string): Promise<SynastrySnapshot["summary"]> {
  const data = await getReading(owner, id, AbortSignal.timeout(SAVED_LOOKUP_MS));
  const saved = synastrySnapshotSchema.safeParse(data?.reading);
  return saved.success ? saved.data.summary : undefined;
}

/**
 * The birth chart summary kept on a saved person, if it describes these details. Failures just mean
 * "none".
 */
export async function findSavedChartSummary(owner: string, profileId: string, birthData: BirthData) {
  const stored = await getChartSummary(owner, profileId, AbortSignal.timeout(SAVED_LOOKUP_MS));
  const summary = savedChartSummarySchema.safeParse(stored);
  return summary.success && summary.data.detailsKey === birthDetailsKey(birthData) ? summary.data : null;
}
