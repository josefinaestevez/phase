"use client";

import { useId, useState, type RefObject } from "react";
import { Button } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import type { SaveReadingHandle } from "@/components/SaveReading";
import { journalCopy } from "@/lib/journal-copy";

/**
 * Save beside the solar return's year and place (#184), so the reader sees whether the return they just
 * picked is in the journal without scrolling up. It saves through the results bar's Save (`saveRef`),
 * so the two never disagree.
 */
export default function ReturnSaveAction({
  saveRef,
  saved,
  year,
  placeName,
  disabled,
}: {
  saveRef: RefObject<SaveReadingHandle | null>;
  /** The return shown is in the journal. */
  saved: boolean;
  year: number;
  /** The place shown: the one picked, or the birthplace. */
  placeName: string;
  disabled?: boolean;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const helpId = useId();
  const [state, setState] = useState<"idle" | "saving" | "failed" | "full">("idle");

  if (saved) {
    return (
      <p role="status" className="border-t border-arcana-accent/10 pt-4 font-sans text-sm text-arcana-mist">
        {copy.solarReturn.savedFor(year, placeName)}
      </p>
    );
  }
  async function save() {
    setState("saving");
    const ok = (await saveRef.current?.save()) ?? false;
    // Only a real failure is shown: a save declined because one is already running just waits for it.
    setState(ok ? "idle" : (saveRef.current?.failure() ?? "idle"));
  }
  return (
    <div className="flex flex-col items-start gap-2 border-t border-arcana-accent/10 pt-4">
      <p id={helpId} className="font-sans text-sm text-arcana-mist">
        {copy.solarReturn.notSavedYet}
      </p>
      <Button
        size="sm"
        shape="rounded"
        className="min-h-11"
        aria-describedby={helpId}
        onClick={() => void save()}
        disabled={disabled}
        isLoading={state === "saving"}
      >
        {copy.solarReturn.saveHere}
      </Button>
      {/* Not an alert: the results bar's Save already announces the same failure. */}
      {state !== "idle" && state !== "saving" && (
        <p className="font-sans text-sm text-arcana-danger">{state === "full" ? copy.journalFull : copy.saveFailed}</p>
      )}
    </div>
  );
}
