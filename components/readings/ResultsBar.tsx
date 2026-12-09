"use client";

import type { ReactNode } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { PersonSwitcher } from "@/components/ProfileFields";
import type { Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { formatDate, formatTime, parseIsoDate } from "@/lib/readings/format";
import type { BirthData } from "@/types";

/**
 * Whose readings these are, shared by Transits and Birth chart: pick a saved person and press
 * Show; Change details goes back to the form with these details.
 */
export default function ResultsBar({
  people,
  personId,
  name,
  birthData,
  onSwitch,
  onChangeDetails,
  action,
}: {
  people: Profile[];
  personId?: string;
  /** The name typed for details that aren't saved. */
  name?: string;
  birthData: BirthData;
  onSwitch: (id: string) => void;
  onChangeDetails: () => void;
  /** A control beside Change details, e.g. Save reading; it may add full-width lines below. */
  action?: ReactNode;
}) {
  const { language, locale } = useLanguage();
  return (
    <div className="border-b border-arcana-accent/10 bg-arcana-ink/60">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 font-sans text-sm text-arcana-muted">
        {people.length > 0 ? (
          <PersonSwitcher people={people} value={personId} unsavedLabel={name} onChange={onSwitch} />
        ) : (
          name && <p className="max-w-1/2 wrap-anywhere text-arcana-parchment">{name}</p>
        )}
        <p className="order-last min-w-0 basis-full wrap-anywhere sm:order-none sm:flex-[1_1_14rem]">
          <time dateTime={birthData.birthDate} className="whitespace-nowrap">
            {formatDate(parseIsoDate(birthData.birthDate), locale)}
          </time>
          {birthData.birthTime && <> · {formatTime(birthData.birthTime, locale)}</>} · {birthData.birthPlace}
        </p>
        {action}
        <button
          type="button"
          onClick={onChangeDetails}
          className="ml-auto inline-flex min-h-11 cursor-pointer items-center rounded-sm text-arcana-accent underline-offset-4 hover:underline focus-ring"
        >
          {profilesCopy[language].changeDetails}
        </button>
      </div>
    </div>
  );
}
