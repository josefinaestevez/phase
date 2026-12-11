"use client";

import { useCallback, useContext, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Button, Card, Disclosure, cardVariants, inputVariants } from "@josefinaestevez/ui";
import ApproximateMark from "@/components/ApproximateMark";
import BiWheel from "@/components/BiWheel";
import type { SolarReturnResponse } from "@/app/api/solar-return/route";
import ChartWheel from "@/components/ChartWheel";
import { ForSelfContext, usePersonLanguage } from "@/components/ForSelf";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
  AnglesAndHouses,
  Aspects,
  ChartExplainContext,
  ChartSettingsPanel,
  Planets,
  Terms,
} from "@/components/NatalChartView";
import PlaceSearch from "@/components/PlaceSearch";
import SummaryOnRequest from "@/components/SummaryOnRequest";
import { birthDetailsKey, summaryFor, type SolarReturnSnapshot } from "@/lib/journal";
import type { Language } from "@/lib/language";
import { chartApproximate } from "@/lib/explain-sections";
import { houseTheme, ordinal } from "@/lib/natal/interpretations";
import { chartView } from "@/lib/natal/view";
import type { ReturnPlace } from "@/lib/profiles";
import { ASPECT_COLORS, ASPECT_SYMBOLS, PLANET_SYMBOLS } from "@/lib/symbols";
import { READING_REQUEST_TIMEOUT_MS } from "@/lib/reading-request";
import { findSavedReturn, type SavedReturn } from "@/lib/readings/requests";
import { formatReturnMoment, returnYears, solarReturnRequest } from "@/lib/readings/solar-return";
import { solarReturnCopy } from "@/lib/solar-return-copy";
import type { SummaryResponse } from "@/lib/schemas";
import type { SolarReturn, SolarReturnReading } from "@/lib/solar-return";
import { returnOverlay } from "@/lib/solar-return-overlay";
import type { BirthData, ChartSettings, ChartView, CrossAspect, SolarReturnComparison } from "@/types";

/**
 * The solar return on screen, with the place it was cast for (null: the birthplace) and the summary
 * the reader asked for, if any (in the language shown), for saving it. `saved` is its journal entry,
 * if it already had one when it was shown.
 */
export type ShownReturn = {
  solarReturn: SolarReturn;
  placeName: string | null;
  summary?: SolarReturnSnapshot["summary"];
  saved: SavedReturn | null;
};

/** A text action beside a value, as Change details is in the results bar. */
const textAction =
  "inline-flex min-h-11 cursor-pointer items-center rounded-sm font-sans text-sm text-arcana-accent underline-offset-4 hover:underline focus-ring";
const label = "font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted";
const sectionTitle = "mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted";
const groupTitle = "font-serif text-xl text-arcana-parchment";
const panel = cardVariants({ variant: "muted", className: "px-5 py-4 sm:px-5 sm:py-4" });

/**
 * The solar return for the submitted birth details: the chart for the moment the Sun returns to its
 * natal longitude, in a year the reader picks (default: the current one) and a place they can change
 * (default: the place kept on the saved person, or else the birthplace). Fetched when the tab is first
 * opened, and again when year or place change.
 * A return already in the journal shows its saved summary rather than asking Gemini again.
 */
export default function SolarReturnView({
  owner,
  birthData,
  summaryEnabled,
  settings,
  onSettingsChange,
  onResult,
  keptPlace,
  placeKnown = true,
  onPlaceChange,
  onPick,
  saveAction,
}: {
  /** The signed-in account, whose journal may already hold the return shown. */
  owner?: string;
  birthData: BirthData;
  /** Decided on the server: without a Gemini key no summary is offered. */
  summaryEnabled: boolean;
  settings: ChartSettings;
  onSettingsChange: (settings: ChartSettings) => void;
  /** Told what's on screen (null while it loads or after a failure), so the page can save it. */
  onResult?: (shown: ShownReturn | null) => void;
  /** Where the saved person's return was last cast (null: the birthplace), to open there. */
  keptPlace?: ReturnPlace | null;
  /** Whether `keptPlace` is settled (who is signed in and their people are known). */
  placeKnown?: boolean;
  /** The reader picked another place (null: the birthplace), to keep it for next time. */
  onPlaceChange?: (place: ReturnPlace | null) => void;
  /** The reader picked another year or place. */
  onPick?: () => void;
  /** Saving the return shown, beside its year and place. */
  saveAction?: ReactNode;
}) {
  const { language, t: base } = usePersonLanguage();
  const forSelf = useContext(ForSelfContext);
  const t = solarReturnCopy[language];
  const summaryCopy = forSelf ? t.summary : t.summary.other;
  const yearId = useId();
  const [state, setState] = useState<SolarReturnReading | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  // What the journal holds for a return, and for which account and return that was asked.
  const [lookup, setLookup] = useState<{
    owner: string;
    solarReturn: SolarReturn;
    entry: Awaited<ReturnType<typeof findSavedReturn>>;
  }>();
  // Undefined year: the current solar year, which the answer then names. Null place: the birthplace.
  const [year, setYear] = useState<number>();
  // The place picked here; undefined until the reader picks one, so the page opens on the kept place.
  const [chosen, setChosen] = useState<ReturnPlace | null>();
  const wanted = chosen !== undefined ? chosen : (keptPlace ?? null);
  const [place, setPlace] = useState<ReturnPlace | null>(wanted);
  // Another place to cast for: picked, or kept on the person once they're known (by value, so loading
  // the people again doesn't cast it twice).
  if (!samePlace(place, wanted)) {
    setPlace(wanted);
    setState("loading");
  } else if (chosen === undefined && placeKnown && typeof state === "object") {
    // Once a return is on screen with the kept place settled, it stays: signing in or out, or the
    // people loading again, never swaps it (and its summary) for another place. New details follow
    // the kept one again.
    setChosen(place);
  }
  const [changingPlace, setChangingPlace] = useState(false);
  // Summaries the reader asked for, per return, settings, language and wording, so coming back to one
  // shows it again instead of asking Gemini twice. New details start over.
  const [summaries, setSummaries] = useState<Record<string, SummaryResponse>>({});
  // Other details (another person, or a birth time just added) start over.
  const [returnFor, setReturnFor] = useState(birthData);
  if (returnFor !== birthData) {
    setReturnFor(birthData);
    setState("loading");
    setYear(undefined);
    setChosen(undefined);
    setChangingPlace(false);
    setSummaries({});
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), READING_REQUEST_TIMEOUT_MS);
    let active = true;
    fetch("/api/solar-return", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(solarReturnRequest(birthData, year, place)),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as SolarReturnResponse | null;
        if (!res.ok || !json?.data) throw new Error(json?.error);
        if (active) setState(json.data);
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
  }, [birthData, year, place, attempt]);

  // Apart from the calculation, so signing in with a return on screen only asks the journal.
  useEffect(() => {
    if (!owner || typeof state !== "object") return;
    let active = true;
    const shownFor = {
      detailsKey: birthDetailsKey(birthData),
      year: state.year,
      placeName: place?.displayName ?? null,
    };
    findSavedReturn(owner, shownFor).then((entry) => {
      if (active) setLookup({ owner, solarReturn: state, entry });
    });
    return () => {
      active = false;
    };
  }, [owner, state, birthData, place]);
  // The return last seen signed out: signing in leaves it on screen, with any summary being written.
  const [guestReturn, setGuestReturn] = useState<SolarReturnReading>();
  if (!owner && typeof state === "object" && guestReturn !== state) setGuestReturn(state);
  // Otherwise shown only once the journal has answered, so neither Save nor the summary button offers what it has.
  const looked = lookup && lookup.owner === owner && lookup.solarReturn === state ? lookup : undefined;
  const pending = Boolean(owner) && !looked;
  const shown = pending && typeof state === "object" && guestReturn !== state ? "loading" : state;
  const saved = looked?.entry ?? null;

  const retry = useCallback(() => {
    setState("loading");
    setAttempt((n) => n + 1);
  }, []);
  const chooseYear = (next: number) => {
    setState("loading");
    setYear(next);
    onPick?.();
  };
  const choosePlace = (next: ReturnPlace | null) => {
    const picked = next && { displayName: next.displayName, lat: next.lat, lon: next.lon };
    setChosen(picked);
    setChangingPlace(false);
    onPick?.();
    if (!samePlace(picked, place)) onPlaceChange?.(picked);
  };

  const shownYear = year ?? (typeof state === "object" ? state.year : undefined);
  const years = useMemo(() => {
    const listed = returnYears(birthData.birthDate);
    // The default year always shows, even where the list wouldn't have it (someone born this year).
    return shownYear === undefined || listed.includes(shownYear)
      ? listed
      : [...listed, shownYear].sort((a, b) => b - a);
  }, [birthData.birthDate, shownYear]);
  const returnKey = `${typeof state === "object" ? state.year : ""}|${place?.lat}|${place?.lon}|${settings.houseSystem}-${settings.nodeType}`;
  // What the summary route needs to cast the same return again: the year and place shown, and the settings.
  const summaryBody = useMemo(
    () =>
      typeof state === "object"
        ? { ...solarReturnRequest(birthData, state.year, place), ...settings }
        : { ...birthData, ...settings },
    [birthData, state, place, settings]
  );
  const { houseSystem, nodeType } = settings;
  const shownSummary =
    summaries[`${language}-${returnKey}-${forSelf}`] ??
    summaryFor(saved?.summary, { language, houseSystem, nodeType, forSelf });
  useEffect(() => {
    onResult?.(
      typeof state === "object" && !pending
        ? {
            solarReturn: state,
            placeName: place?.displayName ?? null,
            ...(shownSummary && { summary: { language, data: shownSummary, houseSystem, nodeType, forSelf } }),
            saved,
          }
        : null
    );
    // Nothing is shown once this goes (another person's details, or back to the form), so nothing can be saved.
    return () => onResult?.(null);
  }, [state, pending, place, shownSummary, saved, language, houseSystem, nodeType, forSelf, onResult]);

  return (
    <ChartExplainContext.Provider value={false}>
      <div className="space-y-10">
        <p className="font-sans text-sm leading-relaxed text-arcana-mist">{t.intro(forSelf)}</p>

        <Card className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-col gap-2">
            <label htmlFor={yearId} className={label}>
              {t.year}
            </label>
            <div className="relative w-36">
              <select
                id={yearId}
                // The native arrow ignores the dark theme, so it's replaced by the chevron below.
                className={inputVariants({ className: "min-h-11 cursor-pointer appearance-none pr-11" })}
                value={shownYear ?? ""}
                disabled={shownYear === undefined && state === "loading"}
                onChange={(event) => chooseYear(Number(event.target.value))}
              >
                {shownYear === undefined && <option value="" />}
                {years.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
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

          <div className="flex flex-col gap-2">
            <span className={label}>{t.place}</span>
            <div className="flex flex-wrap items-center gap-x-4">
              <p className="font-sans text-sm text-arcana-parchment/90">
                {place?.displayName ?? birthData.birthPlace}
                {!place && <span className="text-arcana-muted"> ({t.birthplace})</span>}
              </p>
              <button
                type="button"
                aria-expanded={changingPlace}
                onClick={() => setChangingPlace((open) => !open)}
                className={textAction}
              >
                {t.changePlace}
              </button>
              {place && (
                <button type="button" onClick={() => choosePlace(null)} className={textAction}>
                  {t.useBirthplace}
                </button>
              )}
            </div>
            {changingPlace && (
              <>
                <PlaceSearch
                  id="solar-return-place"
                  placeholder={t.placeLabel}
                  describedBy="solar-return-place-help"
                  onSelect={choosePlace}
                  onClear={() => {}}
                />
                <p id="solar-return-place-help" className="font-sans text-xs text-arcana-muted">
                  {t.placeHelp}
                </p>
              </>
            )}
          </div>
          {typeof shown === "object" && saveAction}
        </Card>

        {shown === "loading" && <LoadingSpinner label={t.loading} />}

        {shown === "error" && (
          <div className="text-center" role="alert">
            <p className="mb-6 font-sans text-sm text-arcana-mist">{t.error}</p>
            <Button variant="ghost" shape="pill" onClick={retry}>
              {t.retry}
            </Button>
          </div>
        )}

        {typeof shown === "object" && summaryEnabled && (
          <ReturnSummary
            // Another year, place or chart setting starts over, so the summary always matches the chart shown.
            key={returnKey}
            body={summaryBody}
            birthData={birthData}
            shown={shownSummary}
            onResolved={(data, summaryLanguage) =>
              setSummaries((all) => ({ ...all, [`${summaryLanguage}-${returnKey}-${forSelf}`]: data }))
            }
          />
        )}

        {typeof shown === "object" && (
          <SolarReturnChart
            solarReturn={shown}
            comparison={shown.comparison}
            settings={settings}
            onSettingsChange={onSettingsChange}
          />
        )}

        {typeof shown === "object" && summaryEnabled && shownSummary && (
          <p className="font-sans text-xs text-arcana-muted">
            * {summaryCopy.disclaimer} {base.summary.privacy}
          </p>
        )}
      </div>
    </ChartExplainContext.Provider>
  );
}

/** "Describe this year in plain words": asked for by the reader, for the return and settings shown. */
function ReturnSummary({
  body,
  birthData,
  shown,
  onResolved,
}: {
  body: object;
  birthData: BirthData;
  shown?: SummaryResponse;
  onResolved: (data: SummaryResponse, language: Language) => void;
}) {
  const { language } = usePersonLanguage();
  const forSelf = useContext(ForSelfContext);
  const { summary } = solarReturnCopy[language];
  return (
    <Card>
      <SummaryOnRequest
        birthData={birthData}
        body={body}
        endpoint="/api/solar-return/summary"
        copy={forSelf ? summary : summary.other}
        shown={shown}
        onResolved={onResolved}
        embedded
      />
    </Card>
  );
}

/**
 * A solar return on screen, or opened from the journal: its moment, wheel and positions. With the
 * comparison (on screen; the journal keeps no birth details) a switch also shows it against the
 * birth chart, one wheel at a time.
 */
export function SolarReturnChart({
  solarReturn,
  comparison,
  settings,
  onSettingsChange,
}: {
  solarReturn: SolarReturn;
  comparison?: SolarReturnComparison;
  settings: ChartSettings;
  onSettingsChange: (settings: ChartSettings) => void;
}) {
  const { language, locale, t: base } = usePersonLanguage();
  const forSelf = useContext(ForSelfContext);
  const t = solarReturnCopy[language];
  const chart = useMemo(() => chartView(solarReturn.chart, settings), [solarReturn, settings]);
  // Kept across years and places, so the reader can compare them in the view they chose.
  const [mode, setMode] = useState<"year" | "compare">("year");
  const comparing = Boolean(comparison) && mode === "compare";
  return (
    <ChartExplainContext.Provider value={false}>
      <div className="space-y-10">
        <div>
          <h2 className="mb-1 font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted">
            {t.momentLabel}
          </h2>
          <p className="font-serif text-lg text-arcana-parchment">
            {formatReturnMoment(solarReturn.moment, solarReturn.timezone, locale)}
          </p>
          {solarReturn.approximate && (
            <p
              role="note"
              className="mt-3 rounded-lg border border-arcana-accent/20 bg-arcana-accent/5 px-4 py-3 font-sans text-xs leading-relaxed text-arcana-parchment/80"
            >
              {t.approximate}
            </p>
          )}
        </div>

        {comparison && (
          <div
            role="group"
            aria-label={t.compare.view}
            className="mx-auto grid max-w-md grid-cols-2 rounded-xl border border-arcana-accent/20"
          >
            {(["year", "compare"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                onClick={() => setMode(option)}
                className="min-h-11 cursor-pointer px-2 py-2 font-sans text-xs font-medium uppercase tracking-wide text-arcana-mist first:rounded-l-[11px] last:rounded-r-[11px] hover:text-arcana-parchment focus-ring focus-visible:z-10 aria-pressed:bg-arcana-accent/15 aria-pressed:text-arcana-accent"
              >
                {option === "year" ? t.compare.thisYear : t.compare.against(forSelf)}
              </button>
            ))}
          </div>
        )}

        {comparing && comparison ? (
          <AgainstBirthChart chart={chart} comparison={comparison} settings={settings} />
        ) : (
          <figure>
            <ChartWheel chart={chart} label={chart.houses ? t.wheelLabel : t.wheelLabelNoHouses} />
            <figcaption className="mt-3 text-center font-sans text-xs text-arcana-muted">
              {chart.angles ? base.chart.wheelLegend : base.chart.wheelLegendNoHouses}
            </figcaption>
          </figure>
        )}

        <ChartSettingsPanel
          settings={settings}
          onChange={onSettingsChange}
          hasHouses={Boolean(chart.houses)}
          idPrefix="solar-return"
        />
        {!comparing && (
          <>
            {!chart.houses && (
              <p
                role="note"
                className="rounded-lg border border-arcana-accent/20 bg-arcana-accent/5 px-4 py-3 font-sans text-xs leading-relaxed text-arcana-parchment/80"
              >
                {t.noHouses}
              </p>
            )}
            <Planets chart={chart} idPrefix="solar-return" />
            {chart.angles && chart.houses && <AnglesAndHouses chart={chart} idPrefix="solar-return" />}
            <Aspects chart={chart} idPrefix="solar-return" />
          </>
        )}
        <Terms />
      </div>
    </ChartExplainContext.Provider>
  );
}

/** How many of the tightest aspects the highlights show; the rest are folded below. */
const HIGHLIGHT_ASPECTS = 3;

/**
 * The return read against the birth chart (#22): the two-chart wheel, then the highlights (the
 * year's focus, where its Ascendant falls and the tightest aspects), the year grouped by birth
 * house, and every aspect folded away.
 */
function AgainstBirthChart({
  chart,
  comparison,
  settings,
}: {
  chart: ChartView;
  comparison: SolarReturnComparison;
  settings: ChartSettings;
}) {
  const { copy, language, names, t: base } = usePersonLanguage();
  const forSelf = useContext(ForSelfContext);
  const t = solarReturnCopy[language].compare;
  const overlay = useMemo(() => returnOverlay(chart, comparison, settings), [chart, comparison, settings]);
  const { natal } = overlay;
  const theme = (n: number) => houseTheme(n, language, forSelf);

  // The year's angles and planets by the birth house they fall in, in house order.
  const byHouse = useMemo(() => {
    if (!overlay.planetsInNatal) return null;
    const groups = new Map<number, string[]>();
    const add = (house: number, label: string) => groups.set(house, [...(groups.get(house) ?? []), label]);
    if (overlay.anglesInNatal) {
      add(overlay.anglesInNatal.ascendant, t.ascendant);
      add(overlay.anglesInNatal.midheaven, t.midheaven);
    }
    for (const { planet, house } of overlay.planetsInNatal) add(house, names(planet));
    return [...groups.entries()].sort(([a], [b]) => a - b);
  }, [overlay, names, t]);

  return (
    <section aria-labelledby="solar-return-compare" className="space-y-8">
      <div>
        <h2 id="solar-return-compare" className={groupTitle}>
          {t.title}
        </h2>
        <p className="mt-2 font-sans text-sm leading-relaxed text-arcana-mist">{t.intro(forSelf)}</p>
      </div>

      <figure>
        <BiWheel
          inner={natal}
          outer={chart}
          aspects={overlay.aspects.map(({ id, returnPlanet, natalPlanet, aspect }) => ({
            id,
            outer: returnPlanet,
            inner: natalPlanet,
            aspect,
          }))}
          label={t.wheelLabel}
        />
        <figcaption className="mt-3 text-center font-sans text-xs text-arcana-muted">
          {natal.angles ? t.wheelLegend : chart.angles ? t.wheelLegendReturnAngles : t.wheelLegendNoHouses}
        </figcaption>
      </figure>

      <section aria-labelledby="solar-return-highlights">
        <h3 id="solar-return-highlights" className={sectionTitle}>
          {t.highlights}
        </h3>
        <div className={`${panel} space-y-4 font-sans text-sm leading-relaxed text-arcana-parchment/90`}>
          {overlay.focusHouse && (
            <p>
              <span className="mr-1.5 text-arcana-accent" aria-hidden>
                {PLANET_SYMBOLS.Sun}
              </span>
              {t.focusText(ordinal(overlay.focusHouse, language), theme(overlay.focusHouse))}
              {!chart.birthTimeKnown && (
                <>
                  {" "}
                  <ApproximateMark />
                  <span className="mt-1 block text-xs text-arcana-muted">{t.focusApproximate}</span>
                </>
              )}
            </p>
          )}
          {overlay.anglesInNatal && (
            <p>
              <span className="mr-1.5 font-medium text-arcana-accent" aria-hidden>
                AC
              </span>
              {t.ascendantIn(
                ordinal(overlay.anglesInNatal.ascendant, language),
                theme(overlay.anglesInNatal.ascendant)
              )}
            </p>
          )}
          <div>
            <h4 className="mb-1 text-xs text-arcana-muted">{t.tightest}</h4>
            {overlay.aspects.length === 0 ? (
              <p className="text-arcana-mist">{t.noAspects}</p>
            ) : (
              <CrossAspectList aspects={overlay.aspects.slice(0, HIGHLIGHT_ASPECTS)} natal={natal} />
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="solar-return-natal-houses">
        <h3 id="solar-return-natal-houses" className={sectionTitle}>
          {t.inNatalHouses}
        </h3>
        <div className={panel}>
          {byHouse ? (
            <>
              <p className="mb-2 font-sans text-xs leading-relaxed text-arcana-muted">
                {t.inNatalHousesNote}
                {natal.houses?.fallback &&
                  ` ${base.chart.fallbackNote.replace("{system}", base.chart.houseSystems[natal.houses.requested].label)}`}
              </p>
              <ul className="divide-y divide-arcana-accent/10 font-sans text-sm">
                {byHouse.map(([house, bodies]) => (
                  <li key={house} className="py-2">
                    <span className="text-arcana-mist">{copy.houseLabel(ordinal(house, language))}</span>
                    <span className="text-arcana-parchment/90"> · {bodies.join(", ")}</span>
                    <span className="block text-xs text-arcana-muted">{theme(house)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p role="note" className="font-sans text-sm leading-relaxed text-arcana-mist">
              {t.noNatalHouses(natal.birthTimeKnown)}
            </p>
          )}
        </div>
      </section>

      {overlay.aspects.length > 0 && (
        <Disclosure variant="card" summary={t.allAspects(overlay.aspects.length)}>
          <CrossAspectList aspects={overlay.aspects} natal={natal} />
          <p className="mt-3 font-sans text-xs text-arcana-muted">{t.aspectsNote}</p>
        </Disclosure>
      )}
    </section>
  );
}

/** Aspects from the year's planets to the birth planets, with their orbs. */
function CrossAspectList({ aspects, natal }: { aspects: CrossAspect[]; natal: ChartView }) {
  const { language, locale, names, t: base } = usePersonLanguage();
  const t = solarReturnCopy[language].compare;
  return (
    <ul className="divide-y divide-arcana-accent/10">
      {aspects.map(({ id, returnPlanet, natalPlanet, aspect }) => (
        <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 font-sans text-sm">
          <span className="text-arcana-parchment/90">
            {t.returnPlanet(names(returnPlanet))}{" "}
            <span className={ASPECT_COLORS[aspect.type]}>
              <span aria-hidden>{ASPECT_SYMBOLS[aspect.type]} </span>
              {names(aspect.type)}
            </span>{" "}
            {t.natalPlanet(names(natalPlanet))}
            {chartApproximate(natal, returnPlanet, natalPlanet) && (
              <>
                {" "}
                <ApproximateMark />
              </>
            )}
          </span>
          <span className="text-xs text-arcana-muted">
            {aspect.orb.toLocaleString(locale)}° {base.terms.orb}
          </span>
        </li>
      ))}
    </ul>
  );
}

function samePlace(a: ReturnPlace | null, b: ReturnPlace | null): boolean {
  return a === b || (a !== null && b !== null && a.lat === b.lat && a.lon === b.lon && a.displayName === b.displayName);
}
