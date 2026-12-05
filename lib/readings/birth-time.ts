import type { Profile } from "@/lib/profiles";
import type { DetailsChoice } from "@/lib/readings/save";
import type { ReadingsView } from "@/lib/readings/unsaved";
import type { BirthData, TransitResult } from "@/types";

/** A natal position as calculated or saved with a reading. */
type Position = { planet: string; longitude: number };

/**
 * Without a birth time, positions are calculated for local noon. Only the Moon moves far enough in
 * half a day to matter (about 13° a day, so up to ~7° off and possibly another sign); the other
 * planets and the nodes barely move. Houses, Ascendant and Midheaven aren't shown at all.
 */
const TIME_SENSITIVE: ReadonlySet<string> = new Set(["Moon"]);

/** Whether a result involving these natal bodies depends on the birth time, so it's approximate without one. */
export function dependsOnBirthTime(...natalBodies: string[]): boolean {
  return natalBodies.some((body) => TIME_SENSITIVE.has(body));
}

/** HH:MM, 00:00–23:59: what the API accepts (lib/validation.ts) and a time input gives. */
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Whether `time` is a birth time the calculation accepts. */
export function isBirthTime(time: string): boolean {
  return TIME_PATTERN.test(time.trim());
}

/** The details with a birth time added, or null if the time isn't HH:MM (00:00–23:59). */
export function withBirthTime(data: BirthData, time: string): BirthData | null {
  return isBirthTime(time) ? { ...data, birthTime: time.trim() } : null;
}

/**
 * The saved person an added time can be saved to: the signed-in reader's person whose saved details
 * produced these results (and so have no time either). Nobody for guests or details not saved.
 */
export function timeSaveTarget(signedIn: boolean, linked: Profile | undefined): Profile | undefined {
  return signedIn && linked && !linked.birth_time ? linked : undefined;
}

/**
 * What to save with the added time. Like "Update … saved details" in the form, a saved person is
 * updated only when the reader ticks it, under their saved name.
 */
export function addedTimeToKeep(target: Profile | undefined, ticked: boolean): DetailsChoice | null {
  return target && ticked ? { isSelf: target.is_self, name: target.name } : null;
}

/**
 * Whom the recalculation with the time belongs to: the person submitted (picked in the form, even
 * if their details were then edited, so the leave dialog offers to update them rather than save a
 * duplicate), otherwise whoever's saved details produced the results.
 */
export function addedTimePerson(submitted: Profile | null, linked: Profile | undefined): Profile | null {
  return submitted ?? linked ?? null;
}

/**
 * The question to ask before adding the time, if any, whichever page it's added on. Today's unsaved
 * transits (calculated in this session, even if Birth chart is shown) would be replaced by a new
 * reading, so it asks about them; unsaved birth details carry over with the time, so it doesn't.
 */
export function addingTimeAsks(transits: { hasReading: boolean; readingSaved: boolean }): ReadingsView | null {
  return transits.hasReading && !transits.readingSaved ? "transits" : null;
}

/** Natal positions are equal to within this many degrees (the same details give the same positions). */
const SAME_POSITION_DEGREES = 0.001;

/** Whether two sets of natal positions are the same chart: the same bodies at the same longitudes. */
export function sameNatalPositions(a: readonly Position[], b: readonly Position[]): boolean {
  if (a.length !== b.length) return false;
  const longitudes = new Map(b.map((p) => [p.planet, p.longitude]));
  return a.every((p) => {
    const other = longitudes.get(p.planet);
    if (other === undefined) return false;
    const gap = Math.abs(p.longitude - other) % 360;
    return Math.min(gap, 360 - gap) <= SAME_POSITION_DEGREES;
  });
}

/**
 * Whether a reading saved earlier today can stand in for these details, checked against a fresh
 * calculation for them. A saved reading keeps no birth details (only whether a time was known and
 * the natal positions), so it's compared on what it has: it fits if it was calculated with (or
 * without) a time like these details and its natal positions match the fresh ones. A changed time
 * or place moves the Moon, so a reading saved for other details isn't shown as today's: a new reading
 * is, and the saved one stays as it was. Sample results can't be compared, so then the saved reading
 * fits if the time matches.
 */
export function savedReadingFits(
  reading: { birthTimeKnown: boolean; natalPositions: readonly Position[] },
  data: BirthData,
  fresh: { provider: TransitResult["provider"]; natalPositions: readonly Position[] },
): boolean {
  if (reading.birthTimeKnown !== Boolean(data.birthTime)) return false;
  return fresh.provider === "mock" || sameNatalPositions(reading.natalPositions, fresh.natalPositions);
}
