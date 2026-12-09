"use client";

import { useId, useState } from "react";
import { Button } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import SignInDialog from "@/components/account/SignInDialog";
import { useAuthUser } from "@/components/useAuthUser";
import { journalCopy } from "@/lib/journal-copy";
import { profilesCopy } from "@/lib/profiles-copy";
import { supabaseConfig } from "@/lib/supabase/config";

/**
 * The Save button (the reading, or on Birth chart the birth details) for a reader who isn't signed in,
 * rendered into the results bar: it opens the sign-in window (sign in or create an account) instead
 * of saving. Once signed in, the page swaps it for the real SaveReading.
 */
export default function SaveReadingGuest({ kind = "reading" }: { kind?: "reading" | "details" }) {
  const { language } = useLanguage();
  const label = kind === "details" ? profilesCopy[language].saveDetails : journalCopy[language].save;
  const help = kind === "details" ? profilesCopy[language].saveDetailsSignIn : journalCopy[language].saveSignIn;
  const helpId = useId();
  const user = useAuthUser();
  const [open, setOpen] = useState(false);
  if (!supabaseConfig) return null;

  return (
    <>
      <Button size="sm" shape="rounded" className="min-h-11" aria-describedby={helpId} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <p id={helpId} className="order-last basis-full text-xs text-arcana-mist">
        {help}
      </p>
      {open && <SignInDialog user={user} callbackFailed={false} recovering={false} onClose={() => setOpen(false)} />}
    </>
  );
}
