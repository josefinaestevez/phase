"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@josefinaestevez/ui";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { journalCopy } from "@/lib/journal-copy";
import { type ReadingSnapshot } from "@/lib/journal";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { randomUuid } from "@/lib/uuid";

export default function SaveReading({ owner, calculatedFor, reading, profileId, disabled }: {
  owner: string;
  calculatedFor: string;
  reading: ReadingSnapshot;
  /** The saved person these exact details belong to, if any. */
  profileId?: string;
  disabled?: boolean;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const helpId = useId();
  const attemptId = useRef<string | null>(null);
  const [state, setState] = useState<
    { status: "idle" | "saving" | "failed" } | { status: "saved"; id: string; version: string }
  >({ status: "idle" });
  // What's on screen: a summary that arrives later, or the person being saved, changes it.
  const version = JSON.stringify({ reading, profileId: profileId ?? null });

  async function write(id: string) {
    const client = createAuthBrowserClient();
    if (!client) throw new Error("Supabase isn't configured");
    const row = { id, reading, user_id: owner, calculated_for: calculatedFor, profile_id: profileId ?? null };
    let { error } = await client.from("phase_saved_readings").upsert(row, { onConflict: "id" });
    // 23503: the linked person was deleted meanwhile (e.g. in another tab). Save it unlinked.
    if (error?.code === "23503" && row.profile_id) {
      ({ error } = await client.from("phase_saved_readings").upsert({ ...row, profile_id: null }, { onConflict: "id" }));
    }
    if (error) throw error;
  }

  async function save() {
    if (disabled || state.status === "saving" || state.status === "saved") return;
    setState({ status: "saving" });
    // Reuse the ID so a retry after a lost response replaces that row instead of adding another.
    const id = (attemptId.current ??= randomUuid());
    try {
      await write(id);
      setState({ status: "saved", id, version });
    } catch {
      setState({ status: "failed" });
    }
  }

  // Once saved, keep the journal copy in step with the page (same row), so a summary that
  // loads afterwards, or linking the person just saved, isn't lost. One write at a time, so
  // an older snapshot can never land after a newer one; a version that failed isn't retried.
  const syncing = useRef(false);
  const failedVersion = useRef<string | null>(null);
  useEffect(() => {
    if (state.status !== "saved" || state.version === version || disabled) return;
    if (syncing.current || failedVersion.current === version) return;
    const { id } = state;
    syncing.current = true;
    write(id)
      .then(() => setState({ status: "saved", id, version }))
      .catch(() => { failedVersion.current = version; })
      .finally(() => { syncing.current = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `write` reads the same props `version` encodes.
  }, [state, version, disabled]);

  return (
    <div className="mb-6 space-y-2 text-center">
      {state.status === "saved" ? (
        <p role="status" className="text-sm text-arcana-mist">
          {copy.saved}{" "}
          <Link href={`/journal/${state.id}`} className="text-arcana-accent underline">
            {copy.open}
          </Link>
        </p>
      ) : (
        <>
          <Button size="sm" shape="pill" aria-describedby={helpId} onClick={save} disabled={disabled} isLoading={state.status === "saving"}>
            {copy.save}
          </Button>
          <p id={helpId} className="text-xs text-arcana-mist">{copy.saveHelp}</p>
        </>
      )}
      {state.status === "failed" && <p role="alert" className="text-sm text-red-300">{copy.saveFailed}</p>}
    </div>
  );
}
