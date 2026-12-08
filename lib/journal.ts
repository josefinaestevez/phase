import { z } from "zod";
import { explanationsSchema, readingExplanations, type Explanations } from "@/lib/explanations";
import { summaryResponseSchema } from "@/lib/schemas";
import { ZODIAC_SIGNS } from "@/lib/zodiac";
import type { BirthData, TransitResult } from "@/types";
import { randomUuid } from "./uuid";

const planet = z.enum(["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]);
const position = z.object({
  planet,
  longitude: z.number(),
  sign: z.enum(ZODIAC_SIGNS),
  degreeInSign: z.number(),
});
const transit = z.object({
  id: z.string(),
  transitPlanet: planet,
  natalPlanet: planet,
  aspect: z.object({
    type: z.enum(["conjunction", "sextile", "square", "trine", "opposition"]),
    orb: z.number(),
  }),
  intensity: z.enum(["mild", "moderate", "strong"]),
  label: z.string(),
  description: z.string(),
  transitPosition: position,
  natalPosition: position,
});

/** SQLSTATE the database raises when an account is at its cap of saved readings or people. */
export const ROW_LIMIT_ERROR = "PH001";

export const readingDateSchema = z.iso.datetime({ offset: true });

export const readingSnapshotSchema = z.object({
  version: z.literal(1),
  transits: z.array(transit).max(100),
  natalPositions: z.array(position).max(10),
  birthTimeKnown: z.boolean(),
  /** Fingerprint of the birth details it was calculated for (birthDetailsKey); absent in older readings. */
  detailsKey: z
    .string()
    .regex(/^[0-9a-f]{14}$/)
    .optional(),
  summary: z
    .object({
      language: z.enum(["en", "es"]),
      data: summaryResponseSchema,
    })
    .optional(),
  /**
   * "Explain this" paragraphs the reader opened before (or after) saving, per section and language
   * (#23). Absent in older readings; a malformed value is dropped rather than losing the reading.
   */
  explanations: explanationsSchema.optional().catch(undefined),
});

export type ReadingSnapshot = z.infer<typeof readingSnapshotSchema>;

/** Reuse the journal ID even if the save button unmounts while a request is in flight. */
export function createReadingSaveAttempt() {
  let id: string | undefined;
  return {
    getId: () => (id ??= randomUuid()),
    reset: () => {
      id = undefined;
    },
  };
}

export type ReadingSaveAttempt = ReturnType<typeof createReadingSaveAttempt>;

/**
 * A fingerprint of what a calculation depends on (birth date, time and coordinates), so a saved
 * reading can tell whether it was calculated for the details shown now without storing them. A
 * 53-bit hash (cyrb53) as 14 hex digits; not a secure hash, only a comparison key.
 */
export function birthDetailsKey(data: Pick<BirthData, "birthDate" | "birthTime" | "lat" | "lon">): string {
  const text = [data.birthDate, data.birthTime || "", data.lat ?? "", data.lon ?? ""].join("|");
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/**
 * Only save what was displayed, with no raw birth details or sample results: whether a birth time
 * was known, and a fingerprint of the details (birthDetailsKey) to recognise them later.
 */
export function readingSnapshot(
  result: TransitResult,
  birthData: BirthData,
  summary?: ReadingSnapshot["summary"],
  explanations: Explanations = {}
): ReadingSnapshot | null {
  if (result.provider !== "ephemeris") return null;
  const opened = readingExplanations(explanations, result.transits);
  return {
    version: 1,
    transits: result.transits,
    natalPositions: result.natalPositions,
    birthTimeKnown: Boolean(birthData.birthTime),
    detailsKey: birthDetailsKey(birthData),
    ...(summary && { summary }),
    ...(opened && { explanations: opened }),
  };
}

/**
 * One page of the journal list. `rows` may hold one row more than the page size: the first of the
 * next page, loaded to know there's more and to move up when a row on this page is deleted.
 */
export type JournalPage<T> = { rows: T[]; hasMore: boolean };

/** A page as loaded with a look-ahead row (`pageSize + 1` rows asked for). */
export function journalPage<T>(loaded: T[], pageSize: number): JournalPage<T> {
  return { rows: loaded, hasMore: loaded.length > pageSize };
}

/**
 * The journal list after a reading on `page` was deleted. The next row moves up into the deleted
 * one's place; an emptied page goes back one page. A later page stays offered (`hasMore`) even
 * once its first row moved up, since there may be more after it; the next load says for sure.
 * Focus moves to the row now in the deleted one's place, else the one before it; null means the
 * heading.
 */
export function afterReadingDeleted<T extends { id: string }>(
  current: JournalPage<T>,
  id: string,
  page: number,
  pageSize: number
): { list: JournalPage<T>; page: number; focusId: string | null } {
  const index = current.rows.findIndex((row) => row.id === id);
  const rows = current.rows.filter((row) => row.id !== id);
  const list = { rows, hasMore: current.hasMore };
  const shown = rows.slice(0, pageSize);
  if (shown.length === 0) return { list, page: Math.max(page - 1, 0), focusId: null };
  const at = index < 0 ? -1 : Math.min(index, shown.length - 1);
  return { list, page, focusId: shown[at]?.id ?? null };
}
