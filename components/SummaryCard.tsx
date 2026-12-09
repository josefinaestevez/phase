"use client";

import { useContext, useEffect, useEffectEvent, useId, useState } from "react";
import type { ReactNode } from "react";
import { Card } from "@josefinaestevez/ui";
import { summaryResponseSchema, type SummaryResponse } from "@/lib/schemas";
import type { Language } from "@/lib/language";
import { ForSelfContext, usePersonLanguage } from "@/components/ForSelf";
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
 * Plain-language summary, requested as soon as it mounts: only mount it once
 * the reader has asked (see SummaryOnRequest). Any failure (unconfigured,
 * quota, timeout) hides the card and calls `onUnavailable`, so the caller can
 * tell the reader and offer a retry.
 */
export default function SummaryCard(props: SummaryCardProps) {
  const { language } = usePersonLanguage();
  return <LocalizedSummaryCard key={language} {...props} />;
}

interface SummaryCardProps {
  birthData: BirthData;
  /** Request body, when it carries more than the birth data; keep it referentially stable. */
  body?: object;
  endpoint?: string;
  copy?: SummaryCopy;
  onUnavailable?: () => void;
  onResolved?: (data: SummaryResponse, language: Language) => void;
  /** Inside a card of the page's own: no card or disclaimer of its own (the page shows a footnote). */
  embedded?: boolean;
}

function LocalizedSummaryCard({
  birthData,
  endpoint = "/api/summary",
  copy,
  onUnavailable,
  onResolved,
  body,
  embedded,
}: SummaryCardProps) {
  const { language, t } = usePersonLanguage();
  const forSelf = useContext(ForSelfContext);
  const displayCopy = copy ?? t.summary;
  const [summary, setSummary] = useState<SummaryResponse | "loading" | "hidden">("loading");
  const reportUnavailable = useEffectEvent(() => onUnavailable?.());
  const reportResolved = useEffectEvent((data: SummaryResponse) => onResolved?.(data, language));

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
      body: JSON.stringify({ ...(body ?? birthData), language, forSelf }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((value) => {
        if (!controller.signal.aborted) {
          const data = summaryResponseSchema.parse(value);
          setSummary(data);
          reportResolved(data);
        }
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
  }, [birthData, body, endpoint, language, forSelf]);

  // The live region stays mounted so screen readers announce the summary when it arrives.
  return (
    <div aria-live="polite" aria-busy={summary === "loading"}>
      {summary === "loading" && (
        <Wrapper embedded={embedded} className="mb-6">
          <p className="mb-4 font-sans text-xs text-arcana-muted">{displayCopy.loading}</p>
          <div className="space-y-2 motion-safe:animate-pulse" aria-hidden>
            <div className="h-3 w-2/3 rounded bg-arcana-mist/10" />
            <div className="h-3 w-full rounded bg-arcana-mist/10" />
            <div className="h-3 w-5/6 rounded bg-arcana-mist/10" />
          </div>
        </Wrapper>
      )}
      {summary !== "loading" && summary !== "hidden" && (
        <Summary summary={summary} copy={displayCopy} embedded={embedded} />
      )}
    </div>
  );
}

/** The id of the page's footnote that an embedded summary's asterisk points to. */
export const AI_NOTE_ID = "ai-note";

/** A card of its own, or, when `embedded`, just a block inside the page's card. */
export function Wrapper({
  embedded,
  className,
  embeddedClassName,
  children,
}: {
  embedded?: boolean;
  className?: string;
  embeddedClassName?: string;
  children: ReactNode;
}) {
  return embedded ? <div className={embeddedClassName}>{children}</div> : <Card className={className}>{children}</Card>;
}

export function Summary({
  summary,
  copy,
  language,
  embedded,
}: {
  summary: SummaryResponse;
  copy: SummaryCopy;
  language?: Language;
  /** Inside a card of the page's own: no card or disclaimer here, an asterisk points to the page's footnote. */
  embedded?: boolean;
}) {
  const {
    t: { summary: t },
  } = usePersonLanguage();
  const titleId = useId();
  const Container = embedded ? EmbeddedSection : AccentCard;
  return (
    <Container titleId={titleId}>
      <h2 id={titleId} className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-accent">
        {copy.title}
        {embedded && <span aria-hidden="true">*</span>}
      </h2>
      {summary.headline && (
        <p lang={language} className="mb-2 font-serif text-xl font-light text-arcana-parchment">
          {summary.headline}
        </p>
      )}
      <p lang={language} className="font-sans text-sm leading-relaxed text-arcana-mist">
        {summary.summary}
      </p>

      {summary.themes.length > 0 && (
        <ul aria-label={t.themes} className="mt-4 flex flex-wrap gap-2">
          {/* Themes are deduplicated by summaryResponseSchema, so the text is a stable key. */}
          {summary.themes.map((theme) => (
            <li
              key={theme}
              lang={language}
              className="rounded-full border border-arcana-accent/20 px-2.5 py-0.5 font-sans text-xs text-arcana-parchment/80"
            >
              {theme}
            </li>
          ))}
        </ul>
      )}

      {summary.gentle_suggestion && (
        <p className="mt-4 font-sans text-sm text-arcana-parchment/80">
          <span className="font-medium text-arcana-accent">{t.suggestion}: </span>
          <span lang={language}>{summary.gentle_suggestion}</span>
        </p>
      )}

      {!embedded && (
        <p className="mt-4 font-sans text-xs text-arcana-muted">
          {copy.disclaimer} {t.privacy}
        </p>
      )}
    </Container>
  );
}

function AccentCard({ titleId, children }: { titleId: string; children: ReactNode }) {
  return (
    <Card as="section" variant="accent" aria-labelledby={titleId} className="mb-6">
      {children}
    </Card>
  );
}

function EmbeddedSection({ titleId, children }: { titleId: string; children: ReactNode }) {
  return (
    <section aria-labelledby={titleId} aria-describedby={AI_NOTE_ID}>
      {children}
    </section>
  );
}
