"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { isSigningOut } from "@/components/account/signOut";
import { signInHref } from "@/lib/private-pages";
import { confirmedUser, sessionState } from "@/lib/supabase/session-state";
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
      // An account whose email isn't confirmed is shown as signed out, as proxy.ts treats it (#189).
      setUser(confirmedUser(session?.user));
    });
    return () => subscription.unsubscribe();
  }, []);

  return user;
}

/**
 * On a private page, sends a reader who signs out (in another tab, say) to the sign-in page, returning here.
 * proxy.ts sends visitors who arrive signed out; this covers the rest. Only when Supabase Auth confirms there is
 * no session: a refresh that failed in an outage, or this tab's own sign-out (which loads home), stays put.
 */
export function useSignInWhenSignedOut(user: User | null | undefined) {
  const router = useRouter();
  useEffect(() => {
    if (user !== null || isSigningOut()) return;
    const client = createAuthBrowserClient();
    if (!client) return;
    let cancelled = false;
    client.auth
      .getUser()
      .then(({ data, error }) => {
        if (cancelled || isSigningOut() || sessionState({ user: data.user, error }) !== "signedOut") return;
        router.replace(signInHref(`${window.location.pathname}${window.location.search}`));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, router]);
}
