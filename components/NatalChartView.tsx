"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChartWheel from "@/components/ChartWheel";
import LoadingSpinner from "@/components/LoadingSpinner";
import SummaryCard from "@/components/SummaryCard";
import { define, type GlossaryTerm } from "@/lib/glossary";
import { formatDegree, toZodiacDegree } from "@/lib/natal/format";
import { houseTheme, ordinal } from "@/lib/natal/interpretations";
import { ASPECT_COLORS, ASPECT_SYMBOLS, NODE_SYMBOLS, PLANET_SYMBOLS, SIGN_SYMBOLS } from "@/lib/symbols";
import { chartView, DEFAULT_SETTINGS, HOUSE_SYSTEM_IDS, NODE_TYPES } from "@/lib/natal/view";
import { translations } from "@/lib/translations";
import type { BirthData, ChartResponse, ChartSettings, ChartView, NatalChart } from "@/types";

const t = translations.en.chart;

const sectionTitle =
  "mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-mist/80";
const panel = "rounded-xl border border-arcana-gold/10 bg-arcana-ink/40 px-5 py-4";

/**
 * The birth chart for the submitted birth data. Fetched once, when the tab is
 * first opened. The Gemini summary is only requested when the reader asks.
 */
export default function NatalChartView({
  birthData,
  summaryEnabled,
}: {
  birthData: BirthData;
  summaryEnabled: boolean;
}) {
  const [state, setState] = useState<NatalChart | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  // Kept in memory only, like the birth data; every option is already in the response.
  const [settings, setSettings] = useState<ChartSettings>(DEFAULT_SETTINGS);
  const view = useMemo(
    () => (typeof state === "object" ? chartView(state, settings) : null),
    [state, settings]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/chart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(birthData),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as ChartResponse | null;
        if (!res.ok || !json?.data) throw new Error(json?.error);
        setState(json.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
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
        <button
          onClick={retry}
          className="rounded-full border border-arcana-gold/30 px-6 py-2.5 font-sans text-sm text-arcana-parchment hover:bg-arcana-gold/10"
        >
          {t.retry}
        </button>
      </div>
    );
  }

  if (!view) return null;
  const chart = view;
  return (
    <div className="space-y-10">
      <p className="font-sans text-sm leading-relaxed text-arcana-mist">{t.intro}</p>

      {summaryEnabled && (
        // A new house system or node type starts over, so the summary always matches the chart shown.
        <ChartSummary
          key={`${settings.houseSystem}-${settings.nodeType}`}
          birthData={birthData}
          settings={settings}
        />
      )}

      <figure>
        <ChartWheel chart={chart} label={chart.houses ? t.wheelLabel : t.wheelLabelNoHouses} />
        <figcaption className="mt-3 text-center font-sans text-xs text-arcana-mist/80">
          {chart.angles ? t.wheelLegend : t.wheelLegendNoHouses}
        </figcaption>
      </figure>

      <ChartSettingsPanel settings={settings} onChange={setSettings} hasHouses={Boolean(chart.houses)} />
      <ChartNotes chart={chart} />
      <Planets chart={chart} />
      {chart.angles && chart.houses && <AnglesAndHouses chart={chart} />}
      <Aspects chart={chart} />
      <Terms />
    </div>
  );
}

type SummaryState = "idle" | "requested" | "failed";

/**
 * On-demand Gemini summary. Pressing the button replaces it with the card, so
 * focus moves to the container while it loads; a failure is announced and
 * focus moves to its "Try again" button.
 */
function ChartSummary({ birthData, settings }: { birthData: BirthData; settings: ChartSettings }) {
  const [state, setState] = useState<SummaryState>("idle");
  const [attempt, setAttempt] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const copy = translations.en.chartSummary;
  const body = useMemo(() => ({ ...birthData, ...settings }), [birthData, settings]);

  useEffect(() => {
    if (state === "requested") container.current?.focus();
    if (state === "failed") retryButton.current?.focus();
  }, [state]);

  return (
    <div ref={container} tabIndex={-1} className="focus:outline-none">
      {state === "idle" && (
        <div className="text-center">
          <button
            onClick={() => setState("requested")}
            className="rounded-full border border-arcana-gold/30 px-5 py-2 font-sans text-sm text-arcana-parchment hover:bg-arcana-gold/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-arcana-gold"
          >
            {copy.button}
          </button>
        </div>
      )}
      {state === "requested" && (
        <SummaryCard
          key={attempt}
          birthData={birthData}
          body={body}
          endpoint="/api/chart/summary"
          copy={copy}
          onUnavailable={() => setState("failed")}
        />
      )}
      <div role="status" aria-live="polite">
        {state === "failed" && (
          <div className="rounded-xl border border-arcana-gold/15 bg-arcana-ink/80 p-5 text-center">
            <p className="mb-4 font-sans text-sm text-arcana-mist">{copy.unavailable}</p>
            <button
              ref={retryButton}
              onClick={() => {
                setAttempt((n) => n + 1);
                setState("requested");
              }}
              className="rounded-full border border-arcana-gold/30 px-5 py-2 font-sans text-sm text-arcana-parchment hover:bg-arcana-gold/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-arcana-gold"
            >
              {t.retry}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function houseSystemNote(chart: ChartView): string {
  const houses = chart.houses;
  if (!houses) return "";
  const { label } = t.houseSystems[houses.requested];
  if (houses.fallback) return t.fallbackNote.replace("{system}", label);
  return t.houseNote
    .replace("{system}", label)
    .replace("{description}", t.houseSystems[houses.system].description);
}

/**
 * Expert options, collapsed by default so they don't get in a beginner's way.
 * Every option is already in the /api/chart response, so switching is instant.
 */
function ChartSettingsPanel({
  settings,
  onChange,
  hasHouses,
}: {
  settings: ChartSettings;
  onChange: (settings: ChartSettings) => void;
  hasHouses: boolean;
}) {
  const option =
    "flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-arcana-gold/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-arcana-gold";
  return (
    <details className="rounded-xl border border-arcana-gold/10 bg-arcana-ink/40 px-5 py-4 font-sans text-sm">
      <summary className="cursor-pointer font-medium text-arcana-parchment/80 hover:text-arcana-parchment focus-visible:outline focus-visible:outline-arcana-gold/50">
        {t.settings.title}
      </summary>
      <p className="mt-3 text-xs leading-relaxed text-arcana-mist/80">{t.settings.hint}</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <fieldset
          disabled={!hasHouses}
          aria-describedby={hasHouses ? undefined : "house-system-hint"}
        >
          <legend className="mb-2 text-xs font-medium uppercase tracking-widest text-arcana-mist/80">
            {t.settings.houseSystem}
          </legend>
          {!hasHouses && (
            <p id="house-system-hint" className="mb-2 text-xs text-arcana-mist">
              {t.settings.needsBirthTime}
            </p>
          )}
          {HOUSE_SYSTEM_IDS.map((id) => (
            // Only the unavailable options are dimmed; the hint above stays at full contrast.
            <label key={id} className={hasHouses ? option : `${option} cursor-not-allowed opacity-60`}>
              <input
                type="radio"
                name="house-system"
                value={id}
                checked={settings.houseSystem === id}
                onChange={() => onChange({ ...settings, houseSystem: id })}
                className="mt-1 accent-arcana-gold"
              />
              <span className="text-arcana-parchment/90">
                {t.houseSystems[id].label}
                {id === DEFAULT_SETTINGS.houseSystem && (
                  <span className="text-xs text-arcana-mist/80"> (default)</span>
                )}
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-xs font-medium uppercase tracking-widest text-arcana-mist/80">
            {t.settings.node}
          </legend>
          {NODE_TYPES.map((id) => (
            <label key={id} className={option}>
              <input
                type="radio"
                name="node-type"
                value={id}
                checked={settings.nodeType === id}
                onChange={() => onChange({ ...settings, nodeType: id })}
                className="mt-1 accent-arcana-gold"
              />
              <span className="text-arcana-parchment/90">
                {t.nodeTypes[id].label}
                <span className="block text-xs text-arcana-mist/80">{t.nodeTypes[id].description}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>
    </details>
  );
}

function ChartNotes({ chart }: { chart: ChartView }) {
  if (chart.houses) return null;
  return (
    <p
      role="note"
      className="rounded-lg border border-arcana-gold/20 bg-arcana-gold/5 px-4 py-3 font-sans text-xs leading-relaxed text-arcana-parchment/80"
    >
      {/* A known time without houses means the birthplace timezone was not found. */}
      {chart.birthTimeKnown ? t.noTimezone : t.noTime}
    </p>
  );
}

function Planets({ chart }: { chart: ChartView }) {
  return (
    <section aria-labelledby="chart-planets">
      <h2 id="chart-planets" className={sectionTitle}>
        {t.planets}
      </h2>
      <ul className={`${panel} divide-y divide-arcana-gold/10 py-1`}>
        {chart.planets.map((planet) => {
          const position = toZodiacDegree(planet.longitude);
          return (
            <li key={planet.planet} className="py-3">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-sans text-sm">
                <span className="w-24 shrink-0 font-medium text-arcana-parchment">
                  <span className="mr-1.5 text-arcana-gold/70" aria-hidden>
                    {PLANET_SYMBOLS[planet.planet]}
                  </span>
                  {planet.planet}
                </span>
                <span className="text-arcana-parchment/80">
                  <span className="mr-1 text-arcana-mist/60" aria-hidden>
                    {SIGN_SYMBOLS[position.sign]}
                  </span>
                  {position.sign} {formatDegree(position)}
                </span>
                {planet.house && (
                  <span className="text-arcana-mist">
                    · {ordinal(planet.house)} {t.house}
                  </span>
                )}
                {planet.retrograde && (
                  <span className="rounded-full border border-arcana-mist/20 px-2 text-xs text-arcana-mist">
                    <span aria-hidden>℞ </span>
                    {t.retrograde}
                  </span>
                )}
              </div>
              <p className="mt-1 font-sans text-xs leading-relaxed text-arcana-mist/80">
                {define(planet.planet)}
                {planet.house && <> In the {ordinal(planet.house)} house: {houseTheme(planet.house)}.</>}
              </p>
            </li>
          );
        })}
        {[chart.nodes.north, chart.nodes.south].map(({ node, longitude, house }) => {
          const position = toZodiacDegree(longitude);
          return (
            <li key={node} className="py-3">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-sans text-sm">
                <span className="w-24 shrink-0 font-medium text-arcana-parchment">
                  <span className="mr-1.5 text-arcana-gold/70" aria-hidden>
                    {NODE_SYMBOLS[node]}
                  </span>
                  {node}
                </span>
                <span className="text-arcana-parchment/80">
                  <span className="mr-1 text-arcana-mist/60" aria-hidden>
                    {SIGN_SYMBOLS[position.sign]}
                  </span>
                  {position.sign} {formatDegree(position)}
                </span>
                {house && (
                  <span className="text-arcana-mist">
                    · {ordinal(house)} {t.house}
                  </span>
                )}
                <span className="text-xs text-arcana-mist/80">
                  ({t.nodeTypes[chart.nodeType].label.toLowerCase()})
                </span>
              </div>
              {node === "North Node" && (
                <p className="mt-1 font-sans text-xs leading-relaxed text-arcana-mist/80">
                  {define("lunar nodes")}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AnglesAndHouses({ chart }: { chart: ChartView }) {
  const { angles, houses } = chart;
  if (!angles || !houses) return null;
  const asc = toZodiacDegree(angles.ascendant);
  const mc = toZodiacDegree(angles.midheaven);

  return (
    <>
      <section aria-labelledby="chart-angles">
        <h2 id="chart-angles" className={sectionTitle}>
          {t.angles}
        </h2>
        <dl className={`${panel} space-y-3 font-sans text-sm`}>
          {[
            { label: t.ascendant, value: asc, term: "ascendant" as const },
            { label: t.midheaven, value: mc, term: "midheaven" as const },
          ].map(({ label, value, term }) => (
            <div key={term}>
              <dt className="text-arcana-mist">{label}</dt>
              <dd className="text-arcana-parchment/90">
                <span className="mr-1 text-arcana-mist/60" aria-hidden>
                  {SIGN_SYMBOLS[value.sign]}
                </span>
                {value.sign} {formatDegree(value)}
                <span className="mt-0.5 block text-xs text-arcana-mist/80">{define(term)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="chart-houses">
        <h2 id="chart-houses" className={sectionTitle}>
          {t.houses}
        </h2>
        <div className={panel}>
          <table className="w-full font-sans text-sm">
            <caption className="mb-3 text-left text-xs leading-relaxed text-arcana-mist/80">
              {houseSystemNote(chart)}
            </caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">House</th>
                <th scope="col">Starts at</th>
                <th scope="col">Area of life</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-arcana-gold/10">
              {houses.cusps.map((cusp, i) => {
                const start = toZodiacDegree(cusp);
                return (
                  <tr key={i}>
                    <th scope="row" className="w-12 py-2 pr-3 text-left font-medium text-arcana-parchment/80">
                      {ordinal(i + 1)}
                    </th>
                    <td className="whitespace-nowrap py-2 pr-3 text-arcana-parchment/80">
                      {start.sign} {formatDegree(start)}
                    </td>
                    <td className="py-2 text-xs text-arcana-mist/80">{houseTheme(i + 1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function Aspects({ chart }: { chart: ChartView }) {
  return (
    <section aria-labelledby="chart-aspects">
      <h2 id="chart-aspects" className={sectionTitle}>
        {t.aspects}
      </h2>
      <div className={panel}>
        {chart.aspects.length === 0 && chart.nodes.contacts.length === 0 ? (
          <p className="font-sans text-sm text-arcana-mist">{t.noAspects}</p>
        ) : (
          <ul className="divide-y divide-arcana-gold/10">
            {chart.aspects.map(({ id, planetA, planetB, aspect }) => (
              <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 font-sans text-sm">
                <span className="text-arcana-parchment/90">
                  {planetA}{" "}
                  <span className={ASPECT_COLORS[aspect.type]}>
                    <span aria-hidden>{ASPECT_SYMBOLS[aspect.type]} </span>
                    {aspect.type}
                  </span>{" "}
                  {planetB}
                </span>
                <span className="text-xs text-arcana-mist/80">{aspect.orb}° orb</span>
              </li>
            ))}
            {chart.nodes.contacts.map(({ id, planet, node, orb }) => (
              <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 font-sans text-sm">
                <span className="text-arcana-parchment/90">
                  {planet}{" "}
                  <span className={ASPECT_COLORS.conjunction}>
                    <span aria-hidden>{ASPECT_SYMBOLS.conjunction} </span>
                    conjunction
                  </span>{" "}
                  {node}
                </span>
                <span className="text-xs text-arcana-mist/80">{orb}° orb</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 font-sans text-xs text-arcana-mist/80">
          {t.orbsNote} {t.nodesNote.replace("{node}", t.nodeTypes[chart.nodeType].label.toLowerCase())}
        </p>
      </div>
    </section>
  );
}

const TERMS: GlossaryTerm[] = [
  "natal", "ascendant", "midheaven", "house", "retrograde", "orb",
  "lunar nodes", "true node", "mean node",
  "conjunction", "sextile", "square", "trine", "opposition",
];

function Terms() {
  return (
    <details className="rounded-xl border border-arcana-gold/10 bg-arcana-ink/40 px-5 py-4 font-sans text-sm">
      <summary className="cursor-pointer font-medium text-arcana-parchment/80 hover:text-arcana-parchment focus-visible:outline focus-visible:outline-arcana-gold/50">
        {translations.en.terms.toggle}
      </summary>
      <dl className="mt-3 space-y-2 border-l border-arcana-gold/15 pl-3 text-xs">
        {TERMS.map((term) => (
          <div key={term}>
            <dt className="font-medium capitalize text-arcana-parchment/80">{term}</dt>
            <dd className="leading-relaxed text-arcana-mist">{define(term)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
