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
