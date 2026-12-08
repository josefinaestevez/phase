"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Dialog, TextField } from "@josefinaestevez/ui";
import type { User } from "@supabase/supabase-js";
import { useLanguage } from "@/components/LanguageProvider";
import { authCopy } from "@/lib/auth-copy";
import { authCallbackUrl, returnPath } from "@/lib/safe-redirect";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { signOutAndReload } from "./signOut";

type AuthMessage =
  | "checkEmail"
  | "signInFailed"
  | "signUpFailed"
  | "googleFailed"
  | "signOutFailed"
  | "callbackFailed"
  | "resetEmail"
  | "resetRequestFailed";

/** The sign-in window: Google, email and password, or a password reset; signed in, the account. */
export default function SignInDialog({
  user,
  callbackFailed,
  recovering,
  onClose,
}: {
  user: User | null | undefined;
  callbackFailed: boolean;
  recovering: boolean;
  onClose: () => void;
}) {
  // Closes once: a sign-in or sign-out finishing after the reader already closed the window
  // (Escape, backdrop) must not close it a second time.
  const closed = useRef(false);
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  };
  const { language } = useLanguage();
  const copy = authCopy[language];
  const [mode, setMode] = useState<"signIn" | "signUp" | "recover">(recovering ? "recover" : "signIn");
  const [message, setMessage] = useState<AuthMessage | null>(callbackFailed ? "callbackFailed" : null);
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const signedUpEmail = useRef("");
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
      const { data: result, error } =
        mode === "signUp"
          ? await client.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: callbackUrl() },
            })
          : await client.auth.signInWithPassword({ email, password });

      if (error) {
        setMessage(mode === "signUp" ? "signUpFailed" : "signInFailed");
      } else {
        form.reset();
        if (mode === "signUp" && !result.session) {
          // Remember the address for "Sign in with this email"; the form itself stays cleared.
          signedUpEmail.current = email;
          setMessage("checkEmail");
        }
        if (result.session) close();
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
        options: { redirectTo: callbackUrl() },
      });
      if (!error) return; // The browser is leaving Phase for Google.
    } catch {
      // Show a localized message instead of a provider error.
    }
    setPending(false);
    setMessage("googleFailed");
  }

  function signOut() {
    if (pending) return;
    void signOutAndReload({
      onStart: () => {
        setPending(true);
        setMessage(null);
      },
      onFailed: () => {
        setPending(false);
        setMessage("signOutFailed");
      },
    });
  }

  const showForm = user === null || (isRecovery && user !== undefined);
  const title = !showForm
    ? copy.account
    : isRecovery
      ? copy.resetPassword
      : mode === "signUp"
        ? copy.signUp
        : copy.welcomeBack;
  const intro = isRecovery ? copy.resetIntro : mode === "signUp" ? copy.signUpIntro : copy.signInIntro;
  const messageIsStatus = message === "checkEmail" || message === "resetEmail";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={title}
      description={showForm ? intro : undefined}
      closeLabel={copy.close}
      className="max-w-sm"
    >
      <div className="space-y-6">
        {user === undefined && (
          <p role="status" className="text-center text-sm text-arcana-mist">
            {copy.loading}
          </p>
        )}
        {showForm && (
          <>
            {!isRecovery && (
              <>
                <button
                  type="button"
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-arcana-accent/20 px-3 text-sm text-arcana-parchment hover:border-arcana-accent/60 focus-ring disabled:cursor-default disabled:opacity-50"
                  disabled={pending}
                  onClick={signInWithGoogle}
                >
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
                      className="min-h-11 cursor-pointer px-2 py-2 text-xs font-medium uppercase tracking-wide text-arcana-mist first:rounded-l-[11px] last:rounded-r-[11px] hover:text-arcana-parchment focus-ring focus-visible:z-10 disabled:cursor-default aria-pressed:bg-arcana-accent/15 aria-pressed:text-arcana-accent"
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
              {/* The labels are hidden (the placeholders repeat them), and so is their required mark. */}
              <p className="text-xs text-arcana-muted">{copy.allRequired}</p>
              <TextField
                ref={emailRef}
                label={copy.email}
                hideLabel
                name="email"
                type="email"
                placeholder={copy.email}
                autoComplete="email"
                defaultValue={email}
                required
                disabled={pending}
              />
              {!isRecovery && (
                <TextField
                  label={copy.password}
                  hideLabel
                  name="password"
                  type="password"
                  placeholder={copy.password}
                  autoComplete={mode === "signUp" ? "new-password" : "current-password"}
                  required
                  disabled={pending}
                />
              )}
              <Button className="min-h-11 w-full cursor-pointer" type="submit" isLoading={pending}>
                {mode === "recover" ? copy.sendResetLink : copy[mode]}
              </Button>
              {mode !== "signUp" && (
                <button
                  type="button"
                  disabled={pending}
                  className="mx-auto block min-h-11 cursor-pointer rounded-sm px-2 text-sm text-arcana-accent underline underline-offset-4 focus-ring disabled:cursor-default"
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
            <Button variant="ghost" className="min-h-11 w-full cursor-pointer" isLoading={pending} onClick={signOut}>
              {copy.signOut}
            </Button>
          </div>
        )}
        {message && (
          <p
            role={messageIsStatus ? "status" : "alert"}
            className={messageIsStatus ? "text-sm text-arcana-accent" : "text-sm text-arcana-danger"}
          >
            {copy[message]}
            {message === "checkEmail" && mode === "signUp" && showForm && <> {copy.alreadyHaveAccount}</>}
          </p>
        )}
        {message === "checkEmail" && mode === "signUp" && showForm && (
          <button
            type="button"
            className="mx-auto block min-h-11 cursor-pointer rounded-sm px-2 text-sm text-arcana-accent underline underline-offset-4 focus-ring"
            onClick={() => {
              // Prefer what's in the field now, in case the address was corrected after signing up.
              setEmail(emailRef.current?.value.trim() || signedUpEmail.current);
              focusEmail.current = true;
              setMode("signIn");
              setMessage(null);
            }}
          >
            {copy.signInInstead}
          </button>
        )}
      </div>
    </Dialog>
  );
}

/** The auth callback, returning to the page the reader is on. */
function callbackUrl() {
  return authCallbackUrl(window.location.origin, returnPath(window.location));
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="shrink-0">
      <path
        d="M15.68 8.18c0-.57-.05-1.11-.14-1.64H8v3.1h4.31a3.68 3.68 0 0 1-1.6 2.42v2h2.59c1.52-1.4 2.4-3.46 2.4-5.88Z"
        fill="#4285F4"
      />
      <path
        d="M8 16c2.16 0 3.97-.72 5.3-1.94l-2.59-2a4.8 4.8 0 0 1-7.15-2.52H.94v2.07A8 8 0 0 0 8 16Z"
        fill="#34A853"
      />
      <path
        d="M3.56 9.54A4.82 4.82 0 0 1 3.3 8c0-.54.09-1.06.26-1.54V4.39H.94A8 8 0 0 0 0 8c0 1.29.31 2.51.94 3.61l2.62-2.07Z"
        fill="#FBBC05"
      />
      <path
        d="M8 3.18c1.22 0 2.3.42 3.16 1.24l2.37-2.37A8 8 0 0 0 .94 4.39L3.56 6.46A4.77 4.77 0 0 1 8 3.18Z"
        fill="#EA4335"
      />
    </svg>
  );
}
