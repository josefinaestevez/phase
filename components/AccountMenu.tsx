"use client";

import { confirmLeave, leaveFailed } from "@/lib/leave-guard";
import { Suspense, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@josefinaestevez/ui";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authCopy } from "@/lib/auth-copy";
import { journalCopy } from "@/lib/journal-copy";
import { profilesCopy } from "@/lib/profiles-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { supabaseConfig } from "@/lib/supabase/config";
import { useLanguage } from "./LanguageProvider";
import { useAuthUser } from "./useAuthUser";

type AuthMessage = "checkEmail" | "signInFailed" | "signUpFailed" | "googleFailed" | "signOutFailed" | "callbackFailed" | "resetEmail" | "resetRequestFailed";

/** "Sign in", or an "Account" menu with the journal, My data and sign-out. Shown on every page. */
export default function AccountMenu() {
  if (!supabaseConfig) return null;
  // useSearchParams needs a Suspense boundary on statically rendered pages.
  return (
    <Suspense>
      <AccountControl />
    </Suspense>
  );
}

function AccountControl() {
  const { language } = useLanguage();
  const copy = authCopy[language];
  const searchParams = useSearchParams();
  const callbackFailed = searchParams.get("auth_error") === "1";
  const recovering = searchParams.get("recover") === "1";
  const [requestedOpen, setRequestedOpen] = useState(false);
  const user = useAuthUser();

  function closeDialog() {
    setRequestedOpen(false);
    if (callbackFailed || recovering) {
      const url = new URL(window.location.href);
      url.searchParams.delete("auth_error");
      url.searchParams.delete("recover");
      window.history.replaceState(null, "", url);
    }
  }

  return (
    <>
      {user ? (
        <AccountDropdown user={user} />
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          disabled={user === undefined}
          onClick={() => setRequestedOpen(true)}
          className={TRIGGER_CLASS}
        >
          {copy.signIn}
        </button>
      )}
      {(requestedOpen || callbackFailed || recovering) && (
        <SignInDialog user={user} callbackFailed={callbackFailed} recovering={recovering} onClose={closeDialog} />
      )}
    </>
  );
}

const TRIGGER_CLASS = "min-h-11 cursor-pointer rounded-sm px-2 text-xs uppercase tracking-widest text-arcana-mist hover:text-arcana-parchment focus-visible:outline-2 focus-visible:outline-arcana-accent disabled:cursor-default disabled:opacity-0";
const ITEM_CLASS = "block w-full cursor-pointer rounded-lg px-3 py-2.5 text-left text-sm text-arcana-parchment hover:bg-arcana-accent/10 focus-visible:outline-2 focus-visible:outline-arcana-accent";

function AccountDropdown({ user }: { user: User }) {
  const { language } = useLanguage();
  const copy = authCopy[language];
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [signOutState, setSignOutState] = useState<"pending" | "failed">();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (containerRef.current?.contains(event.target as Node)) return;
      setOpen(false);
      setSignOutState(undefined);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      setSignOutState(undefined);
      triggerRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    const client = createAuthBrowserClient();
    if (!client || signOutState === "pending") return;
    // A reading on screen that isn't saved yet: ask first.
    if (!(await confirmLeave())) return;
    setSignOutState("pending");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      setOpen(false);
      setSignOutState(undefined);
      // A full page load on purpose, so nothing calculated while signed in stays in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch {
      // Still here: the unsaved reading keeps its protection, and the menu shows the failure
      // (clicking the leave dialog closed it).
      leaveFailed();
      setOpen(true);
      setSignOutState("failed");
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setOpen(!open);
          setSignOutState(undefined);
        }}
        className={`${TRIGGER_CLASS} inline-flex items-center gap-1`}
      >
        {copy.account}
        <svg aria-hidden="true" viewBox="0 0 16 16" className={`size-3 stroke-current transition-transform ${open ? "rotate-180" : ""}`} fill="none">
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute right-0 top-full z-20 mt-1 w-60 space-y-1 rounded-xl border border-arcana-accent/20 bg-arcana-ink p-2 text-left shadow-2xl shadow-black/50"
        >
          {user.email && <p className="break-all px-3 py-2 text-xs text-arcana-mist">{user.email}</p>}
          <nav aria-label={copy.account} className="space-y-1">
            <Link href="/journal" className={ITEM_CLASS} onClick={() => setOpen(false)}>{journalCopy[language].title}</Link>
            <Link href="/my-data" className={ITEM_CLASS} onClick={() => setOpen(false)}>{profilesCopy[language].title}</Link>
          </nav>
          <div className="border-t border-arcana-accent/15 pt-1">
            <button type="button" className={ITEM_CLASS} disabled={signOutState === "pending"} onClick={signOut}>
              {copy.signOut}
            </button>
          </div>
          {signOutState === "failed" && <p role="alert" className="px-3 py-1 text-xs text-red-300">{copy.signOutFailed}</p>}
        </div>
      )}
    </div>
  );
}

function SignInDialog({ user, callbackFailed, recovering, onClose }: {
  user: User | null | undefined;
  callbackFailed: boolean;
  recovering: boolean;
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
      <AccountPanel titleId={titleId} user={user} callbackFailed={callbackFailed} recovering={recovering} onDone={() => dialogRef.current?.close()} />
    </dialog>
  );
}

function AccountPanel({ titleId, user, callbackFailed, recovering, onDone }: {
  titleId: string;
  user: User | null | undefined;
  callbackFailed: boolean;
  recovering: boolean;
  onDone: () => void;
}) {
  const { language } = useLanguage();
  const copy = authCopy[language];
  const [mode, setMode] = useState<"signIn" | "signUp" | "recover">(recovering ? "recover" : "signIn");
  const [message, setMessage] = useState<AuthMessage | null>(callbackFailed ? "callbackFailed" : null);
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const focusEmail = useRef(recovering);
  const isRecovery = mode === "recover";

  useEffect(() => {
    if (focusEmail.current && emailRef.current) {
      emailRef.current.focus();
      focusEmail.current = false;
    }
  }, [mode, user]);

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    if (isRecovery) {
      setPending(true);
      setMessage(null);
      try {
        const response = await fetch("/auth/recovery", { method: "POST", body: data });
        setMessage(response.status === 202 ? "resetEmail" : "resetRequestFailed");
      } catch {
        setMessage("resetRequestFailed");
      } finally {
        setPending(false);
      }
      return;
    }

    const client = createAuthBrowserClient();
    if (!client) return;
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
    // Same flow as the account menu: ask about unsaved work, then reload so nothing stays in memory.
    if (!(await confirmLeave())) return;

    setPending(true);
    setMessage(null);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      onDone();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch {
      leaveFailed();
      setMessage("signOutFailed");
    } finally {
      setPending(false);
    }
  }

  const inputClass = "min-h-11 w-full rounded-xl border border-arcana-accent/20 bg-white/5 px-4 py-2.5 text-base text-arcana-parchment placeholder:text-arcana-mist focus-visible:outline-2 focus-visible:outline-arcana-accent sm:text-sm";
  const showForm = user === null || (isRecovery && user !== undefined);
  const title = !showForm ? copy.account : isRecovery ? copy.resetPassword : mode === "signUp" ? copy.signUp : copy.welcomeBack;
  const intro = isRecovery ? copy.resetIntro : mode === "signUp" ? copy.signUpIntro : copy.signInIntro;
  const messageIsStatus = message === "checkEmail" || message === "resetEmail";

  return (
      <section className="w-full max-w-sm space-y-6 rounded-2xl border border-arcana-accent/20 bg-arcana-ink p-6 shadow-2xl shadow-black/50 sm:p-8">
        <header className="space-y-1 text-center">
          <svg aria-hidden="true" viewBox="0 0 16 16" className="mx-auto size-4 fill-current text-arcana-accent">
            <path d="M8 0c0 4.4 3.6 8 8 8-4.4 0-8 3.6-8 8 0-4.4-3.6-8-8-8 4.4 0 8-3.6 8-8Z" />
          </svg>
          <h2 id={titleId} className="font-serif text-3xl text-arcana-parchment">{title}</h2>
          {showForm && <p className="text-sm text-arcana-mist">{intro}</p>}
        </header>
        {user === undefined && <p role="status" className="text-center text-sm text-arcana-mist">{copy.loading}</p>}
        {showForm && (
          <>
            {!isRecovery && (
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
                        setEmail("");
                      }}
                    >
                      {option === "signUp" ? copy.signUpTab : copy.signIn}
                    </button>
                  ))}
                </div>
              </>
            )}
            <form key={mode} method="post" onSubmit={submitEmail} className="space-y-3">
              <label className="block">
                <span className="sr-only">{copy.email}</span>
                <input ref={emailRef} className={inputClass} name="email" type="email" placeholder={copy.email} autoComplete="email" defaultValue={email} required disabled={pending} />
              </label>
              {!isRecovery && (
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
              )}
              <Button className="min-h-11 w-full cursor-pointer" type="submit" isLoading={pending}>{mode === "recover" ? copy.sendResetLink : copy[mode]}</Button>
              {mode !== "signUp" && (
                <button
                  type="button"
                  disabled={pending}
                  className="mx-auto block min-h-11 cursor-pointer rounded-sm px-2 text-sm text-arcana-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-arcana-accent disabled:cursor-default"
                  onClick={() => {
                    setEmail(emailRef.current?.value ?? "");
                    focusEmail.current = true;
                    setMode(isRecovery ? "signIn" : "recover");
                    setMessage(null);
                  }}
                >
                  {isRecovery ? copy.backToSignIn : copy.forgotPassword}
                </button>
              )}
            </form>
          </>
        )}
        {user && !showForm && (
          <div className="space-y-3 text-center text-sm">
            <p>{copy.signedIn}</p>
            {user.email && <p className="break-all text-sm text-arcana-mist">{user.email}</p>}
            <Button variant="ghost" className="min-h-11 w-full cursor-pointer" isLoading={pending} onClick={signOut}>{copy.signOut}</Button>
          </div>
        )}
        {message && (
          <p role={messageIsStatus ? "status" : "alert"} className={messageIsStatus ? "text-sm text-arcana-accent" : "text-sm text-red-300"}>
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
