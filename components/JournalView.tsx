"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/LanguageProvider";
import { ForSelfContext, personLanguage } from "@/components/ForSelf";
import SiteHeader from "@/components/SiteHeader";
import { Summary } from "@/components/SummaryCard";
import TransitReading from "@/components/TransitReading";
import ExplanationsProvider from "@/components/ExplanationsProvider";
import { useAuthUser } from "@/components/useAuthUser";
import DeleteReadingDialog from "@/components/DeleteReadingDialog";
import {
  afterReadingDeleted,
  journalPage,
  readingDateSchema,
  readingSnapshotSchema,
  type JournalPage,
  type ReadingSnapshot,
} from "@/lib/journal";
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
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <div className="flex-1">
      <SiteHeader active={null} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-12">
        <h1 ref={heading} tabIndex={-1} className="font-serif text-3xl text-arcana-parchment focus:outline-none">
          {journal.title}
        </h1>
        {!supabaseConfig && <p className="text-arcana-mist">{journal.unavailable}</p>}
        {user === undefined && (
          <p role="status" className="text-arcana-mist">
            {journal.loading}
          </p>
        )}
        {supabaseConfig && user === null && <p className="text-arcana-mist">{journal.signIn}</p>}
        {user &&
          (readingId ? (
            <SavedReading key={`${user.id}:${readingId}`} owner={user.id} id={readingId} />
          ) : (
            <ReadingList key={user.id} owner={user.id} heading={heading} />
          ))}
      </main>
    </div>
  );
}

/** Deletes one of the owner's readings; row-level security also limits deletes to the owner's rows. */
async function deleteSavedReading(owner: string, id: string): Promise<boolean> {
  const client = createAuthBrowserClient();
  if (!client) return false;
  try {
    const { error } = await client.from(TABLE).delete().eq("id", id).eq("user_id", owner);
    return !error;
  } catch {
    return false;
  }
}

type Heading = RefObject<HTMLHeadingElement | null>;

function ReadingList({ owner, heading }: { owner: string; heading: Heading }) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const [page, setPage] = useState(0);
  // Rendered in the current language, so switching mid-delete doesn't announce in the old one.
  const [announced, setAnnounced] = useState(false);
  const [focusHeading, setFocusHeading] = useState(0);
  const announceTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(announceTimer.current), []);
  useEffect(() => {
    if (focusHeading) heading.current?.focus();
  }, [focusHeading, heading]);

  function deleted(nextPage: number) {
    // Cleared first, so a second deletion in a row is announced again.
    setAnnounced(false);
    window.clearTimeout(announceTimer.current);
    announceTimer.current = window.setTimeout(() => setAnnounced(true), 100);
    if (nextPage !== page) {
      setPage(nextPage);
      setFocusHeading((n) => n + 1);
    }
  }

  return (
    <>
      <p className="text-arcana-mist">{copy.intro}</p>
      <p role="status" className="sr-only">
        {announced ? copy.deleted : ""}
      </p>
      <ReadingPage key={page} owner={owner} page={page} heading={heading} onPage={setPage} onDeleted={deleted} />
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

/** A reading's date and time (and person), as the journal list shows it and names it to delete it. */
function readingLabel(calculatedFor: string, profile: LinkedProfile, language: Language, locale: string) {
  const date = new Date(calculatedFor).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" });
  return profile ? `${date} · ${personLabel(profile, language)}` : date;
}

function ReadingPage({
  owner,
  page,
  heading,
  onPage,
  onDeleted,
}: {
  owner: string;
  page: number;
  heading: Heading;
  onPage: (page: number) => void;
  /** Called after a delete, with the page to show next. */
  onDeleted: (page: number) => void;
}) {
  const { language, locale } = useLanguage();
  const copy = journalCopy[language];
  const [list, setList] = useState<JournalPage<ReadingEntry> | "error">();
  // The list as last rendered, for a delete that finishes after a reload replaced it.
  const latest = useRef(list);
  // Counts deletes started; a load that began before the latest one may still hold its row.
  const deletes = useRef(0);
  // Bumped after a delete to reload the page quietly: the next page's first row may move up.
  const [reload, setReload] = useState(0);
  const [confirming, setConfirming] = useState<ReadingEntry>();
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const [failedId, setFailedId] = useState<string>();
  const [focus, setFocus] = useState<{ id: string | null }>();
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!focus) return;
    const button = focus.id && deleteButtons.current.get(focus.id);
    if (button) button.focus();
    else heading.current?.focus();
  }, [focus, heading]);

  useEffect(() => {
    latest.current = list;
  }, [list]);

  useEffect(() => {
    const client = createAuthBrowserClient();
    if (!client) return;
    const controller = new AbortController();
    const first = page * PAGE_SIZE;
    const started = deletes.current;
    // Superseded: aborted, or a delete began meanwhile (a successful one loads again after it).
    const stale = () => controller.signal.aborted || deletes.current !== started;

    const load = async () => {
      try {
        const { data, error } = await client
          .from(TABLE)
          .select(`id, calculated_for, ${PROFILE_EMBED}`)
          .eq("user_id", owner)
          .order("calculated_for", { ascending: false })
          .order("id", { ascending: false })
          .range(first, first + PAGE_SIZE)
          .abortSignal(controller.signal);
        if (stale()) return;
        if (error) failed();
        else
          setList(
            journalPage(
              data.map((row) => ({ ...row, profile: linkedProfile(row.profile) })),
              PAGE_SIZE
            )
          );
      } catch {
        if (!stale()) failed();
      }
    };
    // A failed reload after a delete keeps the list on screen: it's up to date, and still offers
    // the next page if there was one (afterReadingDeleted).
    const failed = () => setList((current) => (reload > 0 && current && current !== "error" ? current : "error"));

    void load();
    return () => controller.abort();
  }, [owner, page, reload]);

  if (!list)
    return (
      <p role="status" className="text-arcana-mist">
        {copy.loading}
      </p>
    );
  if (list === "error")
    return (
      <p role="alert" className="text-arcana-danger">
        {copy.unavailable}
      </p>
    );

  const { rows } = list;

  async function confirmDelete(row: ReadingEntry) {
    if (deletingRef.current) return;
    deletingRef.current = true;
    deletes.current += 1;
    setDeleting(true);
    setFailedId(undefined);
    const ok = await deleteSavedReading(owner, row.id);
    deletingRef.current = false;
    setDeleting(false);
    setConfirming(undefined);
    // On failure the row stays, and closing the dialog returns focus to its delete action. A load
    // in flight was set aside when this delete began, so load again to keep the list up to date.
    if (!ok) {
      setFailedId(row.id);
      setReload((n) => n + 1);
      return;
    }
    const current = latest.current;
    if (!current || current === "error") return;
    const next = afterReadingDeleted(current, row.id, page, PAGE_SIZE);
    onDeleted(next.page);
    if (next.page === page) {
      latest.current = next.list;
      setList(next.list);
      setReload((n) => n + 1);
      setFocus({ id: next.focusId });
    }
  }

  return (
    <>
      {rows.length === 0 && <p className="text-arcana-mist">{page === 0 ? copy.empty : copy.noMore}</p>}
      <ul className="space-y-3">
        {rows.slice(0, PAGE_SIZE).map((row) => {
          const label = readingLabel(row.calculated_for, row.profile, language, locale);
          return (
            <li key={row.id}>
              <Card className="p-0 sm:p-0">
                <div className="flex items-center">
                  <Link
                    href={`/journal/${row.id}`}
                    className="block min-w-0 flex-1 rounded-xl p-4 text-arcana-parchment hover:text-arcana-accent focus-ring"
                  >
                    <time dateTime={row.calculated_for}>
                      {new Date(row.calculated_for).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" })}
                    </time>
                    {row.profile && <span className="text-arcana-mist"> · {personLabel(row.profile, language)}</span>}
                  </Link>
                  <button
                    type="button"
                    ref={(button) => {
                      if (button) deleteButtons.current.set(row.id, button);
                      else deleteButtons.current.delete(row.id);
                    }}
                    aria-label={copy.deleteRow(label)}
                    title={copy.deleteRow(label)}
                    onClick={() => {
                      setFailedId(undefined);
                      setConfirming(row);
                    }}
                    className="mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-arcana-mist transition-colors hover:text-arcana-danger focus-ring"
                  >
                    <svg
                      aria-hidden
                      viewBox="0 0 16 16"
                      width={16}
                      height={16}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.75 9.5h6.5L12 4M6.75 6.5v4.5M9.25 6.5v4.5" />
                    </svg>
                  </button>
                </div>
                {failedId === row.id && (
                  <p role="alert" className="px-4 pb-4 text-sm text-arcana-danger">
                    {copy.deleteFailed}
                  </p>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      {confirming && (
        <DeleteReadingDialog
          reading={readingLabel(confirming.calculated_for, confirming.profile, language, locale)}
          deleting={deleting}
          onConfirm={() => void confirmDelete(confirming)}
          onCancel={() => setConfirming(undefined)}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {page > 0 && (
          <Button variant="ghost" onClick={() => onPage(page - 1)}>
            {copy.previous}
          </Button>
        )}
        {list.hasMore && (
          <Button variant="ghost" onClick={() => onPage(page + 1)}>
            {copy.next}
          </Button>
        )}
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
  const [confirming, setConfirming] = useState(false);
  const deletingRef = useRef(false);

  useEffect(() => {
    const client = createAuthBrowserClient();
    if (!client) return;
    const controller = new AbortController();

    const load = async () => {
      try {
        const { data, error } = await client
          .from(TABLE)
          .select(`calculated_for, reading, ${PROFILE_EMBED}`)
          .eq("id", id)
          .eq("user_id", owner)
          .abortSignal(controller.signal)
          .maybeSingle();
        if (controller.signal.aborted) return;

        const date = readingDateSchema.safeParse(data?.calculated_for);
        const reading = readingSnapshotSchema.safeParse(data?.reading);
        setSnapshot(
          !error && date.success && reading.success
            ? {
                calculatedFor: date.data,
                reading: reading.data,
                person: linkedProfile(data?.profile),
              }
            : "error"
        );
      } catch {
        if (!controller.signal.aborted) setSnapshot("error");
      }
    };

    void load();
    return () => controller.abort();
  }, [id, owner]);

  async function deleteReading() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeletion("deleting");
    // The dialog stays open while leaving; on failure it closes and focus returns to Delete reading.
    if (await deleteSavedReading(owner, id)) {
      router.replace("/journal");
      return;
    }
    deletingRef.current = false;
    setDeletion("failed");
    setConfirming(false);
  }

  return (
    <>
      <Link
        href="/journal"
        className="inline-flex min-h-11 items-center rounded-sm text-arcana-accent underline-offset-4 hover:underline focus-ring"
      >
        ← {journal.back}
      </Link>
      {!snapshot && (
        <p role="status" className="text-arcana-mist">
          {journal.loading}
        </p>
      )}
      {snapshot === "error" && (
        <p role="alert" className="text-arcana-danger">
          {journal.readFailed}
        </p>
      )}
      {snapshot && snapshot !== "error" && (
        // Worded "your" only for the reader's own readings; unlinked ones aren't known to be theirs.
        <ForSelfContext.Provider value={snapshot.person?.is_self ?? false}>
          <div>
            <h2 className="mb-6 font-serif text-2xl text-arcana-parchment">
              {personLanguage(base, snapshot.person?.is_self ?? false).copy.datedTitle(
                new Date(snapshot.calculatedFor).toLocaleDateString(locale, { dateStyle: "long" })
              )}
            </h2>
            {snapshot.person && <p className="-mt-4 mb-6 text-arcana-mist">{personLabel(snapshot.person, language)}</p>}
            {/* The summary the reader asked for before saving, shown as it was saved; reopening never calls Gemini. */}
            {snapshot.reading.summary && (
              <Summary
                summary={snapshot.reading.summary.data}
                copy={personLanguage(base, snapshot.person?.is_self ?? false).t.summary}
                language={snapshot.reading.summary.language}
              />
            )}
            {/* "Explain this" shows the paragraphs saved with the reading; it never asks Gemini here. */}
            <ExplanationsProvider body={null} texts={snapshot.reading.explanations ?? {}}>
              <TransitReading {...snapshot.reading} />
            </ExplanationsProvider>
            <div className="mt-8 space-y-2">
              <Button
                variant="ghost"
                onClick={() => {
                  // A retry starts afresh: the last failure's message goes while the dialog asks again.
                  setDeletion(undefined);
                  setConfirming(true);
                }}
              >
                {journal.delete}
              </Button>
              {deletion === "failed" && (
                <p role="alert" className="text-arcana-danger">
                  {journal.deleteFailed}
                </p>
              )}
            </div>
            {confirming && (
              <DeleteReadingDialog
                reading={readingLabel(snapshot.calculatedFor, snapshot.person, language, locale)}
                deleting={deletion === "deleting"}
                onConfirm={() => void deleteReading()}
                onCancel={() => setConfirming(false)}
              />
            )}
          </div>
        </ForSelfContext.Provider>
      )}
    </>
  );
}
