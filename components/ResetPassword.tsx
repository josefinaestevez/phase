"use client";

import { useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { authCopy } from "@/lib/auth-copy";
import { useLanguage } from "./LanguageProvider";

const INPUT_CLASS = "min-h-11 w-full rounded-xl border border-arcana-accent/20 bg-white/5 px-4 py-2.5 text-base text-arcana-parchment focus-visible:outline-2 focus-visible:outline-arcana-accent";

export default function ResetPassword({ formId: initialFormId, accountsEnabled }: { formId?: string; accountsEnabled: boolean }) {
  const { language, copy: pageCopy } = useLanguage();
  const copy = authCopy[language];
  const [message, setMessage] = useState<"passwordsMismatch" | "passwordRejected" | "passwordUpdateFailed" | "passwordUpdated" | "invalidResetLink">();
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
        {invalid && <p role="alert" className="text-sm text-arcana-mist">{copy.invalidResetLink}</p>}
        {!invalid && !saved && (
          <form method="post" onSubmit={submit} className="space-y-4">
            <input type="hidden" name="formId" value={formId} />
            <label className="block space-y-1 text-sm text-arcana-parchment">
              <span>{copy.newPassword}</span>
              <input className={INPUT_CLASS} type="password" autoComplete="new-password" name="password" required disabled={pending} />
            </label>
            <label className="block space-y-1 text-sm text-arcana-parchment">
              <span>{copy.confirmPassword}</span>
              <input className={INPUT_CLASS} type="password" autoComplete="new-password" name="confirmation" required disabled={pending} />
            </label>
            <Button className="min-h-11 w-full cursor-pointer" type="submit" isLoading={pending}>{copy.savePassword}</Button>
          </form>
        )}
        {!invalid && message && (
          <p role={saved ? "status" : "alert"} className={saved ? "text-sm text-arcana-accent" : "text-sm text-red-300"}>
            {copy[message]}
          </p>
        )}
        {(invalid || saved) && (
          <Link className={buttonVariants({ variant: "ghost" })} href={invalid && accountsEnabled ? "/?recover=1" : "/"}>
            {invalid && accountsEnabled ? copy.requestAnotherLink : pageCopy.backHome}
          </Link>
        )}
      </section>
    </main>
  );
}
