"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import BirthTimeNotice from "@/components/BirthTimeNotice";
import { ForSelfContext, personLanguage } from "@/components/ForSelf";
import LoadingSpinner from "@/components/LoadingSpinner";
import NatalChartView from "@/components/NatalChartView";
import SaveReading, { type SaveReadingHandle } from "@/components/SaveReading";
import SaveSolarReturn, { solarReturnKey } from "@/components/SaveSolarReturn";
import SolarReturnView, { type ShownReturn } from "@/components/SolarReturnView";
import SaveReadingGuest from "@/components/SaveReadingGuest";
import SiteHeader from "@/components/SiteHeader";
import DetailsSaveMessage from "@/components/readings/DetailsSaveMessage";
import ReturnSaveAction from "@/components/readings/ReturnSaveAction";
import ErrorActions from "@/components/readings/ErrorActions";
import LeaveDialog from "@/components/readings/LeaveDialog";
import ReadingForm from "@/components/readings/ReadingForm";
import { Button } from "@josefinaestevez/ui";
import ResultsBar from "@/components/readings/ResultsBar";
import TransitsResults from "@/components/readings/TransitsResults";
import { useArrival } from "@/components/readings/useArrival";
import { useBirthFormState } from "@/components/readings/useBirthFormState";
import { useDetailsSave } from "@/components/readings/useDetailsSave";
import { useLeaveGuard } from "@/components/readings/useLeaveGuard";
import { useReadingDraft } from "@/components/readings/useReadingDraft";
import { useScreenFocus } from "@/components/readings/useScreenFocus";
import { useTransits } from "@/components/readings/useTransits";
import { useAuthUser } from "@/components/useAuthUser";
import { useProfiles } from "@/components/useProfiles";
import { readingSnapshot, solarReturnSnapshot } from "@/lib/journal";
import { DEFAULT_SETTINGS } from "@/lib/natal/view";
import { NEW_PROFILE, profileBirthData, sameBirthDetails, type Profile, type ReturnPlace } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { addedTimePlan, addedTimeToKeep, addingTimeAsks, withBirthTime } from "@/lib/readings/birth-time";
import { formatDate } from "@/lib/readings/format";
import { linkedPersonId, matchingPerson, typedName } from "@/lib/readings/people";
import { checkBirthDetails } from "@/lib/readings/requests";
import { detailsToKeep, type DetailsChoice } from "@/lib/readings/save";
import { leaveDetailsDefaults, unsavedOnPage, type ReadingsView } from "@/lib/readings/unsaved";
import { detailsForSelf, ownResults } from "@/lib/readings/wording";
import { solarReturnCopy } from "@/lib/solar-return-copy";
import { saveSolarReturnPlace } from "@/lib/supabase/profiles";
import { useLanguage } from "./LanguageProvider";
import { localizedHref, pathWithoutLanguage } from "@/lib/localized-href";
import type { BirthData } from "@/types";

type PageState = "form" | "loading" | "results" | "error";

/** The page a path shows, for the three readings paths. */
const pageOf = (path: string): ReadingsView | null =>
  path === "/chart" ? "chart" : path === "/solar-return" ? "solar-return" : path === "/transits" ? "transits" : null;
const openOnly = (page: ReadingsView): Record<ReadingsView, boolean> => ({
  transits: page === "transits",
  chart: page === "chart",
  "solar-return": page === "solar-return",
});

/**
 * `summaryEnabled` is decided on the server, so no summary is requested when Gemini is off.
 * The view comes from the path: /transits, /chart or /solar-return. These pages share this component through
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

/**
 * Composes the readings pages: the birth form, then the results. Each concern has its own hook in
 * components/readings/; this component decides what happens on submit, reset and switching person.
 */
function Readings({ summaryEnabled }: { summaryEnabled: boolean }) {
  // The same view at either language's address: /chart and /es/chart.
  const pathname = pathWithoutLanguage(usePathname());
  // Written out, not through pageOf: the React Compiler can't tell a call's result from shared state.
  const view: ReadingsView =
    pathname === "/chart" ? "chart" : pathname === "/solar-return" ? "solar-return" : "transits";
  const router = useRouter();
  const base = useLanguage();
  const { copy, locale, language } = base;
  const user = useAuthUser();
  const owner = user?.id;

  const [pageState, setPageState] = useState<PageState>("form");
  const [submittedData, setSubmittedData] = useState<BirthData | null>(null);
  const [submittedName, setSubmittedName] = useState<string>();
  // The saved person selected at submit, and the one whose exact details produced this result, if any.
  const [submittedProfile, setSubmittedProfile] = useState<Profile | null>(null);
  const [resultProfile, setResultProfile] = useState<string>();
  // Whether the submitted details were the reader's own, for wording ("your" or neutral).
  const [submittedForSelf, setSubmittedForSelf] = useState(true);
  const [chartSettings, setChartSettings] = useState(DEFAULT_SETTINGS);

  const { profiles, reload: reloadProfiles } = useProfiles(owner);
  const savedPeople = Array.isArray(profiles) ? profiles : [];
  // Who is signed in and who they've saved are both settled.
  const peopleKnown = user === null || (user !== undefined && profiles !== "loading");
  const form = useBirthFormState(owner, savedPeople);

  // Increments on every submit and reset, so late answers and saves can tell they're stale.
  const submission = useRef(0);
  useEffect(
    () => () => {
      submission.current += 1;
    },
    []
  );
  // The submission whose transits were already requested.
  const transitsRequested = useRef(-1);

  const transits = useTransits({
    owner,
    language,
    submission,
    onLoaded: () => setPageState("results"),
    // Chart already shown: keep it, and let the transits view offer to change the details.
    onInvalid: (field) => {
      form.setInvalidField(field);
      setPageState((state) => (state === "results" ? "results" : "form"));
    },
    // Already showing the chart: keep it, and let the transits view show the failure.
    onFailed: () => setPageState((state) => (state === "results" ? "results" : "error")),
  });
  const { result, savedToday } = transits;

  const details = useDetailsSave({
    owner,
    submission,
    onSaved: ({ id, added, current }) => {
      reloadProfiles();
      if (!current) return;
      setResultProfile(id);
      // Change details then edits (and can update) the person just saved, not a blank new one.
      if (added) form.choose(id);
    },
  });

  // Whose saved details produced these results. Also matched once saved people load, for a guest
  // who signs in after calculating.
  const linkedProfile = linkedPersonId(savedPeople, { resultProfile, submittedData, submittedName });
  const linkedPerson = savedPeople.find((p) => p.id === linkedProfile);
  // Where each saved person's solar return was last cast, as picked here since the people loaded (#184).
  const [pickedPlaces, setPickedPlaces] = useState<Record<string, ReturnPlace | null>>({});
  const keptPlace = linkedPerson
    ? linkedPerson.id in pickedPlaces
      ? pickedPlaces[linkedPerson.id]
      : (linkedPerson.solar_return_place ?? null)
    : undefined;
  // One write at a time, in the order picked, so a quick second pick can't be overtaken by the first.
  const placeWrites = useRef<Promise<unknown>>(Promise.resolve());
  const keepPlace = useCallback(
    (place: ReturnPlace | null) => {
      if (!user || !linkedProfile) return;
      setPickedPlaces((all) => ({ ...all, [linkedProfile]: place }));
      const owner = user.id;
      placeWrites.current = placeWrites.current.then(() => saveSolarReturnPlace(owner, linkedProfile, place));
    },
    [user, linkedProfile]
  );

  const snapshot = useMemo(
    () =>
      user && result && submittedData && !savedToday
        ? readingSnapshot(result, submittedData, transits.shownSummary, transits.explanations)
        : null,
    [user, result, submittedData, savedToday, transits.shownSummary, transits.explanations]
  );
  // The solar return on screen, for the Save button; its snapshot is what the journal keeps.
  const [shownReturn, setShownReturn] = useState<ShownReturn | null>(null);
  const returnSnapshot = useMemo(
    () =>
      shownReturn && submittedData
        ? solarReturnSnapshot(shownReturn.solarReturn, submittedData, shownReturn.placeName, shownReturn.summary)
        : null,
    [shownReturn, submittedData]
  );
  // Which solar return is in the journal (by its key), so a different year or place counts as unsaved.
  const [savedReturnKeys, setSavedReturnKeys] = useState<string[]>([]);
  const returnKey = useMemo(
    () => (user && returnSnapshot ? solarReturnKey(user.id, returnSnapshot) : null),
    [user, returnSnapshot]
  );
  const markReturnSaved = useCallback(
    (saved: boolean, key: string) =>
      setSavedReturnKeys((keys) =>
        saved ? (keys.includes(key) ? keys : [...keys, key]) : keys.filter((saved) => saved !== key)
      ),
    []
  );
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
    detailsSave: details.status,
    hasReturn: Boolean(returnKey),
    returnSaved: returnKey !== null && savedReturnKeys.includes(returnKey),
  });
  // Today's transits unsaved, whichever page is shown: Add birth time asks about them (#19).
  const timeQuestion = addingTimeAsks({ hasReading: Boolean(snapshot), readingSaved });
  const leave = useLeaveGuard({ unsavedKind, timeQuestion });
  const saveReading = useRef<SaveReadingHandle>(null);
  const saveReturn = useRef<SaveReadingHandle>(null);
  // "Details saved." is about the form: once another year or place is picked, it would read as if
  // that return were saved, so it goes (#184). A new details save shows its outcome again.
  const [returnPicked, setReturnPicked] = useState(false);
  const [pickedAfter, setPickedAfter] = useState(details.status);
  if (pickedAfter !== details.status) {
    setPickedAfter(details.status);
    setReturnPicked(false);
  }
  const pickReturn = useCallback(() => setReturnPicked(true), []);

  const keptDraft = useMemo(
    () =>
      unsavedKind && owner && submittedData
        ? {
            owner,
            birthData: submittedData,
            name: submittedName,
            forSelf: submittedForSelf,
            submittedProfile,
            resultProfile,
            chartSettings,
            transits:
              unsavedKind === "transits" && result
                ? {
                    result,
                    summaries: transits.summaries,
                    explanations: transits.explanations,
                    saveAttempt: transits.saveAttempt,
                  }
                : undefined,
          }
        : null,
    [
      unsavedKind,
      owner,
      submittedData,
      submittedName,
      submittedForSelf,
      submittedProfile,
      resultProfile,
      chartSettings,
      result,
      transits.summaries,
      transits.explanations,
      transits.saveAttempt,
    ]
  );
  const draftCopy = useReadingDraft(keptDraft);

  const [arrival, setArrival] = useArrival({
    owner,
    known: peopleKnown,
    savedPeople,
    onRestore: (draft) => {
      setPageState("results");
      setSubmittedData(draft.birthData);
      setSubmittedName(draft.name);
      setSubmittedForSelf(draft.forSelf);
      setSubmittedProfile(draft.submittedProfile);
      setResultProfile(draft.resultProfile);
      form.setInitial(draft.birthData);
      setChartSettings(draft.chartSettings);
      if (draft.submittedProfile) form.restoreChosen(draft.owner, draft.submittedProfile.id);
      if (draft.transits) transits.restore(draft.transits);
    },
  });

  // Each view's content (and its Gemini summary) loads the first time it's shown, then stays mounted.
  const [opened, setOpened] = useState<Record<ReadingsView, boolean>>(() => openOnly(view));
  if (!opened[view]) setOpened({ ...opened, [view]: true });

  // The chart and the solar return don't depend on transits: they show while transits load or after they fail.
  const showResults =
    Boolean(submittedData) &&
    (pageState === "results" || (view !== "transits" && (pageState === "loading" || pageState === "error")));
  const focus = useScreenFocus({
    showResults,
    showError: pageState === "error",
    showForm: pageState === "form" && !form.checking,
  });

  /**
   * `fromForm`: submitted from the form (keep choices apply). `refocus`: the control used goes away
   * with this submit (the form's button, the results' person switcher), so focus follows.
   * `same`: a recalculation of the results on screen (Add birth time), which keeps their name and
   * wording and saves only `same.keep`, instead of the form's choices.
   */
  async function handleFormSubmit(
    data: BirthData,
    active: Profile | null = form.activeProfile,
    fromForm = false,
    refocus = fromForm,
    same?: { keep: DetailsChoice | null }
  ) {
    draftCopy.resume();
    // A new submission replaces any focus move still waiting from an earlier one.
    focus.move(null);
    const token = ++submission.current;
    // Back on the form (Change details, or the API rejecting a field), it shows these details.
    if (active) form.choose(active.id);
    form.setInitial(active && sameBirthDetails(data, profileBirthData(active)) ? undefined : data);
    form.clearErrors();
    form.setChecking(true);

    // Saved people can skip the form, and a profile save can start before a
    // calculation. Apply the same range check to both before opening results.
    const check = await checkBirthDetails(data, language);
    if (submission.current !== token) return;
    if (check.status !== "ok") {
      handleReset();
      // The form stays: BirthForm focuses a rejected date; otherwise focus goes to its heading.
      if (refocus) focus.move("form");
      if (check.status === "invalid") form.reject(check.field, check.birthDateError, check.birthPlaceError);
      else form.setCheckFailed(true);
      return;
    }
    form.setChecking(false);

    // The readings layout can stay mounted if the reader changes tabs while
    // validation is in flight. Start only the calculation they're looking at.
    const submittedView = pageOf(pathWithoutLanguage(window.location.pathname));
    if (!submittedView) return;

    const name = same ? submittedName : typedName(active, form.keepChoice.name);
    // Saved alongside the calculation: the reader's own new details always ("Mine"); someone
    // else's, or changes to a saved person, only when ticked in the form.
    const keep = same
      ? same.keep
      : detailsToKeep({
          fromForm,
          signedIn: Boolean(user),
          picked: active,
          choice: form.keepChoice,
          isMe: form.keepIsMe,
          name,
          meName: profilesCopy[language].me,
        });
    if (fromForm) form.setKeepChoice((choice) => ({ ...choice, keep: false }));
    setSubmittedName(name);
    details.setStatus(undefined);
    setSubmittedProfile(active);
    if (!same) setSubmittedForSelf(detailsForSelf(Boolean(user), active, form.keepIsMe));
    // Link the reading to a person only if these are someone's saved details (the selected person
    // first); a successful save links it too.
    const matching = matchingPerson(savedPeople, data, active, name);
    setResultProfile(matching?.id);
    // Committed: the form gives way to the results, so focus follows once they show.
    if (refocus) focus.move("results");
    setSubmittedData(data);
    setOpened(openOnly(submittedView));
    if (submittedView === "transits") setChartSettings(DEFAULT_SETTINGS);
    transits.startOver();
    form.setInvalidField(null);
    if (keep) void details.save(keep, data, active);
    // Each page calculates only what it shows: the chart and the solar return load on their own, and
    // transits wait until the Transits page is opened.
    if (submittedView !== "transits") return setPageState("results");
    setPageState("loading");
    transitsRequested.current = token;
    await transits.load(data, matching?.id, token);
  }

  /**
   * Recalculates only the transits, keeping the chart and anything already shown. `from` is where
   * Try again was pressed: the full-page error (focus then follows to the results or the error) or
   * the transits section of results already shown (focus stays in that section).
   */
  function retryTransits(from: "page" | "section") {
    // Nothing to retry with: back to the form, with focus on it.
    if (!submittedData) return changeDetails();
    focus.move(from === "page" ? "results" : "transits");
    setPageState((state) => (state === "error" ? "loading" : state));
    transits.retry(submittedData);
  }

  /** Back to the form with the submitted details, from a control that disappears with the results. */
  function changeDetails() {
    handleReset();
    focus.move("form");
  }

  /** Back to an empty form state. Drops any focus move still waiting; callers that want one set it after. */
  function handleReset() {
    submission.current += 1;
    focus.move(null);
    setPageState("form");
    transits.clear();
    setResultProfile(undefined);
    setSubmittedProfile(null);
    details.setStatus(undefined);
    form.clearErrors();
    form.setChecking(false);
    setSubmittedData(null);
    setChartSettings(DEFAULT_SETTINGS);
    setOpened(openOnly(view));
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
  }, [arrival, setArrival]);

  // Transits for details submitted on the chart page: calculated the first time Transits is opened.
  const startTransits = useEffectEvent(() => {
    if (!submittedData || transitsRequested.current === submission.current) return;
    transitsRequested.current = submission.current;
    void transits.load(submittedData, resultProfile, submission.current);
  });
  const needsTransits =
    view === "transits" && pageState === "results" && Boolean(submittedData) && !result && !transits.failed;
  useEffect(() => {
    if (needsTransits) startTransits();
  }, [needsTransits]);

  // "Your"/"my" for the reader's own details, neutral for someone else's.
  const resultsForSelf = ownResults(Boolean(user), linkedPerson, submittedForSelf);
  const resultsText = personLanguage(base, resultsForSelf);
  // Paragraphs are asked for only on live results: today's saved reading shows the ones it was saved
  // with, as it does its summary.
  const explainLive = summaryEnabled && Boolean(result) && !savedToday;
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
    if (timeQuestion) void leave.askToLeave(timeQuestion).then((ok) => ok && recalculate());
    else recalculate();
  }

  /** From the results' person dropdown: someone saved shows their results, "Someone else" the form. */
  function switchPerson(id: string) {
    const person = savedPeople.find((p) => p.id === id);
    // The switcher goes away with the results it belongs to, so focus follows to what replaces them.
    if (person) return void handleFormSubmit(profileBirthData(person), person, false, true);
    changeDetails();
    form.pick(NEW_PROFILE);
  }

  return (
    <div className="flex-1">
      <SiteHeader active={view} />

      <main>
        {/* Inside main, so it is in a landmark. */}
        {showResults && submittedData && (
          <ResultsBar
            people={savedPeople}
            personId={linkedProfile}
            name={submittedName}
            birthData={submittedData}
            onSwitch={(id) => leave.afterConfirm(() => switchPerson(id))}
            onChangeDetails={() => leave.afterConfirm(changeDetails)}
            renderAction={(noteTarget) => (
              // Kept mounted on the Birth chart tab (hidden), so what it knows about the save isn't lost.
              <>
                <div className={view === "transits" ? "contents" : "hidden"}>
                  {result && opened.transits && user === null && (
                    <SaveReadingGuest noteTarget={view === "transits" ? noteTarget : null} />
                  )}
                  {result && opened.transits && user && snapshot && (
                    <SaveReading
                      noteTarget={view === "transits" ? noteTarget : null}
                      summaryEnabled={summaryEnabled}
                      ref={saveReading}
                      onSavedChange={setReadingSaved}
                      onFullChange={setJournalFull}
                      key={user.id}
                      owner={user.id}
                      calculatedFor={result.calculatedFor}
                      reading={snapshot}
                      saveAttempt={transits.saveAttempt}
                      profileId={linkedProfile}
                      // Wait for a pending person save, so the reading links to them.
                      disabled={details.status === "saving"}
                    />
                  )}
                </div>
                {/* Solar return: the return shown, kept as it is; each year and place is its own reading. */}
                <div className={view === "solar-return" ? "contents" : "hidden"}>
                  {returnSnapshot && opened["solar-return"] && user === null && (
                    <SaveReadingGuest kind="solar-return" noteTarget={view === "solar-return" ? noteTarget : null} />
                  )}
                  {returnSnapshot && opened["solar-return"] && user && (
                    <SaveSolarReturn
                      key={solarReturnKey(user.id, returnSnapshot)}
                      ref={saveReturn}
                      alreadySaved={
                        Boolean(shownReturn?.saved) || savedReturnKeys.includes(solarReturnKey(user.id, returnSnapshot))
                      }
                      stored={shownReturn?.saved ?? undefined}
                      onSavedChange={markReturnSaved}
                      onFullChange={setJournalFull}
                      owner={user.id}
                      snapshot={returnSnapshot}
                      summaryEnabled={summaryEnabled}
                      profileId={linkedProfile}
                      disabled={details.status === "saving"}
                      noteTarget={view === "solar-return" ? noteTarget : null}
                    />
                  )}
                </div>
                {/* Birth chart: the birth details, which the chart is drawn from. */}
                <div className={view !== "transits" ? "contents" : "hidden"}>
                  {user === null && view === "chart" && <SaveReadingGuest kind="details" noteTarget={noteTarget} />}
                  {user && unsavedKind === "chart" && (
                    <Button
                      size="sm"
                      shape="rounded"
                      className="min-h-11"
                      disabled={details.status === "saving"}
                      isLoading={details.status === "saving"}
                      onClick={() => void leave.askToLeave("chart", true)}
                    >
                      {profilesCopy[language].saveDetails}
                    </Button>
                  )}
                </div>
              </>
            )}
          />
        )}

        <div className="mx-auto max-w-2xl px-4 py-12">
          {/* FORM */}
          {(pageState === "form" || pageState === "loading") && (
            <div hidden={pageState === "loading"}>
              <ReadingForm
                form={form}
                view={view}
                headingRef={focus.refs.form}
                ready={arrival === "form"}
                signedIn={Boolean(user)}
                savedPeople={savedPeople}
                peopleFailed={profiles === "error"}
                peopleLoading={Boolean(user) && profiles === "loading"}
                onRetryPeople={reloadProfiles}
                loading={pageState === "loading"}
                onSubmit={(data) => void handleFormSubmit(data, form.activeProfile, true)}
              />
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
                ref={focus.refs.error}
                tabIndex={-1}
                className="mb-2 font-serif font-light text-xl text-arcana-parchment focus:outline-none"
              >
                {copy.errorTitle}
              </h1>
              <p className="mb-6 font-sans text-sm text-arcana-mist">{resultsText.copy.transitError}</p>
              <ErrorActions onRetry={() => retryTransits("page")} onChangeDetails={changeDetails} />
            </div>
          )}

          {/* RESULTS */}
          {showResults && submittedData && (
            <ForSelfContext.Provider value={resultsForSelf}>
              <div>
                <div className="mb-8 text-center">
                  <h1
                    ref={focus.refs.results}
                    tabIndex={-1}
                    className="mb-1 font-serif font-light text-2xl text-arcana-parchment focus:outline-none"
                  >
                    {view === "chart"
                      ? resultsText.t.chart.title
                      : view === "solar-return"
                        ? solarReturnCopy[language].title(resultsForSelf)
                        : result
                          ? resultsText.copy.datedTitle(formatDate(new Date(result.calculatedFor), locale))
                          : resultsText.copy.title}
                  </h1>
                </div>

                <DetailsSaveMessage
                  status={
                    view === "solar-return" && returnPicked && details.status === "saved" ? undefined : details.status
                  }
                />

                {birthTimeMissing && (
                  <BirthTimeNotice
                    // Other details (e.g. another person picked) start with the time field closed.
                    key={JSON.stringify(submittedData)}
                    busy={form.checking}
                    view={view}
                    signedIn={Boolean(user)}
                    saveTarget={timePlan.saveTarget}
                    onAdd={addBirthTime}
                  />
                )}

                <div
                  ref={focus.refs.transits}
                  tabIndex={-1}
                  role="region"
                  aria-label={copy.transits}
                  hidden={view !== "transits"}
                  className="focus:outline-none"
                >
                  {!result &&
                    (transits.failed || pageState === "error" ? (
                      <div className="text-center">
                        <p className="mb-6 font-sans text-sm text-arcana-mist">{resultsText.copy.transitError}</p>
                        <ErrorActions
                          // Rejected details fail the same way every time: only changing them helps.
                          onRetry={transits.failed !== "invalid" ? () => retryTransits("section") : undefined}
                          onChangeDetails={() =>
                            leave.afterConfirm(() => {
                              // Back on the form, the rejected field stays marked.
                              const field = form.invalidField;
                              changeDetails();
                              form.setInvalidField(field);
                            })
                          }
                        />
                      </div>
                    ) : (
                      <LoadingSpinner label={resultsText.copy.calculating} />
                    ))}
                  {result && (
                    <TransitsResults
                      transits={transits}
                      result={result}
                      birthData={submittedData}
                      summaryEnabled={summaryEnabled}
                      opened={opened.transits}
                      explainBody={explainBody}
                      timeNoticeShown={birthTimeMissing}
                      onOpenChart={() =>
                        leave.afterConfirm(() => {
                          router.push(localizedHref("/chart", language), { scroll: false });
                          window.scrollTo({ top: 0 });
                          // The button is about to be hidden: move focus to the results heading.
                          requestAnimationFrame(() => focus.refs.results.current?.focus());
                        })
                      }
                    ></TransitsResults>
                  )}
                </div>

                <div hidden={view !== "chart"}>
                  {opened.chart && (
                    <NatalChartView
                      owner={owner}
                      personId={linkedProfile}
                      peopleKnown={peopleKnown}
                      birthData={submittedData}
                      summaryEnabled={summaryEnabled}
                      settings={chartSettings}
                      onSettingsChange={setChartSettings}
                    />
                  )}
                </div>

                <div hidden={view !== "solar-return"}>
                  {opened["solar-return"] && (
                    <SolarReturnView
                      owner={owner}
                      birthData={submittedData}
                      summaryEnabled={summaryEnabled}
                      settings={chartSettings}
                      onSettingsChange={setChartSettings}
                      onResult={setShownReturn}
                      keptPlace={keptPlace}
                      placeKnown={peopleKnown}
                      onPlaceChange={keepPlace}
                      onPick={pickReturn}
                      saveAction={
                        user &&
                        returnSnapshot && (
                          <ReturnSaveAction
                            // Another return starts over, without the last one's failure.
                            key={solarReturnKey(user.id, returnSnapshot)}
                            saveRef={saveReturn}
                            // As the results bar's Save reports it, so the two never disagree.
                            saved={savedReturnKeys.includes(solarReturnKey(user.id, returnSnapshot))}
                            year={returnSnapshot.year}
                            placeName={returnSnapshot.placeName ?? submittedData.birthPlace}
                            disabled={details.status === "saving"}
                          />
                        )
                      }
                    />
                  )}
                </div>
              </div>
            </ForSelfContext.Provider>
          )}
        </div>
      </main>
      {leave.prompt && (
        <LeaveDialog
          kind={leave.prompt.kind}
          saveOnly={leave.prompt.saveOnly}
          journalFull={journalFull}
          // A details save in progress holds the reading save, so it can link to that person.
          saveDisabled={details.status === "saving"}
          details={{
            submitted: submittedProfile,
            // Only details submitted as the reader's own default to "mine".
            ...leaveDetailsDefaults(savedPeople, submittedForSelf, submittedName),
            status: details.status,
          }}
          onSave={(choice) => {
            if (leave.prompt?.kind === "chart") {
              return details.save(choice ?? { isSelf: false, name: "" }, submittedData, submittedProfile);
            }
            const handle = leave.prompt?.kind === "solar-return" ? saveReturn.current : saveReading.current;
            return handle?.save() ?? Promise.resolve(false);
          }}
          onClose={(ok) => {
            if (ok) draftCopy.discard();
            leave.answer(ok);
          }}
        />
      )}
    </div>
  );
}
