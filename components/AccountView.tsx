"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, Card, buttonVariants } from "@josefinaestevez/ui";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authCopy } from "@/lib/auth-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { supabaseConfig } from "@/lib/supabase/config";
import { PhaseLanguageSwitcher, useLanguage } from "./LanguageProvider";

type AuthMessage = "checkEmail" | "signInFailed" | "signUpFailed" | "googleFailed" | "signOutFailed" | "callbackFailed";

export default function AccountView({ callbackFailed }: { callbackFailed: boolean }) {
  const router = useRouter();
  const { language } = useLanguage();
  const copy = authCopy[language];
  const [user, setUser] = useState<User | null | undefined>();
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [message, setMessage] = useState<AuthMessage | null>(callbackFailed ? "callbackFailed" : null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const client = createAuthBrowserClient();
    if (!client) return;
    // The session only controls this client-side view. It never authorizes data access.
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = createAuthBrowserClient();
    if (!client || pending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    setPending(true);
    setMessage(null);

    try {
      const { data: result, error } = mode === "signUp"
        ? await client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: new URL("/auth/callback", window.location.origin).href },
          })
        : await client.auth.signInWithPassword({ email, password });

      if (error) {
        setMessage(mode === "signUp" ? "signUpFailed" : "signInFailed");
      } else {
        form.reset();
        if (mode === "signUp" && !result.session) setMessage("checkEmail");
        if (result.session && callbackFailed) router.replace("/account", { scroll: false });
      }
    } catch {
      setMessage(mode === "signUp" ? "signUpFailed" : "signInFailed");
    } finally {
      setPending(false);
    }
  }

  async function signInWithGoogle() {
    const client = createAuthBrowserClient();
    if (!client || pending) return;

    setPending(true);
    setMessage(null);
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: new URL("/auth/callback", window.location.origin).href },
      });
      if (!error) return; // The browser is leaving Phase for Google.
    } catch {
      // Show a localized message instead of a provider error.
    }
    setPending(false);
    setMessage("googleFailed");
  }

  async function signOut() {
    const client = createAuthBrowserClient();
    if (!client || pending) return;

    setPending(true);
    setMessage(null);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) setMessage("signOutFailed");
    } catch {
      setMessage("signOutFailed");
    } finally {
      setPending(false);
    }
  }

  const inputClass = "w-full rounded-lg border border-arcana-accent/20 bg-arcana-ink px-4 py-3 text-arcana-parchment focus:outline-none focus:ring-2 focus:ring-arcana-accent";

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <div className="mb-6 flex justify-end"><PhaseLanguageSwitcher /></div>
      <h1 className="mb-4 font-serif text-3xl text-arcana-parchment">{copy.account}</h1>
      <Card className="space-y-5 font-sans">
        {!supabaseConfig && <p>{copy.unavailable}</p>}
        {supabaseConfig && user === undefined && <p role="status">{copy.loading}</p>}
        {supabaseConfig && user === null && (
          <>
            <Button className="w-full" variant="ghost" disabled={pending} onClick={signInWithGoogle}>
              {copy.google}
            </Button>
            <p className="text-center text-sm text-arcana-mist">{copy.orEmail}</p>
            <form key={mode} method="post" onSubmit={submitEmail} className="space-y-4">
              <label className="block space-y-1 text-sm">
                <span>{copy.email}</span>
                <input className={inputClass} name="email" type="email" autoComplete="email" required disabled={pending} />
              </label>
              <label className="block space-y-1 text-sm">
                <span>{copy.password}</span>
                <input
                  className={inputClass}
                  name="password"
                  type="password"
                  autoComplete={mode === "signUp" ? "new-password" : "current-password"}
                  required
                  disabled={pending}
                />
              </label>
              <Button className="w-full" type="submit" isLoading={pending}>{copy[mode]}</Button>
            </form>
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => {
                setMode(mode === "signIn" ? "signUp" : "signIn");
                setMessage(null);
              }}
            >
              {mode === "signIn" ? copy.useSignUp : copy.useSignIn}
            </Button>
          </>
        )}
        {user && (
          <>
            <p>{copy.signedIn}</p>
            {user.email && <p className="break-all text-sm text-arcana-mist">{user.email}</p>}
            <Button variant="ghost" isLoading={pending} onClick={signOut}>{copy.signOut}</Button>
          </>
        )}
        {message && <p role={message === "checkEmail" ? "status" : "alert"} className="text-sm">{copy[message]}</p>}
      </Card>
      <p className="mt-5 text-sm text-arcana-mist">{copy.optional}</p>
      <Link href="/transits" className={buttonVariants({ variant: "ghost", className: "mt-3" })}>
        {copy.continue}
      </Link>
    </main>
  );
}
