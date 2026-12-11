/**
 * The journal's queries. RLS limits every one to the signed-in account; the `user_id` filters make
 * that explicit and use the index. Each returns an outcome rather than throwing.
 */
import { createAuthBrowserClient } from "./browser";
import { FOREIGN_KEY_VIOLATION, ROW_LIMIT_ERROR } from "./errors";
import type { SavedSnapshot } from "@/lib/journal";

const TABLE = "phase_saved_readings";
// The person comes from phase_profiles; deleting them unlinks the reading, so no name lingers.
const PROFILE_EMBED = "profile:phase_profiles!phase_saved_readings_profile_fkey(name, is_self)";

export type LinkedProfile = { name: string; is_self: boolean } | null;
/** What a journal row is: a day of transits, a solar return (of `year`), or a synastry (of two people). */
export type ReadingKind =
  | { kind: "transits" }
  | { kind: "solar-return"; year: number; timezone: string }
  | { kind: "synastry"; names: [string, string] };
export type ReadingEntry = { id: string; calculated_for: string; profile: LinkedProfile } & ReadingKind;

/**
 * The journal row's kind, read from the columns `kind`, `year`, `tz` and `names` that the list asks the
 * snapshot for.
 */
function readingKind(kind: unknown, year: unknown, timezone: unknown, names?: unknown): ReadingKind {
  if (kind === "synastry") {
    const valid = Array.isArray(names) && names.length === 2 && names.every((name) => typeof name === "string");
    return { kind, names: valid ? (names as [string, string]) : ["?", "?"] };
  }
  const value = typeof year === "string" ? Number(year) : year;
  return kind === "solar-return" && typeof value === "number" && Number.isInteger(value)
    ? { kind, year: value, timezone: typeof timezone === "string" && timezone ? timezone : "UTC" }
    : { kind: "transits" };
}

/** PostgREST returns the linked person as an object; untyped clients may model it as a list. */
function linkedProfile(value: unknown): LinkedProfile {
  const row: unknown = Array.isArray(value) ? value[0] : value;
  if (typeof row !== "object" || row === null) return null;
  const { name, is_self } = row as Record<string, unknown>;
  return typeof name === "string" && typeof is_self === "boolean" ? { name, is_self } : null;
}

/**
 * The newest transit reading saved for a person, as stored (unchecked); null if none or on failure.
 * Solar returns are left out: one dated in the future would hide today's transits.
 */
export async function findLatestReading(owner: string, profileId: string, signal: AbortSignal) {
  const client = createAuthBrowserClient();
  if (!client) return null;
  try {
    const { data } = await client
      .from(TABLE)
      .select("id, calculated_for, reading")
      .eq("user_id", owner)
      .eq("profile_id", profileId)
      .is("reading->>kind", null)
      .order("calculated_for", { ascending: false })
      .limit(1)
      .abortSignal(signal)
      .maybeSingle();
    return data;
  } catch {
    return null;
  }
}

/** Readings `from`–`to` (inclusive), newest first; null on failure. */
export async function listReadings(
  owner: string,
  from: number,
  to: number,
  signal: AbortSignal
): Promise<ReadingEntry[] | null> {
  const client = createAuthBrowserClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from(TABLE)
      .select(
        `id, calculated_for, kind:reading->>kind, year:reading->>year, tz:reading->>timezone, names:reading->names, ${PROFILE_EMBED}`
      )
      .eq("user_id", owner)
      .order("calculated_for", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to)
      .abortSignal(signal);
    if (error) return null;
    return data.map((row) => ({
      id: row.id,
      calculated_for: row.calculated_for,
      profile: linkedProfile(row.profile),
      ...readingKind(row.kind, row.year, row.tz, row.names),
    }));
  } catch {
    return null;
  }
}

/** One reading as stored (unchecked) with its person; null if missing or on failure. */
export async function getReading(owner: string, id: string, signal: AbortSignal) {
  const client = createAuthBrowserClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from(TABLE)
      .select(`calculated_for, reading, profile_id, ${PROFILE_EMBED}`)
      .eq("id", id)
      .eq("user_id", owner)
      .abortSignal(signal)
      .maybeSingle();
    if (error || !data) return null;
    return {
      calculatedFor: data.calculated_for,
      reading: data.reading,
      profileId: typeof data.profile_id === "string" ? data.profile_id : undefined,
      person: linkedProfile(data.profile),
    };
  } catch {
    return null;
  }
}

/**
 * Saves a reading under `id`, replacing what a retried save may already have stored. If the linked
 * person was deleted meanwhile (e.g. in another tab), it's saved unlinked.
 */
export async function upsertReading(row: {
  id: string;
  user_id: string;
  calculated_for: string;
  reading: SavedSnapshot;
  profile_id: string | null;
}): Promise<"saved" | "full" | "failed"> {
  const client = createAuthBrowserClient();
  if (!client) return "failed";
  try {
    let { error } = await client.from(TABLE).upsert(row, { onConflict: "id" });
    if (error?.code === FOREIGN_KEY_VIOLATION && row.profile_id) {
      ({ error } = await client.from(TABLE).upsert({ ...row, profile_id: null }, { onConflict: "id" }));
    }
    if (!error) return "saved";
    return error.code === ROW_LIMIT_ERROR ? "full" : "failed";
  } catch {
    return "failed";
  }
}

/** Updates a saved reading, never recreating it: "gone" if it no longer exists. */
export async function updateReading(
  owner: string,
  id: string,
  patch: { reading: SavedSnapshot; profile_id?: string | null }
): Promise<"saved" | "gone" | "failed"> {
  const client = createAuthBrowserClient();
  if (!client) return "failed";
  const run = (values: typeof patch) => client.from(TABLE).update(values).eq("id", id).eq("user_id", owner).select("id");
  try {
    let { data, error } = await run(patch);
    if (error?.code === FOREIGN_KEY_VIOLATION && patch.profile_id) {
      ({ data, error } = await run({ ...patch, profile_id: null }));
    }
    if (error) return "failed";
    return (data?.length ?? 0) > 0 ? "saved" : "gone";
  } catch {
    return "failed";
  }
}

export async function deleteReading(owner: string, id: string): Promise<boolean> {
  const client = createAuthBrowserClient();
  if (!client) return false;
  try {
    const { error } = await client.from(TABLE).delete().eq("id", id).eq("user_id", owner);
    return !error;
  } catch {
    return false;
  }
}
