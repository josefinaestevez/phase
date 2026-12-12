"use client";

import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Button, Card, TextField, cardVariants, inputVariants } from "@josefinaestevez/ui";
import type { SynastryResponse } from "@/app/api/synastry/route";
import ApproximateMark from "@/components/ApproximateMark";
import BiWheel from "@/components/BiWheel";
import BirthForm from "@/components/BirthForm";
import { ForSelfContext, usePersonLanguage } from "@/components/ForSelf";
import { useLanguage } from "@/components/LanguageProvider";
import LoadingSpinner from "@/components/LoadingSpinner";
import { ChartExplainContext, ChartSettingsPanel, Terms } from "@/components/NatalChartView";
import SiteHeader from "@/components/SiteHeader";
import SaveReading from "@/components/SaveReading";
import SaveReadingGuest from "@/components/SaveReadingGuest";
import SummaryOnRequest from "@/components/SummaryOnRequest";
import BalanceTable from "@/components/synastry/BalanceTable";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { balanceCopy } from "@/lib/balance-copy";
import type { BirthDateRangeError } from "@/lib/birth-date";
import { chartApproximate } from "@/lib/explain-sections";
import { GLOSSARY, PLANET_ROLES } from "@/lib/glossary";
import { createReadingSaveAttempt, synastryId, synastrySnapshot } from "@/lib/journal";
import type { SummaryResponse } from "@/lib/schemas";
import { houseTheme, ordinal } from "@/lib/natal/interpretations";
import { DEFAULT_SETTINGS } from "@/lib/natal/view";
import { profileBirthData, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { READING_REQUEST_TIMEOUT_MS } from "@/lib/reading-request";
import { formatDate, formatTime, parseIsoDate } from "@/lib/readings/format";
import { checkBirthDetails } from "@/lib/readings/requests";
import { ASPECT_COLORS, ASPECT_SYMBOLS } from "@/lib/symbols";
import { synastryCopy } from "@/lib/synastry-copy";
import {
  emphasizedHouses,
  isAngleContact,
  SYNASTRY_THEMES,
  synastryOverlay,
  type KeyContact,
} from "@/lib/synastry-overlay";
import type {
  AspectType,
  BirthData,
  BirthPlaceError,
  ChartSettings,
  ChartView,
  Planet,
  SynastryAngleContact,
  SynastryAspect,
  SynastryReading,
  TransitInputField,
} from "@/types";

/** One of the two people compared: their details, and the name the page calls them by. */
export interface SynastryPerson {
  name: string;
  birthData: BirthData;
  /** The saved person these details came from, if any. */
  profileId?: string;
  /** Whether these are the reader's own saved details. */
  isSelf: boolean;
}

type Pair = [SynastryPerson | null, SynastryPerson | null];

/** Why the server turned a person's details down: the field to fix (none if the check itself failed). */
interface Rejection {
  field?: TransitInputField;
  birthDateError?: BirthDateRangeError;
  birthPlaceError?: BirthPlaceError;
}
const NEW = "new";

const sectionTitle = "mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted";
const panel = cardVariants({ variant: "muted", className: "px-5 py-4 sm:px-5 sm:py-4" });

/**
 * The Synastry page (#21): pick two people, saved or typed in, then see their charts on one wheel,
 * the aspects between them grouped by theme, each one's planets in the other's houses, and an
 * optional plain-words summary. Nothing is stored: the details stay on this page.
 */
export default function SynastryView({ summaryEnabled }: { summaryEnabled: boolean }) {
  const user = useAuthUser();
  const id = user === undefined ? undefined : (user?.id ?? null);
  const [session, setSession] = useState<{ id: string | null | undefined; generation: number }>({ id, generation: 0 });
  if (id !== undefined && id !== session.id) {
    // Signing out or switching account clears both people, so the next person sees none of them;
    // a guest who signs in keeps what they entered.
    const wasSignedIn = typeof session.id === "string";
    setSession({ id, generation: wasSignedIn ? session.generation + 1 : session.generation });
  }
  return (
    <div className="flex-1">
      <SiteHeader active="synastry" />
      <Synastry
        key={session.generation}
        owner={user?.id}
        authKnown={user !== undefined}
        summaryEnabled={summaryEnabled}
      />
    </div>
  );
}

function Synastry({
  owner,
  authKnown,
  summaryEnabled,
}: {
  owner?: string;
  /** Whether it's known who is signed in: until then the saved people can't be offered. */
  authKnown: boolean;
  summaryEnabled: boolean;
}) {
  const { language } = useLanguage();
  const t = synastryCopy[language];
  const { profiles } = useProfiles(owner);
  const saved = useMemo(() => (Array.isArray(profiles) ? profiles : []), [profiles]);
  const [people, setPeople] = useState<Pair>([null, null]);
  // The step being filled in; null once both people are chosen and the comparison shows.
  const [editing, setEditing] = useState<0 | 1 | null>(0);
  // Details the comparison turned down, per person, until they are chosen again.
  const [rejections, setRejections] = useState<[Rejection | null, Rejection | null]>([null, null]);
  const [settings, setSettings] = useState<ChartSettings>(DEFAULT_SETTINGS);
  const headings = [useRef<HTMLHeadingElement>(null), useRef<HTMLHeadingElement>(null)] as const;
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  // Where the results put Save and its note, in the results bar.
  const [saveSlot, setSaveSlot] = useState<HTMLElement | null>(null);
  const [noteSlot, setNoteSlot] = useState<HTMLElement | null>(null);
  // Focus follows the step that opens, or the results, but not on the first render.
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    // A turned-down birth date: the form focuses that field itself, so the heading doesn't take it.
    if (editing !== null && rejections[editing]?.field === "birthDate") return;
    (editing === null ? resultsHeading : headings[editing]).current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the refs are stable
  }, [editing, people]);

  function choose(index: 0 | 1, person: SynastryPerson) {
    moved.current = true;
    const next: Pair = index === 0 ? [person, people[1]] : [people[0], person];
    setPeople(next);
    setRejections(index === 0 ? [null, rejections[1]] : [rejections[0], null]);
    const missing = next.findIndex((p) => p === null);
    setEditing(missing === -1 ? null : (missing as 0 | 1));
  }

  function change(index: 0 | 1) {
    moved.current = true;
    setEditing(index);
  }

  function swap() {
    moved.current = true;
    setPeople([people[1], people[0]]);
    setRejections([rejections[1], rejections[0]]);
  }

  const [a, b] = people;
  const comparing = editing === null && a !== null && b !== null;
  return (
    <main>
      {/* With the comparison shown, the two people move to a results bar, as on the other readings. */}
      {comparing && (
        <SynastryBar people={[a, b]} onChange={change} saveSlotRef={setSaveSlot} noteSlotRef={setNoteSlot} />
      )}
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="mb-8 text-center">
          <h1 className="mb-2 font-serif font-light text-3xl text-arcana-parchment">{t.title}</h1>
          <p className="font-sans text-arcana-mist">
            {GLOSSARY.synastry[language].definition} {t.intro}
          </p>
        </div>

        {!comparing && (
          <div className="space-y-4">
            {([0, 1] as const).map((index) => (
              <PersonStep
                key={index}
                index={index}
                person={people[index]}
                other={people[index === 0 ? 1 : 0]}
                editing={editing === index}
                rejection={rejections[index]}
                headingRef={headings[index]}
                saved={saved}
                // Until both who is signed in and their people are known, so the form isn't swapped for
                // the saved people while the reader types.
                peopleLoading={!authKnown || (Boolean(owner) && profiles === "loading")}
                onChoose={(person) => choose(index, person)}
                onChange={() => change(index)}
              />
            ))}
          </div>
        )}
        <p className="mt-4 text-center font-sans text-xs text-arcana-muted">{t.privacy}</p>

        {comparing && (
          // Worded for the reader when the first person is them ("you" in the summary).
          <ForSelfContext.Provider value={a.isSelf}>
            <SynastryResults
              a={a}
              b={b}
              owner={owner}
              headingRef={resultsHeading}
              saveSlot={saveSlot}
              noteSlot={noteSlot}
              settings={settings}
              onSettingsChange={setSettings}
              summaryEnabled={summaryEnabled}
              onSwap={swap}
              onRejected={(person, rejection) => {
                const index = person === "a" ? 0 : 1;
                setRejections(index === 0 ? [rejection, rejections[1]] : [rejections[0], rejection]);
                change(index);
              }}
            />
          </ForSelfContext.Provider>
        )}
      </div>
    </main>
  );
}

/** Birth details in one line: date, time if known, and place. */
function detailsLine(data: BirthData, locale: string): string {
  return [
    formatDate(parseIsoDate(data.birthDate), locale),
    data.birthTime && formatTime(data.birthTime, locale),
    data.birthPlace,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** One of the two people: a summary line once chosen, or the choice itself while it's the open step. */
function PersonStep({
  index,
  person,
  other,
  editing,
  rejection,
  headingRef,
  saved,
  peopleLoading,
  onChoose,
  onChange,
}: {
  index: 0 | 1;
  person: SynastryPerson | null;
  other: SynastryPerson | null;
  editing: boolean;
  rejection: Rejection | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  saved: Profile[];
  peopleLoading: boolean;
  onChoose: (person: SynastryPerson) => void;
  onChange: () => void;
}) {
  const { language, locale } = useLanguage();
  const t = synastryCopy[language];
  const heading = (
    <h2
      ref={headingRef}
      tabIndex={-1}
      className="font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted focus:outline-none"
    >
      {t.person(index)}
    </h2>
  );

  if (!editing) {
    return (
      <Card className="p-5 sm:p-6">
        {heading}
        {person ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
            <div>
              <p className="font-serif text-lg text-arcana-parchment">{person.name}</p>
              <p className="font-sans text-xs text-arcana-mist">{detailsLine(person.birthData, locale)}</p>
            </div>
            <button
              type="button"
              aria-label={t.change(person.name)}
              onClick={onChange}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-sm font-sans text-sm text-arcana-accent underline-offset-4 hover:underline focus-ring"
            >
              {t.changeLabel}
            </button>
          </div>
        ) : (
          <p className="mt-2 font-sans text-sm text-arcana-muted">{t.upNext}</p>
        )}
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="mb-5">{heading}</div>
      <PersonChoice
        index={index}
        person={person}
        other={other}
        rejection={rejection}
        saved={saved}
        loading={peopleLoading}
        onChoose={onChoose}
      />
    </Card>
  );
}

/** The person a step opens on: the one already chosen, or else the reader (first) or someone not yet picked. */
function defaultChoice(index: 0 | 1, person: SynastryPerson | null, other: SynastryPerson | null, saved: Profile[]) {
  if (person) return person.profileId ?? NEW;
  const free = saved.filter((p) => p.id !== other?.profileId);
  const pick = index === 0 ? (free.find((p) => p.is_self) ?? free[0]) : (free.find((p) => !p.is_self) ?? free[0]);
  return pick?.id ?? NEW;
}

function PersonChoice({
  index,
  person,
  other,
  rejection,
  saved,
  loading,
  onChoose,
}: {
  index: 0 | 1;
  person: SynastryPerson | null;
  other: SynastryPerson | null;
  rejection: Rejection | null;
  saved: Profile[];
  loading: boolean;
  onChoose: (person: SynastryPerson) => void;
}) {
  const { language, locale, copy } = useLanguage();
  const t = synastryCopy[language];
  const selectId = useId();
  // Undefined until the reader picks: follows the saved people as they load. Turned-down details open
  // in the form, saved or not, so the field to fix shows.
  const [picked, setPicked] = useState<string | undefined>(rejection ? NEW : undefined);
  const choice = picked ?? defaultChoice(index, person, other, saved);
  const profile = saved.find((p) => p.id === choice);
  const [name, setName] = useState(person && (rejection || !person.profileId) ? person.name : "");
  const [checking, setChecking] = useState(false);
  const [invalid, setInvalid] = useState<{
    field: TransitInputField;
    birthDateError?: BirthDateRangeError;
    birthPlaceError?: BirthPlaceError;
  } | null>(rejection?.field ? { ...rejection, field: rejection.field } : null);
  const [checkFailed, setCheckFailed] = useState(Boolean(rejection && !rejection.field));

  async function submit(data: BirthData) {
    setChecking(true);
    setCheckFailed(false);
    const check = await checkBirthDetails(data, language);
    setChecking(false);
    if (check.status === "invalid") return setInvalid(check);
    if (check.status === "failed") return setCheckFailed(true);
    onChoose({ name: name.trim() || t.fallbackName(index), birthData: data, isSelf: false });
  }

  if (loading) {
    return (
      <p role="status" className="text-center text-sm text-arcana-mist">
        {profilesCopy[language].loading}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {saved.length > 0 && (
        <div className="flex flex-col gap-2">
          <label htmlFor={selectId} className="font-sans text-sm text-arcana-mist">
            {t.whose}
          </label>
          <div className="relative">
            <select
              id={selectId}
              className={inputVariants({ className: "min-h-11 cursor-pointer appearance-none pr-11" })}
              value={choice}
              onChange={(event) => setPicked(event.target.value)}
            >
              {saved.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value={NEW}>{t.someoneElse}</option>
            </select>
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 stroke-current text-arcana-mist"
            >
              <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
            </svg>
          </div>
        </div>
      )}

      {rejection && person?.profileId && choice === NEW && (
        <p role="note" className="font-sans text-xs leading-relaxed text-arcana-mist">
          {t.savedRejected(person.name)}
        </p>
      )}
      {profile ? (
        <>
          <p className="font-sans text-sm text-arcana-mist">{detailsLine(profileBirthData(profile), locale)}</p>
          <Button
            shape="pill"
            className="w-full"
            onClick={() =>
              onChoose({
                name: profile.name,
                birthData: profileBirthData(profile),
                profileId: profile.id,
                isSelf: profile.is_self,
              })
            }
          >
            {t.useSaved}
          </Button>
        </>
      ) : (
        <BirthForm
          initial={person && (rejection || !person.profileId) ? person.birthData : undefined}
          submitLabel={t.continue}
          onSubmit={(data) => void submit(data)}
          isLoading={checking}
          invalidField={invalid?.field ?? null}
          birthDateError={invalid?.birthDateError}
          birthPlaceError={invalid?.birthPlaceError}
          checkFailed={checkFailed}
          onEdit={(field) => {
            if (invalid?.field === field) setInvalid(null);
            setCheckFailed(false);
          }}
          onInvalid={(field, birthDateError) => setInvalid({ field, birthDateError })}
          leading={
            <TextField
              id="synastry-name"
              label={
                <>
                  {t.name} <span className="text-arcana-muted">{copy.optional}</span>
                </>
              }
              value={name}
              maxLength={80}
              autoComplete="off"
              placeholder={t.fallbackName(index)}
              onChange={(event) => setName(event.target.value)}
              hint={t.nameHint}
            />
          }
        />
      )}
    </div>
  );
}

/** The comparison of the two people, cast when both are chosen and again when either changes. */
function SynastryResults({
  a,
  b,
  owner,
  headingRef,
  saveSlot,
  noteSlot,
  settings,
  onSettingsChange,
  summaryEnabled,
  onSwap,
  onRejected,
}: {
  a: SynastryPerson;
  b: SynastryPerson;
  /** The signed-in account, which can save the comparison to its journal. */
  owner?: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** Where Save goes in the results bar, and its help or error below. */
  saveSlot: HTMLElement | null;
  noteSlot: HTMLElement | null;
  settings: ChartSettings;
  onSettingsChange: (settings: ChartSettings) => void;
  summaryEnabled: boolean;
  onSwap: () => void;
  onRejected: (person: "a" | "b", rejection: Rejection) => void;
}) {
  const { language, t: base } = usePersonLanguage();
  const forSelf = useContext(ForSelfContext);
  const t = synastryCopy[language];
  type State = SynastryReading | "loading" | "error" | { rejected: "a" | "b"; rejection: Rejection };
  const [state, setState] = useState<State>("loading");
  const [attempt, setAttempt] = useState(0);
  const [castAt, setCastAt] = useState("");
  // Comparisons saved from this page, by journal row, so coming back to one shows it as saved.
  const [savedIds, setSavedIds] = useState<string[]>([]);
  // Summaries the reader asked for, per house system, language and wording, for these two people.
  const [summaries, setSummaries] = useState<Record<string, SummaryResponse>>({});
  const [castFor, setCastFor] = useState({ a, b, attempt });
  if (castFor.a !== a || castFor.b !== b || castFor.attempt !== attempt) {
    // Swapping the two keeps the summaries only if they are the same people in the same order.
    if (castFor.a !== a || castFor.b !== b) setSummaries({});
    setCastFor({ a, b, attempt });
    setState("loading");
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), READING_REQUEST_TIMEOUT_MS);
    let active = true;
    fetch("/api/synastry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ a: a.birthData, b: b.birthData, language }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as SynastryResponse | null;
        if (!active) return;
        if (res.status === 400 && json?.person) {
          const { field, birthDateError, birthPlaceError } = json;
          return setState({ rejected: json.person, rejection: { field, birthDateError, birthPlaceError } });
        }
        if (!res.ok || !json?.data) throw new Error(json?.error);
        setState(json.data);
        // The journal dates a saved comparison by when it was cast.
        setCastAt(new Date().toISOString());
      })
      .catch(() => {
        if (active) setState("error");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
    // Language only words the errors, so switching it doesn't cast again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, b, attempt]);

  const reading = typeof state === "object" && !("rejected" in state) ? state : null;
  // Nodes aren't shown or described here, so only the house system goes with the summary.
  const { houseSystem } = settings;
  const summaryBody = useMemo(() => ({ a: a.birthData, b: b.birthData, houseSystem }), [a, b, houseSystem]);
  const summaryKey = `${language}-${houseSystem}-${forSelf}`;
  const shownSummary = summaries[summaryKey];
  const snapshot = useMemo(
    () =>
      reading &&
      synastrySnapshot(reading, [a, b], shownSummary && { language, data: shownSummary, houseSystem, forSelf }),
    [reading, a, b, shownSummary, language, houseSystem, forSelf]
  );
  const names: [string, string] = [a.name, b.name];
  const savedId = owner && snapshot ? synastryId(owner, snapshot) : undefined;
  const saveAttempt = useMemo(() => createReadingSaveAttempt(savedId), [savedId]);
  const markSaved = useCallback(
    (saved: boolean) => {
      if (!savedId) return;
      setSavedIds((ids) =>
        saved ? (ids.includes(savedId) ? ids : [...ids, savedId]) : ids.filter((id) => id !== savedId)
      );
    },
    [savedId]
  );

  return (
    <section aria-labelledby="synastry-results" className="mt-12 space-y-10">
      <div className="text-center">
        <h2
          id="synastry-results"
          ref={headingRef}
          tabIndex={-1}
          className="font-serif font-light text-2xl text-arcana-parchment focus:outline-none"
        >
          {t.resultsTitle(a.name, b.name)}
        </h2>
      </div>

      {snapshot &&
        saveSlot &&
        createPortal(
          owner ? (
            <SaveReading
              // Other people, names or order are another comparison: a new row, not an update.
              key={savedId}
              alreadySaved={Boolean(savedId && savedIds.includes(savedId))}
              onSavedChange={markSaved}
              owner={owner}
              calculatedFor={castAt}
              reading={snapshot}
              saveAttempt={saveAttempt}
              summaryEnabled={summaryEnabled}
              noteTarget={noteSlot}
            />
          ) : (
            <SaveReadingGuest kind="synastry" noteTarget={noteSlot} />
          ),
          saveSlot
        )}

      {state === "loading" && <LoadingSpinner label={t.loading} />}

      {state === "error" && (
        <div className="text-center" role="alert">
          <p className="mb-6 font-sans text-sm text-arcana-mist">{t.error}</p>
          <Button variant="ghost" shape="pill" onClick={() => setAttempt((n) => n + 1)}>
            {t.retry}
          </Button>
        </div>
      )}

      {typeof state === "object" && "rejected" in state && (
        <div className="text-center" role="alert">
          <p className="mb-6 font-sans text-sm text-arcana-mist">
            {t.rejected(state.rejected === "a" ? a.name : b.name)}
          </p>
          <Button variant="ghost" shape="pill" onClick={() => onRejected(state.rejected, state.rejection)}>
            {t.change(state.rejected === "a" ? a.name : b.name)}
          </Button>
        </div>
      )}

      {reading && (
        <SynastryCharts
          names={names}
          reading={reading}
          settings={settings}
          onSettingsChange={onSettingsChange}
          onSwap={onSwap}
          summary={
            // Like the other readings: the title row asks for it inside a card, and a footnote below
            // the charts carries the disclaimer.
            summaryEnabled && (
              <Card>
                <SummaryOnRequest
                  // Another house system starts over, so the summary always matches the charts shown.
                  key={houseSystem}
                  birthData={a.birthData}
                  body={summaryBody}
                  endpoint="/api/synastry/summary"
                  copy={t.summary}
                  shown={shownSummary}
                  onResolved={(data, summaryLanguage) =>
                    setSummaries((all) => ({ ...all, [`${summaryLanguage}-${houseSystem}-${forSelf}`]: data }))
                  }
                  embedded
                />
              </Card>
            )
          }
        />
      )}
      {reading && summaryEnabled && shownSummary && (
        <p className="mt-10 font-sans text-xs text-arcana-muted">
          * {t.summary.disclaimer} {base.summary.privacy}
        </p>
      )}
    </section>
  );
}

/**
 * The results bar, as on the other readings (components/readings/ResultsBar.tsx): the two people,
 * each with Change, and Save (put here by the results) with its help or error on a row below.
 */
function SynastryBar({
  people,
  onChange,
  saveSlotRef,
  noteSlotRef,
}: {
  people: [SynastryPerson, SynastryPerson];
  onChange: (index: 0 | 1) => void;
  saveSlotRef: (node: HTMLElement | null) => void;
  noteSlotRef: (node: HTMLElement | null) => void;
}) {
  const { language, locale } = useLanguage();
  const t = synastryCopy[language];
  return (
    <div className="border-b border-arcana-accent/10 bg-arcana-ink/60">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 font-sans text-sm text-arcana-muted">
        <ul aria-label={t.comparing} className="min-w-0 flex-1">
          {([0, 1] as const).map((index) => (
            <li key={index} className="flex flex-wrap items-center gap-x-3">
              <span className="min-w-0 wrap-anywhere">
                <span className="text-arcana-parchment">{people[index].name}</span> ·{" "}
                {detailsLine(people[index].birthData, locale)}
              </span>
              <button
                type="button"
                aria-label={t.change(people[index].name)}
                onClick={() => onChange(index)}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-sm text-arcana-accent underline-offset-4 hover:underline focus-ring"
              >
                {t.changeLabel}
              </button>
            </li>
          ))}
        </ul>
        <div ref={saveSlotRef} className="ml-auto flex shrink-0 items-center gap-x-4 empty:hidden" />
        <div ref={noteSlotRef} className="order-last basis-full space-y-1 empty:hidden" />
      </div>
    </div>
  );
}

/**
 * Two charts compared, on screen or opened from the journal: the key contacts, the wheel, the aspects by
 * theme and each person's planets in the other's houses, for the settings chosen. No calculation beyond
 * the overlay.
 */
export function SynastryCharts({
  names,
  reading,
  settings,
  onSettingsChange,
  onSwap,
  summary,
}: {
  names: [string, string];
  reading: SynastryReading;
  settings: ChartSettings;
  onSettingsChange: (settings: ChartSettings) => void;
  /** Swaps inside and outside; not offered on a saved comparison. */
  onSwap?: () => void;
  /** The summary, asked for or saved, above the wheel. */
  summary?: ReactNode;
}) {
  const { language } = usePersonLanguage();
  const t = synastryCopy[language];
  const overlay = useMemo(() => synastryOverlay(reading, settings), [reading, settings]);
  const [nameA, nameB] = names;
  const a = { name: nameA };
  const b = { name: nameB };

  return (
    <ChartExplainContext.Provider value={false}>
      <div className="space-y-10">
        {summary}

        {overlay.keyContacts.length > 0 && (
          <section aria-labelledby="synastry-key-contacts">
            <h3 id="synastry-key-contacts" className={sectionTitle}>
              {t.keyContactsTitle}
            </h3>
            <div className={panel}>
              <AspectList aspects={overlay.keyContacts} a={a} b={b} chartA={overlay.a} chartB={overlay.b} showTheme />
              <p className="mt-2 font-sans text-xs leading-relaxed text-arcana-muted">{t.keyContactsNote}</p>
            </div>
          </section>
        )}

        <figure>
          <BiWheel
            inner={overlay.a}
            outer={overlay.b}
            aspects={overlay.aspects.map(({ id, planetA, planetB, aspect }) => ({
              id,
              inner: planetA,
              outer: planetB,
              aspect,
            }))}
            label={t.wheelLabel(nameA, nameB)}
          />
          <figcaption className="mt-3 text-center font-sans text-xs text-arcana-muted">
            {overlay.a.angles
              ? t.wheelLegend(nameA, nameB)
              : overlay.b.angles
                ? t.wheelLegendOuterAngles(nameA, nameB)
                : t.wheelLegendNoHouses(nameA, nameB)}
          </figcaption>
          {onSwap && (
            <div className="mt-2 text-center">
              <Button variant="ghost" size="sm" shape="pill" className="min-h-11" onClick={onSwap}>
                {t.swap}
              </Button>
            </div>
          )}
        </figure>

        <ChartSettingsPanel
          settings={settings}
          onChange={onSettingsChange}
          hasHouses={Boolean(overlay.a.houses || overlay.b.houses)}
          idPrefix="synastry"
          nodes={false}
        />

        <section aria-labelledby="synastry-balance">
          <h3 id="synastry-balance" className={sectionTitle}>
            {balanceCopy[language].title}
          </h3>
          <div className={panel}>
            <BalanceTable names={names} balance={overlay.balance} />
          </div>
        </section>

        <section aria-labelledby="synastry-themes">
          <h3 id="synastry-themes" className={sectionTitle}>
            {t.themesTitle}
          </h3>
          {overlay.aspects.length === 0 ? (
            <p className={`${panel} font-sans text-sm text-arcana-mist`}>{t.noAspects}</p>
          ) : (
            <div className="space-y-4">
              {SYNASTRY_THEMES.map((theme) => {
                const aspects = overlay.themes.find((group) => group.theme === theme)?.aspects ?? [];
                return (
                  <section key={theme} aria-labelledby={`synastry-theme-${theme}`} className={panel}>
                    <h4 id={`synastry-theme-${theme}`} className="font-serif text-lg text-arcana-parchment">
                      {t.themes[theme].title}
                    </h4>
                    <p className="mb-2 font-sans text-xs leading-relaxed text-arcana-muted">
                      {t.themes[theme].description}
                    </p>
                    {aspects.length === 0 ? (
                      <p className="font-sans text-sm text-arcana-mist">{t.noneInTheme}</p>
                    ) : (
                      <AspectList aspects={aspects} a={a} b={b} chartA={overlay.a} chartB={overlay.b} />
                    )}
                  </section>
                );
              })}
              <p className="font-sans text-xs text-arcana-muted">{t.themesNote}</p>
            </div>
          )}
        </section>

        <section aria-labelledby="synastry-houses">
          <h3 id="synastry-houses" className={sectionTitle}>
            {t.housesTitle}
          </h3>
          <div className={`${panel} space-y-5`}>
            <p className="font-sans text-xs leading-relaxed text-arcana-muted">{t.housesNote}</p>
            <HouseList from={a} fromChart={overlay.a} to={b} toChart={overlay.b} placed={overlay.aInB} />
            <HouseList from={b} fromChart={overlay.b} to={a} toChart={overlay.a} placed={overlay.bInA} />
            <AngleList from={a} to={b} contacts={overlay.aOnB} a={a} b={b} chartA={overlay.a} chartB={overlay.b} />
            <AngleList from={b} to={a} contacts={overlay.bOnA} a={a} b={b} chartA={overlay.a} chartB={overlay.b} />
          </div>
        </section>

        <Terms />
        {(!overlay.a.birthTimeKnown || !overlay.b.birthTimeKnown) && (
          <p className="font-sans text-xs text-arcana-muted">
            <span aria-hidden>≈</span> {t.approximate}
          </p>
        )}
      </div>
    </ChartExplainContext.Provider>
  );
}

/** Contacts between the two charts, worded with their names: aspects between planets, or a planet on an angle. */
function AspectList({
  aspects,
  a,
  b,
  chartA,
  chartB,
  showTheme = false,
}: {
  aspects: KeyContact[];
  a: { name: string };
  b: { name: string };
  chartA: ChartView;
  chartB: ChartView;
  /** Names each contact's theme (or that it is on an angle), where the list isn't grouped by it. */
  showTheme?: boolean;
}) {
  const { language, locale, t: base } = usePersonLanguage();
  const t = synastryCopy[language];
  return (
    <ul className="divide-y divide-arcana-accent/10">
      {aspects.map((contact) => (
        <li key={contact.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 font-sans text-sm">
          <span className="text-arcana-parchment/90">
            {isAngleContact(contact) ? (
              <AngleContactText contact={contact} a={a} b={b} chartA={chartA} chartB={chartB} />
            ) : (
              <AspectText aspect={contact} a={a} b={b} chartA={chartA} chartB={chartB} />
            )}
          </span>
          <span className="text-xs text-arcana-muted">
            {showTheme && `${isAngleContact(contact) ? t.angleTag : t.themes[contact.theme].title} · `}
            {contact.aspect.orb.toLocaleString(locale)}° {base.terms.orb}
          </span>
        </li>
      ))}
    </ul>
  );
}

function AspectSign({ type }: { type: AspectType }) {
  const { names } = usePersonLanguage();
  return (
    <span className={ASPECT_COLORS[type]}>
      <span aria-hidden>{ASPECT_SYMBOLS[type]} </span>
      {names(type)}
    </span>
  );
}

function AspectText({
  aspect: { planetA, planetB, aspect },
  a,
  b,
  chartA,
  chartB,
}: {
  aspect: SynastryAspect;
  a: { name: string };
  b: { name: string };
  chartA: ChartView;
  chartB: ChartView;
}) {
  const { language, names } = usePersonLanguage();
  const t = synastryCopy[language];
  return (
    <>
      {t.planetOf(a.name, names(planetA))} <AspectSign type={aspect.type} /> {t.planetOf(b.name, names(planetB))}
      {(chartApproximate(chartA, planetA) || chartApproximate(chartB, planetB)) && (
        <>
          {" "}
          <ApproximateMark />
        </>
      )}
    </>
  );
}

/** "Ana’s Venus ☍ opposition Leo’s Ascendant (on Leo’s Descendant)". */
function AngleContactText({
  contact: { owner, planet, angle, aspect },
  a,
  b,
  chartA,
  chartB,
}: {
  contact: SynastryAngleContact;
  a: { name: string };
  b: { name: string };
  chartA: ChartView;
  chartB: ChartView;
}) {
  const { language, names } = usePersonLanguage();
  const t = synastryCopy[language];
  const [from, to, fromChart] = owner === "a" ? [a, b, chartA] : [b, a, chartB];
  return (
    <>
      {t.planetOf(from.name, names(planet))} <AspectSign type={aspect.type} /> {t.angleOf(to.name, t.angles[angle])}
      {aspect.type === "opposition" && (
        <span className="text-arcana-mist"> ({t.onOpposite(to.name, t.oppositeAngles[angle])})</span>
      )}
      {chartApproximate(fromChart, planet) && (
        <>
          {" "}
          <ApproximateMark />
        </>
      )}
    </>
  );
}

/** One person's planets on the other's Ascendant and Midheaven; nothing when that chart has no angles. */
function AngleList({
  from,
  to,
  contacts,
  chartA,
  chartB,
  a,
  b,
}: {
  from: { name: string };
  to: { name: string };
  contacts?: SynastryAngleContact[];
  a: { name: string };
  b: { name: string };
  chartA: ChartView;
  chartB: ChartView;
}) {
  const { language } = usePersonLanguage();
  const t = synastryCopy[language];
  if (!contacts) return null;
  return (
    <div>
      <h4 className="mb-1 font-sans text-sm text-arcana-parchment">{t.onAnglesOf(from.name, to.name)}</h4>
      {contacts.length > 0 ? (
        <AspectList aspects={contacts} a={a} b={b} chartA={chartA} chartB={chartB} />
      ) : (
        <p className="font-sans text-sm text-arcana-mist">{t.noAngleContacts(from.name, to.name)}</p>
      )}
    </div>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-arcana-accent/30 px-2 py-0.5 font-sans text-[0.65rem] uppercase tracking-wider text-arcana-accent">
      {children}
    </span>
  );
}

/** One person's planets in the other's houses, grouped by house, each with what it brings. */
function HouseList({
  from,
  fromChart,
  to,
  toChart,
  placed,
}: {
  from: { name: string };
  /** The chart the placed planets belong to: without a birth time its Moon is approximate. */
  fromChart: ChartView;
  to: { name: string };
  /** The chart whose houses these are: without them, the message names what it's missing. */
  toChart: ChartView;
  placed?: { planet: Planet; house: number }[];
}) {
  const { copy, language, names } = usePersonLanguage();
  const t = synastryCopy[language];
  const groups = useMemo(() => {
    if (!placed) return null;
    const byHouse = new Map<number, Planet[]>();
    for (const { planet, house } of placed) byHouse.set(house, [...(byHouse.get(house) ?? []), planet]);
    const emphasis = new Map(emphasizedHouses(placed).map((entry) => [entry.house, entry]));
    return [...byHouse.entries()]
      .sort(([x], [y]) => x - y)
      .map(([house, planets]) => ({ house, planets, ...emphasis.get(house) }));
  }, [placed]);
  return (
    <div>
      <h4 className="mb-1 font-sans text-sm text-arcana-parchment">{t.inHousesOf(from.name, to.name)}</h4>
      {groups ? (
        <ul className="divide-y divide-arcana-accent/10 font-sans text-sm">
          {groups.map(({ house, planets, focus, relationship }) => (
            <li key={house} className="py-2">
              <span className="text-arcana-mist">{copy.houseLabel(ordinal(house, language))}</span>
              <span className="text-xs text-arcana-muted"> · {houseTheme(house, language, false)}</span>
              {(focus || relationship) && (
                <span className="ml-2 inline-flex gap-1 align-middle">
                  {focus && <Tag>{t.focusTag}</Tag>}
                  {relationship && <Tag>{t.relationshipTag}</Tag>}
                </span>
              )}
              <ul className="mt-1 space-y-0.5">
                {planets.map((planet) => (
                  <li key={planet} className="text-arcana-parchment/90">
                    {names(planet)}
                    {chartApproximate(fromChart, planet) && (
                      <>
                        {" "}
                        <ApproximateMark />
                      </>
                    )}
                    <span className="text-xs text-arcana-muted">: {PLANET_ROLES[planet][language]}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <p role="note" className="font-sans text-sm text-arcana-mist">
          {t.noHouses(to.name, toChart.birthTimeKnown)}
        </p>
      )}
    </div>
  );
}
