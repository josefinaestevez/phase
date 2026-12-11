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
  journalFull,
}: {
  saveRef: RefObject<SaveReadingHandle | null>;
  /** The return shown is in the journal. */
  saved: boolean;
  year: number;
  /** The place shown: the one picked, or the birthplace. */
  placeName: string;
  disabled?: boolean;
  journalFull?: boolean;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const helpId = useId();
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");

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
    setState(ok ? "idle" : "failed");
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
      {state === "failed" && (
        <p role="alert" className="font-sans text-sm text-arcana-danger">
          {journalFull ? copy.journalFull : copy.saveFailed}
        </p>
      )}
    </div>
  );
}
