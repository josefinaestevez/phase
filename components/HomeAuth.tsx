"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@josefinaestevez/ui";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authCopy } from "@/lib/auth-copy";
import { journalCopy } from "@/lib/journal-copy";
import { profilesCopy } from "@/lib/profiles-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { useLanguage } from "./LanguageProvider";
import { useAuthUser } from "./useAuthUser";

type AuthMessage = "checkEmail" | "signInFailed" | "signUpFailed" | "googleFailed" | "signOutFailed" | "callbackFailed";

export default function HomeAuth() {
  const { language } = useLanguage();
  const copy = authCopy[language];
  const searchParams = useSearchParams();
  const callbackFailed = searchParams.get("auth_error") === "1";
  const [requestedOpen, setRequestedOpen] = useState(false);
  const user = useAuthUser();

  function closeDialog() {
    setRequestedOpen(false);
    if (callbackFailed) {
      const url = new URL(window.location.href);
      url.searchParams.delete("auth_error");
      window.history.replaceState(null, "", url);
    }
  }

  return (
    <>
      <div className="absolute right-4 top-2 z-10 flex items-center gap-2">
        {user && (
          <Link href="/journal" className={buttonVariants({ variant: "ghost", size: "sm", className: "min-h-11" })}>
            {journalCopy[language].title}
          </Link>
        )}
        {user && (
          <Link href="/my-data" className={buttonVariants({ variant: "ghost", size: "sm", className: "min-h-11" })}>
            {profilesCopy[language].title}
          </Link>
        )}
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setRequestedOpen(true)}
          className="min-h-11 cursor-pointer rounded-sm px-2 text-xs uppercase tracking-widest text-arcana-mist hover:text-arcana-parchment focus-visible:outline-2 focus-visible:outline-arcana-accent"
        >
          {user ? copy.account : copy.signIn}
        </button>
      </div>
      {(requestedOpen || callbackFailed) && (
        <SignInDialog user={user} callbackFailed={callbackFailed} onClose={closeDialog} />
      )}
    </>
  );
}

function SignInDialog({ user, callbackFailed, onClose }: {
  user: User | null | undefined;
  callbackFailed: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { language } = useLanguage();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl bg-transparent text-left text-arcana-parchment backdrop:bg-arcana-ink/80 backdrop:backdrop-blur-sm"
    >
      <button
        type="button"
        aria-label={authCopy[language].close}
        onClick={() => dialogRef.current?.close()}
        className="absolute right-2 top-2 flex size-11 cursor-pointer items-center justify-center rounded-md text-arcana-mist hover:text-arcana-parchment focus-visible:outline-2 focus-visible:outline-arcana-accent"
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 stroke-current" fill="none">
          <path d="m4 4 8 8m0-8-8 8" strokeLinecap="round" strokeWidth="1.5" />
        </svg>
      </button>
      <AccountPanel titleId={titleId} user={user} callbackFailed={callbackFailed} onDone={() => dialogRef.current?.close()} />
    </dialog>
  );
}

function AccountPanel({ titleId, user, callbackFailed, onDone }: {
  titleId: string;
  user: User | null | undefined;
  callbackFailed: boolean;
  onDone: () => void;
}) {
  const { language } = useLanguage();
  const copy = authCopy[language];
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [message, setMessage] = useState<AuthMessage | null>(callbackFailed ? "callbackFailed" : null);
  const [pending, setPending] = useState(false);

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
        if (result.session) onDone();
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
      else onDone();
    } catch {
      setMessage("signOutFailed");
    } finally {
      setPending(false);
    }
  }

  const inputClass = "min-h-11 w-full rounded-xl border border-arcana-accent/20 bg-white/5 px-4 py-2.5 text-base text-arcana-parchment placeholder:text-arcana-mist focus-visible:outline-2 focus-visible:outline-arcana-accent sm:text-sm";
  const showForm = user === null;
  const title = showForm ? (mode === "signUp" ? copy.signUp : copy.welcomeBack) : copy.account;

  return (
      <section className="w-full max-w-sm space-y-6 rounded-2xl border border-arcana-accent/20 bg-arcana-ink p-6 shadow-2xl shadow-black/50 sm:p-8">
        <header className="space-y-1 text-center">
          <svg aria-hidden="true" viewBox="0 0 16 16" className="mx-auto size-4 fill-current text-arcana-accent">
            <path d="M8 0c0 4.4 3.6 8 8 8-4.4 0-8 3.6-8 8 0-4.4-3.6-8-8-8 4.4 0 8-3.6 8-8Z" />
          </svg>
          <h2 id={titleId} className="font-serif text-3xl text-arcana-parchment">{title}</h2>
          {showForm && <p className="text-sm text-arcana-mist">{mode === "signUp" ? copy.signUpIntro : copy.signInIntro}</p>}
        </header>
        {user === undefined && <p role="status" className="text-center text-sm text-arcana-mist">{copy.loading}</p>}
        {showForm && (
          <>
            <button type="button" className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-arcana-accent/20 px-3 text-sm text-arcana-parchment hover:border-arcana-accent/60 focus-visible:outline-2 focus-visible:outline-arcana-accent disabled:cursor-default disabled:opacity-50" disabled={pending} onClick={signInWithGoogle}>
              <GoogleIcon />
              {copy.google}
            </button>
            <p className="flex items-center gap-3 text-xs text-arcana-mist before:flex-1 before:border-t before:border-arcana-accent/20 after:flex-1 after:border-t after:border-arcana-accent/20">
              {copy.orEmail}
            </p>
            <div className="grid grid-cols-2 rounded-xl border border-arcana-accent/20">
              {(["signUp", "signIn"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  disabled={pending}
                  className="min-h-11 cursor-pointer px-2 py-2 text-xs font-medium uppercase tracking-wide text-arcana-mist first:rounded-l-[11px] last:rounded-r-[11px] hover:text-arcana-parchment focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-arcana-accent disabled:cursor-default aria-pressed:bg-arcana-accent/15 aria-pressed:text-arcana-accent"
                  onClick={() => {
                    if (mode === option) return;
                    setMode(option);
                    setMessage(null);
                  }}
                >
                  {option === "signUp" ? copy.signUpTab : copy.signIn}
                </button>
              ))}
            </div>
            <form key={mode} method="post" onSubmit={submitEmail} className="space-y-3">
              <label className="block">
                <span className="sr-only">{copy.email}</span>
                <input className={inputClass} name="email" type="email" placeholder={copy.email} autoComplete="email" required disabled={pending} />
              </label>
              <label className="block">
                <span className="sr-only">{copy.password}</span>
                <input
                  className={inputClass}
                  name="password"
                  type="password"
                  placeholder={copy.password}
                  autoComplete={mode === "signUp" ? "new-password" : "current-password"}
                  required
                  disabled={pending}
                />
              </label>
              <Button className="min-h-11 w-full cursor-pointer" type="submit" isLoading={pending}>{copy[mode]}</Button>
            </form>
          </>
        )}
        {user && (
          <div className="space-y-3 text-center text-sm">
            <p>{copy.signedIn}</p>
            {user.email && <p className="break-all text-sm text-arcana-mist">{user.email}</p>}
            <Button variant="ghost" className="min-h-11 w-full cursor-pointer" isLoading={pending} onClick={signOut}>{copy.signOut}</Button>
          </div>
        )}
        {message && (
          <p role={message === "checkEmail" ? "status" : "alert"} className={message === "checkEmail" ? "text-sm text-arcana-accent" : "text-sm text-red-300"}>
            {copy[message]}
          </p>
        )}
      </section>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="shrink-0">
      <path d="M15.68 8.18c0-.57-.05-1.11-.14-1.64H8v3.1h4.31a3.68 3.68 0 0 1-1.6 2.42v2h2.59c1.52-1.4 2.4-3.46 2.4-5.88Z" fill="#4285F4" />
      <path d="M8 16c2.16 0 3.97-.72 5.3-1.94l-2.59-2a4.8 4.8 0 0 1-7.15-2.52H.94v2.07A8 8 0 0 0 8 16Z" fill="#34A853" />
      <path d="M3.56 9.54A4.82 4.82 0 0 1 3.3 8c0-.54.09-1.06.26-1.54V4.39H.94A8 8 0 0 0 0 8c0 1.29.31 2.51.94 3.61l2.62-2.07Z" fill="#FBBC05" />
      <path d="M8 3.18c1.22 0 2.3.42 3.16 1.24l2.37-2.37A8 8 0 0 0 .94 4.39L3.56 6.46A4.77 4.77 0 0 1 8 3.18Z" fill="#EA4335" />
    </svg>
  );
}
