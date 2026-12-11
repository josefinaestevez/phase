"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Button, Card, Disclosure, cardVariants } from "@josefinaestevez/ui";
import ApproximateMark from "@/components/ApproximateMark";
import ChartWheel from "@/components/ChartWheel";
import ExplainSection from "@/components/ExplainSection";
import ExplanationsProvider from "@/components/ExplanationsProvider";
import { chartApproximate as approximate, chartSection } from "@/lib/explain-sections";
import { withExplanation, type ExplainTarget, type Explanations } from "@/lib/explanations";
import { explainCopy } from "@/lib/explain-copy";
import LoadingSpinner from "@/components/LoadingSpinner";
import SummaryOnRequest from "@/components/SummaryOnRequest";
import { define, type GlossaryTerm } from "@/lib/glossary";
import GlossaryLink from "@/components/GlossaryLink";
import { formatDegree, toZodiacDegree } from "@/lib/natal/format";
import { houseTheme, ordinal } from "@/lib/natal/interpretations";
import { birthDetailsKey, summaryFor, type SavedChartSummary } from "@/lib/journal";
import { findSavedChartSummary } from "@/lib/readings/requests";
import { saveChartSummary } from "@/lib/supabase/profiles";
import { READING_REQUEST_TIMEOUT_MS } from "@/lib/reading-request";
import { ASPECT_COLORS, ASPECT_SYMBOLS, NODE_SYMBOLS, PLANET_SYMBOLS, SIGN_SYMBOLS } from "@/lib/symbols";
import { chartView, DEFAULT_SETTINGS, HOUSE_SYSTEM_IDS, NODE_TYPES } from "@/lib/natal/view";
import type { Translations } from "@/lib/translations";
import { ForSelfContext, usePersonLanguage } from "@/components/ForSelf";
import type { Language } from "@/lib/language";
import type { SummaryResponse } from "@/lib/schemas";
import type { BirthData, ChartResponse, ChartSettings, ChartView, NatalChart } from "@/types";

const sectionTitle = "mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted";
const panel = cardVariants({ variant: "muted", className: "px-5 py-4 sm:px-5 sm:py-4" });

/**
 * The birth chart for the submitted birth data. Fetched once, when the tab is
 * first opened. The Gemini summary is only requested when the reader asks.
 */
export default function NatalChartView({
  owner,
  personId,
  peopleKnown,
  birthData,
  summaryEnabled,
  settings,
  onSettingsChange,
}: {
  /** The signed-in account and the saved person these details belong to, if any: their summary is kept. */
  owner?: string;
  personId?: string;
  /** Whether it's settled who is signed in and who they've saved, so a missing personId means nobody. */
  peopleKnown: boolean;
  birthData: BirthData;
  summaryEnabled: boolean;
  settings: ChartSettings;
  onSettingsChange: (settings: ChartSettings) => void;
}) {
  const {
    language,
    t: { chart: t, chartSummary, summary: summaryT },
  } = usePersonLanguage();
  const forSelf = useContext(ForSelfContext);
  const [state, setState] = useState<NatalChart | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  // New details (another person, or a birth time just added): show the spinner, not the old chart.
  const [chartFor, setChartFor] = useState(birthData);
  // Summaries the reader asked for, per language and settings, so switching back shows them again
  // instead of asking Gemini twice. New details start over.
  const [summaries, setSummaries] = useState<Record<string, SummaryResponse>>({});
  // "Explain this" paragraphs, likewise kept per section, language, settings and wording (#23).
  const [explanations, setExplanations] = useState<Explanations>({});
  // What the saved person already has, and for whom and which details that was asked.
  const [lookup, setLookup] = useState<{ key: string; summary: SavedChartSummary | null }>();
  // The summary button was offered with nobody saved: it stays, with any summary being written.
  const [offered, setOffered] = useState(false);
  if (peopleKnown && !personId && !offered && typeof state === "object") setOffered(true);
  if (chartFor !== birthData) {
    setChartFor(birthData);
    setState("loading");
    setSummaries({});
    setExplanations({});
    setOffered(false);
  }
  const lookupKey = owner && personId ? `${owner}|${personId}|${birthDetailsKey(birthData)}` : undefined;
  const looked = lookupKey && lookup?.key === lookupKey ? lookup : undefined;
  useEffect(() => {
    if (!owner || !personId || !lookupKey || !summaryEnabled) return;
    let active = true;
    findSavedChartSummary(owner, personId, birthData).then((summary) => {
      if (active) setLookup({ key: lookupKey, summary });
    });
    return () => {
      active = false;
    };
  }, [owner, personId, birthData, lookupKey, summaryEnabled]);
  const settingsKey = `${settings.houseSystem}-${settings.nodeType}`;
  const view = useMemo(() => (typeof state === "object" ? chartView(state, settings) : null), [state, settings]);
  const explainBody = useMemo(
    () => (summaryEnabled ? { ...birthData, ...settings } : null),
    [summaryEnabled, birthData, settings]
  );
  const keepExplanation = useCallback(
    (key: string, explanationLanguage: Language, text: string) =>
      setExplanations((all) => withExplanation(all, key, explanationLanguage, text)),
    []
  );

  const { houseSystem, nodeType } = settings;
  const asked = summaries[`${language}-${settingsKey}-${forSelf}`];
  const shownSummary = asked ?? summaryFor(looked?.summary ?? undefined, { language, houseSystem, nodeType, forSelf });
  // Kept on the person without asking, also when they're saved after the summary was written.
  useEffect(() => {
    if (!owner || !personId || !asked) return;
    const detailsKey = birthDetailsKey(birthData);
    void saveChartSummary(owner, personId, birthData, {
      language,
      data: asked,
      houseSystem,
      nodeType,
      forSelf,
      detailsKey,
    });
  }, [owner, personId, asked, birthData, language, houseSystem, nodeType, forSelf]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), READING_REQUEST_TIMEOUT_MS);
    // A timeout should show the retry state; effect cleanup should stay silent.
    let active = true;
    fetch("/api/chart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(birthData),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as ChartResponse | null;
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
  }, [birthData, attempt]);

  const retry = useCallback(() => {
    setState("loading");
    setAttempt((n) => n + 1);
  }, []);

  if (state === "loading") return <LoadingSpinner label={t.loading} />;

  if (state === "error") {
    return (
      <div className="text-center" role="alert">
        <p className="mb-6 font-sans text-sm text-arcana-mist">{t.error}</p>
        <Button variant="ghost" shape="pill" onClick={retry}>
          {t.retry}
        </Button>
      </div>
    );
  }

  if (!view) return null;
  const chart = view;
  return (
    <ExplanationsProvider
      body={explainBody}
      texts={explanations}
      onResolved={keepExplanation}
      // Houses and wording change the paragraphs, so each settings and wording has its own.
      scope={`${settingsKey}|${forSelf ? "self" : "other"}`}
    >
      <div className="space-y-10">
        <p className="font-sans text-sm leading-relaxed text-arcana-mist">{t.intro}</p>

        {/* Held until the saved person's summary is known, so the button never offers what they have. */}
        {summaryEnabled && (offered || (peopleKnown && (!lookupKey || looked))) && (
          // A new house system or node type starts over, so the summary always matches the chart shown.
          <ChartSummary
            key={settingsKey}
            birthData={birthData}
            settings={settings}
            shown={shownSummary}
            onResolved={(data, summaryLanguage) =>
              setSummaries((all) => ({ ...all, [`${summaryLanguage}-${settingsKey}-${forSelf}`]: data }))
            }
          />
        )}

        <div>
          <figure>
            <ChartWheel chart={chart} label={chart.houses ? t.wheelLabel : t.wheelLabelNoHouses} />
            <figcaption className="mt-3 text-center font-sans text-xs text-arcana-muted">
              {chart.angles ? t.wheelLegend : t.wheelLegendNoHouses}
            </figcaption>
          </figure>
          <ChartExplain
            chart={chart}
            className="mt-2"
            context={explainCopy[language].wheelName}
            target={{ kind: "wheel" }}
          />
        </div>

        <ChartSettingsPanel settings={settings} onChange={onSettingsChange} hasHouses={Boolean(chart.houses)} />
        <Planets chart={chart} />
        {chart.angles && chart.houses && <AnglesAndHouses chart={chart} />}
        <Aspects chart={chart} />
        <Terms />
        {summaryEnabled && shownSummary && (
          <p className="font-sans text-xs text-arcana-muted">
            * {chartSummary.disclaimer} {summaryT.privacy}
          </p>
        )}
      </div>
    </ExplanationsProvider>
  );
}

/** "Describe my chart in plain words": asked for by the reader, for the settings shown. */
function ChartSummary({
  birthData,
  settings,
  shown,
  onResolved,
}: {
  birthData: BirthData;
  settings: ChartSettings;
  shown?: SummaryResponse;
  onResolved: (data: SummaryResponse, language: Language) => void;
}) {
  const {
    t: { chartSummary: copy },
  } = usePersonLanguage();
  const body = useMemo(() => ({ ...birthData, ...settings }), [birthData, settings]);
  return (
    <Card>
      <SummaryOnRequest
        birthData={birthData}
        body={body}
        endpoint="/api/chart/summary"
        copy={copy}
        shown={shown}
        onResolved={onResolved}
        embedded
      />
    </Card>
  );
}

function houseSystemNote(chart: ChartView, t: Translations["chart"]): string {
  const houses = chart.houses;
  if (!houses) return "";
  const { label } = t.houseSystems[houses.requested];
  if (houses.fallback) return t.fallbackNote.replace("{system}", label);
  return t.houseNote.replace("{system}", label).replace("{description}", t.houseSystems[houses.system].description);
}

/**
 * Expert options, collapsed by default so they don't get in a beginner's way.
 * Every option is already in the /api/chart response, so switching is instant.
 */
export function ChartSettingsPanel({
  settings,
  onChange,
  hasHouses,
  idPrefix = "chart",
  nodes = true,
}: {
  settings: ChartSettings;
  onChange: (settings: ChartSettings) => void;
  hasHouses: boolean;
  /** Offers the node type; off where the page shows no nodes (synastry). */
  nodes?: boolean;
  /** Keeps ids and radio names apart when two charts are mounted at once (the birth chart and the solar return). */
  idPrefix?: string;
}) {
  const {
    t: { chart: t },
  } = usePersonLanguage();
  const option =
    "flex min-h-11 cursor-pointer items-start gap-2 rounded-lg px-2 py-2.5 hover:bg-arcana-accent/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-arcana-accent";
  return (
    <Disclosure variant="card" summary={t.settings.title}>
      <p className="text-xs leading-relaxed text-arcana-muted">{t.settings.hint}</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <fieldset disabled={!hasHouses} aria-describedby={hasHouses ? undefined : `${idPrefix}-house-system-hint`}>
          <legend className="mb-2 text-xs font-medium uppercase tracking-widest text-arcana-muted">
            {t.settings.houseSystem}
          </legend>
          {!hasHouses && (
            <p id={`${idPrefix}-house-system-hint`} className="mb-2 text-xs text-arcana-mist">
              {t.settings.needsBirthTime}
            </p>
          )}
          {HOUSE_SYSTEM_IDS.map((id) => (
            // Only the unavailable options are dimmed; the hint above stays at full contrast.
            <label key={id} className={hasHouses ? option : `${option} cursor-not-allowed opacity-60`}>
              <input
                type="radio"
                name={`${idPrefix}-house-system`}
                value={id}
                checked={settings.houseSystem === id}
                onChange={() => onChange({ ...settings, houseSystem: id })}
                className="mt-1 accent-arcana-accent"
              />
              <span className="text-arcana-parchment/90">
                {t.houseSystems[id].label}
                {id === DEFAULT_SETTINGS.houseSystem && (
                  <span className="text-xs text-arcana-muted"> {t.settings.defaultOption}</span>
                )}
              </span>
            </label>
          ))}
        </fieldset>
        {nodes && (
          <fieldset>
            <legend className="mb-2 text-xs font-medium uppercase tracking-widest text-arcana-muted">
              {t.settings.node}
            </legend>
            {NODE_TYPES.map((id) => (
              <label key={id} className={option}>
                <input
                  type="radio"
                  name={`${idPrefix}-node-type`}
                  value={id}
                  checked={settings.nodeType === id}
                  onChange={() => onChange({ ...settings, nodeType: id })}
                  className="mt-1 accent-arcana-accent"
                />
                <span className="text-arcana-parchment/90">
                  {t.nodeTypes[id].label}
                  <span className="block text-xs text-arcana-muted">{t.nodeTypes[id].description}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
    </Disclosure>
  );
}

/** Whether the chart's sections offer "Explain this": off for charts other than the birth chart (the solar return). */
export const ChartExplainContext = createContext(true);

/** "Explain this" for a part of the chart, with the section built from the chart shown (lib/explain-sections.ts). */
function ChartExplain({
  chart,
  target,
  context,
  className,
}: {
  chart: ChartView;
  target: ExplainTarget;
  context: string;
  className?: string;
}) {
  const enabled = useContext(ChartExplainContext);
  const section = enabled ? chartSection(chart, target) : null;
  return section ? <ExplainSection className={className} context={context} target={target} section={section} /> : null;
}

export function Planets({ chart, idPrefix = "chart" }: { chart: ChartView; idPrefix?: string }) {
  const {
    copy,
    language,
    names,
    t: { chart: t },
  } = usePersonLanguage();
  return (
    <section aria-labelledby={`${idPrefix}-planets`}>
      <h2 id={`${idPrefix}-planets`} className={sectionTitle}>
        {t.planets}
      </h2>
      <ul
        className={cardVariants({
          variant: "muted",
          className: "divide-y divide-arcana-accent/10 px-5 py-1 sm:px-5 sm:py-1",
        })}
      >
        {chart.planets.map((planet) => {
          const position = toZodiacDegree(planet.longitude);
          return (
            <li key={planet.planet} className="py-3">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-sans text-sm">
                <span className="w-24 shrink-0 font-medium text-arcana-parchment">
                  <span className="mr-1.5 text-arcana-accent" aria-hidden>
                    {PLANET_SYMBOLS[planet.planet]}
                  </span>
                  {names(planet.planet)}
                </span>
                <span className="text-arcana-parchment/80">
                  <span className="mr-1 text-arcana-muted" aria-hidden>
                    {SIGN_SYMBOLS[position.sign]}
                  </span>
                  {names(position.sign)} {formatDegree(position)}
                </span>
                {planet.house && (
                  <span className="text-arcana-mist">· {copy.houseLabel(ordinal(planet.house, language))}</span>
                )}
                {planet.retrograde && (
                  <span className="rounded-full border border-arcana-mist/20 px-2 text-xs text-arcana-mist">
                    <span aria-hidden>℞ </span>
                    {t.retrograde}
                  </span>
                )}
                {approximate(chart, planet.planet) && <ApproximateMark badge />}
              </div>
              <p className="mt-1 font-sans text-xs leading-relaxed text-arcana-muted">
                {define(planet.planet, language)}
                {planet.house &&
                  ` ${copy.inHouse(ordinal(planet.house, language), houseTheme(planet.house, language))}`}
              </p>
              <ChartExplain
                chart={chart}
                context={names(planet.planet)}
                target={{ kind: "planet", planet: planet.planet }}
              />
            </li>
          );
        })}
        {[chart.nodes.north, chart.nodes.south].map(({ node, longitude, house }) => {
          const position = toZodiacDegree(longitude);
          return (
            <li key={node} className="py-3">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-sans text-sm">
                <span className="w-24 shrink-0 font-medium text-arcana-parchment">
                  <span className="mr-1.5 text-arcana-accent" aria-hidden>
                    {NODE_SYMBOLS[node]}
                  </span>
                  {names(node)}
                </span>
                <span className="text-arcana-parchment/80">
                  <span className="mr-1 text-arcana-muted" aria-hidden>
                    {SIGN_SYMBOLS[position.sign]}
                  </span>
                  {names(position.sign)} {formatDegree(position)}
                </span>
                {house && <span className="text-arcana-mist">· {copy.houseLabel(ordinal(house, language))}</span>}
                <span className="text-xs text-arcana-muted">({t.nodeTypes[chart.nodeType].label.toLowerCase()})</span>
              </div>
              {node === "North Node" && (
                <p className="mt-1 font-sans text-xs leading-relaxed text-arcana-muted">
                  {define("lunar nodes", language)}
                </p>
              )}
              {/* One explanation for both nodes, after the South Node: they're always read together. */}
              {node === "South Node" && (
                <ChartExplain chart={chart} context={names("lunar nodes")} target={{ kind: "nodes" }} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AnglesAndHouses({ chart, idPrefix = "chart" }: { chart: ChartView; idPrefix?: string }) {
  const {
    copy,
    language,
    names,
    t: { chart: t },
  } = usePersonLanguage();
  const { angles, houses } = chart;
  if (!angles || !houses) return null;
  const asc = toZodiacDegree(angles.ascendant);
  const mc = toZodiacDegree(angles.midheaven);

  return (
    <>
      <section aria-labelledby={`${idPrefix}-angles`}>
        <h2 id={`${idPrefix}-angles`} className={sectionTitle}>
          {t.angles}
        </h2>
        <div className={panel}>
          <dl className="space-y-3 font-sans text-sm">
            {[
              { label: t.ascendant, value: asc, term: "ascendant" as const },
              { label: t.midheaven, value: mc, term: "midheaven" as const },
            ].map(({ label, value, term }) => (
              <div key={term}>
                <dt className="text-arcana-mist">{label}</dt>
                <dd className="text-arcana-parchment/90">
                  <span className="mr-1 text-arcana-muted" aria-hidden>
                    {SIGN_SYMBOLS[value.sign]}
                  </span>
                  {names(value.sign)} {formatDegree(value)}
                  <span className="mt-0.5 block text-xs text-arcana-muted">{define(term, language)}</span>
                </dd>
              </div>
            ))}
          </dl>
          <ChartExplain chart={chart} className="mt-2" context={t.angles} target={{ kind: "angles" }} />
        </div>
      </section>

      <section aria-labelledby={`${idPrefix}-houses`}>
        <h2 id={`${idPrefix}-houses`} className={sectionTitle}>
          {t.houses}
        </h2>
        <div className={panel}>
          <table className="w-full font-sans text-sm">
            <caption className="mb-3 text-left text-xs leading-relaxed text-arcana-muted">
              {houseSystemNote(chart, t)}
            </caption>
            <thead className="sr-only">
              <tr>
                <th scope="col" className="capitalize">
                  {t.house}
                </th>
                <th scope="col" className="capitalize">
                  {t.cusp}
                </th>
                <th scope="col">{copy.areaOfLife}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-arcana-accent/10">
              {houses.cusps.map((cusp, i) => {
                const start = toZodiacDegree(cusp);
                return (
                  <tr key={i}>
                    <th scope="row" className="w-12 py-2 pr-3 text-left font-medium text-arcana-parchment/80">
                      {ordinal(i + 1, language)}
                    </th>
                    <td className="whitespace-nowrap py-2 pr-3 text-arcana-parchment/80">
                      {names(start.sign)} {formatDegree(start)}
                    </td>
                    <td className="py-2 text-xs text-arcana-muted">{houseTheme(i + 1, language)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ChartExplain chart={chart} className="mt-2" context={t.houses} target={{ kind: "houses" }} />
        </div>
      </section>
    </>
  );
}

export function Aspects({ chart, idPrefix = "chart" }: { chart: ChartView; idPrefix?: string }) {
  const {
    locale,
    names,
    t: { chart: t, terms },
  } = usePersonLanguage();
  return (
    <section aria-labelledby={`${idPrefix}-aspects`}>
      <h2 id={`${idPrefix}-aspects`} className={sectionTitle}>
        {t.aspects}
      </h2>
      <div className={panel}>
        {chart.aspects.length === 0 && chart.nodes.contacts.length === 0 ? (
          <p className="font-sans text-sm text-arcana-mist">{t.noAspects}</p>
        ) : (
          <ul className="divide-y divide-arcana-accent/10">
            {chart.aspects.map(({ id, planetA, planetB, aspect }) => (
              <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 font-sans text-sm">
                <span className="text-arcana-parchment/90">
                  {names(planetA)}{" "}
                  <span className={ASPECT_COLORS[aspect.type]}>
                    <span aria-hidden>{ASPECT_SYMBOLS[aspect.type]} </span>
                    {names(aspect.type)}
                  </span>{" "}
                  {names(planetB)}
                  {approximate(chart, planetA, planetB) && (
                    <>
                      {" "}
                      <ApproximateMark />
                    </>
                  )}
                </span>
                <span className="text-xs text-arcana-muted">
                  {aspect.orb.toLocaleString(locale)}° {terms.orb}
                </span>
              </li>
            ))}
            {chart.nodes.contacts.map(({ id, planet, node, orb }) => (
              <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 font-sans text-sm">
                <span className="text-arcana-parchment/90">
                  {names(planet)}{" "}
                  <span className={ASPECT_COLORS.conjunction}>
                    <span aria-hidden>{ASPECT_SYMBOLS.conjunction} </span>
                    {names("conjunction")}
                  </span>{" "}
                  {names(node)}
                  {approximate(chart, planet) && (
                    <>
                      {" "}
                      <ApproximateMark />
                    </>
                  )}
                </span>
                <span className="text-xs text-arcana-muted">
                  {orb.toLocaleString(locale)}° {terms.orb}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 font-sans text-xs text-arcana-muted">
          {t.orbsNote} {t.nodesNote.replace("{node}", t.nodeTypes[chart.nodeType].label.toLowerCase())}
        </p>
        <ChartExplain chart={chart} className="mt-2" context={t.aspects} target={{ kind: "aspects" }} />
      </div>
    </section>
  );
}

const TERMS = [
  "natal",
  "ascendant",
  "midheaven",
  "house",
  "retrograde",
  "orb",
  "lunar nodes",
  "true node",
  "mean node",
  "conjunction",
  "sextile",
  "square",
  "trine",
  "opposition",
] as const satisfies readonly GlossaryTerm[];

export function Terms() {
  const { language, names, t } = usePersonLanguage();
  return (
    <Disclosure variant="card" summary={t.terms.toggle}>
      <dl className="space-y-2 border-l border-arcana-accent/15 pl-3 text-xs">
        {TERMS.map((term) => (
          <div key={term}>
            <dt className="font-medium capitalize text-arcana-parchment/80">
              <GlossaryLink term={term} inline>
                {term === "natal" || term === "orb" ? t.terms[term] : names(term)}
              </GlossaryLink>
            </dt>
            <dd className="leading-relaxed text-arcana-mist">{define(term, language)}</dd>
          </div>
        ))}
      </dl>
    </Disclosure>
  );
}
