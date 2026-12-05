import { z } from "zod";
import { summaryResponseSchema } from "@/lib/schemas";
import { ZODIAC_SIGNS } from "@/lib/zodiac";
import type { TransitResult } from "@/types";
import { randomUuid } from "./uuid";

const planet = z.enum([
  "Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto",
]);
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

export const readingDateSchema = z.iso.datetime({ offset: true });

export const readingSnapshotSchema = z.object({
  version: z.literal(1),
  transits: z.array(transit).max(100),
  natalPositions: z.array(position).max(10),
  birthTimeKnown: z.boolean(),
  summary: z.object({
    language: z.enum(["en", "es"]),
    data: summaryResponseSchema,
  }).optional(),
});

export type ReadingSnapshot = z.infer<typeof readingSnapshotSchema>;

/** Reuse the journal ID even if the save button unmounts while a request is in flight. */
export function createReadingSaveAttempt() {
  let id: string | undefined;
  return {
    getId: () => (id ??= randomUuid()),
    reset: () => { id = undefined; },
  };
}

export type ReadingSaveAttempt = ReturnType<typeof createReadingSaveAttempt>;

/** Only save what was displayed, with no raw birth details or sample results. */
export function readingSnapshot(
  result: TransitResult,
  birthTimeKnown: boolean,
  summary?: ReadingSnapshot["summary"],
): ReadingSnapshot | null {
  if (result.provider !== "ephemeris") return null;
  return {
    version: 1,
    transits: result.transits,
    natalPositions: result.natalPositions,
    birthTimeKnown,
    ...(summary && { summary }),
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
  pageSize: number,
): { list: JournalPage<T>; page: number; focusId: string | null } {
  const index = current.rows.findIndex((row) => row.id === id);
  const rows = current.rows.filter((row) => row.id !== id);
  const list = { rows, hasMore: current.hasMore };
  const shown = rows.slice(0, pageSize);
  if (shown.length === 0) return { list, page: Math.max(page - 1, 0), focusId: null };
  const at = index < 0 ? -1 : Math.min(index, shown.length - 1);
  return { list, page, focusId: shown[at]?.id ?? null };
}
