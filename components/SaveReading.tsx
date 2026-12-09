"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { Button } from "@josefinaestevez/ui";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { journalCopy, saveHelp } from "@/lib/journal-copy";
import type { ReadingSaveAttempt, ReadingSnapshot } from "@/lib/journal";
import { updateReading, upsertReading } from "@/lib/supabase/readings";

export type SaveReadingHandle = {
  /** Saves the reading if it isn't saved yet; resolves true once it is. */
  save: () => Promise<boolean>;
};

export default function SaveReading({
  ref,
  owner,
  calculatedFor,
  reading,
  saveAttempt,
  profileId,
  disabled,
  onSavedChange,
  onFullChange,
  summaryEnabled = false,
}: {
  /** Whether the reader can ask for a day summary (Gemini configured), for the help text. */
  summaryEnabled?: boolean;
  ref?: Ref<SaveReadingHandle>;
  owner: string;
  calculatedFor: string;
  reading: ReadingSnapshot;
  saveAttempt: ReadingSaveAttempt;
  /** The saved person these exact details belong to, if any. */
  profileId?: string;
  disabled?: boolean;
  /** Called with whether the reading on screen is saved in the journal. */
  onSavedChange?: (saved: boolean) => void;
  /** Called with whether the last save was refused because the journal is full. */
  onFullChange?: (full: boolean) => void;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const helpId = useId();
  const [state, setState] = useState<
    | { status: "idle" | "saving" | "failed" | "full" }
    | { status: "saved"; id: string; version: string; failedVersion?: string; summary?: ReadingSnapshot["summary"] }
  >({ status: "idle" });
  // What's on screen: a summary that arrives later, or the person being saved, changes it.
  const version = useMemo(() => JSON.stringify({ reading, profileId: profileId ?? null }), [reading, profileId]);

  async function save() {
    if (state.status === "saved") return true;
    if (disabled || state.status === "saving") return false;
    setState({ status: "saving" });
    // Reuse the ID so a retry after a lost response replaces that row instead of adding another.
    const id = saveAttempt.getId();
    const outcome = await upsertReading({
      id,
      reading,
      user_id: owner,
      calculated_for: calculatedFor,
      profile_id: profileId ?? null,
    });
    if (outcome === "saved") {
      setState({ status: "saved", id, version, summary: reading.summary });
      return true;
    }
    setState({ status: outcome });
    onFullChange?.(outcome === "full");
    return false;
  }
  useImperativeHandle(ref, () => ({ save }));

  const saved = state.status === "saved";
  useEffect(() => onSavedChange?.(saved), [saved, onSavedChange]);

  // Once saved, keep the journal copy in step with the page, so a summary that loads afterwards, or
  // linking the person just saved, isn't lost. Updates only (a reading deleted elsewhere stays
  // deleted), one at a time, and every outcome re-renders so a newer version is never stranded.
  const syncing = useRef(false);
  useEffect(() => {
    if (state.status !== "saved" || disabled || syncing.current) return;
    if (state.version === version || state.failedVersion === version) return;
    const { id } = state;
    const summary = reading.summary ?? state.summary;
    syncing.current = true;
    // A summary hidden by a language switch stays in the saved reading; a new one replaces it.
    const merged = reading.summary || !state.summary ? reading : { ...reading, summary: state.summary };
    updateReading(owner, id, { reading: merged, profile_id: profileId ?? null })
      .then((outcome) => {
        if (outcome === "saved") return setState({ status: "saved", id, version, summary });
        if (outcome === "failed") {
          return setState((current) => (current.status === "saved" ? { ...current, failedVersion: version } : current));
        }
        // Deleted from the journal meanwhile: offer to save it again as a new reading.
        saveAttempt.reset();
        setState({ status: "idle" });
      })
      .finally(() => {
        syncing.current = false;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the update sends the same props `version` encodes.
  }, [state, version, disabled, saveAttempt]);

  // Rendered into the results bar (a wrapping flex row): the button or status sits beside Change
  // details, and the help and error lines take a row of their own below.
  return (
    <>
      {state.status === "saved" ? (
        <p role="status" className="text-sm text-arcana-mist">
          {copy.saved}{" "}
          <Link
            href={`/journal/${state.id}`}
            className="rounded-sm text-arcana-accent underline underline-offset-4 focus-ring"
          >
            {copy.open}
          </Link>
        </p>
      ) : (
        <>
          <Button
            size="sm"
            shape="rounded"
            className="min-h-11"
            aria-describedby={helpId}
            onClick={save}
            disabled={disabled}
            isLoading={state.status === "saving"}
          >
            {copy.save}
          </Button>
          <p id={helpId} className="order-last basis-full text-xs text-arcana-mist">
            {saveHelp(language, summaryEnabled)}
          </p>
        </>
      )}
      {(state.status === "failed" || state.status === "full") && (
        <p role="alert" className="order-last basis-full text-sm text-arcana-danger">
          {state.status === "full" ? copy.journalFull : copy.saveFailed}
        </p>
      )}
      {state.status === "saved" && state.failedVersion === version && (
        <p role="alert" className="order-last basis-full text-sm text-arcana-danger">
          {copy.syncFailed}
        </p>
      )}
    </>
  );
}
