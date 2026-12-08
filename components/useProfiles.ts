"use client";

import { useCallback, useEffect, useState } from "react";
import type { Profile } from "@/lib/profiles";
import { supabaseConfig } from "@/lib/supabase/config";
import { listProfiles } from "@/lib/supabase/profiles";

export type ProfilesState = Profile[] | "loading" | "error";

/** The signed-in user's saved people. RLS limits the query to their own rows. */
export function useProfiles(owner: string | null | undefined) {
  // Tagged with the owner so another account's rows are never shown after a switch.
  const [state, setState] = useState<{ owner: string; profiles: ProfilesState; version: number }>();
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!supabaseConfig || !owner) return;
    const controller = new AbortController();
    void listProfiles(owner, controller.signal).then((profiles) => {
      if (!controller.signal.aborted) setState({ owner, profiles, version });
    });
    return () => controller.abort();
  }, [owner, version]);

  const answer = owner && state?.owner === owner ? state : undefined;
  // A reload keeps the list on screen, but asking again after a failure counts as loading.
  const retrying = answer?.profiles === "error" && answer.version !== version;
  const profiles: ProfilesState = answer && !retrying ? answer.profiles : "loading";
  return { profiles, reload };
}
