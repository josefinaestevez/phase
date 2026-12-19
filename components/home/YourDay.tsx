"use client";

import { Alert, Button, cardVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import EditPersonDialog from "@/components/EditPersonDialog";
import { BigThreeChips, ReadingCard, READINGS, useSky } from "@/components/home/sky";
import HomeSky from "@/components/HomeSky";
import { entryDate, entryKindLabel, entryPeople, KindIcon } from "@/components/journal/entry";
import { useLanguage } from "@/components/LanguageProvider";
import { useConfirmation } from "@/components/useConfirmation";
import { useProfiles } from "@/components/useProfiles";
import { profileBirthData } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { ownDetails } from "@/lib/readings/people";
import { listReadings, type ReadingEntry } from "@/lib/supabase/readings";
import { nextToTurnExact } from "@/lib/transits/next-exact";
import type { BirthData } from "@/types";

/** How many of the reader's transits and journal entries the page shows. */
const TOP_TRANSITS = 3;
const LATEST_READINGS = 3;

const linkClass = "focus-ring rounded-sm text-accent underline-offset-4 hover:underline";
const subscribeNever = () => () => {};

/**
 * A signed-in reader's home (#366, "Your day"): with their own details saved, their Sun, Moon and Ascendant, today's
 * strongest transits for them and a line on each reading's card; without, a card that asks for them. Then the
 * latest readings in their journal.
 */
export default function YourDay({ owner }: { owner: string }) {
  const { copy, href, language, locale, t } = useLanguage();
  const { homeDay } = copy;
  const { profiles, reload } = useProfiles(owner);
  const own = Array.isArray(profiles) ? ownDetails(profiles) : undefined;
  // One object per saved profile, so the chart and transits are only asked for again when the details change.
  const birthData = useMemo(() => own && profileBirthData(own), [own]);
  // Today in the reader's own time and words, read in the browser only.
  const today = useSyncExternalStore(
    subscribeNever,
    () => new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }),
    () => null
  );
  // Their own details, added or edited here rather than on the account page (#382, #384): "add", or "time" to edit
  // them starting on the birth time.
  const [editing, setEditing] = useState<"add" | "time">();
  const confirm = useConfirmation();
  const title = useRef<HTMLHeadingElement>(null);
  // Saving removes the button that opened the form (Add my details, or the Ascendant's ask once there's a time): once
  // their day shows with the new details, focus goes to the page's title.
  const focusTitle = useRef(false);
  useEffect(() => {
    if (!birthData || !focusTitle.current) return;
    focusTitle.current = false;
    title.current?.focus();
  }, [birthData]);

  return (
    <section className="relative isolate flex flex-1 flex-col items-center overflow-hidden px-4 pb-14 pt-10 text-center sm:pt-12">
      <HomeSky dim />
      <div className="w-full max-w-3xl">
        <p className="eyebrow mb-2 min-h-5 first-letter:uppercase">{today}</p>
        <h1
          ref={title}
          tabIndex={-1}
          className="mb-6 font-display text-4xl font-light leading-tight text-text outline-hidden sm:text-5xl"
        >
          {homeDay.title}
        </h1>

        {profiles === "loading" ? (
          <p aria-live="polite" className="font-text text-sm text-text-muted">
            {homeDay.loading}
          </p>
        ) : profiles === "error" ? (
          // Not "Add your details": they may well be saved.
          <Alert appearance="inline" className="mx-auto mb-8 max-w-md text-left">
            {homeDay.detailsError}{" "}
            <button type="button" onClick={reload} className={linkClass}>
              {t.chart.retry}
            </button>
          </Alert>
        ) : birthData ? (
          <DaySky birthData={birthData} onAddTime={() => setEditing("time")} />
        ) : (
          <>
            <NoDetails onAdd={() => setEditing("add")} />
            <ul role="list" aria-label={copy.readingsLabel} className="grid gap-4 text-left sm:grid-cols-2">
              {READINGS.map(({ key, path, glyph }) => (
                <ReadingCard key={key} href={href(path)} glyph={glyph} {...copy.readings[key]} />
              ))}
            </ul>
          </>
        )}

        {editing && (
          <EditPersonDialog
            profile={editing === "time" ? (own ?? null) : null}
            adding={{ isSelf: true }}
            owner={owner}
            focus={editing === "time" ? "birthTime" : undefined}
            onSaved={() => {
              confirm(profilesCopy[language].mineSavedNow);
              focusTitle.current = true;
              setEditing(undefined);
              reload();
            }}
            onGone={() => {
              setEditing(undefined);
              reload();
            }}
            onClose={() => setEditing(undefined)}
          />
        )}

        {/* Keyed by the account, so another account never sees this one's rows while its own load. */}
        <Journal key={owner} owner={owner} />
      </div>
    </section>
  );
}

/** The reader's own sky today: their big three, their strongest transits, and the readings with a line each. */
function DaySky({ birthData, onAddTime }: { birthData: BirthData; onAddTime: () => void }) {
  const { copy, href, locale, t } = useLanguage();
  const { homeDay, homeSky } = copy;
  const { chart, transits, three, ranked, lines } = useSky(birthData);
  const top = ranked?.slice(0, TOP_TRANSITS);
  // Today in your sky already names the strongest: the transits card says how many there are and which turns exact
  // next among the rest (#381), in the reader's own time.
  let transitsLine: string | undefined;
  if (ranked && ranked.length > 0 && typeof transits.state === "object") {
    const now = new Date(transits.state.calculatedFor);
    const next = nextToTurnExact(ranked.slice(TOP_TRANSITS), now);
    const day = (date: Date) => date.toLocaleDateString(locale, { day: "numeric", month: "long" });
    const exact = next?.timing?.exact && new Date(next.timing.exact);
    transitsLine = homeDay.transits(
      ranked.length,
      next && exact
        ? { label: t.transitCard.label(next), date: day(exact) === day(now) ? null : day(exact) }
        : undefined
    );
  }

  return (
    <>
      <div aria-live="polite" className="mb-8 min-h-12">
        {chart.state === "loading" && <p className="font-text text-sm text-text-muted">{homeDay.loading}</p>}
        {chart.state === "error" && (
          <Alert appearance="inline" className="mx-auto max-w-md text-left">
            {homeSky.loadError}{" "}
            <button type="button" onClick={chart.retry} className={linkClass}>
              {t.chart.retry}
            </button>
          </Alert>
        )}
        {three && <BigThreeChips three={three} onAddTime={onAddTime} />}
      </div>

      <section
        aria-labelledby="today-in-your-sky"
        className={cardVariants({ variant: "default", className: "mb-4 text-left" })}
      >
        <h2 id="today-in-your-sky" className="mb-1 font-display text-2xl text-text">
          {homeDay.todayTitle}
        </h2>
        <p className="mb-4 font-text text-sm text-text-secondary">{homeDay.todayIntro}</p>
        <div aria-live="polite">
          {transits.state === "loading" && <p className="font-text text-sm text-text-muted">{homeDay.loading}</p>}
          {transits.state === "error" && (
            <Alert appearance="inline">
              {copy.transitError}{" "}
              <button type="button" onClick={transits.retry} className={linkClass}>
                {t.chart.retry}
              </button>
            </Alert>
          )}
          {top && top.length === 0 && <p className="font-text text-sm text-text-secondary">{homeDay.quiet}</p>}
          {top && top.length > 0 && (
            <ol className="space-y-3">
              {top.map((transit) => (
                <li
                  key={`${transit.transitPlanet}-${transit.aspect.type}-${transit.natalPlanet}`}
                  className="border-l-2 border-accent/40 pl-3"
                >
                  <p className="font-text text-base text-text">{t.transitCard.label(transit)}</p>
                  <p className="font-text text-sm leading-relaxed text-text-secondary">
                    {t.transitCard.description(transit)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
        <p className="mt-4 font-text text-sm">
          <Link href={href("/transits")} className={linkClass}>
            {homeDay.seeAll} <span aria-hidden>→</span>
          </Link>
        </p>
      </section>

      <ul role="list" aria-label={copy.readingsLabel} className="grid gap-4 text-left sm:grid-cols-2">
        {READINGS.map(({ key, path, glyph }) => (
          <ReadingCard
            key={key}
            href={href(path)}
            glyph={glyph}
            {...copy.readings[key]}
            description={(key === "transits" && transitsLine) || (lines[key] ?? copy.readings[key].description)}
          />
        ))}
      </ul>
    </>
  );
}

/** Without their own details saved, the reader is asked for them, in the same form as on the account page. */
function NoDetails({ onAdd }: { onAdd: () => void }) {
  const { homeDay } = useLanguage().copy;
  return (
    <div
      className={cardVariants({
        variant: "default",
        className: "mb-4 flex flex-col gap-4 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-6",
      })}
    >
      <div>
        <h2 className="mb-1 font-display text-2xl text-text">{homeDay.noDetailsTitle}</h2>
        <p className="font-text text-sm leading-relaxed text-text-secondary">{homeDay.noDetailsBody}</p>
      </div>
      <Button type="button" size="md" onClick={onAdd} className="shrink-0 self-start sm:self-center">
        {homeDay.noDetailsLink}
      </Button>
    </div>
  );
}

/** The latest readings the reader saved, newest first, each linking to it in the journal. */
function Journal({ owner }: { owner: string }) {
  const { copy, language, locale, t } = useLanguage();
  const { homeDay } = copy;
  const [rows, setRows] = useState<ReadingEntry[] | null | "loading">("loading");
  // Try again asks again (#380).
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void listReadings(owner, 0, LATEST_READINGS - 1, controller.signal).then((list) => {
      if (!controller.signal.aborted) setRows(list);
    });
    return () => controller.abort();
  }, [owner, attempt]);

  return (
    <section aria-labelledby="from-your-journal" className="mt-10 text-left">
      <h2 id="from-your-journal" className="mb-3 font-display text-2xl text-text">
        {homeDay.journalTitle}
      </h2>
      {rows === "loading" ? (
        <p className="font-text text-sm text-text-muted">{homeDay.loading}</p>
      ) : rows === null ? (
        <Alert appearance="inline">
          {homeDay.journalError}{" "}
          <button
            type="button"
            onClick={() => {
              setRows("loading");
              setAttempt((n) => n + 1);
            }}
            className={linkClass}
          >
            {t.chart.retry}
          </button>
        </Alert>
      ) : rows.length === 0 ? (
        <p className="font-text text-sm text-text-secondary">{homeDay.journalEmpty}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => {
            const people = entryPeople(row, language);
            return (
              <li key={row.id}>
                <Link
                  // Named by its visible text, so voice control finds it by what it says (#379).
                  href={`/journal/${row.id}`}
                  className={cardVariants({
                    variant: "default",
                    className:
                      "flex items-start gap-3 p-4 text-text transition-colors hover:border-accent/45 hover:text-accent focus-ring sm:p-4",
                  })}
                >
                  <KindIcon kind={row.kind} />
                  <span className="min-w-0">
                    <span className="block font-text">{entryKindLabel(row, language)}</span>
                    <span className="block font-text text-sm text-text-secondary">
                      {people && `${people} · `}
                      {/* With the time: two readings of the same kind can be saved on one day. */}
                      <time dateTime={row.calculated_for}>{entryDate(row, locale, true)}</time>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 font-text text-sm">
        <Link href="/journal" className={linkClass}>
          {homeDay.journalLink} <span aria-hidden>→</span>
        </Link>
      </p>
    </section>
  );
}
