"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { supabaseConfig } from "@/lib/supabase/config";
import { clearRememberedReadings } from "@/lib/reading-history";

/** For presentation only. Supabase authorizes journal queries with RLS. */
export function useAuthUser() {
  const [user, setUser] = useState<User | null | undefined>(supabaseConfig ? undefined : null);

  useEffect(() => {
    const client = createAuthBrowserClient();
    if (!client) return;

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") clearRememberedReadings();
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  return user;
}
