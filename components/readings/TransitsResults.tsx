"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import ExplanationsProvider from "@/components/ExplanationsProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { Summary } from "@/components/SummaryCard";
import SummaryOnRequest from "@/components/SummaryOnRequest";
import TransitReading from "@/components/TransitReading";
import { usePersonLanguage } from "@/components/ForSelf";
import type { Explanations } from "@/lib/explanations";
import { journalCopy } from "@/lib/journal-copy";
import type { BirthData, TransitResult } from "@/types";
import ReflectionPrompt from "./ReflectionPrompt";
import type { useTransits } from "./useTransits";

/** Today's transits: the day summary, the journal controls (`children`) and the reading itself. */
export default function TransitsResults({
  transits,
  result,
  birthData,
  summaryEnabled,
  opened,
  explainBody,
  timeNoticeShown,
  onOpenChart,
  children,
}: {
  transits: ReturnType<typeof useTransits>;
  result: TransitResult;
  birthData: BirthData;
  summaryEnabled: boolean;
  /** The Transits page has been shown, so its summary can be offered. */
  opened: boolean;
  /** The details "Explain this" asks with; null to ask for nothing. */
  explainBody: BirthData | null;
  timeNoticeShown: boolean;
  onOpenChart: () => void;
  children?: ReactNode;
}) {
  const { language } = useLanguage();
  const { t } = usePersonLanguage();
  const { savedToday, shownSummary } = transits;
  const savedSummary = savedToday?.reading.summary;
  const explanations: Explanations = savedToday ? (savedToday.reading.explanations ?? {}) : transits.explanations;

  return (
    <>
      {/* Today's saved reading shows only the summary it was saved with: a new one would be written
          for transits recalculated now. Otherwise the reader can ask Gemini for one. */}
      {savedToday
        ? savedSummary && <Summary summary={savedSummary.data} copy={t.summary} language={savedSummary.language} />
        : opened &&
          summaryEnabled &&
          result.transits.length > 0 && (
            <SummaryOnRequest
              birthData={birthData}
              copy={t.summary}
              shown={shownSummary?.data}
              onResolved={transits.keepSummary}
              onUnavailable={transits.dropSummary}
            />
          )}
      {savedToday && (
        <p className="mb-6 text-center text-sm text-arcana-mist">
          {journalCopy[language].savedToday}{" "}
          <Link
            href={`/journal/${savedToday.id}`}
            className="rounded-sm text-arcana-accent underline underline-offset-4 focus-ring"
          >
            {journalCopy[language].open}
          </Link>
        </p>
      )}
      <ReflectionPrompt transits={result.transits} />
      {children}
      <ExplanationsProvider body={explainBody} texts={explanations} onResolved={transits.keepExplanation}>
        <TransitReading
          transits={result.transits}
          natalPositions={result.natalPositions}
          birthTimeKnown={Boolean(birthData.birthTime)}
          timeNoticeShown={timeNoticeShown}
          onOpenChart={onOpenChart}
        />
      </ExplanationsProvider>
    </>
  );
}
