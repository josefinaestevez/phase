"use client";

import { useState, type FormEvent } from "react";
import { Button, TextField, buttonVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { authCopy } from "@/lib/auth-copy";
import { useLanguage } from "./LanguageProvider";

export default function ResetPassword({
  formId: initialFormId,
  accountsEnabled,
}: {
  formId?: string;
  accountsEnabled: boolean;
}) {
  const { language, copy: pageCopy, href } = useLanguage();
  const copy = authCopy[language];
  const [message, setMessage] = useState<
    "passwordsMismatch" | "passwordRejected" | "passwordUpdateFailed" | "passwordUpdated" | "invalidResetLink"
  >();
  const [pending, setPending] = useState(false);
  const [formId, setFormId] = useState(initialFormId);
  const invalid = !formId || message === "invalidResetLink";
  const saved = message === "passwordUpdated";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    if (data.get("password") !== data.get("confirmation")) {
      setMessage("passwordsMismatch");
      return;
    }

    setPending(true);
    setMessage(undefined);
    try {
      const response = await fetch("/auth/recovery/update", { method: "POST", body: data });
      if (response.status === 204) {
        form.reset();
        setMessage("passwordUpdated");
      } else if (response.status === 401) {
        setMessage("invalidResetLink");
      } else {
        const refreshedFormId = response.headers.get("X-Phase-Recovery-Form");
        if (refreshedFormId) setFormId(refreshedFormId);
        setMessage(response.status === 422 ? "passwordRejected" : "passwordUpdateFailed");
      }
    } catch {
      setMessage("passwordUpdateFailed");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 items-center px-4 py-12">
      <section className="w-full space-y-5 rounded-2xl border border-arcana-accent/20 bg-arcana-ink p-6 sm:p-8">
        <h1 className="font-serif text-3xl text-arcana-parchment">{copy.resetPassword}</h1>
        {invalid && (
          <p role="alert" className="text-sm text-arcana-mist">
            {copy.invalidResetLink}
          </p>
        )}
        {!invalid && !saved && (
          <form method="post" onSubmit={submit} className="space-y-4">
            <input type="hidden" name="formId" value={formId} />
            <TextField
              label={copy.newPassword}
              type="password"
              autoComplete="new-password"
              name="password"
              required
              disabled={pending}
            />
            <TextField
              label={copy.confirmPassword}
              type="password"
              autoComplete="new-password"
              name="confirmation"
              required
              disabled={pending}
            />
            <Button className="min-h-11 w-full cursor-pointer" type="submit" isLoading={pending}>
              {copy.savePassword}
            </Button>
          </form>
        )}
        {!invalid && message && (
          <p
            role={saved ? "status" : "alert"}
            className={saved ? "text-sm text-arcana-accent" : "text-sm text-arcana-danger"}
          >
            {copy[message]}
          </p>
        )}
        {(invalid || saved) && (
          <Link
            className={buttonVariants({ variant: "ghost" })}
            href={href(invalid && accountsEnabled ? "/?recover=1" : "/")}
          >
            {invalid && accountsEnabled ? copy.requestAnotherLink : pageCopy.backHome}
          </Link>
        )}
      </section>
    </main>
  );
}
