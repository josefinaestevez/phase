"use client";

import { useEffect, useState } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/LanguageProvider";
import { ForSelfContext, personLanguage } from "@/components/ForSelf";
import { SHOW_DAY_SUMMARY } from "@/lib/features";
import SiteHeader from "@/components/SiteHeader";
import { Summary } from "@/components/SummaryCard";
import TransitReading from "@/components/TransitReading";
import { useAuthUser } from "@/components/useAuthUser";
import { readingDateSchema, readingSnapshotSchema, type ReadingSnapshot } from "@/lib/journal";
import { journalCopy } from "@/lib/journal-copy";
import type { Language } from "@/lib/language";
import { profileLabel } from "@/components/ProfileFields";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { supabaseConfig } from "@/lib/supabase/config";

const PAGE_SIZE = 20;
const TABLE = "phase_saved_readings";

export default function JournalView({ readingId }: { readingId?: string }) {
  const { language } = useLanguage();
  const journal = journalCopy[language];
  const user = useAuthUser();

  return (
    <div className="flex-1">
      <SiteHeader active={null} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-12">
        <h1 className="font-serif text-3xl text-arcana-parchment">{journal.title}</h1>
        {!supabaseConfig && <p className="text-arcana-mist">{journal.unavailable}</p>}
        {user === undefined && <p role="status" className="text-arcana-mist">{journal.loading}</p>}
        {supabaseConfig && user === null && (
          <p className="text-arcana-mist">{journal.signIn}</p>
        )}
        {user && (readingId
          ? <SavedReading key={`${user.id}:${readingId}`} owner={user.id} id={readingId} />
          : <ReadingList key={user.id} owner={user.id} />)}
      </main>
    </div>
  );
}

function ReadingList({ owner }: { owner: string }) {
  const { language } = useLanguage();
  const [page, setPage] = useState(0);

  return (
    <>
      <p className="text-arcana-mist">{journalCopy[language].intro}</p>
      <ReadingPage key={page} owner={owner} page={page} onPage={setPage} />
    </>
  );
}

// The person comes from phase_profiles; deleting them unlinks the reading, so no name lingers.
const PROFILE_EMBED = "profile:phase_profiles!phase_saved_readings_profile_fkey(name, is_self)";
type LinkedProfile = { name: string; is_self: boolean } | null;
type ReadingEntry = { id: string; calculated_for: string; profile: LinkedProfile };

/** PostgREST returns the linked person as an object; untyped clients may model it as a list. */
function linkedProfile(value: unknown): LinkedProfile {
  const row: unknown = Array.isArray(value) ? value[0] : value;
  if (typeof row !== "object" || row === null) return null;
  const { name, is_self } = row as Record<string, unknown>;
  return typeof name === "string" && typeof is_self === "boolean" ? { name, is_self } : null;
}

function personLabel(profile: LinkedProfile, language: Language) {
  return profile ? profileLabel(profile, language) : undefined;
}

function ReadingPage({ owner, page, onPage }: { owner: string; page: number; onPage: (page: number) => void }) {
  const { language, locale } = useLanguage();
  const copy = journalCopy[language];
  const [rows, setRows] = useState<ReadingEntry[] | "error">();

  useEffect(() => {
    const client = createAuthBrowserClient();
    if (!client) return;
    const controller = new AbortController();
    const first = page * PAGE_SIZE;

    const load = async () => {
      try {
        const { data, error } = await client.from(TABLE)
          .select(`id, calculated_for, ${PROFILE_EMBED}`)
          .eq("user_id", owner)
          .order("calculated_for", { ascending: false })
          .order("id", { ascending: false })
          .range(first, first + PAGE_SIZE)
          .abortSignal(controller.signal);
        if (!controller.signal.aborted) {
          setRows(error ? "error" : data.map((row) => ({ ...row, profile: linkedProfile(row.profile) })));
        }
      } catch {
        if (!controller.signal.aborted) setRows("error");
      }
    };

    void load();
    return () => controller.abort();
  }, [owner, page]);

  if (!rows) return <p role="status" className="text-arcana-mist">{copy.loading}</p>;
  if (rows === "error") return <p role="alert" className="text-arcana-danger">{copy.unavailable}</p>;

  return (
    <>
      {rows.length === 0 && <p className="text-arcana-mist">{page === 0 ? copy.empty : copy.noMore}</p>}
      <ul className="space-y-3">
        {rows.slice(0, PAGE_SIZE).map((row) => (
          <li key={row.id}>
            <Card className="p-0 sm:p-0">
              <Link href={`/journal/${row.id}`} className="block rounded-xl p-4 text-arcana-parchment hover:text-arcana-accent focus-ring">
                <time dateTime={row.calculated_for}>
                  {new Date(row.calculated_for).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" })}
                </time>
                {row.profile && <span className="text-arcana-mist"> · {personLabel(row.profile, language)}</span>}
              </Link>
            </Card>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {page > 0 && <Button variant="ghost" onClick={() => onPage(page - 1)}>{copy.previous}</Button>}
        {rows.length > PAGE_SIZE && <Button variant="ghost" onClick={() => onPage(page + 1)}>{copy.next}</Button>}
      </div>
    </>
  );
}

type SavedSnapshot = { calculatedFor: string; reading: ReadingSnapshot; person: LinkedProfile };

function SavedReading({ owner, id }: { owner: string; id: string }) {
  const base = useLanguage();
  const { language, locale } = base;
  const journal = journalCopy[language];
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<SavedSnapshot | "error">();
  const [deletion, setDeletion] = useState<"deleting" | "failed">();

  useEffect(() => {
    const client = createAuthBrowserClient();
    if (!client) return;
    const controller = new AbortController();

    const load = async () => {
      try {
        const { data, error } = await client.from(TABLE)
          .select(`calculated_for, reading, ${PROFILE_EMBED}`)
          .eq("id", id)
          .eq("user_id", owner)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (controller.signal.aborted) return;

        const date = readingDateSchema.safeParse(data?.calculated_for);
        const reading = readingSnapshotSchema.safeParse(data?.reading);
        setSnapshot(!error && date.success && reading.success
          ? {
            calculatedFor: date.data,
            reading: reading.data,
            person: linkedProfile(data?.profile),
          }
          : "error");
      } catch {
        if (!controller.signal.aborted) setSnapshot("error");
      }
    };

    void load();
    return () => controller.abort();
  }, [id, owner]);

  async function deleteReading() {
    const client = createAuthBrowserClient();
    if (!client || deletion === "deleting" || !window.confirm(journal.confirmDelete)) return;
    setDeletion("deleting");

    try {
      const { error } = await client.from(TABLE).delete().eq("id", id).eq("user_id", owner);
      if (error) throw error;
      router.replace("/journal");
    } catch {
      setDeletion("failed");
    }
  }

  return (
    <>
      <Link href="/journal" className="inline-flex min-h-11 items-center rounded-sm text-arcana-accent underline-offset-4 hover:underline focus-ring">← {journal.back}</Link>
      {!snapshot && <p role="status" className="text-arcana-mist">{journal.loading}</p>}
      {snapshot === "error" && <p role="alert" className="text-arcana-danger">{journal.readFailed}</p>}
      {snapshot && snapshot !== "error" && (
        // Worded "your" only for the reader's own readings; unlinked ones aren't known to be theirs.
        <ForSelfContext.Provider value={snapshot.person?.is_self ?? false}>
        <div>
          <h2 className="mb-6 font-serif text-2xl text-arcana-parchment">
            {personLanguage(base, snapshot.person?.is_self ?? false).copy.datedTitle(new Date(snapshot.calculatedFor).toLocaleDateString(locale, { dateStyle: "long" }))}
          </h2>
          {snapshot.person && (
            <p className="-mt-4 mb-6 text-arcana-mist">{personLabel(snapshot.person, language)}</p>
          )}
          {/* Saved summaries are kept, but hidden while plain-words summaries are (#23). */}
          {SHOW_DAY_SUMMARY && snapshot.reading.summary && (
            <Summary summary={snapshot.reading.summary.data} copy={personLanguage(base, snapshot.person?.is_self ?? false).t.summary} language={snapshot.reading.summary.language} />
          )}
          <TransitReading {...snapshot.reading} />
          <div className="mt-8 space-y-2">
            <Button variant="ghost" isLoading={deletion === "deleting"} onClick={deleteReading}>
              {journal.delete}
            </Button>
            {deletion === "failed" && <p role="alert" className="text-arcana-danger">{journal.deleteFailed}</p>}
          </div>
        </div>
        </ForSelfContext.Provider>
      )}
    </>
  );
}
