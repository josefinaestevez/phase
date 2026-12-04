"use client";

import { useCallback, useEffect, useState } from "react";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { PROFILE_COLUMNS, PROFILES_TABLE, parseProfiles, type Profile } from "@/lib/profiles";

export type ProfilesState = Profile[] | "loading" | "error";

/** The signed-in user's saved people. RLS limits the query to their own rows. */
export function useProfiles(owner: string | null | undefined) {
  // Tagged with the owner so another account's rows are never shown after a switch.
  const [state, setState] = useState<{ owner: string; profiles: ProfilesState; version: number }>();
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    const client = createAuthBrowserClient();
    if (!client || !owner) return;
    const controller = new AbortController();

    const load = async () => {
      try {
        const { data, error } = await client.from(PROFILES_TABLE)
          .select(PROFILE_COLUMNS)
          .eq("user_id", owner)
          .abortSignal(controller.signal);
        if (!controller.signal.aborted) setState({ owner, profiles: error ? "error" : parseProfiles(data), version });
      } catch {
        if (!controller.signal.aborted) setState({ owner, profiles: "error", version });
      }
    };

    void load();
    return () => controller.abort();
  }, [owner, version]);

  const profiles: ProfilesState = owner && state?.owner === owner ? state.profiles : "loading";
  // True while a reload requested with `reload()` hasn't arrived yet.
  const refreshing = profiles !== "loading" && state?.version !== version;
  return { profiles, reload, refreshing };
}
