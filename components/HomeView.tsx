"use client";

import { Alert, Button, buttonVariants, cardVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from "react";
import BirthForm from "@/components/BirthForm";
import { BigThreeChips, ReadingCard, READINGS, useSky } from "@/components/home/sky";
import HomeSky from "@/components/HomeSky";
import YourDay from "@/components/home/YourDay";
import { useLanguage } from "@/components/LanguageProvider";
import SiteHeader from "@/components/SiteHeader";
import { useAuthUser } from "@/components/useAuthUser";
import type { BirthDateRangeError } from "@/lib/birth-date";
import {
  forgetGuestSky,
  readGuestSky,
  readServerGuestSky,
  saveGuestSky,
  subscribeGuestSky,
  type GuestSky,
} from "@/lib/guest-sky";
import { forgetStoredSky, returnPathWithSky, storeSkyForSignUp } from "@/lib/guest-sky-handover";
import { signUpHref } from "@/lib/private-pages";
import { profilesCopy } from "@/lib/profiles-copy";
import { checkBirthDetails } from "@/lib/readings/requests";
import { supabaseConfig } from "@/lib/supabase/config";
import { randomUuid } from "@/lib/uuid";
import type { BirthData, BirthPlaceError, TransitInputField } from "@/types";

/** The history entries the home page adds: the details form after Start, and again from "Change my details". */
type HomeStepEntry = "details" | "edit";
const HOME_STEP_KEY = "phaseHomeStep";

/** Which step the current history entry opened, if it's one of the home page's own. */
function homeStepEntry(): HomeStepEntry | undefined {
  const entry: unknown = window.history.state?.[HOME_STEP_KEY];
  return entry === "details" || entry === "edit" ? entry : undefined;
}

/**
 * The home page. A guest opens on an intro, the moving sky and one Start button. Start asks for their birth details
 * once, then shows "Your sky": their Sun, Moon and Ascendant and the four readings, each with a line about them
 * (#366, #374). The details stay in this tab's memory (lib/guest-sky.ts), so a guest who comes back from a reading
 * in the same visit lands on their sky, and a reload starts over. Readers with an account open on "Your day"
 * (components/home/YourDay.tsx). The
 * server decides from the session cookie (lib/home-intro.ts), so `intro` is right from the first paint.
 */
export default function HomeView({ intro }: { intro: boolean }) {
  const { copy } = useLanguage();
  const user = useAuthUser();
  const signedIn = Boolean(user);
  const sky = useSyncExternalStore(subscribeGuestSky, readGuestSky, readServerGuestSky);
  const [started, setStarted] = useState(false);
  // "Change my details" shows the form again over the sky, filled in.
  const [editing, setEditing] = useState(false);
  // Each step has its own history entry (#377), so Back returns to the step before instead of leaving the page.
  useEffect(() => {
    // An entry marked before this page loaded (a reload, or back from another page) opens nothing now: unmark it,
    // so leaving a form later doesn't land on it and open it again.
    if (homeStepEntry()) window.history.replaceState({ ...window.history.state, [HOME_STEP_KEY]: undefined }, "");
    const onPopState = () => {
      const entry = homeStepEntry();
      setStarted(entry === "details");
      setEditing(entry === "edit");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  // The field to focus when the form opens, instead of its heading: the birth time, from the Ascendant's ask (#384).
  const focusField = useRef<"birthTime">(undefined);
  /** Opens the details form on a new history entry. */
  const openForm = (entry: HomeStepEntry) => {
    window.history.pushState({ [HOME_STEP_KEY]: entry }, "");
    if (entry === "details") setStarted(true);
    else setEditing(true);
  };
  /** Leaves the details form: back to the entry it opened from, which shows the step before. */
  const closeForm = () => {
    setEditing(false);
    if (homeStepEntry()) window.history.back();
    else setStarted(false);
  };
  // A guest who signs in from the intro's header knows the app: the readings move up.
  const guest = intro && !signedIn;
  const step = !guest ? "readings" : sky && !editing ? "sky" : started || editing ? "details" : "intro";

  // Each step replaces the one before: start it at the top, with focus on its heading.
  const heading = useRef<HTMLHeadingElement>(null);
  const [shownStep, setShownStep] = useState(step);
  if (shownStep !== step) setShownStep(step);
  // Not on arrival (a guest back from a reading lands on their sky): only when a step replaces another.
  const arrived = useRef(false);
  useEffect(() => {
    if (!arrived.current) {
      arrived.current = true;
      return;
    }
    if (shownStep === "intro" || shownStep === "readings") return;
    window.scrollTo({ top: 0 });
    const field =
      shownStep === "details" && focusField.current && document.getElementById(`home-${focusField.current}`);
    focusField.current = undefined;
    (field || heading.current)?.focus({ preventScroll: true });
  }, [shownStep]);

  return (
    <>
      {/* The same bar as every page (#311), without the readings' links: the cards are them. */}
      <SiteHeader active={null} home />
      <main className="flex flex-1 flex-col">
        {step === "intro" && <Intro onStart={() => openForm("details")} />}
        {step === "details" && (
          <Details
            heading={heading}
            initial={editing ? sky?.birthData : undefined}
            onDone={closeForm}
            onCancel={editing ? closeForm : undefined}
          />
        )}
        {step === "sky" && sky && (
          <YourSky
            heading={heading}
            sky={sky}
            onChange={() => openForm("edit")}
            onAddTime={() => {
              focusField.current = "birthTime";
              openForm("edit");
            }}
            onForget={() => {
              setStarted(false);
              forgetGuestSky();
              forgetStoredSky();
            }}
          />
        )}
        {step === "readings" &&
          (user ? (
            <YourDay owner={user.id} />
          ) : user === undefined ? (
            // A session cookie, still being checked: their day, not the readings, is most likely next.
            <p aria-live="polite" className="flex-1 pt-16 text-center font-text text-sm text-text-muted">
              {copy.homeDay.loading}
            </p>
          ) : (
            <Readings signedIn={signedIn} />
          ))}
      </main>
    </>
  );
}

function Intro({ onStart }: { onStart: () => void }) {
  const { copy, href } = useLanguage();
  const { homeIntro, homeSky } = copy;
  // Each line rises in a little after the one above it.
  const rise = "motion-safe:animate-home-rise";
  return (
    <section className="relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden px-5 pb-16 pt-10 text-center">
      <HomeSky />
      <div className="flex max-w-2xl flex-col items-center">
        <p className={`eyebrow tracking-[0.16em] ${rise}`}>{homeIntro.eyebrow}</p>
        <h1
          className={`mb-6 mt-5 font-display text-5xl font-light leading-[1.05] text-text sm:text-7xl ${rise} [animation-delay:250ms]`}
        >
          {copy.heroStart}
          <br />
          <span className="italic text-accent">{copy.heroEnd}</span>
        </h1>
        <p
          className={`mb-9 max-w-xl font-text text-lg leading-relaxed text-text-secondary sm:text-xl ${rise} [animation-delay:500ms]`}
        >
          {homeIntro.lead}
        </p>
        <div className={`${rise} [animation-delay:800ms]`}>
          {/* A link to the transits, which works without the script (and for crawlers); here it asks for the
            details in place. */}
          <a
            href={href("/transits")}
            onClick={(event) => {
              event.preventDefault();
              onStart();
            }}
            className={buttonVariants({ size: "lg", className: "min-w-36" })}
          >
            {homeIntro.start}
            <span aria-hidden>→</span>
          </a>
        </div>
        <p className={`mt-5 font-text text-sm text-text-muted ${rise} [animation-delay:1000ms]`}>{homeIntro.fine}</p>
        {/* For a guest who'd rather pick a reading than give their details first. */}
        <nav
          aria-label={copy.readingsLabel}
          className={`mt-10 font-text text-sm text-text-secondary ${rise} [animation-delay:1200ms]`}
        >
          <span>{homeSky.skipLead}</span>{" "}
          <ul role="list" className="inline">
            {READINGS.map(({ key, path }, i) => (
              <li key={key} className="inline">
                {i > 0 && <span aria-hidden> · </span>}
                <Link
                  href={href(path)}
                  className="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
                >
                  {copy.readings[key].title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}

/** A guest's birth details, asked once after Start; checked like any reading's before "Your sky" shows. */
function Details({
  heading,
  initial,
  onDone,
  onCancel,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  initial?: BirthData;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { copy, language } = useLanguage();
  const { homeSky } = copy;
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const [invalid, setInvalid] = useState<{
    field: TransitInputField;
    dateError?: BirthDateRangeError;
    placeError?: BirthPlaceError;
  } | null>(null);

  async function submit(data: BirthData) {
    setChecking(true);
    setCheckFailed(false);
    setInvalid(null);
    const check = await checkBirthDetails(data, language);
    setChecking(false);
    if (check.status === "invalid") {
      setInvalid({ field: check.field, dateError: check.birthDateError, placeError: check.birthPlaceError });
    } else if (check.status === "failed") {
      setCheckFailed(true);
    } else {
      saveGuestSky({ birthData: data });
      onDone();
    }
  }

  return (
    <section className="relative isolate flex flex-1 flex-col items-center overflow-hidden px-4 pb-14 pt-10 sm:pt-12">
      <HomeSky dim />
      <div className="w-full max-w-md">
        <h1
          ref={heading}
          tabIndex={-1}
          className="mb-3 text-balance font-display text-4xl font-light leading-tight text-text outline-hidden sm:text-5xl"
        >
          {homeSky.detailsTitle}
        </h1>
        <p className="mb-8 font-text text-base text-text-secondary">{homeSky.detailsIntro}</p>
        <div className={cardVariants({ variant: "default" })}>
          <BirthForm
            idPrefix="home-"
            initial={initial}
            onSubmit={submit}
            isLoading={checking}
            invalidField={invalid?.field ?? null}
            birthDateError={invalid?.dateError}
            birthPlaceError={invalid?.placeError}
            checkFailed={checkFailed}
            onEdit={(field) => {
              setCheckFailed(false);
              if (invalid?.field === field) setInvalid(null);
            }}
            onInvalid={(field, dateError, placeError) => setInvalid({ field, dateError, placeError })}
            submitLabel={homeSky.submit}
            loadingLabel={homeSky.loading}
            cancel={
              onCancel && (
                <Button type="button" variant="ghost" onClick={onCancel}>
                  {profilesCopy[language].cancel}
                </Button>
              )
            }
          />
        </div>
      </div>
    </section>
  );
}

/** "Your sky": the guest's Sun, Moon and Ascendant, then the four readings, each with a line about them. */
function YourSky({
  heading,
  sky,
  onChange,
  onAddTime,
  onForget,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  sky: GuestSky;
  onChange: () => void;
  onAddTime: () => void;
  onForget: () => void;
}) {
  const { copy, href, t } = useLanguage();
  const { homeSky } = copy;
  const { chart, three, lines } = useSky(sky.birthData);
  // The account page fills in the add-your-details form from the copy "Create a free account" keeps (#385), found by
  // this nonce in the address it returns to. Only rendered in the browser: the server has no sky.
  const [nonce] = useState(randomUuid);
  const linkClass = "focus-ring rounded-sm text-accent underline-offset-4 hover:underline";

  return (
    <section className="relative isolate flex flex-1 flex-col items-center overflow-hidden px-4 pb-14 pt-10 text-center sm:pt-12">
      <HomeSky dim />
      <div className="w-full max-w-3xl">
        <h1
          ref={heading}
          tabIndex={-1}
          className="mb-6 font-display text-4xl font-light leading-tight text-text outline-hidden sm:text-5xl"
        >
          {homeSky.title}
        </h1>

        <div aria-live="polite" className="mb-8 min-h-12">
          {chart.state === "loading" && <p className="font-text text-sm text-text-muted">{homeSky.loading}</p>}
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

        {/* The details last only as long as this tab: the way to keep them is an account (#374). Right under the big
          three, as wide as the readings' grid; text and button side by side from sm up. */}
        {supabaseConfig && (
          <div
            className={cardVariants({
              variant: "default",
              className: "mb-4 flex flex-col gap-4 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-6",
            })}
          >
            <div>
              <h2 className="mb-1 font-display text-2xl text-text">{homeSky.keepTitle}</h2>
              <p className="font-text text-sm leading-relaxed text-text-secondary">{homeSky.keepBody}</p>
            </div>
            {/* After sign-up, the account page, with the add-your-details form filled in from the copy kept here. */}
            <a
              href={signUpHref(returnPathWithSky("/account", nonce))}
              onClick={() => storeSkyForSignUp(sky, nonce)}
              className={buttonVariants({ size: "md", className: "shrink-0 self-start sm:self-center" })}
            >
              {homeSky.keepLink}
            </a>
          </div>
        )}

        <ul role="list" aria-label={copy.readingsLabel} className="grid gap-4 text-left sm:grid-cols-2">
          {READINGS.map(({ key, path, glyph }) => (
            <ReadingCard
              key={key}
              href={href(path)}
              glyph={glyph}
              {...copy.readings[key]}
              description={lines[key] ?? copy.readings[key].description}
            />
          ))}
        </ul>

        <p className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 font-text text-sm">
          <button type="button" onClick={onChange} className={linkClass}>
            {homeSky.change}
          </button>
          <button type="button" onClick={onForget} className={linkClass}>
            {homeSky.forget}
          </button>
        </p>
      </div>
    </section>
  );
}

/** The four readings, for readers with an account (and readers whose sign-in state is still settling). */
function Readings({ signedIn }: { signedIn: boolean }) {
  const { copy, href } = useLanguage();
  const note = copy.homeNote;
  return (
    <section className="relative isolate flex flex-1 flex-col items-center overflow-hidden px-4 pb-14 pt-10 text-center sm:pt-12 lg:pb-11 lg:pt-10">
      <HomeSky dim />
      <div className="w-full max-w-3xl">
        <h1 className="mb-3 text-balance font-display text-4xl font-light leading-tight text-text sm:text-5xl">
          {copy.chooseTitle}
        </h1>
        <p className="mx-auto mb-8 max-w-xl text-balance font-text text-base text-text-secondary sm:text-lg">
          {copy.chooseIntro}
        </p>

        {/* The readings: each card is one link, named by its title. role="list" keeps the list in Safari, which drops
          it from lists styled without bullets. */}
        <ul role="list" aria-label={copy.readingsLabel} className="grid gap-4 text-left sm:grid-cols-2">
          {READINGS.map(({ key, path, glyph }) => (
            <ReadingCard key={key} href={href(path)} glyph={glyph} {...copy.readings[key]} />
          ))}
        </ul>

        {/* One note under the cards, for the reader's sign-in state (#358). A guest's link opens the sign-in page on
          Create an account, then the journal; a signed-in reader's goes to the journal. Plain links, so proxy.ts
          decides on each visit: the client router would keep a guest's redirect to the sign-in page for /journal,
          and send the reader back there after signing in. */}
        <p className="mx-auto mt-6 max-w-md font-text text-sm lg:max-w-3xl text-text-secondary">
          {supabaseConfig ? (
            <>
              {signedIn ? note.signedIn : note.guest}{" "}
              <a
                href={signedIn ? "/journal" : signUpHref("/journal")}
                className="focus-ring rounded-sm text-accent underline-offset-4 hover:underline"
              >
                {signedIn ? note.signedInLink : note.guestLink}
              </a>
            </>
          ) : (
            note.noAccounts
          )}
        </p>
      </div>
    </section>
  );
}
