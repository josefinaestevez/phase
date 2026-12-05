"use client";

import { birthTimeCopy } from "@/lib/birth-time-copy";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Marks a result that depends on a birth time that wasn't given (#19). The ≈ is explained by the
 * missing birth time notice; screen readers hear the reason instead of the symbol. `badge` adds the
 * word, for places with room for it (transit cards, the chart's planet list).
 */
export default function ApproximateMark({ badge = false }: { badge?: boolean }) {
  const { language } = useLanguage();
  const copy = birthTimeCopy[language];
  if (badge) {
    return (
      <span className="inline-flex items-baseline gap-1 rounded-full border border-dashed border-arcana-mist/40 px-2 font-sans text-xs text-arcana-mist">
        <span aria-hidden>≈</span>
        {copy.approximate}
        <span className="sr-only"> ({copy.dependsOnTime})</span>
      </span>
    );
  }
  return (
    <span className="font-sans text-arcana-mist">
      <span aria-hidden>≈</span>
      <span className="sr-only"> ({copy.approximateMark})</span>
    </span>
  );
}
