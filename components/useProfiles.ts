"use client";

import { useCallback, useEffect, useState } from "react";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { PROFILE_COLUMNS, PROFILES_TABLE, parseProfiles, type Profile } from "@/lib/profiles";

export type ProfilesState = Profile[] | "loading" | "error";

/** The signed-in user's saved people. RLS limits the query to their own rows. */
export function useProfiles(owner: string | null | undefined) {
  const [profiles, setProfiles] = useState<ProfilesState>("loading");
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
        if (!controller.signal.aborted) setProfiles(error ? "error" : parseProfiles(data));
      } catch {
        if (!controller.signal.aborted) setProfiles("error");
      }
    };

    void load();
    return () => controller.abort();
  }, [owner, version]);

  return { profiles: owner ? profiles : ("loading" as const), reload };
}
