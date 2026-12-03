"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Button, Card, Header } from "@josefinaestevez/ui";
import Link from "next/link";
import BirthForm from "@/components/BirthForm";
import TransitCard from "@/components/TransitCard";
import HowToRead from "@/components/HowToRead";
import SummaryCard from "@/components/SummaryCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import NatalChartView from "@/components/NatalChartView";
import { PhaseLanguageSwitcher, useLanguage } from "./LanguageProvider";
import type { BirthData, TransitInputField, TransitResponse, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";
type ResultTab = "transits" | "chart";

const RESULT_TABS: ResultTab[] = ["transits", "chart"];

/** `summaryEnabled` is decided on the server, so no summary is requested when Gemini is off. */
export default function TransitsView({ summaryEnabled }: { summaryEnabled: boolean }) {
  const { copy, t, locale, names: name } = useLanguage();
  const tc = t.chart;
  const [pageState, setPageState] = useState<PageState>("form");
  const [result, setResult] = useState<TransitResult | null>(null);
  const [invalidField, setInvalidField] = useState<TransitInputField | null>(null);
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
    setPageState("form");
    setResult(null);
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
        items={[{ href: "/transits", label: copy.transits, active: true }]}
        actions={<PhaseLanguageSwitcher />}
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
              <BirthForm
                onSubmit={handleFormSubmit}
                isLoading={pageState === "loading"}
                invalidField={invalidField}
                onEdit={(field) => setInvalidField((current) => current === field ? null : current)}
                onInvalid={setInvalidField}
              />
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
                result.transits.length > 0 && <SummaryCard birthData={submittedData} />}

              {/* No transits edge case */}
              {result.transits.length === 0 ? (
                <Card className="p-8 text-center sm:p-8">
                  <p className="font-sans text-arcana-mist">
                    {copy.noTransits}
                  </p>
                </Card>
              ) : (
                <>
                  <HowToRead />
                  <div className="mb-4 flex items-center justify-between">
                    <p className="font-sans text-xs text-arcana-mist/80">
                      {copy.transitCount(result.transits.length.toLocaleString(locale), result.transits.length === 1)}
                    </p>
                    <p className="font-sans text-xs text-arcana-mist/80">{copy.sort}</p>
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
                  {copy.natalPositions}
                </h2>
                <Card variant="muted" className="px-5 py-4 sm:px-5 sm:py-4">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                    {result.natalPositions.map((pos) => (
                      <div key={pos.planet} className="flex items-baseline gap-1.5">
                        <span className="w-16 shrink-0 font-sans text-xs text-arcana-mist/80">
                          {name(pos.planet)}
                        </span>
                        <span className="font-sans text-xs font-medium text-arcana-parchment/70">
                          {name(pos.sign)} {Math.floor(pos.degreeInSign).toLocaleString(locale)}°
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
                <button
                  type="button"
                  onClick={() => {
                    openTab("chart", true);
                    window.scrollTo({ top: 0 });
                  }}
                  className="mt-3 font-sans text-sm text-arcana-accent/80 hover:text-arcana-accent focus:outline-none focus-visible:underline"
                >
                  {tc.openChart} →
                </button>
              </section>

              {result.provider === "ephemeris" && (
                <p className="mt-8 text-center font-sans text-xs text-arcana-mist/80">
                  {submittedData?.birthTime ? copy.precise : copy.approximate}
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
