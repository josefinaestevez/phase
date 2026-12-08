"use client";

import { useCallback, useMemo, useState, type RefObject } from "react";
import { withExplanation, type Explanations } from "@/lib/explanations";
import { createReadingSaveAttempt, type ReadingSnapshot } from "@/lib/journal";
import type { Language } from "@/lib/language";
import type { DaySummaries } from "@/lib/reading-history";
import { findSavedToday, requestTransits } from "@/lib/readings/requests";
import type { SummaryResponse } from "@/lib/schemas";
import type { BirthData, TransitInputField, TransitResult } from "@/types";

/**
 * Today's transits for the submitted details, with what the reader asked for on them: the day
 * summaries and "Explain this" paragraphs.
 */
export function useTransits({
  owner,
  language,
  submission,
  onLoaded,
  onInvalid,
  onFailed,
}: {
  owner?: string;
  language: Language;
  /** Changes on every submit and reset: late answers are ignored. */
  submission: RefObject<number>;
  onLoaded: () => void;
  onInvalid: (field: TransitInputField) => void;
  onFailed: () => void;
}) {
  const [result, setResult] = useState<TransitResult | null>(null);
  // Day summaries the reader asked for, per language, so switching back shows one again.
  const [summaries, setSummaries] = useState<DaySummaries>({});
  // "Explain this" paragraphs loaded for today's sections, per section and language (#23): saved
  // with the reading, and kept across a language switch so switching back asks for nothing.
  const [explanations, setExplanations] = useState<Explanations>({});
  const [saveAttempt, setSaveAttempt] = useState(createReadingSaveAttempt);
  // Transits failed on the chart page: the chart still shows, the transits view offers a retry.
  // "invalid": the details were rejected (retrying can't help); "error": anything else.
  const [failed, setFailed] = useState<false | "invalid" | "error">(false);
  // A reading this person already saved today: shown as it was saved, not recalculated.
  const [savedToday, setSavedToday] = useState<{ id: string; reading: ReadingSnapshot }>();

  // Only the summary on screen (in the current language) is saved; a saved reading keeps its
  // summary when a language switch hides it (see SaveReading). Memoized: SaveReading compares it.
  const shownData = summaries[language];
  const shownSummary = useMemo(() => (shownData ? { data: shownData, language } : undefined), [shownData, language]);

  const keepExplanation = useCallback(
    (key: string, explanationLanguage: Language, text: string) =>
      setExplanations((all) => withExplanation(all, key, explanationLanguage, text)),
    []
  );
  const keepSummary = (data: SummaryResponse, summaryLanguage: Language) =>
    setSummaries((all) => ({ ...all, [summaryLanguage]: data }));
  // Only this language's summary failed; one in the other language stays.
  const dropSummary = () =>
    setSummaries((all) => {
      const rest = { ...all };
      delete rest[language];
      return rest;
    });

  /** Calculates transits for `data`. */
  async function fetchTransits(data: BirthData, token: number) {
    const outcome = await requestTransits(data);
    if (submission.current !== token) return;
    if (outcome.status === "ok") {
      setResult(outcome.result);
      onLoaded();
    } else if (outcome.status === "invalid") {
      setFailed("invalid");
      onInvalid(outcome.field);
    } else {
      setFailed("error");
      onFailed();
    }
  }

  /**
   * Today's saved reading for this person, if calculated for these details, shown as saved (same
   * transits, same summary); otherwise newly calculated transits.
   */
  async function load(data: BirthData, profileId: string | undefined, token: number) {
    const saved = profileId && owner ? await findSavedToday(owner, profileId, data) : null;
    if (submission.current !== token) return;
    if (!saved) return fetchTransits(data, token);
    setSavedToday({ id: saved.id, reading: saved.reading });
    setResult({
      transits: saved.reading.transits,
      natalPositions: saved.reading.natalPositions,
      currentPositions: [],
      calculatedFor: saved.calculatedFor,
      provider: "ephemeris",
    });
    onLoaded();
  }

  function retry(data: BirthData) {
    setFailed(false);
    void fetchTransits(data, submission.current);
  }

  function clear() {
    setResult(null);
    setSummaries({});
    setExplanations({});
    setSavedToday(undefined);
    setFailed(false);
  }

  /** Clears everything for a new submission, which also gets its own journal ID. */
  function startOver() {
    clear();
    setSaveAttempt(createReadingSaveAttempt());
  }

  /** Brings back results kept for a history entry. */
  function restore(kept: {
    result: TransitResult;
    summaries: DaySummaries;
    explanations: Explanations;
    saveAttempt: ReturnType<typeof createReadingSaveAttempt>;
  }) {
    setResult(kept.result);
    setSummaries(kept.summaries);
    setExplanations(kept.explanations);
    setSaveAttempt(kept.saveAttempt);
  }

  return {
    result,
    summaries,
    shownSummary,
    explanations,
    saveAttempt,
    failed,
    savedToday,
    keepExplanation,
    keepSummary,
    dropSummary,
    load,
    retry,
    clear,
    startOver,
    restore,
  };
}
