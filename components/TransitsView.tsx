"use client";

import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import { useSearchParams } from "next/navigation";
import BirthForm from "@/components/BirthForm";
import TransitReading from "@/components/TransitReading";
import SummaryCard, { Summary } from "@/components/SummaryCard";
import Link from "next/link";
import LoadingSpinner from "@/components/LoadingSpinner";
import NatalChartView from "@/components/NatalChartView";
import SaveReading from "@/components/SaveReading";
import SiteHeader from "@/components/SiteHeader";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { NEW_PROFILE, ProfilePicker, SaveDetails, type DetailsSaveStatus } from "@/components/ProfileFields";
import { PROFILES_TABLE, profileBirthData, profileFields, sameBirthDetails, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { readingDateSchema, readingSnapshot, readingSnapshotSchema, type ReadingSnapshot } from "@/lib/journal";
import { journalCopy } from "@/lib/journal-copy";
import { useLanguage } from "./LanguageProvider";
import type { BirthData, TransitInputField, TransitResponse, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";
export type ResultTab = "transits" | "chart";

const RESULT_TABS: ResultTab[] = ["transits", "chart"];
/** How long the page waits for sign-in and saved people before showing the form without them. */
const PROFILES_WAIT_MS = 5000;

/**
 * `summaryEnabled` is decided on the server, so no summary is requested when Gemini is off.
 * `view` is the result shown first: today's transits, or the birth chart on its own.
 */
export default function TransitsView({ summaryEnabled, view = "transits" }: { summaryEnabled: boolean; view?: ResultTab }) {
  const { copy, t, locale, language } = useLanguage();
  const user = useAuthUser();
  const tc = t.chart;
  const [pageState, setPageState] = useState<PageState>("form");
  const [result, setResult] = useState<TransitResult | null>(null);
  const [invalidField, setInvalidField] = useState<TransitInputField | null>(null);
  const [submittedData, setSubmittedData] = useState<BirthData | null>(null);
  const [summary, setSummary] = useState<ReadingSnapshot["summary"]>();
  // The saved person selected at submit, and the one whose exact details produced this result, if any.
  const [submittedProfile, setSubmittedProfile] = useState<Profile | null>(null);
  const [resultProfile, setResultProfile] = useState<string>();
  // A reading this person already saved today: shown as it was saved, not recalculated.
  const [savedToday, setSavedToday] = useState<{ id: string; summary?: ReadingSnapshot["summary"] }>();
  const snapshot = user && result && !savedToday
    // The snapshot records the summary's language, so a language switch never drops a shown summary.
    ? readingSnapshot(result, Boolean(submittedData?.birthTime), summary)
    : null;

  // Signed-in readers with saved details skip the form: the page opens on their own results (or
  // those of the person in ?profile=). It waits for sign-in and saved people to decide, at most
  // PROFILES_WAIT_MS; after that the form shows and nothing replaces it automatically.
  const requestedProfile = useSearchParams().get("profile");
  const { profiles, reload: reloadProfiles } = useProfiles(user?.id);
  const savedPeople = Array.isArray(profiles) ? profiles : [];
  const known = user === null || (user !== undefined && profiles !== "loading");
  const [waitedTooLong, setWaitedTooLong] = useState(false);
  useEffect(() => {
    if (known) return;
    const timer = setTimeout(() => setWaitedTooLong(true), PROFILES_WAIT_MS);
    return () => clearTimeout(timer);
  }, [known]);
  // Decided once, on arrival: open someone's results, or show the form.
  const [arrival, setArrival] = useState<"pending" | "form" | Profile>("pending");
  if (arrival === "pending" && (known || waitedTooLong)) {
    const opening = known && user
      ? savedPeople.find((p) => p.id === requestedProfile) ?? savedPeople.find((p) => p.is_self)
      : undefined;
    setArrival(opening ?? "form");
  }

  // The form only changes person when the reader picks one, so it never resets under them.
  // Scoped to the account, so another sign-in in this tab starts fresh.
  const [chosen, setChosen] = useState<{ owner: string; id: string }>();
  const chosenProfile = chosen && chosen.owner === user?.id ? chosen.id : undefined;
  const setChosenProfile = (id: string) => user && setChosen({ owner: user.id, id });
  const activeProfile = savedPeople.find((p) => p.id === chosenProfile) ?? null;
  const profileId = activeProfile?.id ?? NEW_PROFILE;
  const resultPerson = savedPeople.find((p) => p.id === resultProfile);
  const [profileSave, setProfileSave] = useState<DetailsSaveStatus>();
  // Increments on every submit and reset, so late profile saves can tell they're stale.
  const submission = useRef(0);
  // Each tab's content (and its Gemini summary) is loaded the first time the tab opens, then kept.
  const [tab, setTab] = useState<ResultTab>(view);
  const [opened, setOpened] = useState<Record<ResultTab, boolean>>({ transits: view === "transits", chart: view === "chart" });
  const tabRefs = useRef<Record<ResultTab, HTMLButtonElement | null>>({ transits: null, chart: null });

  function openTab(next: ResultTab, focus = false) {
    setTab(next);
    setOpened((current) => ({ ...current, [next]: true }));
    if (focus) tabRefs.current[next]?.focus();
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const index = RESULT_TABS.indexOf(tab);
    const last = RESULT_TABS.length - 1;
    const target = {
      ArrowRight: (index + 1) % RESULT_TABS.length,
      ArrowLeft: (index + last) % RESULT_TABS.length,
      Home: 0,
      End: last,
    }[event.key];
    if (target == null) return;
    event.preventDefault();
    openTab(RESULT_TABS[target], true);
  }

  /** Saves or updates the details shown in the results, at the reader's request. */
  async function saveProfile(choice: { isSelf: boolean; name: string }) {
    const client = createAuthBrowserClient();
    const data = submittedData;
    const active = submittedProfile;
    if (!client || !user || !data || profileSave === "saving") return;
    const fields = profileFields(data, choice.name);
    if (!fields) return setProfileSave("failed");
    // A save that finishes after "New calculation" or another submit must not touch that page.
    const token = submission.current;
    const current = () => submission.current === token;
    setProfileSave("saving");

    try {
      const { data: row, error } = active
        ? await client.from(PROFILES_TABLE).update({ ...fields, updated_at: new Date().toISOString() })
          .eq("id", active.id).eq("user_id", user.id).select("id").single()
        : await client.from(PROFILES_TABLE).insert({ ...fields, is_self: choice.isSelf, user_id: user.id })
          .select("id").single();
      if (error) {
        // 23505: unique violation, i.e. someone with this name (or a second "me") is already saved.
        if (error.code === "23505" && !active && current()) return setProfileSave("duplicate");
        throw error;
      }
      reloadProfiles();
      if (!current()) return;
      setProfileSave("saved");
      setResultProfile(row.id);
    } catch {
      if (current()) setProfileSave("failed");
    }
  }

  /** The person's reading saved earlier today, if any. Failures just mean "recalculate". */
  async function findSavedToday(profile: Profile) {
    const client = createAuthBrowserClient();
    if (!client || !user) return null;
    try {
      const { data } = await client.from("phase_saved_readings")
        .select("id, calculated_for, reading")
        .eq("user_id", user.id)
        .eq("profile_id", profile.id)
        .order("calculated_for", { ascending: false })
        .limit(1)
        .maybeSingle();
      const date = readingDateSchema.safeParse(data?.calculated_for);
      const reading = readingSnapshotSchema.safeParse(data?.reading);
      if (!data || !date.success || !reading.success) return null;
      // "Today" in the reader's own timezone, like the results title.
      if (new Date(date.data).toDateString() !== new Date().toDateString()) return null;
      return { id: String(data.id), calculatedFor: date.data, reading: reading.data };
    } catch {
      return null;
    }
  }

  async function handleFormSubmit(data: BirthData, active: Profile | null = activeProfile) {
    const token = ++submission.current;
    setProfileSave(undefined);
    setSubmittedProfile(active);
    // Link the reading to a person only if these are someone's saved details (the selected person
    // first); a successful save links it too.
    const matching = active && sameBirthDetails(profileBirthData(active), data)
      ? active
      : savedPeople.find((p) => sameBirthDetails(profileBirthData(p), data));
    setResultProfile(matching?.id);
    setSavedToday(undefined);
    setSubmittedData(data);
    setTab(view);
    setOpened({ transits: view === "transits", chart: view === "chart" });
    setPageState("loading");
    setResult(null);
    setSummary(undefined);
    setInvalidField(null);

    // Today's saved reading for this person is shown as saved: same transits, same summary.
    const saved = matching ? await findSavedToday(matching) : null;
    if (submission.current !== token) return;
    if (saved) {
      setSavedToday({ id: saved.id, summary: saved.reading.summary });
      setResult({
        transits: saved.reading.transits,
        natalPositions: saved.reading.natalPositions,
        currentPositions: [],
        calculatedFor: saved.calculatedFor,
        provider: "ephemeris",
      });
      setPageState("results");
      return;
    }

    try {
      const res = await fetch("/api/transits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => null)) as TransitResponse | null;
      if (submission.current !== token) return;
      if (res.status === 400 && json?.field) {
        setInvalidField(json.field);
        setPageState("form");
        return;
      }
      if (!res.ok || !json?.data) {
        throw new Error("Transit calculation failed");
      }
      setResult(json.data);
      setPageState("results");
    } catch {
      if (submission.current === token) setPageState("error");
    }
  }

  function handleReset() {
    submission.current += 1;
    setPageState("form");
    setResult(null);
    setSummary(undefined);
    setResultProfile(undefined);
    setSubmittedProfile(null);
    setSavedToday(undefined);
    setProfileSave(undefined);
    setInvalidField(null);
    setSubmittedData(null);
    setTab(view);
    setOpened({ transits: view === "transits", chart: view === "chart" });
  }

  // Opens the arrival person's results once. Deferred so it starts outside the effect body; the
  // cleanup cancels a run that's superseded (e.g. React's development double-run).
  const autoRan = useRef(false);
  const openSaved = useEffectEvent((profile: Profile) => {
    void handleFormSubmit(profileBirthData(profile), profile);
  });
  useEffect(() => {
    if (autoRan.current || typeof arrival !== "object") return;
    const timer = setTimeout(() => {
      autoRan.current = true;
      openSaved(arrival);
      // From here on, coming back to the form ("Calculate for someone else") shows it as usual.
      setArrival("form");
    });
    return () => clearTimeout(timer);
  }, [arrival]);

  function calculateForSomeoneElse() {
    handleReset();
    setChosenProfile(NEW_PROFILE);
  }

  return (
    <div className="flex-1">
      <SiteHeader active={view} />

      <main className="mx-auto max-w-2xl px-4 py-12">
        {(pageState === "results" || pageState === "error") && (
          <div className="mb-6 flex justify-end">
            {resultProfile || submittedProfile ? (
              <Button variant="ghost" size="sm" shape="pill" onClick={calculateForSomeoneElse}>
                {profilesCopy[language].someoneElse}
              </Button>
            ) : (
              <Button variant="ghost" size="sm" shape="pill" onClick={handleReset}>
                ← {copy.newCalculation}
              </Button>
            )}
          </div>
        )}
        {/* FORM */}
        {(pageState === "form" || pageState === "loading") && (
          <div hidden={pageState === "loading"}>
            <div className="mb-8 text-center">
              <h1 className="mb-2 font-serif font-light text-3xl text-arcana-parchment">
                {view === "chart" ? tc.title : copy.title}
              </h1>
              <p className="font-sans text-arcana-mist">
                {view === "chart" ? copy.chartIntro : copy.intro}
              </p>
            </div>
            <Card className="p-6 sm:p-8">
              {user && savedPeople.length > 0 && (
                <ProfilePicker profiles={savedPeople} value={profileId}
                  onChange={(id) => {
                    setInvalidField(null);
                    setChosenProfile(id);
                  }}
                />
              )}
              {arrival !== "form" && <p role="status" className="text-center text-sm text-arcana-mist">{profilesCopy[language].loading}</p>}
              {arrival === "form" && <BirthForm
                // Changes only when the reader picks someone, so typed input is never replaced.
                key={profileId}
                initial={activeProfile ? profileBirthData(activeProfile) : undefined}
                submitLabel={view === "chart" ? copy.showChart : copy.showTransits}
                onSubmit={handleFormSubmit}
                isLoading={pageState === "loading"}
                invalidField={invalidField}
                onEdit={(field) => setInvalidField((current) => current === field ? null : current)}
                onInvalid={setInvalidField}
              />}
              {profiles === "error" && (
                <p role="alert" className="mt-4 text-sm text-red-300">{profilesCopy[language].loadFailed}</p>
              )}
            </Card>
          </div>
        )}

        {/* LOADING */}
        {pageState === "loading" && (
          <div className="text-center">
            <LoadingSpinner label={copy.calculating} />
            <p className="font-sans text-sm text-arcana-mist/80">
              {copy.computing}
            </p>
          </div>
        )}

        {/* ERROR */}
        {pageState === "error" && (
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-rose-800/50 bg-rose-950/30">
              <span className="text-rose-400">!</span>
            </div>
            <h2 className="mb-2 font-serif font-light text-xl text-arcana-parchment">
              {copy.errorTitle}
            </h2>
            <p className="mb-6 font-sans text-sm text-arcana-mist">{copy.transitError}</p>
            <Button variant="ghost" shape="pill" onClick={handleReset}>
              {tc.retry}
            </Button>
          </div>
        )}

        {/* RESULTS */}
        {pageState === "results" && result && (
          <div>
            {/* Results header */}
            <div className="mb-8 text-center">
              <h1 className="mb-1 font-serif font-light text-2xl text-arcana-parchment">
                {tab === "chart"
                  ? tc.title
                  : copy.datedTitle(formatDate(new Date(result.calculatedFor), locale))}
              </h1>
              {resultPerson && !resultPerson.is_self && (
                <p className="mb-1 font-sans text-arcana-parchment">{resultPerson.name}</p>
              )}
              {submittedData && (
                <p className="font-sans text-sm text-arcana-mist/80">
                  {copy.born(
                    formatDate(parseIsoDate(submittedData.birthDate), locale),
                    submittedData.birthTime && formatTime(submittedData.birthTime, locale),
                  )}
                  {" "}· {submittedData.birthPlace}
                </p>
              )}
              {result.provider === "mock" && tab === "transits" && (
                <p
                  role="status"
                  className="mt-3 inline-block rounded-lg border border-arcana-accent/30 bg-arcana-accent/5 px-3 py-1.5 font-sans text-xs text-arcana-accent/80"
                >
                  {copy.mock}
                </p>
              )}
            </div>

            {/* Offered only once the reader has seen what these details give, and only for real results. */}
            {user && submittedData && result.provider === "ephemeris" && Array.isArray(profiles) && (
              <SaveDetails
                submitted={submittedProfile}
                alreadySaved={Boolean(resultProfile)}
                canBeMe={!savedPeople.some((p) => p.is_self)}
                // Default to "me" only for a first save; with others saved, ask explicitly.
                defaultIsMe={savedPeople.length === 0}
                status={profileSave}
                onSave={saveProfile}
              />
            )}

            <div
              role="tablist"
              aria-label={tc.tabsLabel}
              className="mb-8 flex justify-center gap-1 rounded-full border border-arcana-accent/15 p-1 font-sans text-sm"
            >
              {RESULT_TABS.map((id) => (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[id] = el;
                  }}
                  id={`tab-${id}`}
                  role="tab"
                  type="button"
                  aria-selected={tab === id}
                  aria-controls={`panel-${id}`}
                  tabIndex={tab === id ? 0 : -1}
                  onClick={() => openTab(id)}
                  onKeyDown={handleTabKey}
                  className={`flex-1 rounded-full px-4 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-arcana-accent ${
                    tab === id
                      ? "bg-arcana-accent/15 text-arcana-parchment"
                      : "text-arcana-mist/80 hover:text-arcana-mist"
                  }`}
                >
                  {id === "chart" ? tc.chartTab : tc.transitsTab}
                </button>
              ))}
            </div>

            <div
              id="panel-transits"
              role="tabpanel"
              aria-labelledby="tab-transits"
              hidden={tab !== "transits"}
            >
              {/* Today's saved reading keeps the summary it was saved with; otherwise ask Gemini, but only
                  once the transits tab has been opened. */}
              {savedToday?.summary ? (
                <Summary summary={savedToday.summary.data} copy={t.summary} language={savedToday.summary.language} />
              ) : (
                opened.transits &&
                summaryEnabled &&
                submittedData &&
                result.provider === "ephemeris" &&
                result.transits.length > 0 && (
                  <SummaryCard birthData={submittedData} onResolved={(data, language) => setSummary({ data, language })} />
                )
              )}
              {savedToday && (
                <p className="mb-6 text-center text-sm text-arcana-mist">
                  {journalCopy[language].savedToday}{" "}
                  <Link href={`/journal/${savedToday.id}`} className="text-arcana-accent underline">
                    {journalCopy[language].open}
                  </Link>
                </p>
              )}
              {opened.transits && user && snapshot && (
                <SaveReading
                  key={user.id}
                  owner={user.id}
                  calculatedFor={result.calculatedFor}
                  reading={snapshot}
                  profileId={resultProfile}
                  // Wait for a pending person save, so the reading links to them.
                  disabled={profileSave === "saving"}
                />
              )}
              <TransitReading
                transits={result.transits}
                natalPositions={result.natalPositions}
                birthTimeKnown={result.provider === "ephemeris" ? Boolean(submittedData?.birthTime) : undefined}
                onOpenChart={() => {
                  openTab("chart", true);
                  window.scrollTo({ top: 0 });
                }}
              />
            </div>

            <div id="panel-chart" role="tabpanel" aria-labelledby="tab-chart" hidden={tab !== "chart"}>
              {opened.chart && submittedData && (
                <NatalChartView birthData={submittedData} summaryEnabled={summaryEnabled} />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function parseIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(date: Date, locale: string): string {
  return date.toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(time: string, locale: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(Date.UTC(2000, 0, 1, hours, minutes)).toLocaleTimeString(locale, {
    hour: "numeric", minute: "2-digit", timeZone: "UTC",
  });
}
