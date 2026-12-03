"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import { Card } from "@josefinaestevez/ui";
import type { SummaryResponse } from "@/lib/schemas";
import { useLanguage } from "./LanguageProvider";
import type { BirthData } from "@/types";


/** Copy that differs between the daily (transits) and the birth chart summary. */
export interface SummaryCopy {
  title: string;
  loading: string;
  disclaimer: string;
}

/**
 * The server gives up on Gemini after 18 s in total (GEMINI_DEADLINE_MS, all
 * retries included); this leaves room for the transit calculation and network.
 */
const REQUEST_TIMEOUT_MS = 22_000;

/**
 * Optional plain-language summary. Any failure (unconfigured, quota, timeout)
 * hides the card; on the transits tab that is silent, because the transit
 * cards carry the same content. `onUnavailable` lets a caller that showed a
 * button (the birth chart) tell the reader instead.
 */
export default function SummaryCard(props: SummaryCardProps) {
  const { language } = useLanguage();
  return <LocalizedSummaryCard key={language} {...props} />;
}

interface SummaryCardProps {
  birthData: BirthData;
  /** Request body, when it carries more than the birth data; keep it referentially stable. */
  body?: object;
  endpoint?: string;
  copy?: SummaryCopy;
  onUnavailable?: () => void;
}

function LocalizedSummaryCard({
  birthData,
  endpoint = "/api/summary",
  copy,
  onUnavailable,
  body,
}: SummaryCardProps) {
  const { language, t } = useLanguage();
  const displayCopy = copy ?? t.summary;
  const [summary, setSummary] = useState<SummaryResponse | "loading" | "hidden">("loading");
  const reportUnavailable = useEffectEvent(() => onUnavailable?.());

  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(body ?? birthData), language }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((value) => {
        if (!controller.signal.aborted) setSummary(value);
      })
      .catch(() => {
        if (timedOut || !controller.signal.aborted) {
          setSummary("hidden");
          reportUnavailable();
        }
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [birthData, body, endpoint, language]);

  // The live region stays mounted so screen readers announce the summary when it arrives.
  return (
    <div aria-live="polite" aria-busy={summary === "loading"}>
      {summary === "loading" && (
        <Card className="mb-6">
          <p className="mb-4 font-sans text-xs text-arcana-mist/80">{displayCopy.loading}</p>
          <div className="space-y-2 motion-safe:animate-pulse" aria-hidden>
            <div className="h-3 w-2/3 rounded bg-arcana-mist/10" />
            <div className="h-3 w-full rounded bg-arcana-mist/10" />
            <div className="h-3 w-5/6 rounded bg-arcana-mist/10" />
          </div>
        </Card>
      )}
      {summary !== "loading" && summary !== "hidden" && <Summary summary={summary} copy={displayCopy} />}
    </div>
  );
}

function Summary({ summary, copy }: { summary: SummaryResponse; copy: SummaryCopy }) {
  const { t: { summary: t } } = useLanguage();
  const titleId = useId();
  return (
    <Card as="section" variant="accent" aria-labelledby={titleId} className="mb-6">
      <h2
        id={titleId}
        className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-accent"
      >
        {copy.title}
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
              className="rounded-full border border-arcana-accent/20 px-2.5 py-0.5 font-sans text-xs text-arcana-parchment/80"
            >
              {theme}
            </li>
          ))}
        </ul>
      )}

      {summary.gentle_suggestion && (
        <p className="mt-4 font-sans text-sm text-arcana-parchment/80">
          <span className="font-medium text-arcana-accent/80">{t.suggestion}: </span>
          {summary.gentle_suggestion}
        </p>
      )}

      <p className="mt-4 font-sans text-xs text-arcana-mist/80">
        {copy.disclaimer} {t.privacy}
      </p>
    </Card>
  );
}
