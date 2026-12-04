"use client";

import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from "react";
import { Button, Card } from "@josefinaestevez/ui";
import { useSearchParams } from "next/navigation";
import BirthForm from "@/components/BirthForm";
import TransitReading from "@/components/TransitReading";
import SummaryCard from "@/components/SummaryCard";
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
import { readingSnapshot, type ReadingSnapshot } from "@/lib/journal";
import { useLanguage } from "./LanguageProvider";
import type { BirthData, TransitInputField, TransitResponse, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";
export type ResultTab = "transits" | "chart";

const RESULT_TABS: ResultTab[] = ["transits", "chart"];
/** How long signed-in readers wait for their saved people before the form shows without them. */
const PROFILES_WAIT_MS = 3000;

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
  const snapshot = user && result
    // The snapshot records the summary's language, so a language switch never drops a shown summary.
    ? readingSnapshot(result, Boolean(submittedData?.birthTime), summary)
    : null;

  // Saved people: the form opens on ?profile=<id>, else on "me", once they load.
  const requestedProfile = useSearchParams().get("profile");
  const { profiles, reload: reloadProfiles, refreshing } = useProfiles(user?.id);
  // Whether sign-in and saved people are known. If that takes too long (slow or stalled request),
  // show the form anyway so the calculator is never blocked. Saved people still apply when they
  // arrive, unless the reader has started typing in the meantime (then they'd wipe the input).
  const settled = user === null || (user !== undefined && profiles !== "loading" && !refreshing);
  // Recorded once, on the first settle: whether the reader arrived signed in. Only then does the page
  // open on their saved details; signing in later never replaces what's on screen.
  const [firstSettle, setFirstSettle] = useState<"signedIn" | "guest">();
  if (settled && !firstSettle) setFirstSettle(user ? "signedIn" : "guest");
  const [gaveUpOnProfiles, setGaveUpOnProfiles] = useState(false);
  useEffect(() => {
    // Only the first load can hold the form back.
    if (firstSettle || gaveUpOnProfiles) return;
    const timer = setTimeout(() => setGaveUpOnProfiles(true), PROFILES_WAIT_MS);
    return () => clearTimeout(timer);
  }, [firstSettle, gaveUpOnProfiles]);
  const [typedWhileWaiting, setTypedWhileWaiting] = useState(false);
  const peopleAvailable = !typedWhileWaiting && Array.isArray(profiles);
  const savedPeople = peopleAvailable ? profiles : [];
  // Scoped to the account, so another sign-in in this tab starts fresh.
  const [chosen, setChosen] = useState<{ owner: string; id: string }>();
  const chosenProfile = chosen && chosen.owner === user?.id ? chosen.id : undefined;
  const setChosenProfile = (id: string) => user && setChosen({ owner: user.id, id });
  const defaultProfile = savedPeople.find((p) => p.id === requestedProfile) ?? savedPeople.find((p) => p.is_self);
  // A just-saved person applies once the reloaded list has them, so the form never opens blank on their id.
  const profileId = chosenProfile === NEW_PROFILE || savedPeople.some((p) => p.id === chosenProfile)
    ? chosenProfile!
    : defaultProfile?.id ?? NEW_PROFILE;
  const activeProfile = savedPeople.find((p) => p.id === profileId) ?? null;
  const resultPerson = savedPeople.find((p) => p.id === resultProfile);
  // Saves still running, including stale ones from an earlier calculation.
  const [pendingSaves, setPendingSaves] = useState(0);
  // The form waits for the first load (so it opens prefilled) and for saves still running. Later
  // reloads don't hide it; input typed while one is pending keeps saved people from remounting it.
  const formReady = (Boolean(firstSettle) || gaveUpOnProfiles) && pendingSaves === 0;
  const [profileSave, setProfileSave] = useState<DetailsSaveStatus>();
  // Increments on every submit and reset, so late profile saves can tell they're stale.
  const submission = useRef(0);
  // The chart is fetched the first time its tab opens, then kept mounted.
  const [tab, setTab] = useState<ResultTab>(view);
  const [chartOpened, setChartOpened] = useState(view === "chart");
  const tabRefs = useRef<Record<ResultTab, HTMLButtonElement | null>>({ transits: null, chart: null });

  function openTab(next: ResultTab, focus = false) {
    setTab(next);
    if (next === "chart") setChartOpened(true);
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
    setPendingSaves((n) => n + 1);

    try {
      const { data: row, error } = active
        ? await client.from(PROFILES_TABLE).update({ ...fields, updated_at: new Date().toISOString() })
          .eq("id", active.id).eq("user_id", user.id).select("id").single()
        : await client.from(PROFILES_TABLE).insert({ ...fields, is_self: choice.isSelf, user_id: user.id })
          .select("id").single();
      if (error) {
        // 23505: unique violation, i.e. someone with this name is already saved.
        if (error.code === "23505" && !active && !choice.isSelf && current()) return setProfileSave("duplicate");
        throw error;
      }
      reloadProfiles();
      if (!current()) return;
      setProfileSave("saved");
      setResultProfile(row.id);
      setChosenProfile(row.id);
    } catch {
      if (current()) setProfileSave("failed");
    } finally {
      setPendingSaves((n) => n - 1);
    }
  }

  async function handleFormSubmit(data: BirthData, active: Profile | null = activeProfile) {
    submission.current += 1;
    setProfileSave(undefined);
    setSubmittedProfile(active);
    // Link the reading to a person only if these are someone's saved details (the selected person
    // first); a successful save links it too.
    const matching = active && sameBirthDetails(profileBirthData(active), data)
      ? active
      : savedPeople.find((p) => sameBirthDetails(profileBirthData(p), data));
    setResultProfile(matching?.id);
    setSubmittedData(data);
    setTab(view);
    setChartOpened(view === "chart");
    setPageState("loading");
    setResult(null);
    setSummary(undefined);
    setInvalidField(null);

    try {
      const res = await fetch("/api/transits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => null)) as TransitResponse | null;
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
      setPageState("error");
    }
  }

  function handleReset() {
    submission.current += 1;
    setPageState("form");
    setResult(null);
    setSummary(undefined);
    setResultProfile(undefined);
    setSubmittedProfile(null);
    setProfileSave(undefined);
    setInvalidField(null);
    setSubmittedData(null);
    setTab(view);
    setChartOpened(view === "chart");
  }

  // Readers with saved details skip the form: the page opens on their own reading (or the person
  // from ?profile=), with "Calculate for someone else" to get to the form.
  const autoProfile = savedPeople.find((p) => p.id === requestedProfile) ?? savedPeople.find((p) => p.is_self);
  const autoRan = useRef(false);
  const calculateSaved = useEffectEvent((profile: Profile) => {
    void handleFormSubmit(profileBirthData(profile), profile);
  });
  useEffect(() => {
    if (autoRan.current || firstSettle !== "signedIn" || !settled || !autoProfile) return;
    if (pageState !== "form" || typedWhileWaiting) return;
    // Deferred so it starts outside the effect body; the cleanup cancels a run that's superseded.
    const timer = setTimeout(() => {
      autoRan.current = true;
      calculateSaved(autoProfile);
    });
    return () => clearTimeout(timer);
  }, [firstSettle, settled, autoProfile, pageState, typedWhileWaiting]);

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
              {!formReady && <p role="status" className="text-center text-sm text-arcana-mist">{profilesCopy[language].loading}</p>}
              {formReady && <div onInput={() => { if (!settled) setTypedWhileWaiting(true); }}><BirthForm
                // Includes the save time, so updated details refill the form.
                key={`${profileId}:${activeProfile?.updated_at ?? ""}`}
                initial={activeProfile ? profileBirthData(activeProfile) : undefined}
                submitLabel={view === "chart" ? copy.showChart : copy.showTransits}
                onSubmit={handleFormSubmit}
                isLoading={pageState === "loading"}
                invalidField={invalidField}
                onEdit={(field) => setInvalidField((current) => current === field ? null : current)}
                onInvalid={setInvalidField}
              /></div>}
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
            {user && submittedData && result.provider === "ephemeris" && peopleAvailable && (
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
              {summaryEnabled &&
                submittedData &&
                result.provider === "ephemeris" &&
                result.transits.length > 0 && (
                  <SummaryCard birthData={submittedData} onResolved={(data, language) => setSummary({ data, language })} />
                )}
              {user && snapshot && (
                <SaveReading
                  key={user.id}
                  owner={user.id}
                  calculatedFor={result.calculatedFor}
                  reading={snapshot}
                  profileId={resultProfile}
                  // Wait for a pending person save, so the reading links to them.
                  disabled={pendingSaves > 0}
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
              {chartOpened && submittedData && (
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
