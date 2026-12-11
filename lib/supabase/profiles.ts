/**
 * Saved people's queries. RLS limits every one to the signed-in account; each returns an outcome
 * rather than throwing.
 */
import { createAuthBrowserClient } from "./browser";
import { ROW_LIMIT_ERROR, UNIQUE_VIOLATION } from "./errors";
import type { SavedChartSummary } from "@/lib/journal";
import type { BirthData } from "@/types";
import {
  PROFILE_COLUMNS,
  PROFILES_TABLE,
  parseProfiles,
  profileUpdateOutcome,
  type Profile,
  type ReturnPlace,
  type profileFields,
} from "@/lib/profiles";

type ProfileFields = NonNullable<ReturnType<typeof profileFields>>;

export async function listProfiles(owner: string, signal: AbortSignal): Promise<Profile[] | "error"> {
  const client = createAuthBrowserClient();
  if (!client) return "error";
  try {
    const { data, error } = await client
      .from(PROFILES_TABLE)
      .select(PROFILE_COLUMNS)
      .eq("user_id", owner)
      .abortSignal(signal);
    return error ? "error" : parseProfiles(data);
  } catch {
    return "error";
  }
}

/**
 * Adds a person. "duplicate" or "selfExists": someone with this name, or a second "me", is already
 * saved. "full": the account is at its cap.
 */
export async function insertProfile(
  owner: string,
  fields: ProfileFields,
  isSelf: boolean
): Promise<{ id: string } | "duplicate" | "selfExists" | "full" | "failed"> {
  const client = createAuthBrowserClient();
  if (!client) return "failed";
  try {
    const { data, error } = await client
      .from(PROFILES_TABLE)
      .insert({ ...fields, is_self: isSelf, user_id: owner })
      .select("id")
      .single();
    if (!error) return { id: data.id };
    if (error.code === UNIQUE_VIOLATION) return isSelf ? "selfExists" : "duplicate";
    return error.code === ROW_LIMIT_ERROR ? "full" : "failed";
  } catch {
    return "failed";
  }
}

/** Writes every field of a saved person; see profileUpdateOutcome for the answers. */
export async function updateProfile(owner: string, id: string, fields: ProfileFields) {
  const client = createAuthBrowserClient();
  if (!client) return "failed" as const;
  try {
    const { data, error } = await client
      .from(PROFILES_TABLE)
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", owner)
      .select("id");
    return profileUpdateOutcome(error, data);
  } catch {
    return "failed" as const;
  }
}

/** A saved person's birth chart summary as stored (unchecked); null if none or on failure. */
export async function getChartSummary(owner: string, id: string, signal: AbortSignal): Promise<unknown> {
  const client = createAuthBrowserClient();
  if (!client) return null;
  try {
    const { data } = await client
      .from(PROFILES_TABLE)
      .select("chart_summary")
      .eq("id", id)
      .eq("user_id", owner)
      .abortSignal(signal)
      .maybeSingle();
    return data?.chart_summary ?? null;
  } catch {
    return null;
  }
}

/**
 * Keeps it on the person, replacing the one before, only while their stored details are still the ones
 * it was written for. A failure only means it's asked for again; the database clears it when their
 * birth details change.
 */
export async function saveChartSummary(
  owner: string,
  id: string,
  { birthDate, birthTime, lat, lon }: BirthData,
  summary: SavedChartSummary
): Promise<void> {
  const client = createAuthBrowserClient();
  if (!client) return;
  try {
    if (lat == null || lon == null) return;
    const update = client
      .from(PROFILES_TABLE)
      .update({ chart_summary: summary })
      .eq("id", id)
      .eq("user_id", owner)
      .eq("birth_date", birthDate)
      .eq("lat", lat)
      .eq("lon", lon);
    await (birthTime ? update.eq("birth_time", birthTime) : update.is("birth_time", null));
  } catch {
    // Nothing to tell the reader: the summary is on screen either way.
  }
}

/**
 * Keeps where a saved person's solar return was last cast (null: the birthplace), so the page opens
 * there next time. Only the name and coordinates are stored. A failure only means it opens on the
 * place kept before.
 */
export async function saveSolarReturnPlace(owner: string, id: string, place: ReturnPlace | null): Promise<boolean> {
  const client = createAuthBrowserClient();
  if (!client) return false;
  try {
    const kept = place && { displayName: place.displayName, lat: place.lat, lon: place.lon };
    const { data, error } = await client
      .from(PROFILES_TABLE)
      .update({ solar_return_place: kept })
      .eq("id", id)
      .eq("user_id", owner)
      .select("id");
    return !error && Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

export async function deleteProfile(owner: string, id: string): Promise<boolean> {
  const client = createAuthBrowserClient();
  if (!client) return false;
  try {
    const { error } = await client.from(PROFILES_TABLE).delete().eq("id", id).eq("user_id", owner);
    return !error;
  } catch {
    return false;
  }
}

/** Every saved person and reading of the signed-in account, in one transaction. */
export async function deleteMyData(): Promise<boolean> {
  const client = createAuthBrowserClient();
  if (!client) return false;
  try {
    const { error } = await client.rpc("phase_delete_my_data");
    return !error;
  } catch {
    return false;
  }
}
