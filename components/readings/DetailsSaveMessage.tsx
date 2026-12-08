"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { profilesCopy } from "@/lib/profiles-copy";
import type { DetailsSaveStatus } from "@/lib/readings/save";

/** The outcome of "Keep these birth details" ticked in the form. */
export default function DetailsSaveMessage({ status }: { status?: DetailsSaveStatus }) {
  const { language } = useLanguage();
  const copy = profilesCopy[language];
  if (!status || status === "saving") return null;
  const text = {
    saved: copy.saved,
    failed: copy.saveFailed,
    duplicate: copy.duplicateName,
    selfExists: copy.selfExists,
    full: copy.peopleFull,
  }[status];
  return (
    <p
      role={status === "saved" ? "status" : "alert"}
      className={`mb-6 text-center text-sm ${status === "saved" ? "text-arcana-mist" : "text-arcana-danger"}`}
    >
      {text}
    </p>
  );
}
