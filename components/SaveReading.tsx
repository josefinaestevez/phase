"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@josefinaestevez/ui";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { journalCopy } from "@/lib/journal-copy";
import { type ReadingSnapshot } from "@/lib/journal";
import { createAuthBrowserClient } from "@/lib/supabase/browser";

export default function SaveReading({ owner, calculatedFor, reading }: {
  owner: string;
  calculatedFor: string;
  reading: ReadingSnapshot;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const helpId = useId();
  const attempt = useRef<{ id: string; reading: ReadingSnapshot } | null>(null);
  const [state, setState] = useState<
    { status: "idle" | "saving" | "failed" } | { status: "saved"; id: string }
  >({ status: "idle" });

  async function save() {
    const client = createAuthBrowserClient();
    if (!client || state.status === "saving" || state.status === "saved") return;
    setState({ status: "saving" });

    try {
      // Reuse the same ID and snapshot if the request succeeds but its response is lost.
      attempt.current ??= { id: crypto.randomUUID(), reading };
      const { error } = await client.from("phase_saved_readings").upsert({
        ...attempt.current,
        user_id: owner,
        calculated_for: calculatedFor,
      }, { onConflict: "id", ignoreDuplicates: true });
      setState(error ? { status: "failed" } : { status: "saved", id: attempt.current.id });
    } catch {
      setState({ status: "failed" });
    }
  }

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
          <Button size="sm" shape="pill" aria-describedby={helpId} onClick={save} isLoading={state.status === "saving"}>
            {copy.save}
          </Button>
          <p id={helpId} className="text-xs text-arcana-mist">{copy.saveHelp}</p>
        </>
      )}
      {state.status === "failed" && <p role="alert" className="text-sm text-red-300">{copy.saveFailed}</p>}
    </div>
  );
}
