"use client";

import { useState, type ReactNode } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { PersonSwitcher } from "@/components/ProfileFields";
import type { Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { formatDate, formatTime, parseIsoDate } from "@/lib/readings/format";
import type { BirthData } from "@/types";

/** The look of a text action in the bar (Change details, and a page's own such as Change place). */
export const resultsBarAction =
  "inline-flex min-h-11 cursor-pointer items-center rounded-sm text-arcana-accent underline-offset-4 hover:underline focus-ring";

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
  renderAction,
  onActionSlot,
}: {
  people: Profile[];
  personId?: string;
  /** The name typed for details that aren't saved. */
  name?: string;
  birthData: BirthData;
  onSwitch: (id: string) => void;
  onChangeDetails: () => void;
  /**
   * A control beside Change details, e.g. Save reading. It stays on one row with Change details; a
   * longer note (help, an error) goes to `noteTarget`, a full-width row below, with createPortal.
   */
  renderAction?: (noteTarget: HTMLElement | null) => ReactNode;
  /**
   * Gets the element a page can portal its own text actions into (after `renderAction`, before Change
   * details), for controls that belong to the page's state, like the Solar return's place.
   */
  onActionSlot?: (slot: HTMLElement | null) => void;
}) {
  const { language, locale } = useLanguage();
  const [noteTarget, setNoteTarget] = useState<HTMLElement | null>(null);
  return (
    <div className="border-b border-arcana-accent/10 bg-arcana-ink/60">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 font-sans text-sm text-arcana-muted">
        {people.length > 0 ? (
          <PersonSwitcher people={people} value={personId} unsavedLabel={name} onChange={onSwitch} />
        ) : (
          name && <p className="max-w-1/2 wrap-anywhere text-arcana-parchment">{name}</p>
        )}
        <p className="order-last min-w-0 basis-full wrap-anywhere">
          <time dateTime={birthData.birthDate} className="whitespace-nowrap">
            {formatDate(parseIsoDate(birthData.birthDate), locale)}
          </time>
          {birthData.birthTime && <> · {formatTime(birthData.birthTime, locale)}</>} · {birthData.birthPlace}
        </p>
        {/* One group, so Save and Change details wrap together rather than onto different rows. */}
        <div className="ml-auto flex shrink-0 items-center gap-x-4">
          {renderAction?.(noteTarget)}
          <span ref={onActionSlot} className="contents" />
          <button type="button" onClick={onChangeDetails} className={resultsBarAction}>
            {profilesCopy[language].changeDetails}
          </button>
        </div>
        <div ref={setNoteTarget} className="order-last basis-full space-y-1 empty:hidden" />
      </div>
    </div>
  );
}
