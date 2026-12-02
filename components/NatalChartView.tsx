"use client";

import { useCallback, useEffect, useState } from "react";
import ChartWheel from "@/components/ChartWheel";
import LoadingSpinner from "@/components/LoadingSpinner";
import SummaryCard from "@/components/SummaryCard";
import { define, type GlossaryTerm } from "@/lib/glossary";
import { formatDegree, toZodiacDegree } from "@/lib/natal/format";
import { houseTheme, ordinal } from "@/lib/natal/interpretations";
import { ASPECT_COLORS, ASPECT_SYMBOLS, PLANET_SYMBOLS, SIGN_SYMBOLS } from "@/lib/symbols";
import { translations } from "@/lib/translations";
import type { BirthData, ChartResponse, NatalChart } from "@/types";

const t = translations.en.chart;

const sectionTitle =
  "mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-mist/40";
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
  const [summaryRequested, setSummaryRequested] = useState(false);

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

  const chart = state;
  return (
    <div className="space-y-10">
      <p className="font-sans text-sm leading-relaxed text-arcana-mist">{t.intro}</p>

      {summaryEnabled &&
        (summaryRequested ? (
          <SummaryCard
            birthData={birthData}
            endpoint="/api/chart/summary"
            copy={translations.en.chartSummary}
          />
        ) : (
          <div className="text-center">
            <button
              onClick={() => setSummaryRequested(true)}
              className="rounded-full border border-arcana-gold/30 px-5 py-2 font-sans text-sm text-arcana-parchment hover:bg-arcana-gold/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-arcana-gold"
            >
              {translations.en.chartSummary.button}
            </button>
          </div>
        ))}

      <figure>
        <ChartWheel chart={chart} label={chart.houses ? t.wheelLabel : t.wheelLabelNoHouses} />
        <figcaption className="mt-3 text-center font-sans text-xs text-arcana-mist/40">
          {chart.angles ? t.wheelLegend : t.wheelLegendNoHouses}
        </figcaption>
      </figure>

      <ChartNotes chart={chart} />
      <Planets chart={chart} />
      {chart.angles && chart.houses && <AnglesAndHouses chart={chart} />}
      <Aspects chart={chart} />
      <Terms />
    </div>
  );
}

function houseSystemNote(chart: NatalChart): string {
  return chart.houses?.system === "placidus" ? t.placidus : t.wholeSign;
}

function ChartNotes({ chart }: { chart: NatalChart }) {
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

function Planets({ chart }: { chart: NatalChart }) {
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
              <p className="mt-1 font-sans text-xs leading-relaxed text-arcana-mist/70">
                {define(planet.planet)}
                {planet.house && <> In the {ordinal(planet.house)} house: {houseTheme(planet.house)}.</>}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AnglesAndHouses({ chart }: { chart: NatalChart }) {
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
                <span className="mt-0.5 block text-xs text-arcana-mist/70">{define(term)}</span>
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
            <caption className="mb-3 text-left text-xs leading-relaxed text-arcana-mist/70">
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
                    <td className="py-2 text-xs text-arcana-mist/70">{houseTheme(i + 1)}</td>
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

function Aspects({ chart }: { chart: NatalChart }) {
  return (
    <section aria-labelledby="chart-aspects">
      <h2 id="chart-aspects" className={sectionTitle}>
        {t.aspects}
      </h2>
      <div className={panel}>
        {chart.aspects.length === 0 ? (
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
                <span className="text-xs text-arcana-mist/60">{aspect.orb}° orb</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 font-sans text-xs text-arcana-mist/40">{t.orbsNote}</p>
      </div>
    </section>
  );
}

const TERMS: GlossaryTerm[] = [
  "natal", "ascendant", "midheaven", "house", "retrograde", "orb",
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
