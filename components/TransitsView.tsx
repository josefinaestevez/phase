"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import BirthForm from "@/components/BirthForm";
import TransitCard from "@/components/TransitCard";
import HowToRead from "@/components/HowToRead";
import SummaryCard from "@/components/SummaryCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import NatalChartView from "@/components/NatalChartView";
import { translations } from "@/lib/translations";
import type { BirthData, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";
type ResultTab = "transits" | "chart";

const RESULT_TABS: ResultTab[] = ["transits", "chart"];
const tc = translations.en.chart;

/** `summaryEnabled` is decided on the server, so no summary is requested when Gemini is off. */
export default function TransitsView({ summaryEnabled }: { summaryEnabled: boolean }) {
  const [pageState, setPageState] = useState<PageState>("form");
  const [result, setResult] = useState<TransitResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [submittedData, setSubmittedData] = useState<BirthData | null>(null);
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

  async function handleFormSubmit(data: BirthData) {
    setSubmittedData(data);
    setTab("transits");
    setChartOpened(false);
    setPageState("loading");
    setResult(null);
    setErrorMessage("");

    try {
      const res = await fetch("/api/transits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || json.error) {
        throw new Error(json?.error ?? "Something went wrong. Please try again.");
      }
      setResult(json.data);
      setPageState("results");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "An unexpected error occurred.");
      setPageState("error");
    }
  }

  function handleReset() {
    setPageState("form");
    setResult(null);
    setErrorMessage("");
    setSubmittedData(null);
    setTab("transits");
    setChartOpened(false);
  }

  return (
    <div className="min-h-screen bg-arcana-ink">
      {/* Top nav */}
      <header className="border-b border-arcana-gold/10 px-4 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link
            href="/"
            className="font-serif text-arcana-gold/60 tracking-[0.25em] uppercase text-sm hover:text-arcana-gold"
          >
            Phase
          </Link>
          {pageState !== "form" && (
            <button
              onClick={handleReset}
              className="font-sans text-sm text-arcana-mist/80 hover:text-arcana-mist"
            >
              ← New calculation
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-12">
        {/* FORM */}
        {pageState === "form" && (
          <div>
            <div className="mb-8 text-center">
              <h1 className="mb-2 font-serif font-light text-3xl text-arcana-parchment">
                Your transits for today
              </h1>
              <p className="font-sans text-arcana-mist">
                Enter your birth details to see what&apos;s active in your sky right now.
              </p>
            </div>
            <div className="rounded-2xl border border-arcana-gold/15 bg-arcana-ink/60 p-6 sm:p-8">
              <BirthForm onSubmit={handleFormSubmit} isLoading={false} />
            </div>
          </div>
        )}

        {/* LOADING */}
        {pageState === "loading" && (
          <div className="text-center">
            <LoadingSpinner label="Calculating your planetary transits..." />
            <p className="font-sans text-sm text-arcana-mist/80">
              Computing positions for today and your birth date.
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
              Something went wrong
            </h2>
            <p className="mb-6 font-sans text-sm text-arcana-mist">{errorMessage}</p>
            <button
              onClick={handleReset}
              className="rounded-full border border-arcana-gold/30 px-6 py-2.5 font-sans text-sm text-arcana-parchment hover:bg-arcana-gold/10"
            >
              Try again
            </button>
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
                  : `Your transits for ${formatDate(new Date(result.calculatedFor))}`}
              </h1>
              {submittedData && (
                <p className="font-sans text-sm text-arcana-mist/80">
                  Born {formatDate(parseIsoDate(submittedData.birthDate))}
                  {submittedData.birthTime && <> at {submittedData.birthTime}</>}
                  {" "}· {submittedData.birthPlace}
                </p>
              )}
              {result.provider === "mock" && tab === "transits" && (
                <p
                  role="status"
                  className="mt-3 inline-block rounded-lg border border-arcana-gold/30 bg-arcana-gold/5 px-3 py-1.5 font-sans text-xs text-arcana-gold/80"
                >
                  We couldn&apos;t calculate your chart right now. The transits below are
                  sample data, not based on your birth details.
                </p>
              )}
            </div>

            <div
              role="tablist"
              aria-label={tc.tabsLabel}
              className="mb-8 flex justify-center gap-1 rounded-full border border-arcana-gold/15 p-1 font-sans text-sm"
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
                  className={`flex-1 rounded-full px-4 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-arcana-gold ${
                    tab === id
                      ? "bg-arcana-gold/15 text-arcana-parchment"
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
                result.transits.length > 0 && <SummaryCard birthData={submittedData} />}

              {/* No transits edge case */}
              {result.transits.length === 0 ? (
                <div className="rounded-xl border border-arcana-gold/15 p-8 text-center">
                  <p className="font-sans text-arcana-mist">
                    No significant transits found for today. Check back soon.
                  </p>
                </div>
              ) : (
                <>
                  <HowToRead />
                  <div className="mb-4 flex items-center justify-between">
                    <p className="font-sans text-xs text-arcana-mist/80">
                      {result.transits.length} active transit{result.transits.length !== 1 ? "s" : ""}
                    </p>
                    <p className="font-sans text-xs text-arcana-mist/80">Sorted by intensity</p>
                  </div>
                  <div className="space-y-3">
                    {result.transits.map((transit) => (
                      <TransitCard key={transit.id} transit={transit} />
                    ))}
                  </div>
                </>
              )}

              {/* Natal positions */}
              <section className="mt-10">
                <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-mist/80">
                  Your natal positions
                </h2>
                <div className="rounded-xl border border-arcana-gold/10 bg-arcana-ink/40 px-5 py-4">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                    {result.natalPositions.map((pos) => (
                      <div key={pos.planet} className="flex items-baseline gap-1.5">
                        <span className="w-16 shrink-0 font-sans text-xs text-arcana-mist/80">
                          {pos.planet}
                        </span>
                        <span className="font-sans text-xs font-medium text-arcana-parchment/70">
                          {pos.sign} {Math.floor(pos.degreeInSign)}°
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    openTab("chart", true);
                    window.scrollTo({ top: 0 });
                  }}
                  className="mt-3 font-sans text-sm text-arcana-gold/80 hover:text-arcana-gold focus:outline-none focus-visible:underline"
                >
                  {tc.openChart} →
                </button>
              </section>

              {result.provider === "ephemeris" && (
                <p className="mt-8 text-center font-sans text-xs text-arcana-mist/80">
                  Calculated using real ephemeris data.
                  {submittedData?.birthTime
                    ? " All positions are precise."
                    : " Without a birth time we assume local noon, so your Moon may be off by up to ~7°."}
                </p>
              )}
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

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
