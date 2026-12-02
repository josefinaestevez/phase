"use client";

import { useEffect, useState } from "react";
import type { SummaryResponse } from "@/lib/schemas";
import { translations } from "@/lib/translations";
import type { BirthData } from "@/types";

const t = translations.en.summary;

/**
 * The server gives up on Gemini after 18 s in total (GEMINI_DEADLINE_MS, all
 * retries included); this leaves room for the transit calculation and network.
 */
const REQUEST_TIMEOUT_MS = 22_000;

/**
 * Optional plain-language summary. Any failure (unconfigured, quota, timeout)
 * hides the card silently; the transit cards below carry the same content.
 */
export default function SummaryCard({ birthData }: { birthData: BirthData }) {
  const [summary, setSummary] = useState<SummaryResponse | "loading" | "hidden">("loading");

  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    fetch("/api/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(birthData),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then(setSummary)
      .catch(() => {
        if (timedOut || !controller.signal.aborted) setSummary("hidden");
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [birthData]);

  // The live region stays mounted so screen readers announce the summary when it arrives.
  return (
    <div aria-live="polite" aria-busy={summary === "loading"}>
      {summary === "loading" && (
        <div className="mb-6 rounded-xl border border-arcana-gold/15 bg-arcana-ink/80 p-5 sm:p-6">
          <p className="mb-4 font-sans text-xs text-arcana-mist/40">{t.loading}</p>
          <div className="animate-pulse space-y-2" aria-hidden>
            <div className="h-3 w-2/3 rounded bg-arcana-mist/10" />
            <div className="h-3 w-full rounded bg-arcana-mist/10" />
            <div className="h-3 w-5/6 rounded bg-arcana-mist/10" />
          </div>
        </div>
      )}
      {summary !== "loading" && summary !== "hidden" && <Summary summary={summary} />}
    </div>
  );
}

function Summary({ summary }: { summary: SummaryResponse }) {
  return (
    <section
      aria-labelledby="summary-title"
      className="mb-6 rounded-xl border border-arcana-gold/25 bg-arcana-gold/5 p-5 sm:p-6"
    >
      <h2
        id="summary-title"
        className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-gold/70"
      >
        {t.title}
      </h2>
      {summary.headline && (
        <p className="mb-2 font-serif text-xl font-light text-arcana-parchment">{summary.headline}</p>
      )}
      <p className="font-sans text-sm leading-relaxed text-arcana-mist">{summary.summary}</p>

      {summary.themes.length > 0 && (
        <ul aria-label={t.themes} className="mt-4 flex flex-wrap gap-2">
          {/* Themes are deduplicated by summaryResponseSchema, so the text is a stable key. */}
          {summary.themes.map((theme) => (
            <li
              key={theme}
              className="rounded-full border border-arcana-gold/20 px-2.5 py-0.5 font-sans text-xs text-arcana-parchment/80"
            >
              {theme}
            </li>
          ))}
        </ul>
      )}

      {summary.gentle_suggestion && (
        <p className="mt-4 font-sans text-sm text-arcana-parchment/80">
          <span className="font-medium text-arcana-gold/80">{t.suggestion}: </span>
          {summary.gentle_suggestion}
        </p>
      )}

      <p className="mt-4 font-sans text-xs text-arcana-mist/40">
        {t.disclaimer} {t.privacy}
      </p>
    </section>
  );
}
