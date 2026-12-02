"use client";

import { useState } from "react";
import Link from "next/link";
import BirthForm from "@/components/BirthForm";
import TransitCard from "@/components/TransitCard";
import HowToRead from "@/components/HowToRead";
import SummaryCard from "@/components/SummaryCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import type { BirthData, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";

/** `summaryEnabled` is decided on the server, so no summary is requested when Gemini is off. */
export default function TransitsView({ summaryEnabled }: { summaryEnabled: boolean }) {
  const [pageState, setPageState] = useState<PageState>("form");
  const [result, setResult] = useState<TransitResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [submittedData, setSubmittedData] = useState<BirthData | null>(null);

  async function handleFormSubmit(data: BirthData) {
    setSubmittedData(data);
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
              className="font-sans text-sm text-arcana-mist/50 hover:text-arcana-mist"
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
            <p className="font-sans text-sm text-arcana-mist/40">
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
                Your transits for {formatDate(new Date(result.calculatedFor))}
              </h1>
              {submittedData && (
                <p className="font-sans text-sm text-arcana-mist/50">
                  Born {formatDate(parseIsoDate(submittedData.birthDate))}
                  {submittedData.birthTime && <> at {submittedData.birthTime}</>}
                  {" "}· {submittedData.birthPlace}
                </p>
              )}
              {result.provider === "mock" && (
                <p
                  role="status"
                  className="mt-3 inline-block rounded-lg border border-arcana-gold/30 bg-arcana-gold/5 px-3 py-1.5 font-sans text-xs text-arcana-gold/80"
                >
                  We couldn&apos;t calculate your chart right now. The transits below are
                  sample data, not based on your birth details.
                </p>
              )}
            </div>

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
                  <p className="font-sans text-xs text-arcana-mist/30">
                    {result.transits.length} active transit{result.transits.length !== 1 ? "s" : ""}
                  </p>
                  <p className="font-sans text-xs text-arcana-mist/30">Sorted by intensity</p>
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
              <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-mist/30">
                Your natal positions
              </h2>
              <div className="rounded-xl border border-arcana-gold/10 bg-arcana-ink/40 px-5 py-4">
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                  {result.natalPositions.map((pos) => (
                    <div key={pos.planet} className="flex items-baseline gap-1.5">
                      <span className="w-16 shrink-0 font-sans text-xs text-arcana-mist/40">
                        {pos.planet}
                      </span>
                      <span className="font-sans text-xs font-medium text-arcana-parchment/70">
                        {pos.sign} {Math.floor(pos.degreeInSign)}°
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {result.provider === "ephemeris" && (
              <p className="mt-8 text-center font-sans text-xs text-arcana-mist/20">
                Calculated using real ephemeris data.
                {submittedData?.birthTime
                  ? " All positions are precise."
                  : " Without a birth time we assume local noon, so your Moon may be off by up to ~7°."}
              </p>
            )}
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
