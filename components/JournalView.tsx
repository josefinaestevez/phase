"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/LanguageProvider";
import { ForSelfContext, personLanguage } from "@/components/ForSelf";
import SiteHeader from "@/components/SiteHeader";
import { SolarReturnChart } from "@/components/SolarReturnView";
import { SynastryCharts } from "@/components/SynastryView";
import { Summary } from "@/components/SummaryCard";
import TransitReading from "@/components/TransitReading";
import ExplanationsProvider from "@/components/ExplanationsProvider";
import { useAuthUser, useSignInWhenSignedOut } from "@/components/useAuthUser";
import ConfirmDialog from "@/components/ConfirmDialog";
import LoadFailed from "@/components/LoadFailed";
import {
  afterReadingDeleted,
  journalPage,
  readingDateSchema,
  readingSnapshotSchema,
  solarReturnSnapshotSchema,
  synastrySnapshotSchema,
  type JournalPage,
  type ReadingSnapshot,
  type SolarReturnSnapshot,
  type SynastrySnapshot,
} from "@/lib/journal";
import { journalCopy } from "@/lib/journal-copy";
import { DEFAULT_SETTINGS } from "@/lib/natal/view";
import { formatReturnDate } from "@/lib/readings/solar-return";
import { solarReturnCopy } from "@/lib/solar-return-copy";
import { synastryCopy } from "@/lib/synastry-copy";
import type { Language } from "@/lib/language";
import { profileLabel } from "@/components/ProfileFields";
import { supabaseConfig } from "@/lib/supabase/config";
import {
  deleteReading as deleteStoredReading,
  getReading,
  listReadings,
  type LinkedProfile,
  type ReadingEntry,
  type ReadingKind,
} from "@/lib/supabase/readings";

const PAGE_SIZE = 20;

export default function JournalView({ readingId }: { readingId?: string }) {
  const { language } = useLanguage();
  const journal = journalCopy[language];
  const user = useAuthUser();
  useSignInWhenSignedOut(user);
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <div className="flex-1">
      <SiteHeader active={null} />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-12">
        <h1 ref={heading} tabIndex={-1} className="font-serif text-3xl text-arcana-parchment focus:outline-none">
          {journal.title}
        </h1>
        {!supabaseConfig && <p className="text-arcana-mist">{journal.unavailable}</p>}
        {supabaseConfig && !user && (
          <p role="status" className="text-arcana-mist">
            {journal.loading}
          </p>
        )}
        {user &&
          (readingId ? (
            <SavedReading key={`${user.id}:${readingId}`} owner={user.id} id={readingId} heading={heading} />
          ) : (
            <ReadingList key={user.id} owner={user.id} heading={heading} />
          ))}
      </main>
    </div>
  );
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

  /** Moves focus to the heading, since the list and the pager button pressed are replaced. */
  function showPage(nextPage: number) {
    setPage(nextPage);
    setFocusHeading((n) => n + 1);
  }

  function deleted(nextPage: number) {
    // Cleared first, so a second deletion in a row is announced again.
    setAnnounced(false);
    window.clearTimeout(announceTimer.current);
    announceTimer.current = window.setTimeout(() => setAnnounced(true), 100);
    if (nextPage !== page) showPage(nextPage);
  }

  return (
    <>
      <p className="text-arcana-mist">{copy.intro}</p>
      <p role="status" className="sr-only">
        {announced ? copy.deleted : ""}
      </p>
      <ReadingPage key={page} owner={owner} page={page} heading={heading} onPage={showPage} onDeleted={deleted} />
    </>
  );
}

function personLabel(profile: LinkedProfile, language: Language) {
  return profile ? profileLabel(profile, language) : undefined;
}

/** A reading's date: a day of transits in the reader's time; a solar return on the date at its place. */
function entryDate(entry: { calculated_for: string } & ReadingKind, locale: string) {
  return entry.kind === "solar-return"
    ? formatReturnDate(entry.calculated_for, entry.timezone, locale)
    : new Date(entry.calculated_for).toLocaleString(locale, { dateStyle: "long", timeStyle: "short" });
}

/** What a journal entry is, before its date: a solar return's year, or a synastry's two people. */
function entryKindLabel(entry: ReadingKind, language: Language) {
  if (entry.kind === "solar-return") return journalCopy[language].solarReturn.label(entry.year);
  if (entry.kind === "synastry") return journalCopy[language].synastry.label(...entry.names);
  return undefined;
}

/**
 * A reading as the journal list shows it and names it to delete it: a day of transits by its date
 * and time, a solar return by its year and date, a synastry by its people and date; then the person.
 */
function readingLabel(
  entry: { calculated_for: string; profile: LinkedProfile } & ReadingKind,
  language: Language,
  locale: string
) {
  const date = entryDate(entry, locale);
  const kind = entryKindLabel(entry, language);
  const title = kind ? `${kind} · ${date}` : date;
  return entry.profile ? `${title} · ${personLabel(entry.profile, language)}` : title;
}

/** The journal copy for deleting an entry of this kind. */
function deleteCopy(entry: ReadingKind, language: Language) {
  const copy = journalCopy[language];
  return entry.kind === "solar-return" ? copy.solarReturn : entry.kind === "synastry" ? copy.synastry : copy;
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
  // Bumped to load the page again: on Try again, and quietly after a delete, when the next page's
  // first row may move up.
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
    const controller = new AbortController();
    const first = page * PAGE_SIZE;
    const started = deletes.current;
    // Superseded: aborted, or a delete began meanwhile (a successful one loads again after it).
    const stale = () => controller.signal.aborted || deletes.current !== started;
    void listReadings(owner, first, first + PAGE_SIZE, controller.signal).then((rows) => {
      if (stale()) return;
      if (rows) setList(journalPage(rows, PAGE_SIZE));
      // A failed reload after a delete keeps the list on screen: it's up to date, and still offers
      // the next page if there was one (afterReadingDeleted).
      else setList((current) => (reload > 0 && current && current !== "error" ? current : "error"));
    });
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
      <LoadFailed
        message={copy.unavailable}
        onRetry={() => {
          heading.current?.focus();
          setList(undefined);
          setReload((n) => n + 1);
        }}
      />
    );

  const { rows } = list;

  async function confirmDelete(row: ReadingEntry) {
    if (deletingRef.current) return;
    deletingRef.current = true;
    deletes.current += 1;
    setDeleting(true);
    setFailedId(undefined);
    const ok = await deleteStoredReading(owner, row.id);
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
          const label = readingLabel(row, language, locale);
          return (
            <li key={row.id}>
              <Card className="p-0 sm:p-0">
                <div className="flex items-center">
                  <Link
                    href={`/journal/${row.id}`}
                    className="block min-w-0 flex-1 break-words rounded-xl p-4 text-arcana-parchment hover:text-arcana-accent focus-ring"
                  >
                    {entryKindLabel(row, language) && <span>{entryKindLabel(row, language)} · </span>}
                    <time dateTime={row.calculated_for}>{entryDate(row, locale)}</time>
                    {row.profile && <span className="text-arcana-mist"> · {personLabel(row.profile, language)}</span>}
                  </Link>
                  <button
                    type="button"
                    ref={(button) => {
                      if (button) deleteButtons.current.set(row.id, button);
                      else deleteButtons.current.delete(row.id);
                    }}
                    aria-label={deleteCopy(row, language).deleteRow(label)}
                    title={deleteCopy(row, language).deleteRow(label)}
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
        <ConfirmDialog
          title={copy.confirmDeleteTitle}
          body={deleteCopy(confirming, language).confirmDeleteBody(readingLabel(confirming, language, locale))}
          confirmLabel={copy.delete}
          busy={deleting}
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

type SavedView = { calculatedFor: string; person: LinkedProfile } & (
  | { kind: "transits"; reading: ReadingSnapshot }
  | { kind: "solar-return"; reading: SolarReturnSnapshot }
  | { kind: "synastry"; reading: SynastrySnapshot }
);

function SavedReading({ owner, id, heading }: { owner: string; id: string; heading: Heading }) {
  const base = useLanguage();
  const { language, locale } = base;
  const journal = journalCopy[language];
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<SavedView | "error">();
  const [deletion, setDeletion] = useState<"deleting" | "failed">();
  const [confirming, setConfirming] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const deletingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void getReading(owner, id, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      const date = readingDateSchema.safeParse(data?.calculatedFor);
      const solarReturn = solarReturnSnapshotSchema.safeParse(data?.reading);
      const synastry = synastrySnapshotSchema.safeParse(data?.reading);
      const reading = readingSnapshotSchema.safeParse(data?.reading);
      setSnapshot(
        !data || !date.success
          ? "error"
          : synastry.success
            ? { kind: "synastry", calculatedFor: date.data, reading: synastry.data, person: data.person }
            : solarReturn.success
              ? { kind: "solar-return", calculatedFor: date.data, reading: solarReturn.data, person: data.person }
              : reading.success
                ? { kind: "transits", calculatedFor: date.data, reading: reading.data, person: data.person }
                : "error"
      );
    });
    return () => controller.abort();
  }, [id, owner, attempt]);

  async function deleteReading() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeletion("deleting");
    // The dialog stays open while leaving; on failure it closes and focus returns to Delete reading.
    if (await deleteStoredReading(owner, id)) {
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
        <LoadFailed
          message={journal.readFailed}
          onRetry={() => {
            heading.current?.focus();
            setSnapshot(undefined);
            setAttempt((n) => n + 1);
          }}
        />
      )}
      {snapshot && snapshot !== "error" && (
        // Worded "your" only for the reader's own readings; unlinked ones aren't known to be theirs. A
        // synastry keeps whether its first person was the reader with its summary.
        <ForSelfContext.Provider
          value={
            snapshot.kind === "synastry"
              ? (snapshot.reading.summary?.forSelf ?? false)
              : (snapshot.person?.is_self ?? false)
          }
        >
          <div>
            <h2 className="mb-6 font-serif text-2xl text-arcana-parchment">
              {snapshot.kind === "synastry"
                ? journal.synastry.label(...snapshot.reading.names)
                : snapshot.kind === "solar-return"
                  ? `${solarReturnCopy[language].title(snapshot.person?.is_self ?? false)} ${snapshot.reading.year}`
                  : personLanguage(base, snapshot.person?.is_self ?? false).copy.datedTitle(
                      new Date(snapshot.calculatedFor).toLocaleDateString(locale, { dateStyle: "long" })
                    )}
            </h2>
            {snapshot.person && (
              <p className="-mt-4 mb-6 break-words text-arcana-mist">{personLabel(snapshot.person, language)}</p>
            )}
            {snapshot.kind === "synastry" ? (
              <SavedSynastry snapshot={snapshot.reading} calculatedFor={snapshot.calculatedFor} />
            ) : snapshot.kind === "solar-return" ? (
              <SavedSolarReturn snapshot={snapshot.reading} forSelf={snapshot.person?.is_self ?? false} />
            ) : (
              <>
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
              </>
            )}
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
              <ConfirmDialog
                title={journal.confirmDeleteTitle}
                body={
                  snapshot.kind === "synastry"
                    ? journal.synastry.confirmDeleteBody(
                        readingLabel(
                          {
                            kind: "synastry",
                            names: snapshot.reading.names,
                            calculated_for: snapshot.calculatedFor,
                            profile: snapshot.person,
                          },
                          language,
                          locale
                        )
                      )
                    : snapshot.kind === "solar-return"
                      ? journal.solarReturn.confirmDeleteBody(
                          readingLabel(
                            {
                              kind: "solar-return",
                              year: snapshot.reading.year,
                              timezone: snapshot.reading.timezone,
                              calculated_for: snapshot.reading.moment,
                              profile: snapshot.person,
                            },
                            language,
                            locale
                          )
                        )
                      : journal.confirmDeleteBody(
                          readingLabel(
                            { kind: "transits", calculated_for: snapshot.calculatedFor, profile: snapshot.person },
                            language,
                            locale
                          )
                        )
                }
                confirmLabel={journal.delete}
                busy={deletion === "deleting"}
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

/** A saved solar return, as it was when saved: the wheel and positions, with no calculation. */
function SavedSolarReturn({ snapshot, forSelf }: { snapshot: SolarReturnSnapshot; forSelf: boolean }) {
  const { language } = useLanguage();
  const t = solarReturnCopy[language];
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  return (
    <>
      {/* The summary the reader asked for before saving, shown as it was saved; reopening never calls Gemini. */}
      {snapshot.summary && (
        <Summary
          summary={snapshot.summary.data}
          copy={forSelf ? t.summary : t.summary.other}
          language={snapshot.summary.language}
        />
      )}
      <p className="-mt-2 mb-6 font-sans text-sm text-arcana-mist">
        {t.place}: {snapshot.placeName ?? t.birthplace}
      </p>
      <SolarReturnChart solarReturn={snapshot} settings={settings} onSettingsChange={setSettings} />
    </>
  );
}

/** A saved synastry, as it was when saved: both charts and any summary, with no calculation. */
function SavedSynastry({ snapshot, calculatedFor }: { snapshot: SynastrySnapshot; calculatedFor: string }) {
  const { language, locale } = useLanguage();
  const t = synastryCopy[language];
  // Opens with the house system its summary was written for, if it has one.
  const [settings, setSettings] = useState({
    ...DEFAULT_SETTINGS,
    ...(snapshot.summary && { houseSystem: snapshot.summary.houseSystem }),
  });
  return (
    <>
      <p className="-mt-2 mb-6 font-sans text-sm text-arcana-mist">
        <time dateTime={calculatedFor}>
          {new Date(calculatedFor).toLocaleDateString(locale, { dateStyle: "long" })}
        </time>
      </p>
      <SynastryCharts
        names={snapshot.names}
        reading={snapshot}
        settings={settings}
        onSettingsChange={setSettings}
        summary={
          // The summary the reader asked for before saving, shown as it was saved (reopening never calls
          // Gemini), only with the house system it was written for.
          snapshot.summary?.houseSystem === settings.houseSystem && (
            <Summary summary={snapshot.summary.data} copy={t.summary} language={snapshot.summary.language} />
          )
        }
      />
    </>
  );
}
