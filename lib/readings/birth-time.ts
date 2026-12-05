import type { Profile } from "@/lib/profiles";
import type { DetailsChoice } from "@/lib/readings/save";
import type { ReadingsView } from "@/lib/readings/unsaved";
import type { BirthData } from "@/types";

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
 * Whether adding the time asks about unsaved work first. Today's unsaved transits would be replaced
 * by a new reading, so it asks; unsaved birth details carry over with the time, so it doesn't.
 */
export function addingTimeAsks(unsaved: ReadingsView | null): boolean {
  return unsaved === "transits";
}

/**
 * Whether a reading saved earlier today can stand in for these details. One saved without a time
 * isn't shown once the person has one: the time gives a new reading, and the saved one stays as it was.
 */
export function savedReadingFits(reading: { birthTimeKnown: boolean }, data: BirthData): boolean {
  return reading.birthTimeKnown === Boolean(data.birthTime);
}
