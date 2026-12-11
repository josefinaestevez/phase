"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SignInForm, { signInHeading, type SignInMode } from "@/components/account/SignInForm";
import { useLanguage } from "@/components/LanguageProvider";
import SiteHeader from "@/components/SiteHeader";
import { useAuthUser } from "@/components/useAuthUser";
import { authCopy } from "@/lib/auth-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { sessionState } from "@/lib/supabase/session-state";

/**
 * The sign-in page: the sign-in window's form on a page of its own. Signing in here, or from the header, takes
 * the reader to `returnTo`; Google and the sign-up confirmation link come back to it through the auth callback.
 */
export default function SignInView({ returnTo, callbackFailed }: { returnTo: string; callbackFailed: boolean }) {
  const { language } = useLanguage();
  const copy = authCopy[language];
  const router = useRouter();
  const user = useAuthUser();
  const [mode, setMode] = useState<SignInMode>("signIn");
  const heading = signInHeading(copy, mode);

  // Move on once the server accepts the session. The session the browser reports first comes from the cookie,
  // unchecked: a revoked one would bounce the reader between the private page and this one.
  useEffect(() => {
    if (!user) return;
    const client = createAuthBrowserClient();
    if (!client) return;
    let cancelled = false;
    client.auth
      .getUser()
      .then(({ data, error }) => {
        if (cancelled) return;
        const state = sessionState({ user: data.user, error });
        if (state === "signedIn") router.replace(returnTo);
        // Refused: forget the session here, so the form shows. An outage leaves it as it is.
        else if (state === "signedOut") void client.auth.signOut({ scope: "local" });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, router, returnTo]);

  return (
    <div className="flex-1">
      <SiteHeader active={null} />
      <main className="mx-auto max-w-sm space-y-6 px-4 py-12">
        <header className="space-y-2">
          <h1 className="font-serif text-3xl text-arcana-parchment">{heading.title}</h1>
          <p className="text-sm text-arcana-mist">{heading.intro}</p>
        </header>
        {user === null ? (
          <SignInForm
            mode={mode}
            onModeChange={setMode}
            callbackFailed={callbackFailed}
            returnTo={returnTo}
            onSignedIn={() => {}}
          />
        ) : (
          <p role="status" className="text-sm text-arcana-mist">
            {copy.loading}
          </p>
        )}
      </main>
    </div>
  );
}
