"use client";

import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { Button } from "@josefinaestevez/ui";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { journalCopy, saveHelp } from "@/lib/journal-copy";
import { ROW_LIMIT_ERROR, type ReadingSaveAttempt, type ReadingSnapshot } from "@/lib/journal";
import { createAuthBrowserClient } from "@/lib/supabase/browser";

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

  async function insert(id: string) {
    const client = createAuthBrowserClient();
    if (!client) throw new Error("Supabase isn't configured");
    const row = { id, reading, user_id: owner, calculated_for: calculatedFor, profile_id: profileId ?? null };
    let { error } = await client.from("phase_saved_readings").upsert(row, { onConflict: "id" });
    // 23503: the linked person was deleted meanwhile (e.g. in another tab). Save it unlinked.
    if (error?.code === "23503" && row.profile_id) {
      ({ error } = await client
        .from("phase_saved_readings")
        .upsert({ ...row, profile_id: null }, { onConflict: "id" }));
    }
    if (error) throw error;
  }

  /** Updates an already saved row; never recreates it. Returns false if it no longer exists. */
  async function update(id: string, keptSummary?: ReadingSnapshot["summary"]) {
    const client = createAuthBrowserClient();
    if (!client) throw new Error("Supabase isn't configured");
    // A summary hidden by a language switch stays in the saved reading; a new one replaces it.
    const merged = reading.summary || !keptSummary ? reading : { ...reading, summary: keptSummary };
    const patch = { reading: merged, profile_id: profileId ?? null };
    const run = (values: typeof patch) =>
      client.from("phase_saved_readings").update(values).eq("id", id).eq("user_id", owner).select("id");
    let { data, error } = await run(patch);
    if (error?.code === "23503" && patch.profile_id) ({ data, error } = await run({ ...patch, profile_id: null }));
    if (error) throw error;
    return (data?.length ?? 0) > 0;
  }

  async function save() {
    if (state.status === "saved") return true;
    if (disabled || state.status === "saving") return false;
    setState({ status: "saving" });
    // Reuse the ID so a retry after a lost response replaces that row instead of adding another.
    const id = saveAttempt.getId();
    try {
      await insert(id);
      setState({ status: "saved", id, version, summary: reading.summary });
      return true;
    } catch (error) {
      const full = (error as { code?: string }).code === ROW_LIMIT_ERROR;
      setState({ status: full ? "full" : "failed" });
      onFullChange?.(full);
      return false;
    }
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
    update(id, state.summary)
      .then((exists) => {
        if (exists) return setState({ status: "saved", id, version, summary });
        // Deleted from the journal meanwhile: offer to save it again as a new reading.
        saveAttempt.reset();
        setState({ status: "idle" });
      })
      .catch(() =>
        setState((current) => (current.status === "saved" ? { ...current, failedVersion: version } : current))
      )
      .finally(() => {
        syncing.current = false;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `update` reads the same props `version` encodes.
  }, [state, version, disabled, saveAttempt]);

  return (
    <div className="mb-6 space-y-2 text-center">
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
            shape="pill"
            className="min-h-11"
            aria-describedby={helpId}
            onClick={save}
            disabled={disabled}
            isLoading={state.status === "saving"}
          >
            {copy.save}
          </Button>
          <p id={helpId} className="text-xs text-arcana-mist">
            {saveHelp(language, summaryEnabled)}
          </p>
        </>
      )}
      {(state.status === "failed" || state.status === "full") && (
        <p role="alert" className="text-sm text-arcana-danger">
          {state.status === "full" ? copy.journalFull : copy.saveFailed}
        </p>
      )}
      {state.status === "saved" && state.failedVersion === version && (
        <p role="alert" className="text-sm text-arcana-danger">
          {copy.syncFailed}
        </p>
      )}
    </div>
  );
}
