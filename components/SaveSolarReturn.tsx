"use client";

import { useCallback, useState, type Ref } from "react";
import SaveReading, { type SaveReadingHandle } from "@/components/SaveReading";
import { createReadingSaveAttempt, solarReturnId, type SolarReturnSnapshot } from "@/lib/journal";

/** What tells one solar return on screen from another: the reader's details, the year and the place. */
export function solarReturnKey(owner: string, snapshot: SolarReturnSnapshot): string {
  return `${owner}|${snapshot.detailsKey}|${snapshot.year}|${snapshot.placeName}`;
}

/**
 * Saves the solar return on screen to the journal, dated by its return moment. Mount it with
 * `solarReturnKey` as the key: a different return is a new reading, not an update. The row's ID
 * follows the return, so saving the same one again replaces it rather than adding another.
 */
export default function SaveSolarReturn({
  ref,
  owner,
  snapshot,
  summaryEnabled,
  profileId,
  disabled,
  noteTarget,
  onSavedChange,
  onFullChange,
  alreadySaved,
  savedSummary,
}: {
  /** This return is already in the journal, so it shows as saved. */
  alreadySaved?: boolean;
  /** The summary its journal entry had when shown, which updates must keep. */
  savedSummary?: SolarReturnSnapshot["summary"];
  ref?: Ref<SaveReadingHandle>;
  owner: string;
  snapshot: SolarReturnSnapshot;
  /** Whether the reader can ask for a summary (Gemini configured), for the help text. */
  summaryEnabled?: boolean;
  profileId?: string;
  disabled?: boolean;
  noteTarget?: HTMLElement | null;
  /** Whether this return is in the journal, with its key. */
  onSavedChange?: (saved: boolean, key: string) => void;
  onFullChange?: (full: boolean) => void;
}) {
  const [saveAttempt] = useState(() => createReadingSaveAttempt(solarReturnId(owner, snapshot)));
  const key = solarReturnKey(owner, snapshot);
  const report = useCallback((saved: boolean) => onSavedChange?.(saved, key), [onSavedChange, key]);
  return (
    <SaveReading
      ref={ref}
      owner={owner}
      calculatedFor={snapshot.moment}
      reading={snapshot}
      summaryEnabled={summaryEnabled}
      saveAttempt={saveAttempt}
      profileId={profileId}
      disabled={disabled}
      noteTarget={noteTarget}
      onSavedChange={report}
      onFullChange={onFullChange}
      alreadySaved={alreadySaved}
      savedSummary={savedSummary}
    />
  );
}
