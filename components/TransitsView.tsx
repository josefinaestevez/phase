"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Button, Card, Header } from "@josefinaestevez/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import BirthForm from "@/components/BirthForm";
import TransitReading from "@/components/TransitReading";
import SummaryCard from "@/components/SummaryCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import NatalChartView from "@/components/NatalChartView";
import SaveReading from "@/components/SaveReading";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { NEW_PROFILE, ProfilePicker, SAVE_FIELDS, SaveDetailsFields } from "@/components/ProfileFields";
import { PROFILES_TABLE, profileBirthData, profileFields, sameBirthDetails, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import { readingSnapshot, type ReadingSnapshot } from "@/lib/journal";
import { journalCopy } from "@/lib/journal-copy";
import { useLanguage } from "./LanguageProvider";
import type { BirthData, TransitInputField, TransitResponse, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";
type ResultTab = "transits" | "chart";

const RESULT_TABS: ResultTab[] = ["transits", "chart"];

/** `summaryEnabled` is decided on the server, so no summary is requested when Gemini is off. */
export default function TransitsView({ summaryEnabled }: { summaryEnabled: boolean }) {
  const { copy, t, locale, language } = useLanguage();
  const user = useAuthUser();
  const tc = t.chart;
  const [pageState, setPageState] = useState<PageState>("form");
  const [result, setResult] = useState<TransitResult | null>(null);
  const [invalidField, setInvalidField] = useState<TransitInputField | null>(null);
  const [submittedData, setSubmittedData] = useState<BirthData | null>(null);
  const [summary, setSummary] = useState<ReadingSnapshot["summary"]>();
  // The saved person whose exact details produced this result, if any.
  const [resultProfile, setResultProfile] = useState<string>();
  const snapshot = user && result
    ? readingSnapshot(result, Boolean(submittedData?.birthTime), summary?.language === language ? summary : undefined)
    : null;

  // Saved people: the form opens on ?profile=<id>, else on "me", once they load.
  const requestedProfile = useSearchParams().get("profile");
  const { profiles, reload: reloadProfiles, refreshing } = useProfiles(user?.id);
  const savedPeople = Array.isArray(profiles) ? profiles : [];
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
  // Signed-in readers see the form once their saved people are known, so it isn't reset under them.
  // Saves still running, including stale ones from an earlier calculation.
  const [pendingSaves, setPendingSaves] = useState(0);
  // Signed-in readers see the form once their saved people are known and settled, so a background
  // save or reload can never remount it (and wipe their input) while they type.
  const formReady = user === null
    || (user !== undefined && profiles !== "loading" && !refreshing && pendingSaves === 0);
  const [profileSave, setProfileSave] = useState<"saved" | "failed" | "duplicate">();
  // Increments on every submit and reset, so late profile saves can tell they're stale.
  const submission = useRef(0);
  // The chart is fetched the first time its tab opens, then kept mounted.
  const [tab, setTab] = useState<ResultTab>("transits");
  const [chartOpened, setChartOpened] = useState(false);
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

  async function saveProfile(data: BirthData, form: FormData, active: Profile | null, token: number) {
    const client = createAuthBrowserClient();
    if (!client || !user || form.get(SAVE_FIELDS.remember) !== "on") return;
    const isSelf = active ? active.is_self : form.get(SAVE_FIELDS.isMe) === "on";
    const fields = profileFields(data, active?.name ?? (isSelf ? profilesCopy.en.me : String(form.get(SAVE_FIELDS.name) ?? "")));
    if (!fields) return setProfileSave("failed");
    setPendingSaves((n) => n + 1);
    // A save that finishes after a newer calculation or a reset must not touch that page.
    const current = () => submission.current === token;

    try {
      const { data: row, error } = active
        ? await client.from(PROFILES_TABLE).update({ ...fields, updated_at: new Date().toISOString() })
          .eq("id", active.id).eq("user_id", user.id).select("id").single()
        : await client.from(PROFILES_TABLE).insert({ ...fields, is_self: isSelf, user_id: user.id })
          .select("id").single();
      if (error) {
        // 23505: unique violation, i.e. someone with this name is already saved.
        if (error.code === "23505" && !active && !isSelf && current()) return setProfileSave("duplicate");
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

  async function handleFormSubmit(data: BirthData, form: HTMLFormElement) {
    const active = activeProfile;
    const fields = new FormData(form);
    const token = ++submission.current;
    setProfileSave(undefined);
    // Link the reading to a person only if these are their saved details; a successful save links it too.
    setResultProfile(active && sameBirthDetails(profileBirthData(active), data) ? active.id : undefined);
    setSubmittedData(data);
    setTab("transits");
    setChartOpened(false);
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
      // Only details the server accepted and really calculated (not sample data) are saved.
      if (user && submission.current === token && json.data.provider === "ephemeris") void saveProfile(data, fields, active, token);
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
    setProfileSave(undefined);
    setInvalidField(null);
    setSubmittedData(null);
    setTab("transits");
    setChartOpened(false);
  }

  return (
    <div className="flex-1">
      <Header
        brand="Phase"
        brandLabel={copy.home}
        linkComponent={Link}
        navLabel={copy.mainNav}
        items={[
          { href: "/transits", label: copy.transits, active: true },
          ...(user ? [
            { href: "/journal", label: journalCopy[language].title },
            { href: "/my-data", label: profilesCopy[language].title },
          ] : []),
        ]}
      />

      <main className="mx-auto max-w-2xl px-4 py-12">
        {(pageState === "results" || pageState === "error") && (
          <div className="mb-6 flex justify-end">
            <Button variant="ghost" size="sm" shape="pill" onClick={handleReset}>
              ← {copy.newCalculation}
            </Button>
          </div>
        )}
        {/* FORM */}
        {(pageState === "form" || pageState === "loading") && (
          <div hidden={pageState === "loading"}>
            <div className="mb-8 text-center">
              <h1 className="mb-2 font-serif font-light text-3xl text-arcana-parchment">
                {copy.title}
              </h1>
              <p className="font-sans text-arcana-mist">
                {copy.intro}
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
              {formReady && <BirthForm
                // Includes the save time, so updated details refill the form.
                key={`${profileId}:${activeProfile?.updated_at ?? ""}`}
                initial={activeProfile ? profileBirthData(activeProfile) : undefined}
                onSubmit={handleFormSubmit}
                isLoading={pageState === "loading"}
                invalidField={invalidField}
                onEdit={(field) => setInvalidField((current) => current === field ? null : current)}
                onInvalid={setInvalidField}
              >
                {profiles === "error" && (
                  <p role="alert" className="text-sm text-red-300">{profilesCopy[language].loadFailed}</p>
                )}
                {user && Array.isArray(profiles) && (
                  <SaveDetailsFields
                    active={activeProfile}
                    canBeMe={!savedPeople.some((p) => p.is_self)}
                    // Default to "me" only for a first save; with others saved, ask explicitly.
                    defaultIsMe={savedPeople.length === 0}
                  />
                )}
              </BirthForm>}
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
              {profileSave && (
                <p
                  role={profileSave === "saved" ? "status" : "alert"}
                  className={`mb-4 text-center text-sm ${profileSave === "saved" ? "text-arcana-mist" : "text-red-300"}`}
                >
                  {profilesCopy[language][profileSave === "saved" ? "saved" : profileSave === "duplicate" ? "duplicateName" : "saveFailed"]}
                </p>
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
