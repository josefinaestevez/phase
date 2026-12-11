import { z } from "@/lib/zod";
import { explanationsSchema, readingExplanations, type Explanations } from "@/lib/explanations";
import { DEFAULT_SETTINGS } from "@/lib/natal/view";
import { summaryResponseSchema } from "@/lib/schemas";
import { ZODIAC_SIGNS } from "@/lib/zodiac";
import type { SolarReturn } from "@/lib/solar-return";
import type { BirthData, ChartSettings, SynastryReading, TransitResult } from "@/types";
import { randomUuid, uuidFromText } from "./uuid";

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

export const readingDateSchema = z.iso.datetime({ offset: true });

/** A plain-words summary kept with a saved reading, in the language it was asked in. */
const savedSummarySchema = z.object({
  language: z.enum(["en", "es"]),
  data: summaryResponseSchema,
});

const houseSystem = z.enum(["placidus", "koch", "whole-sign", "equal", "porphyry", "regiomontanus"]);
/** A summary of a chart, with the settings and wording it was written for. */
const chartSettingsSummarySchema = savedSummarySchema.extend({
  houseSystem,
  nodeType: z.enum(["true", "mean"]),
  forSelf: z.boolean(),
});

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
  summary: savedSummarySchema.optional(),
  /**
   * "Explain this" paragraphs the reader opened before (or after) saving, per section and language
   * (#23). Absent in older readings; a malformed value is dropped rather than losing the reading.
   */
  explanations: explanationsSchema.optional().catch(undefined),
});

export type ReadingSnapshot = z.infer<typeof readingSnapshotSchema>;

const nodeContact = z.object({ id: z.string(), planet, node: z.enum(["North Node", "South Node"]), orb: z.number() });
const nodeLongitudes = z.object({
  north: z.number(),
  south: z.number(),
  contacts: z.array(nodeContact).max(20),
});
const houses = z.object({
  requested: houseSystem,
  system: houseSystem,
  fallback: z.boolean(),
  cusps: z.array(z.number()).length(12),
});

/** The solar return chart as /api/solar-return computes it, so a saved return opens without calculating. */
const returnChart = z.object({
  planets: z
    .array(position.extend({ retrograde: z.boolean(), house: z.number().int().min(1).max(12).optional() }))
    .max(10),
  aspects: z
    .array(
      z.object({
        id: z.string(),
        planetA: planet,
        planetB: planet,
        aspect: z.object({
          type: z.enum(["conjunction", "sextile", "square", "trine", "opposition"]),
          orb: z.number(),
        }),
      })
    )
    .max(100),
  nodes: z.object({ true: nodeLongitudes, mean: nodeLongitudes }),
  angles: z.object({ ascendant: z.number(), midheaven: z.number() }).optional(),
  houses: z.record(houseSystem, houses).optional(),
  birthTimeKnown: z.boolean(),
  calculatedFor: z.string(),
});

/** A saved solar return: told apart from a transit reading by `kind`, which those never have. */
export const solarReturnSnapshotSchema = z.object({
  version: z.literal(1),
  kind: z.literal("solar-return"),
  year: z.number().int(),
  /** The exact return moment (UTC), and the zone of the place it was cast for, to show it in local time. */
  moment: readingDateSchema,
  timezone: z.string().max(100),
  approximate: z.boolean(),
  /** The name of the place when the reader changed it; null for the birthplace, whose name isn't kept. */
  placeName: z.string().max(300).nullable(),
  detailsKey: z
    .string()
    .regex(/^[0-9a-f]{14}$/)
    .optional(),
  chart: returnChart,
  /**
   * The summary the reader asked for, shown as it was saved; reopening never calls Gemini. The chart
   * settings and wording it was written for tell whether the return page can show it again; absent
   * in older entries.
   */
  summary: chartSettingsSummarySchema.partial({ houseSystem: true, nodeType: true, forSelf: true }).optional(),
});

export type SolarReturnSnapshot = z.infer<typeof solarReturnSnapshotSchema>;

const detailsKey = z.string().regex(/^[0-9a-f]{14}$/);
const aspectType = z.enum(["conjunction", "sextile", "square", "trine", "opposition"]);

/**
 * A saved synastry (#21): the two names as shown and both birth charts as /api/synastry casts them,
 * so it reopens without calculating. The charts carry each birth moment, which the save help says;
 * the places and coordinates aren't kept (fingerprints only, to recognise the details).
 * Told apart by `kind`. Not linked to a saved person: the names are kept with it.
 */
export const synastrySnapshotSchema = z.object({
  version: z.literal(1),
  kind: z.literal("synastry"),
  names: z.tuple([z.string().min(1).max(80), z.string().min(1).max(80)]),
  detailsKeys: z.tuple([detailsKey, detailsKey]),
  a: returnChart,
  b: returnChart,
  aspects: z
    .array(
      z.object({
        id: z.string(),
        planetA: planet,
        planetB: planet,
        aspect: z.object({ type: aspectType, orb: z.number() }),
        theme: z.enum(["attraction", "communication", "support", "friction"]),
      })
    )
    .max(100),
  /** The summary the reader asked for, with the house system and wording it was written for. */
  summary: savedSummarySchema.extend({ houseSystem, forSelf: z.boolean() }).optional(),
});

export type SynastrySnapshot = z.infer<typeof synastrySnapshotSchema>;

/** What a journal row can hold. */
export type SavedSnapshot = ReadingSnapshot | SolarReturnSnapshot | SynastrySnapshot;

/** The snapshot of a synastry as shown: the names, the charts and any summary, no raw birth details. */
export function synastrySnapshot(
  reading: SynastryReading,
  people: [{ name: string; birthData: BirthData }, { name: string; birthData: BirthData }],
  summary?: SynastrySnapshot["summary"]
): SynastrySnapshot {
  return {
    version: 1,
    kind: "synastry",
    names: [people[0].name.slice(0, 80), people[1].name.slice(0, 80)],
    detailsKeys: [birthDetailsKey(people[0].birthData), birthDetailsKey(people[1].birthData)],
    a: reading.a,
    b: reading.b,
    aspects: reading.aspects,
    ...(summary && { summary }),
  };
}

/**
 * The journal row of a synastry: the same for the same account, people (in order) and names, so saving
 * it again replaces it instead of adding one.
 */
export function synastryId(owner: string, snapshot: Pick<SynastrySnapshot, "detailsKeys" | "names">): string {
  return uuidFromText(["synastry", owner, ...snapshot.detailsKeys, ...snapshot.names].join("|"));
}

/**
 * The journal row of a solar return: the same for the same account, details, year and place, so
 * saving it again (after switching years and back, or reloading) replaces it instead of adding one.
 */
export function solarReturnId(
  owner: string,
  snapshot: Pick<SolarReturnSnapshot, "detailsKey" | "year" | "placeName">
): string {
  return uuidFromText(
    ["solar-return", owner, snapshot.detailsKey ?? "", snapshot.year, snapshot.placeName ?? ""].join("|")
  );
}

/**
 * The saved summary, if it was written for what is on screen: this language, these chart settings and
 * this wording. Solar returns saved before those were recorded count as the default settings, either
 * wording.
 */
export function summaryFor(
  summary: SolarReturnSnapshot["summary"],
  shown: ChartSettings & { language: "en" | "es"; forSelf: boolean }
) {
  if (!summary || summary.language !== shown.language) return undefined;
  if ((summary.houseSystem ?? DEFAULT_SETTINGS.houseSystem) !== shown.houseSystem) return undefined;
  if ((summary.nodeType ?? DEFAULT_SETTINGS.nodeType) !== shown.nodeType) return undefined;
  return (summary.forSelf ?? shown.forSelf) === shown.forSelf ? summary.data : undefined;
}

/** A saved person's birth chart summary (phase_profiles.chart_summary), tied to the details it describes. */
export const savedChartSummarySchema = chartSettingsSummarySchema.extend({
  detailsKey: z.string().regex(/^[0-9a-f]{14}$/),
});

export type SavedChartSummary = z.infer<typeof savedChartSummarySchema>;

/** The snapshot of a solar return as shown: with no raw birth details, like a transit reading's. */
export function solarReturnSnapshot(
  solarReturn: SolarReturn,
  birthData: BirthData,
  placeName: string | null,
  summary?: SolarReturnSnapshot["summary"]
): SolarReturnSnapshot {
  return {
    version: 1,
    kind: "solar-return",
    year: solarReturn.year,
    moment: solarReturn.moment,
    timezone: solarReturn.timezone,
    approximate: solarReturn.approximate,
    placeName,
    detailsKey: birthDetailsKey(birthData),
    chart: solarReturn.chart,
    ...(summary && { summary }),
  };
}

/**
 * Reuse the journal ID even if the save button unmounts while a request is in flight. With
 * `fixedId`, the reading always has that ID (a solar return: saving it again replaces its row).
 */
export function createReadingSaveAttempt(fixedId?: string) {
  let id: string | undefined;
  return {
    getId: () => (id ??= fixedId ?? randomUuid()),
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
 * Only save what was displayed, with no raw birth details: whether a birth time
 * was known, and a fingerprint of the details (birthDetailsKey) to recognise them later.
 */
export function readingSnapshot(
  result: TransitResult,
  birthData: BirthData,
  summary?: ReadingSnapshot["summary"],
  explanations: Explanations = {}
): ReadingSnapshot {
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
