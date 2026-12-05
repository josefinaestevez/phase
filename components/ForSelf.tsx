"use client";

import { createContext, useContext, useMemo } from "react";
import { useLanguage } from "./LanguageProvider";

/** Whether the readings shown are the reader's own (worded "your") or someone else's. */
export const ForSelfContext = createContext(true);

type Language = ReturnType<typeof useLanguage>;

/** The texts worded for the reader ("your", "my") or, when `forSelf` is false, for someone else. */
export function personLanguage(language: Language, forSelf: boolean): Language {
  if (forSelf) return language;
  const { copy, t } = language;
  return {
    ...language,
    copy: { ...copy, ...copy.other },
    t: {
      ...t,
      summary: { ...t.summary, ...t.summary.other },
      chart: { ...t.chart, ...t.chart.other },
      chartSummary: { ...t.chartSummary, ...t.chartSummary.other },
    },
  };
}

/** `useLanguage()`, worded for whoever the nearest ForSelfContext says the readings are for. */
export function usePersonLanguage(): Language {
  const language = useLanguage();
  const forSelf = useContext(ForSelfContext);
  return useMemo(() => personLanguage(language, forSelf), [language, forSelf]);
}
