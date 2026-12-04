import { z } from "zod";
import { summaryResponseSchema } from "@/lib/schemas";
import { ZODIAC_SIGNS } from "@/lib/zodiac";
import type { TransitResult } from "@/types";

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
  /** Name of the saved person the reading is for; absent for the account owner or unsaved details. */
  subject: z.string().min(1).max(80).optional(),
  summary: z.object({
    language: z.enum(["en", "es"]),
    data: summaryResponseSchema,
  }).optional(),
});

export type ReadingSnapshot = z.infer<typeof readingSnapshotSchema>;

/** Only save what was displayed, with no raw birth details or sample results. */
export function readingSnapshot(
  result: TransitResult,
  birthTimeKnown: boolean,
  summary?: ReadingSnapshot["summary"],
  subject?: string,
): ReadingSnapshot | null {
  if (result.provider !== "ephemeris") return null;
  return {
    version: 1,
    transits: result.transits,
    natalPositions: result.natalPositions,
    birthTimeKnown,
    ...(subject && { subject }),
    ...(summary && { summary }),
  };
}
