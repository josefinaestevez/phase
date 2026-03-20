"use client";

import { useState } from "react";
import Link from "next/link";
import BirthForm from "@/components/BirthForm";
import TransitCard from "@/components/TransitCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import type { BirthData, TransitResult } from "@/types";

type PageState = "form" | "loading" | "results" | "error";

export default function TransitsPage() {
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

      const json = await res.json();

      if (!res.ok || json.error) {
        throw new Error(json.error ?? "Something went wrong.");
      }

      setResult(json.data);
      setPageState("results");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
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
    <div className="min-h-screen bg-slate-950">
      {/* Top nav */}
      <header className="border-b border-slate-800/60 px-4 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <Link
            href="/"
            className="text-sm font-medium tracking-[0.2em] text-amber-400 uppercase hover:text-amber-300"
          >
            Phase
          </Link>
          {pageState !== "form" && (
            <button
              onClick={handleReset}
              className="text-sm text-slate-400 hover:text-slate-200"
            >
              ← New calculation
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-12">
        {/* FORM STATE */}
        {pageState === "form" && (
          <div>
            <div className="mb-8 text-center">
              <h1 className="mb-2 text-3xl font-light text-slate-100">
                Your transits for today
              </h1>
              <p className="text-slate-400">
                Enter your birth details to see what&apos;s active in your sky right now.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 sm:p-8">
              <BirthForm onSubmit={handleFormSubmit} isLoading={false} />
            </div>
          </div>
        )}

        {/* LOADING STATE */}
        {pageState === "loading" && (
          <div className="text-center">
            <LoadingSpinner label="Calculating your planetary transits..." />
            <p className="mt-4 text-sm text-slate-500">
              Computing positions for today and your birth date.
            </p>
          </div>
        )}

        {/* ERROR STATE */}
        {pageState === "error" && (
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-rose-800 bg-rose-950/50">
              <span className="text-rose-400 text-xl">!</span>
            </div>
            <h2 className="mb-2 text-xl font-light text-slate-100">
              Something went wrong
            </h2>
            <p className="mb-6 text-sm text-slate-400">{errorMessage}</p>
            <button
              onClick={handleReset}
              className="rounded-full bg-slate-800 px-6 py-2.5 text-sm text-slate-200 hover:bg-slate-700"
            >
              Try again
            </button>
          </div>
        )}

        {/* RESULTS STATE */}
        {pageState === "results" && result && (
          <div>
            {/* Results header */}
            <div className="mb-8 text-center">
              <h1 className="mb-1 text-2xl font-light text-slate-100">
                Your transits for {formatDate(result.calculatedFor)}
              </h1>
              {submittedData && (
                <p className="text-sm text-slate-500">
                  Born {formatDate(submittedData.birthDate)}
                  {submittedData.birthTime && (
                    <> at {submittedData.birthTime} {formatOffset(submittedData.utcOffset ?? 0)}</>
                  )}
                  {" "}· {submittedData.birthPlace}
                </p>
              )}
              {result.provider === "mock" && (
                <div className="mt-3 inline-block rounded-full border border-amber-700/50 bg-amber-950/30 px-3 py-1 text-xs text-amber-600">
                  Demo data — ephemeris calculation unavailable
                </div>
              )}
            </div>

            {/* No transits edge case */}
            {result.transits.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center">
                <p className="text-slate-400">
                  No significant transits found for today. Check back soon.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-xs text-slate-600">
                    {result.transits.length} active transit
                    {result.transits.length !== 1 ? "s" : ""} found
                  </p>
                  <p className="text-xs text-slate-600">Sorted by intensity</p>
                </div>

                <div className="space-y-3">
                  {result.transits.map((transit) => (
                    <TransitCard key={transit.id} transit={transit} />
                  ))}
                </div>
              </>
            )}

            {/* Natal snapshot (collapsible-style, always shown) */}
            <section className="mt-10">
              <h2 className="mb-3 text-xs font-medium uppercase tracking-widest text-slate-600">
                Your natal positions
              </h2>
              <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-5 py-4">
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                  {result.natalPositions.map((pos) => (
                    <div key={pos.planet} className="flex items-baseline gap-1.5">
                      <span className="text-xs text-slate-500 w-16 shrink-0">
                        {pos.planet}
                      </span>
                      <span className="text-xs font-medium text-slate-300">
                        {pos.sign} {Math.floor(pos.degreeInSign)}°
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Footer note */}
            <p className="mt-8 text-center text-xs text-slate-700">
              Calculated using real ephemeris data.
              {submittedData?.birthTime
                ? " All positions are precise."
                : " Moon position is approximate without a birth time."}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function formatOffset(offset: number): string {
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const hours = Math.floor(abs);
  const minutes = Math.round((abs % 1) * 60);
  if (minutes === 0) return `UTC${sign}${hours}`;
  return `UTC${sign}${hours}:${String(minutes).padStart(2, "0")}`;
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
