import { z } from "@/lib/zod";
import { EARLIEST_BIRTH_DATE } from "@/lib/birth-date";
import type { BirthData } from "@/types";
import type { Language } from "@/lib/language";
import { profilesCopy } from "@/lib/profiles-copy";

export const PROFILES_TABLE = "phase_profiles";
export const PROFILE_COLUMNS =
  "id, name, is_self, birth_date, birth_time, birth_place, lat, lon, solar_return_place, updated_at";

/** Where a solar return is cast when it isn't the birthplace: the place picked, by name and coordinates. */
export const returnPlaceSchema = z.object({
  displayName: z.string().min(1).max(300),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export type ReturnPlace = z.infer<typeof returnPlaceSchema>;

/** A row of phase_profiles as the client reads it. */
export const profileRowSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(80),
  is_self: z.boolean(),
  birth_date: z.iso.date(),
  // Postgres returns `time` as HH:MM:SS.
  birth_time: z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/)
    .nullable(),
  birth_place: z.string().min(1).max(1000),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  updated_at: z.string(),
  /**
   * The place their solar return was last cast for (#184), where the Solar return page opens; null
   * for the birthplace. Absent before that column existed; anything malformed counts as the birthplace.
   */
  solar_return_place: returnPlaceSchema.nullable().optional().catch(null),
});

export type Profile = z.infer<typeof profileRowSchema>;

/** Parses rows, dropping any that don't match, and lists "me" first. */
export function parseProfiles(rows: unknown): Profile[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => profileRowSchema.safeParse(row))
    .flatMap((parsed) => (parsed.success ? [parsed.data] : []))
    .sort((a, b) => Number(b.is_self) - Number(a.is_self) || a.name.localeCompare(b.name));
}

export function profileBirthData(profile: Profile): BirthData {
  return {
    birthDate: profile.birth_date,
    birthTime: profile.birth_time?.slice(0, 5) || undefined,
    birthPlace: profile.birth_place,
    lat: profile.lat,
    lon: profile.lon,
  };
}

/** Columns to write for a profile. Only the birth details the form collected, no timezone. */
export function profileFields(data: BirthData, name: string) {
  if (data.lat == null || data.lon == null) return null;
  if (!z.iso.date().safeParse(data.birthDate).success || data.birthDate < EARLIEST_BIRTH_DATE) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;
  return {
    name: trimmed.slice(0, 80),
    birth_date: data.birthDate,
    birth_time: data.birthTime ?? null,
    birth_place: storedPlace(data.birthPlace),
    lat: data.lat,
    lon: data.lon,
  };
}

/** The database keeps up to 1000 characters; geocoder names rarely come close. */
const storedPlace = (place: string) => place.slice(0, 1000);

/** Whether two sets of birth details would give the same calculation (places as stored). */
export function sameBirthDetails(a: BirthData, b: BirthData) {
  return (
    a.birthDate === b.birthDate &&
    (a.birthTime || undefined) === (b.birthTime || undefined) &&
    storedPlace(a.birthPlace) === storedPlace(b.birthPlace) &&
    a.lat === b.lat &&
    a.lon === b.lon
  );
}

/**
 * How a saved person is shown: the name they were saved with, plus "(you)" for the reader's own.
 * Own details saved before names were editable are called "Me" and stay so until renamed.
 */
export function profileLabel(profile: Pick<Profile, "name" | "is_self">, language: Language) {
  const copy = profilesCopy[language];
  if (!profile.is_self) return profile.name;
  if (isDefaultMeName(profile.name)) return copy.me;
  return `${profile.name} (${copy.you})`;
}

/** The name the reader's own details get when saved without one ("Me" or "Yo"). */
export function isDefaultMeName(name: string) {
  return name === profilesCopy.en.me || name === profilesCopy.es.me;
}

/**
 * What saving an edit of a saved person in My data writes, validated like a save from the form
 * (`profileFields`). Every field is written, so the row ends up as shown even if another tab
 * changed it meanwhile; the phase_profiles_details_changed trigger only unlinks readings when the
 * stored details actually differ. `detailsChanged` compares with the details as loaded. The reader's
 * own details may be left unnamed: they keep their default name ("Me", or "Yo"), as when saved from
 * the form. `invalid` names the field to fix when the name or details aren't valid.
 */
export function profileEdit(
  profile: Profile,
  data: BirthData,
  typedName: string,
  meName: string
):
  | { invalid: "name" | "birthDate" | "birthPlace" }
  | { changes: NonNullable<ReturnType<typeof profileFields>>; detailsChanged: boolean; unchanged: boolean } {
  const unnamed = profile.is_self ? (isDefaultMeName(profile.name) ? profile.name : meName) : "";
  const name = typedName.trim() || unnamed;
  const fields = profileFields(data, name);
  if (!fields) return { invalid: !name ? "name" : data.lat == null || data.lon == null ? "birthPlace" : "birthDate" };
  const detailsChanged = !sameBirthDetails(profileBirthData(profile), data);
  return { changes: fields, detailsChanged, unchanged: !detailsChanged && fields.name === profile.name };
}

/**
 * How updating a saved person went, from the update's error and the rows it returned: "taken"
 * when another saved person already has the name (23505, the unique index), "gone" when no row
 * matched (deleted meanwhile, e.g. in another tab).
 */
export function profileUpdateOutcome(
  error: { code?: string } | null,
  rows: unknown
): "saved" | "taken" | "gone" | "failed" {
  if (error) return error.code === "23505" ? "taken" : "failed";
  if (!Array.isArray(rows)) return "failed";
  return rows.length > 0 ? "saved" : "gone";
}

/** The pickers' "Someone else…" option: back to the form for new details. */
export const NEW_PROFILE = "new";

/** The results' person switcher option for details that aren't a saved person. */
export const UNSAVED_RESULTS = "unsaved";

/** A person picked in the results' switcher, tied to the results (`on`) it was picked on. */
export type PersonPick = { on: string; id: string };

/**
 * State of the results' person switcher. The select only picks: on Windows and Linux, arrow keys
 * and typeahead on a closed select fire `change`, so switching there would load a reading per key
 * (WCAG 3.2.2). Show applies the pick, and only when it would switch to someone else. A pick is
 * dropped once the results change, or if the person it names is no longer saved.
 */
export function personSwitcherState(peopleIds: readonly string[], value: string | undefined, pick?: PersonPick) {
  const current = value && peopleIds.includes(value) ? value : UNSAVED_RESULTS;
  const pickable = pick && pick.on === current && (pick.id === NEW_PROFILE || peopleIds.includes(pick.id));
  const selected = pickable ? pick.id : current;
  return { current, selected, canShow: selected !== current };
}
