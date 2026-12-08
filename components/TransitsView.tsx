"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, Card, Dialog, TextField } from "@josefinaestevez/ui";
import { usePathname, useRouter } from "next/navigation";
import BirthForm from "@/components/BirthForm";
import TransitReading from "@/components/TransitReading";
import { Summary } from "@/components/SummaryCard";
import SummaryOnRequest from "@/components/SummaryOnRequest";
import Link from "next/link";
import LoadingSpinner from "@/components/LoadingSpinner";
import NatalChartView from "@/components/NatalChartView";
import SaveReading, { type SaveReadingHandle } from "@/components/SaveReading";
import ExplanationsProvider from "@/components/ExplanationsProvider";
import { withExplanation, type Explanations } from "@/lib/explanations";
import type { Language } from "@/lib/language";
import { setLeaveGuard } from "@/lib/leave-guard";
import type { BirthDateRangeError } from "@/lib/birth-date";
import {
  forgetReadingEntry,
  markReadingEntry,
  readRememberedReading,
  rememberReading,
  type DaySummaries,
} from "@/lib/reading-history";
import { READING_REQUEST_TIMEOUT_MS } from "@/lib/reading-request";
import { DEFAULT_SETTINGS } from "@/lib/natal/view";
import SiteHeader from "@/components/SiteHeader";
import BirthTimeNotice from "@/components/BirthTimeNotice";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { KeepDetailsFields, NEW_PROFILE, PersonSwitcher, profileLabel } from "@/components/ProfileFields";
import { PROFILES_TABLE, profileBirthData, profileFields, sameBirthDetails, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import {
  choosesMine,
  linkedPersonId,
  matchingPerson,
  offersMine,
  ownDetails,
  resetKeepChoice,
  typedName,
  type KeepChoice,
} from "@/lib/readings/people";
import {
  addedTimePlan,
  addedTimeToKeep,
  addingTimeAsks,
  savedReadingFits,
  withBirthTime,
} from "@/lib/readings/birth-time";
import { detailsToKeep, type DetailsChoice, type DetailsSaveStatus } from "@/lib/readings/save";
import {
  leaveAsksName,
  leaveDetailsDefaults,
  leaveError,
  leaveQuestion,
  leaveSaveAction,
  leaveSaveChoice,
  unsavedOnPage,
  type ReadingsView,
} from "@/lib/readings/unsaved";
import { detailsForSelf, ownResults } from "@/lib/readings/wording";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import {
  createReadingSaveAttempt,
  readingDateSchema,
  readingSnapshot,
  readingSnapshotSchema,
  ROW_LIMIT_ERROR,
  type ReadingSnapshot,
} from "@/lib/journal";
import { journalCopy } from "@/lib/journal-copy";
import { useLanguage } from "./LanguageProvider";
import { ForSelfContext, personLanguage } from "@/components/ForSelf";
import type { BirthData, TransitInputField, TransitResponse, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";

/** How long the page waits for sign-in and saved people before showing the form without them. */
const PROFILES_WAIT_MS = 5000;
/** How long to look for today's saved reading before calculating instead. */
const SAVED_LOOKUP_MS = 2500;
const subscribeNever = () => () => {};

/**
 * `summaryEnabled` is decided on the server, so no summary is requested when Gemini is off.
 * The view comes from the path: /transits or /chart. Both pages share this component through
 * their layout, so moving between them keeps the results on screen.
 */
export default function TransitsView({ summaryEnabled }: { summaryEnabled: boolean }) {
  const user = useAuthUser();
  const id = user === undefined ? undefined : (user?.id ?? null);
  const [session, setSession] = useState<{ id: string | null | undefined; generation: number }>({ id, generation: 0 });
  if (id !== undefined && id !== session.id) {
    // A guest who signs in with a password keeps their results (to save them); Google and email
    // links leave the page, so those start over. Signing out, here or in another tab, or switching
    // account clears everything entered, so the next person sees none of it.
    const wasSignedIn = typeof session.id === "string";
    setSession({ id, generation: wasSignedIn ? session.generation + 1 : session.generation });
  }
  return <Readings key={session.generation} summaryEnabled={summaryEnabled} />;
}

function Readings({ summaryEnabled }: { summaryEnabled: boolean }) {
  const view: ReadingsView = usePathname() === "/chart" ? "chart" : "transits";
  const router = useRouter();
  const base = useLanguage();
  const { copy, t, locale, language } = base;
  const user = useAuthUser();
  const owner = user?.id;
  const tc = t.chart;
  const [pageState, setPageState] = useState<PageState>("form");
  const [result, setResult] = useState<TransitResult | null>(null);
  const [invalidField, setInvalidField] = useState<TransitInputField | null>(null);
  const [birthDateError, setBirthDateError] = useState<BirthDateRangeError>();
  const [checkingBirthDetails, setCheckingBirthDetails] = useState(false);
  const [birthDetailsCheckFailed, setBirthDetailsCheckFailed] = useState(false);
  const [submittedData, setSubmittedData] = useState<BirthData | null>(null);
  // Day summaries the reader asked for, per language, so switching back shows one again.
  const [summaries, setSummaries] = useState<DaySummaries>({});
  // "Explain this" paragraphs loaded for today's sections, per section and language (#23): saved
  // with the reading, and kept across a language switch so switching back asks for nothing.
  const [explanations, setExplanations] = useState<Explanations>({});
  const keepExplanation = useCallback(
    (key: string, explanationLanguage: Language, text: string) =>
      setExplanations((all) => withExplanation(all, key, explanationLanguage, text)),
    []
  );
  const [readingSaveAttempt, setReadingSaveAttempt] = useState(createReadingSaveAttempt);
  const [chartSettings, setChartSettings] = useState(DEFAULT_SETTINGS);
  // The saved person selected at submit, and the one whose exact details produced this result, if any.
  const [submittedProfile, setSubmittedProfile] = useState<Profile | null>(null);
  // Whether the submitted details were the reader's own, for wording ("your" or neutral).
  const [submittedForSelf, setSubmittedForSelf] = useState(true);
  const [resultProfile, setResultProfile] = useState<string>();
  // Transits failed on the chart page: the chart still shows, the transits view offers a retry.
  // "invalid": the details were rejected (retrying can't help); "error": anything else.
  const [transitsFailed, setTransitsFailed] = useState<false | "invalid" | "error">(false);
  // A reading this person already saved today: shown as it was saved, not recalculated.
  const [savedToday, setSavedToday] = useState<{ id: string; reading: ReadingSnapshot }>();
  const savedSummary = savedToday?.reading.summary;
  // Only the summary on screen (in the current language) is saved; a saved reading keeps its
  // summary when a language switch hides it (see SaveReading). Memoized: SaveReading compares it.
  const shownData = summaries[language];
  const shownSummary = useMemo(() => (shownData ? { data: shownData, language } : undefined), [shownData, language]);
  const snapshot = useMemo(
    () =>
      user && result && submittedData && !savedToday
        ? readingSnapshot(result, submittedData, shownSummary, explanations)
        : null,
    [user, result, submittedData, savedToday, shownSummary, explanations]
  );

  // Signed-in readers with saved details skip the form: the page opens on their own results. It
  // waits for sign-in and saved people to decide, at most PROFILES_WAIT_MS; after that the form
  // shows and nothing replaces it automatically.
  const { profiles, reload: reloadProfiles } = useProfiles(user?.id);
  const savedPeople = Array.isArray(profiles) ? profiles : [];
  const known = user === null || (user !== undefined && profiles !== "loading");
  const [waitedTooLong, setWaitedTooLong] = useState(false);
  useEffect(() => {
    if (known) return;
    const timer = setTimeout(() => setWaitedTooLong(true), PROFILES_WAIT_MS);
    return () => clearTimeout(timer);
  }, [known]);
  // Decided once, on arrival: restore a history entry, open someone's results, or show the form.
  const [arrival, setArrival] = useState<"pending" | "form" | Profile>("pending");
  const draft = useSyncExternalStore(
    subscribeNever,
    () => (arrival === "pending" && owner ? readRememberedReading(owner) : undefined),
    () => undefined
  );

  // The form only changes person when the reader picks one, so it never resets under them.
  // Scoped to the account, so another sign-in in this tab starts fresh.
  const [chosen, setChosen] = useState<{ owner: string; id: string }>();
  const chosenProfile = chosen && chosen.owner === user?.id ? chosen.id : undefined;
  const setChosenProfile = (id: string) => user && setChosen({ owner: user.id, id });
  const activeProfile = savedPeople.find((p) => p.id === chosenProfile) ?? null;
  // Details last entered by hand, so "Change details" lets the reader edit them rather than start over.
  const [formInitial, setFormInitial] = useState<BirthData>();
  // Optional name for someone not saved yet: labels their results and prefills "Save details".
  // The form's opt-in to keep these details; the name also labels the results.
  const [keepChoice, setKeepChoice] = useState<KeepChoice>({ keep: false, name: "" });
  const canBeMe = offersMine(savedPeople);
  // Keeps the reader's "Mine" / "Someone else's" choice: only the name and the opt-in start over.
  const resetKeep = () => setKeepChoice(resetKeepChoice);
  // "Mine" by default until the reader's own details are saved; then new details are someone else's.
  const keepIsMe = choosesMine(canBeMe, keepChoice);
  const [submittedName, setSubmittedName] = useState<string>();
  // Whose saved details produced these results. Also matched once saved people load, for a guest
  // who signs in after calculating.
  const linkedProfile = linkedPersonId(savedPeople, { resultProfile, submittedData, submittedName });
  const profileId = activeProfile?.id ?? NEW_PROFILE;
  const [profileSave, setProfileSave] = useState<DetailsSaveStatus>();
  if (arrival === "pending" && (known || waitedTooLong)) {
    if (draft) {
      setArrival("form");
      setPageState("results");
      setSubmittedData(draft.birthData);
      setSubmittedName(draft.name);
      setSubmittedForSelf(draft.forSelf);
      setSubmittedProfile(draft.submittedProfile);
      setResultProfile(draft.resultProfile);
      setFormInitial(draft.birthData);
      setChartSettings(draft.chartSettings);
      if (draft.submittedProfile) setChosen({ owner: draft.owner, id: draft.submittedProfile.id });
      if (draft.transits) {
        setResult(draft.transits.result);
        setSummaries(draft.transits.summaries);
        setExplanations(draft.transits.explanations);
        setReadingSaveAttempt(draft.transits.saveAttempt);
      }
    } else {
      const opening = known && user ? ownDetails(savedPeople) : undefined;
      setArrival(opening ?? "form");
    }
  }
  // Ask before anything replaces or leaves what this page shows and isn't saved (see unsavedOnPage).
  const [readingSaved, setReadingSaved] = useState(false);
  const [journalFull, setJournalFull] = useState(false);
  const unsavedKind = unsavedOnPage(view, {
    hasReading: Boolean(snapshot),
    readingSaved,
    signedIn: Boolean(user),
    hasSubmittedData: Boolean(submittedData),
    peopleLoaded: Array.isArray(profiles),
    linkedPersonId: linkedProfile,
    detailsSave: profileSave,
  });
  const unsaved = unsavedKind !== null;
  // Today's transits unsaved, whichever page is shown: Add birth time asks about them (#19).
  const timeQuestion = addingTimeAsks({ hasReading: Boolean(snapshot), readingSaved });
  const storedEntry = useRef<string>(undefined);
  const discardedEntry = useRef<string>(undefined);
  useEffect(() => {
    if (!unsaved || !owner || !submittedData) {
      if (storedEntry.current) forgetReadingEntry(storedEntry.current);
      storedEntry.current = undefined;
      return;
    }
    // Keep a copy while the view is mounted: the router can unmount it before a popstate
    // listener sees Back/Forward. A fresh link navigation gets a different history entry.
    const key = markReadingEntry();
    if (key === discardedEntry.current) return;
    storedEntry.current = key;
    rememberReading(key, {
      owner,
      birthData: submittedData,
      name: submittedName,
      forSelf: submittedForSelf,
      submittedProfile,
      resultProfile,
      chartSettings,
      transits:
        unsavedKind === "transits" && result
          ? { result, summaries, explanations, saveAttempt: readingSaveAttempt }
          : undefined,
    });
  }, [
    chartSettings,
    explanations,
    owner,
    readingSaveAttempt,
    result,
    resultProfile,
    submittedData,
    submittedForSelf,
    submittedName,
    submittedProfile,
    summaries,
    unsaved,
    unsavedKind,
  ]);
  const saveReading = useRef<SaveReadingHandle>(null);
  // The question is fixed when the dialog opens, so its wording and Save can't change under the reader.
  const [leavePrompt, setLeavePrompt] = useState<{ resolve: (ok: boolean) => void; kind: ReadingsView }>();
  const askToLeave = (kind = leaveQuestion(unsavedKind)) =>
    new Promise<boolean>((resolve) => setLeavePrompt({ resolve, kind }));
  // Set once the reader agrees to leave, so the browser doesn't ask a second time.
  const leaving = useRef(false);
  useEffect(() => {
    if (!unsaved) return;
    leaving.current = false;
    // Sign out (account menu) asks through this guard.
    const removeGuard = setLeaveGuard({
      ask: () => askToLeave().then((ok) => (leaving.current = ok)),
      abort: () => (leaving.current = false),
    });
    // Any link off this page, to the other readings page included.
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      // Stops the link navigating; its own click handlers (e.g. closing the menu) still run.
      event.preventDefault();
      void askToLeave().then((ok) => ok && router.push(url.pathname + url.search + url.hash));
    };
    // Reload, closing the tab or typing another address: the browser's own prompt.
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!leaving.current) event.preventDefault();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      removeGuard();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
    // askToLeave is recreated every render; it only reads unsavedKind, which is listed. Re-running on
    // each render would also reset `leaving` and bring back the browser's second prompt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unsaved, unsavedKind, router]);
  // Saved meanwhile (e.g. a details save finishing in the background): nothing left to ask. A
  // question about today's transits stands while they're unsaved, even on Birth chart.
  if (leavePrompt && !(leavePrompt.kind === "transits" ? unsaved || timeQuestion : unsaved)) {
    setLeavePrompt(undefined);
    leavePrompt.resolve(true);
  }
  /** Runs `action` once the reader has saved or chosen to drop an unsaved reading. */
  const afterConfirm = (action: () => void) => {
    if (!unsaved) return action();
    void askToLeave().then((ok) => ok && action());
  };
  // Increments on every submit and reset, so late profile saves can tell they're stale.
  const submission = useRef(0);
  useEffect(
    () => () => {
      submission.current += 1;
    },
    []
  );
  // The submission whose transits were already requested.
  const transitsRequested = useRef(-1);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const errorHeading = useRef<HTMLHeadingElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  // Where focus goes once the next screen shows, when the control the reader used disappears
  // (the submit button, Change details, Try again). Never taken from a control that still has it.
  const pendingFocus = useRef<"results" | "transits" | "form" | null>(null);
  const transitsSection = useRef<HTMLDivElement>(null);
  // Each view's content (and its Gemini summary) loads the first time it's shown, then stays mounted.
  const [opened, setOpened] = useState<Record<ReadingsView, boolean>>({
    transits: view === "transits",
    chart: view === "chart",
  });
  if (!opened[view]) setOpened({ ...opened, [view]: true });

  /** Saves or updates the details shown in the results, at the reader's request. True once saved. */
  async function saveProfile(
    choice: { isSelf: boolean; name: string },
    data = submittedData,
    active = submittedProfile
  ): Promise<boolean> {
    const client = createAuthBrowserClient();
    if (!client || !user || !data || profileSave === "saving") return false;
    const fields = profileFields(data, choice.name);
    if (!fields) {
      setProfileSave("failed");
      return false;
    }
    // A save that finishes after "New calculation" or another submit must not touch that page.
    const token = submission.current;
    const current = () => submission.current === token;
    setProfileSave("saving");

    try {
      const { data: row, error } = active
        ? await client
            .from(PROFILES_TABLE)
            .update({ ...fields, updated_at: new Date().toISOString() })
            .eq("id", active.id)
            .eq("user_id", user.id)
            .select("id")
            .single()
        : await client
            .from(PROFILES_TABLE)
            .insert({ ...fields, is_self: choice.isSelf, user_id: user.id })
            .select("id")
            .single();
      if (error) {
        // 23505: unique violation, i.e. someone with this name (or a second "me") is already saved.
        if (error.code === "23505" && !active && current()) {
          setProfileSave(choice.isSelf ? "selfExists" : "duplicate");
          return false;
        }
        if (error.code === ROW_LIMIT_ERROR && current()) {
          setProfileSave("full");
          return false;
        }
        throw error;
      }
      reloadProfiles();
      if (!current()) return true;
      setProfileSave("saved");
      setResultProfile(row.id);
      // Change details then edits (and can update) the person just saved, not a blank new one.
      if (!active) setChosenProfile(row.id);
      return true;
    } catch {
      if (current()) setProfileSave("failed");
      return false;
    }
  }

  /** The person's reading saved earlier today, if any. Failures just mean "recalculate". */
  async function findSavedToday(profileId: string, birthData: BirthData) {
    const client = createAuthBrowserClient();
    if (!client || !user) return null;
    // Never hold up the calculation: after SAVED_LOOKUP_MS, just calculate.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SAVED_LOOKUP_MS);
    try {
      const { data } = await client
        .from("phase_saved_readings")
        .select("id, calculated_for, reading")
        .eq("user_id", user.id)
        .eq("profile_id", profileId)
        .order("calculated_for", { ascending: false })
        .limit(1)
        .abortSignal(controller.signal)
        .maybeSingle();
      const date = readingDateSchema.safeParse(data?.calculated_for);
      const reading = readingSnapshotSchema.safeParse(data?.reading);
      if (!data || !date.success || !reading.success) return null;
      // Calculated for other details (e.g. before a birth time was added): calculate anew.
      if (!savedReadingFits(reading.data, birthData)) return null;
      // "Today" in the reader's own timezone, like the results title.
      if (new Date(date.data).toDateString() !== new Date().toDateString()) return null;
      return { id: String(data.id), calculatedFor: date.data, reading: reading.data };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * `fromForm`: submitted from the form (keep choices apply). `refocus`: the control used goes away
   * with this submit (the form's button, the results' person switcher), so focus follows.
   * `same`: a recalculation of the results on screen (Add birth time), which keeps their name and
   * wording and saves only `same.keep`, instead of the form's choices.
   */
  async function handleFormSubmit(
    data: BirthData,
    active: Profile | null = activeProfile,
    fromForm = false,
    refocus = fromForm,
    same?: { keep: DetailsChoice | null }
  ) {
    discardedEntry.current = undefined;
    // A new submission replaces any focus move still waiting from an earlier one.
    pendingFocus.current = null;
    const token = ++submission.current;
    // Back on the form (Change details, or the API rejecting a field), it shows these details.
    if (active) setChosenProfile(active.id);
    setFormInitial(active && sameBirthDetails(data, profileBirthData(active)) ? undefined : data);
    setCheckingBirthDetails(true);
    setBirthDetailsCheckFailed(false);
    setInvalidField(null);
    setBirthDateError(undefined);

    // Saved people can skip the form, and a profile save can start before a
    // calculation. Apply the same range check to both before opening results.
    try {
      const response = await fetch("/api/birth-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, language }),
        signal: AbortSignal.timeout(READING_REQUEST_TIMEOUT_MS),
      });
      const checked: { field?: TransitInputField; birthDateError?: BirthDateRangeError } = await response.json();
      if (submission.current !== token) return;
      if (response.status === 400 && checked.field) {
        handleReset();
        // The form stays: BirthForm focuses a rejected date; otherwise focus goes to its heading.
        if (refocus) pendingFocus.current = "form";
        setInvalidField(checked.field);
        setBirthDateError(checked.birthDateError);
        return;
      }
      if (!response.ok) throw new Error("Birth details check failed");
    } catch {
      if (submission.current !== token) return;
      handleReset();
      if (refocus) pendingFocus.current = "form";
      setBirthDetailsCheckFailed(true);
      return;
    }
    setCheckingBirthDetails(false);

    // The readings layout can stay mounted if the reader changes tabs while
    // validation is in flight. Start only the calculation they're looking at.
    const path = window.location.pathname;
    if (path !== "/chart" && path !== "/transits") return;
    const submittedView = path === "/chart" ? "chart" : "transits";

    const name = same ? submittedName : typedName(active, keepChoice.name);
    // Saved alongside the calculation: the reader's own new details always ("Mine"); someone
    // else's, or changes to a saved person, only when ticked in the form.
    const keep = same
      ? same.keep
      : detailsToKeep({
          fromForm,
          signedIn: Boolean(user),
          picked: active,
          choice: keepChoice,
          isMe: keepIsMe,
          name,
          meName: profilesCopy[language].me,
        });
    if (fromForm) setKeepChoice((choice) => ({ ...choice, keep: false }));
    setSubmittedName(name);
    setProfileSave(undefined);
    setSubmittedProfile(active);
    if (!same) setSubmittedForSelf(detailsForSelf(Boolean(user), active, keepIsMe));
    // Link the reading to a person only if these are someone's saved details (the selected person
    // first); a successful save links it too.
    const matching = matchingPerson(savedPeople, data, active, name);
    setResultProfile(matching?.id);
    setSavedToday(undefined);
    // Committed: the form gives way to the results, so focus follows once they show.
    if (refocus) pendingFocus.current = "results";
    setSubmittedData(data);
    setOpened({ transits: submittedView === "transits", chart: submittedView === "chart" });
    if (submittedView === "transits") setChartSettings(DEFAULT_SETTINGS);
    setTransitsFailed(false);
    setResult(null);
    setSummaries({});
    setExplanations({});
    setReadingSaveAttempt(createReadingSaveAttempt());
    setInvalidField(null);
    if (keep) void saveProfile(keep, data, active);
    // Each page calculates only what it shows: the chart loads on its own, and transits wait until
    // the Transits page is opened.
    if (submittedView === "chart") return setPageState("results");
    setPageState("loading");
    transitsRequested.current = token;
    await loadTransits(data, matching?.id, token);
  }

  /** Today's saved reading for this person if there is one, otherwise newly calculated transits. */
  async function loadTransits(data: BirthData, profileId: string | undefined, token: number) {
    // Today's saved reading for this person, if calculated for these details, is shown as saved:
    // same transits, same summary.
    const saved = profileId ? await findSavedToday(profileId, data) : null;
    if (submission.current !== token) return;
    if (saved) {
      setSavedToday({ id: saved.id, reading: saved.reading });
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

    await fetchTransits(data, token);
  }

  /** Calculates transits for `data`; ignored if another submit or reset happened meanwhile. */
  async function fetchTransits(data: BirthData, token: number) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), READING_REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch("/api/transits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => null)) as TransitResponse | null;
      if (submission.current !== token) return;
      if (res.status === 400 && json?.field) {
        setInvalidField(json.field);
        // Chart already shown: keep it, and let the transits view offer to change the details.
        setTransitsFailed("invalid");
        setPageState((state) => (state === "results" ? "results" : "form"));
        return;
      }
      if (!res.ok || !json?.data) {
        throw new Error("Transit calculation failed");
      }
      setResult(json.data);
      setPageState("results");
    } catch {
      if (submission.current !== token) return;
      // Already showing the chart: keep it, and let the transits view show the failure.
      setTransitsFailed("error");
      setPageState((state) => (state === "results" ? "results" : "error"));
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Recalculates only the transits, keeping the chart and anything already shown. `from` is where
   * Try again was pressed: the full-page error (focus then follows to the results or the error) or
   * the transits section of results already shown (focus stays in that section).
   */
  function retryTransits(from: "page" | "section") {
    // Nothing to retry with: back to the form, with focus on it.
    if (!submittedData) return changeDetails();
    pendingFocus.current = from === "page" ? "results" : "transits";
    setTransitsFailed(false);
    setPageState((state) => (state === "error" ? "loading" : state));
    void fetchTransits(submittedData, submission.current);
  }

  /** Back to the form with the submitted details, from a control that disappears with the results. */
  function changeDetails() {
    handleReset();
    pendingFocus.current = "form";
  }

  /** Back to an empty form state. Drops any focus move still waiting; callers that want one set it after. */
  function handleReset() {
    submission.current += 1;
    pendingFocus.current = null;
    setPageState("form");
    setResult(null);
    setSummaries({});
    setExplanations({});
    setResultProfile(undefined);
    setSubmittedProfile(null);
    setSavedToday(undefined);
    setProfileSave(undefined);
    setInvalidField(null);
    setBirthDateError(undefined);
    setCheckingBirthDetails(false);
    setBirthDetailsCheckFailed(false);
    setSubmittedData(null);
    setChartSettings(DEFAULT_SETTINGS);
    setTransitsFailed(false);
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

  // Transits for details submitted on the chart page: calculated the first time Transits is opened.
  const startTransits = useEffectEvent(() => {
    if (!submittedData || transitsRequested.current === submission.current) return;
    transitsRequested.current = submission.current;
    void loadTransits(submittedData, resultProfile, submission.current);
  });
  const needsTransits =
    view === "transits" && pageState === "results" && Boolean(submittedData) && !result && !transitsFailed;
  useEffect(() => {
    if (needsTransits) startTransits();
  }, [needsTransits]);

  // Moves focus to the heading of what replaced the control the reader used: the results (or the
  // error) after a submit or retry, the form after Change details. Waits while the details are checked
  // or transits load; leaves focus alone if something still has it (e.g. an invalid field).
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    const heading =
      target === "transits"
        ? showResults
          ? transitsSection.current
          : null
        : showResults
          ? resultsHeading.current
          : pageState === "error"
            ? errorHeading.current
            : pageState === "form" && !checkingBirthDetails
              ? formHeading.current
              : null;
    if (!heading) return;
    pendingFocus.current = null;
    // Lost: on the body, or on a control that was removed or hidden in this same commit (the
    // submit button inside the form that just gave way to the results).
    const active = document.activeElement;
    const lost = !active || active === document.body || !active.isConnected || active.getClientRects().length === 0;
    if (lost) heading.focus();
  });

  // The chart doesn't depend on transits: the chart page shows it while they load or after they fail.
  const showResults =
    Boolean(submittedData) &&
    (pageState === "results" || (view === "chart" && (pageState === "loading" || pageState === "error")));

  // "Your"/"my" for the reader's own details, neutral for someone else's: the form follows whose
  // details are being entered, the results whose they turned out to be.
  const formForSelf = detailsForSelf(Boolean(user), activeProfile, keepIsMe);
  const linkedPerson = savedPeople.find((p) => p.id === linkedProfile);
  const resultsForSelf = ownResults(Boolean(user), linkedPerson, submittedForSelf);
  const formText = personLanguage(base, formForSelf);
  const resultsText = personLanguage(base, resultsForSelf);
  // Paragraphs are asked for only on live results: today's saved reading shows the ones it was saved
  // with, as it does its summary.
  const explainLive = summaryEnabled && result?.provider === "ephemeris" && !savedToday;
  const explainBody = useMemo(() => (explainLive ? submittedData : null), [explainLive, submittedData]);

  // Results calculated without a birth time explain what that changes and offer to add one (#19).
  const birthTimeMissing = Boolean(submittedData) && !submittedData?.birthTime;
  // The person the time is added for is the one the notice offers to update.
  const timePlan = addedTimePlan(Boolean(user), submittedProfile, linkedPerson);

  /**
   * Add birth time: recalculates the results on screen with the time, as a new reading (a reading
   * saved without it stays as it was). The person they belong to stays picked, so the form and the
   * leave dialog offer to update them; the time is saved to them now only if the reader ticked it.
   * Today's unsaved transits are asked about first, even from Birth chart.
   */
  function addBirthTime(time: string, saveToPerson: boolean) {
    const data = submittedData && withBirthTime(submittedData, time);
    if (!data) return;
    const recalculate = () =>
      void handleFormSubmit(data, timePlan.person, false, true, {
        keep: addedTimeToKeep(timePlan.saveTarget, saveToPerson),
      });
    if (timeQuestion) void askToLeave(timeQuestion).then((ok) => ok && recalculate());
    else recalculate();
  }

  /** From the results' person dropdown: someone saved shows their results, "Someone else" the form. */
  function switchPerson(id: string) {
    const person = savedPeople.find((p) => p.id === id);
    // The switcher goes away with the results it belongs to, so focus follows to what replaces them.
    if (person) return void handleFormSubmit(profileBirthData(person), person, false, true);
    handleReset();
    pendingFocus.current = "form";
    setFormInitial(undefined);
    resetKeep();
    setChosenProfile(NEW_PROFILE);
  }

  return (
    <div className="flex-1">
      <SiteHeader active={view} />

      <main>
        {/* Whose readings these are, shared by Transits and Birth chart: pick a saved person and
          press Show; Change details goes back to the form with these details. Inside main, so it is
          in a landmark. */}
        {showResults && submittedData && (
          <div className="border-b border-arcana-accent/10 bg-arcana-ink/60">
            <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 font-sans text-sm text-arcana-muted">
              {savedPeople.length > 0 ? (
                <PersonSwitcher
                  people={savedPeople}
                  value={linkedProfile}
                  unsavedLabel={submittedName}
                  onChange={(id) => afterConfirm(() => switchPerson(id))}
                />
              ) : (
                submittedName && <p className="max-w-1/2 wrap-anywhere text-arcana-parchment">{submittedName}</p>
              )}
              <p className="order-last min-w-0 basis-full wrap-anywhere sm:order-none sm:flex-[1_1_14rem]">
                <time dateTime={submittedData.birthDate} className="whitespace-nowrap">
                  {formatDate(parseIsoDate(submittedData.birthDate), locale)}
                </time>
                {submittedData.birthTime && <> · {formatTime(submittedData.birthTime, locale)}</>} ·{" "}
                {submittedData.birthPlace}
              </p>
              <button
                type="button"
                onClick={() => afterConfirm(changeDetails)}
                className="ml-auto inline-flex min-h-11 cursor-pointer items-center rounded-sm text-arcana-accent underline-offset-4 hover:underline focus-ring"
              >
                {profilesCopy[language].changeDetails}
              </button>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-2xl px-4 py-12">
          {/* FORM */}
          {(pageState === "form" || pageState === "loading") && (
            <div hidden={pageState === "loading"}>
              <div className="mb-8 text-center">
                <h1
                  ref={formHeading}
                  tabIndex={-1}
                  className="mb-2 font-serif font-light text-3xl text-arcana-parchment focus:outline-none"
                >
                  {view === "chart" ? formText.t.chart.title : formText.copy.title}
                </h1>
                <p className="font-sans text-arcana-mist">
                  {view === "chart" ? formText.copy.chartIntro : formText.copy.intro}
                </p>
              </div>
              <Card className="p-6 sm:p-8">
                {arrival !== "form" && (
                  <p role="status" className="text-center text-sm text-arcana-mist">
                    {profilesCopy[language].loading}
                  </p>
                )}
                {arrival === "form" && (
                  <BirthForm
                    // Changes only when the reader picks someone, so typed input is never replaced.
                    key={profileId}
                    initial={formInitial ?? (activeProfile ? profileBirthData(activeProfile) : undefined)}
                    submitLabel={view === "chart" ? formText.copy.showChart : formText.copy.showTransits}
                    onSubmit={(data) => void handleFormSubmit(data, activeProfile, true)}
                    isLoading={checkingBirthDetails || pageState === "loading"}
                    invalidField={invalidField}
                    birthDateError={birthDateError}
                    checkFailed={birthDetailsCheckFailed}
                    onEdit={(field) => {
                      setBirthDetailsCheckFailed(false);
                      const changedDate =
                        field === "birthDate" || (field === "birthPlace" && birthDateError === "future");
                      if (changedDate) setBirthDateError(undefined);
                      if (invalidField === field || (changedDate && invalidField === "birthDate"))
                        setInvalidField(null);
                    }}
                    onInvalid={(field, dateError) => {
                      setBirthDetailsCheckFailed(false);
                      setInvalidField(field);
                      setBirthDateError(dateError);
                    }}
                  >
                    {/* Who the details are for, and whether to keep them: last, as the least essential. */}
                    {user && (
                      <KeepDetailsFields
                        self={ownDetails(savedPeople)}
                        others={savedPeople.filter((p) => !p.is_self)}
                        selected={activeProfile}
                        onSelect={(id) => {
                          setInvalidField(null);
                          setBirthDateError(undefined);
                          setBirthDetailsCheckFailed(false);
                          setFormInitial(undefined);
                          resetKeep();
                          setChosenProfile(id);
                        }}
                        defaultIsMe={canBeMe}
                        value={keepChoice}
                        onChange={setKeepChoice}
                      />
                    )}
                  </BirthForm>
                )}
                {profiles === "error" && (
                  <p role="alert" className="mt-4 text-sm text-arcana-danger">
                    {profilesCopy[language].loadFailed}
                  </p>
                )}
              </Card>
            </div>
          )}

          {/* LOADING */}
          {pageState === "loading" && !showResults && (
            <div className="text-center">
              <LoadingSpinner label={resultsText.copy.calculating} />
              <p className="font-sans text-sm text-arcana-muted">{resultsText.copy.computing}</p>
            </div>
          )}

          {/* ERROR */}
          {pageState === "error" && !showResults && (
            <div className="text-center">
              <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-arcana-danger/40 bg-arcana-danger/10">
                <span className="text-arcana-danger">!</span>
              </div>
              {/* The page's only heading in this state, so it's the h1. */}
              <h1
                ref={errorHeading}
                tabIndex={-1}
                className="mb-2 font-serif font-light text-xl text-arcana-parchment focus:outline-none"
              >
                {copy.errorTitle}
              </h1>
              <p className="mb-6 font-sans text-sm text-arcana-mist">{resultsText.copy.transitError}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="ghost" shape="pill" onClick={() => retryTransits("page")}>
                  {tc.retry}
                </Button>
                <Button variant="ghost" shape="pill" onClick={changeDetails}>
                  {profilesCopy[language].changeDetails}
                </Button>
              </div>
            </div>
          )}

          {/* RESULTS */}
          {showResults && submittedData && (
            <ForSelfContext.Provider value={resultsForSelf}>
              <div>
                {/* Results header */}
                <div className="mb-8 text-center">
                  <h1
                    ref={resultsHeading}
                    tabIndex={-1}
                    className="mb-1 font-serif font-light text-2xl text-arcana-parchment focus:outline-none"
                  >
                    {view === "chart"
                      ? resultsText.t.chart.title
                      : result
                        ? resultsText.copy.datedTitle(formatDate(new Date(result.calculatedFor), locale))
                        : resultsText.copy.title}
                  </h1>
                  {result?.provider === "mock" && view === "transits" && (
                    <p
                      role="status"
                      className="mt-3 inline-block rounded-lg border border-arcana-accent/30 bg-arcana-accent/5 px-3 py-1.5 font-sans text-xs text-arcana-accent"
                    >
                      {resultsText.copy.mock}
                    </p>
                  )}
                </div>

                {/* The outcome of "Keep these birth details" ticked in the form. */}
                {profileSave && profileSave !== "saving" && (
                  <p
                    role={profileSave === "saved" ? "status" : "alert"}
                    className={`mb-6 text-center text-sm ${profileSave === "saved" ? "text-arcana-mist" : "text-arcana-danger"}`}
                  >
                    {
                      {
                        saved: profilesCopy[language].saved,
                        failed: profilesCopy[language].saveFailed,
                        duplicate: profilesCopy[language].duplicateName,
                        selfExists: profilesCopy[language].selfExists,
                        full: profilesCopy[language].peopleFull,
                      }[profileSave]
                    }
                  </p>
                )}

                {birthTimeMissing && (
                  <BirthTimeNotice
                    // Other details (e.g. another person picked) start with the time field closed.
                    key={JSON.stringify(submittedData)}
                    busy={checkingBirthDetails}
                    view={view}
                    marked={view === "chart" || result?.provider !== "mock"}
                    signedIn={Boolean(user)}
                    saveTarget={timePlan.saveTarget}
                    onAdd={addBirthTime}
                  />
                )}

                <div
                  ref={transitsSection}
                  tabIndex={-1}
                  role="region"
                  aria-label={copy.transits}
                  hidden={view !== "transits"}
                  className="focus:outline-none"
                >
                  {!result &&
                    (transitsFailed || pageState === "error" ? (
                      <div className="text-center">
                        <p className="mb-6 font-sans text-sm text-arcana-mist">{resultsText.copy.transitError}</p>
                        <div className="flex flex-wrap justify-center gap-2">
                          {/* Rejected details fail the same way every time: only changing them helps. */}
                          {transitsFailed !== "invalid" && (
                            <Button variant="ghost" shape="pill" onClick={() => retryTransits("section")}>
                              {tc.retry}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            shape="pill"
                            onClick={() =>
                              afterConfirm(() => {
                                // Back on the form, the rejected field stays marked.
                                const field = invalidField;
                                changeDetails();
                                setInvalidField(field);
                              })
                            }
                          >
                            {profilesCopy[language].changeDetails}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <LoadingSpinner label={resultsText.copy.calculating} />
                    ))}
                  {result && (
                    <>
                      {/* Today's saved reading shows only the summary it was saved with: a new one would be
                  written for transits recalculated now. Otherwise the reader can ask Gemini for one. */}
                      {savedToday
                        ? savedSummary && (
                            <Summary
                              summary={savedSummary.data}
                              copy={resultsText.t.summary}
                              language={savedSummary.language}
                            />
                          )
                        : opened.transits &&
                          summaryEnabled &&
                          submittedData &&
                          result.provider === "ephemeris" &&
                          result.transits.length > 0 && (
                            <SummaryOnRequest
                              birthData={submittedData}
                              copy={resultsText.t.summary}
                              shown={shownSummary?.data}
                              onResolved={(data, summaryLanguage) =>
                                setSummaries((all) => ({ ...all, [summaryLanguage]: data }))
                              }
                              // Only this language's summary failed; one in the other language stays.
                              onUnavailable={() =>
                                setSummaries((all) => {
                                  const rest = { ...all };
                                  delete rest[language];
                                  return rest;
                                })
                              }
                            />
                          )}
                      {savedToday && (
                        <p className="mb-6 text-center text-sm text-arcana-mist">
                          {journalCopy[language].savedToday}{" "}
                          <Link
                            href={`/journal/${savedToday.id}`}
                            className="rounded-sm text-arcana-accent underline underline-offset-4 focus-ring"
                          >
                            {journalCopy[language].open}
                          </Link>
                        </p>
                      )}
                      {opened.transits && user && snapshot && (
                        <SaveReading
                          summaryEnabled={summaryEnabled}
                          ref={saveReading}
                          onSavedChange={setReadingSaved}
                          onFullChange={setJournalFull}
                          key={user.id}
                          owner={user.id}
                          calculatedFor={result.calculatedFor}
                          reading={snapshot}
                          saveAttempt={readingSaveAttempt}
                          profileId={linkedProfile}
                          // Wait for a pending person save, so the reading links to them.
                          disabled={profileSave === "saving"}
                        />
                      )}
                      <ExplanationsProvider
                        body={explainBody}
                        texts={savedToday ? (savedToday.reading.explanations ?? {}) : explanations}
                        onResolved={keepExplanation}
                      >
                        <TransitReading
                          transits={result.transits}
                          natalPositions={result.natalPositions}
                          birthTimeKnown={
                            result.provider === "ephemeris" ? Boolean(submittedData?.birthTime) : undefined
                          }
                          timeNoticeShown={birthTimeMissing}
                          onOpenChart={() =>
                            afterConfirm(() => {
                              router.push("/chart", { scroll: false });
                              window.scrollTo({ top: 0 });
                              // The button is about to be hidden: move focus to the results heading.
                              requestAnimationFrame(() => resultsHeading.current?.focus());
                            })
                          }
                        />
                      </ExplanationsProvider>
                    </>
                  )}
                </div>

                <div hidden={view !== "chart"}>
                  {opened.chart && (
                    <NatalChartView
                      birthData={submittedData}
                      summaryEnabled={summaryEnabled}
                      settings={chartSettings}
                      onSettingsChange={setChartSettings}
                    />
                  )}
                </div>
              </div>
            </ForSelfContext.Provider>
          )}
        </div>
      </main>
      {leavePrompt && (
        <LeaveDialog
          kind={leavePrompt.kind}
          journalFull={journalFull}
          // A details save in progress holds the reading save, so it can link to that person.
          saveDisabled={profileSave === "saving"}
          details={{
            submitted: submittedProfile,
            // Only details submitted as the reader's own default to "mine".
            ...leaveDetailsDefaults(savedPeople, submittedForSelf, submittedName),
            status: profileSave,
          }}
          onSave={(choice) =>
            leavePrompt.kind === "chart"
              ? saveProfile(choice ?? { isSelf: false, name: "" })
              : (saveReading.current?.save() ?? Promise.resolve(false))
          }
          onClose={(ok) => {
            if (ok && storedEntry.current) {
              discardedEntry.current = storedEntry.current;
              forgetReadingEntry(storedEntry.current);
            }
            setLeavePrompt(undefined);
            leavePrompt.resolve(ok);
          }}
        />
      )}
    </div>
  );
}

/** Asks whether to save what's on screen (today's transits, or the chart's birth details) first. */
function LeaveDialog({
  kind,
  journalFull,
  saveDisabled,
  details,
  onSave,
  onClose,
}: {
  kind: ReadingsView;
  journalFull: boolean;
  saveDisabled: boolean;
  details: {
    submitted: Profile | null;
    canBeMe: boolean;
    defaultIsMe: boolean;
    defaultName?: string;
    status?: DetailsSaveStatus;
  };
  onSave: (choice?: { isSelf: boolean; name: string }) => Promise<boolean>;
  onClose: (ok: boolean) => void;
}) {
  const { language } = useLanguage();
  const copy = journalCopy[language];
  const people = profilesCopy[language];
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Answers once: a save finishing after the reader pressed Escape or Cancel doesn't answer again.
  const answered = useRef(false);
  const close = (ok: boolean) => {
    if (answered.current) return;
    answered.current = true;
    onClose(ok);
  };
  const [isMe, setIsMe] = useState(details.canBeMe && details.defaultIsMe);
  const [name, setName] = useState(details.defaultName ?? "");
  // A selected saved person whose details changed is updated, so it needs no name.
  const asksName = leaveAsksName(kind, details.submitted);
  const errorKey = leaveError(kind, details.status, failed, journalFull);
  const error =
    errorKey &&
    {
      leaveChartFailed: copy.leaveChartFailed,
      duplicate: people.duplicateName,
      selfExists: people.selfExists,
      full: people.peopleFull,
      saveFailed: copy.saveFailed,
      journalFull: copy.journalFull,
    }[errorKey];
  const saveLabel = {
    saveReading: copy.save,
    saveDetails: people.saveDetails,
    updateMine: people.updateMine,
    updatePerson: details.submitted && people.update(profileLabel(details.submitted, language)),
  }[leaveSaveAction(kind, details.submitted)];

  async function save() {
    setSaving(true);
    setFailed(false);
    const choice = leaveSaveChoice(kind, details.submitted, { isMe, canBeMe: details.canBeMe, name });
    const ok = await onSave(choice);
    setSaving(false);
    if (ok) close(true);
    else setFailed(true);
  }

  return (
    <Dialog
      open
      // Escape cancels; there's no close button or backdrop click, so typed input isn't lost by accident.
      onOpenChange={(open) => {
        if (!open) close(false);
      }}
      showCloseButton={false}
      closeOnBackdropClick={false}
      title={kind === "chart" ? copy.leaveChartTitle : copy.leaveTitle}
      description={kind === "chart" ? copy.leaveChartBody : copy.leaveBody}
      className="max-w-sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {asksName && (
          <div className="mb-5 space-y-3">
            {details.canBeMe && (
              <label className="flex min-h-11 items-center gap-2 text-sm text-arcana-parchment">
                <input
                  type="checkbox"
                  checked={isMe}
                  onChange={(event) => setIsMe(event.target.checked)}
                  className="h-4 w-4 accent-arcana-accent"
                />
                {people.isMe}
              </label>
            )}
            <TextField
              label={people.name}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={80}
              pattern=".*\S.*"
              autoComplete="off"
            />
          </div>
        )}
        {(failed || kind === "chart") && error && (
          <p role="alert" className="mb-4 text-sm text-arcana-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            shape="pill"
            className="min-h-11"
            onClick={() => close(false)}
          >
            {copy.leaveCancel}
          </Button>
          <Button type="button" variant="ghost" size="sm" shape="pill" className="min-h-11" onClick={() => close(true)}>
            {copy.leaveDiscard}
          </Button>
          <Button type="submit" size="sm" shape="pill" className="min-h-11" disabled={saveDisabled} isLoading={saving}>
            {saveLabel}
          </Button>
        </div>
      </form>
    </Dialog>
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
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
