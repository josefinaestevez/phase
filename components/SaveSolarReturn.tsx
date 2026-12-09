"use client";

import { useState } from "react";
import SaveReading from "@/components/SaveReading";
import { createReadingSaveAttempt, type SolarReturnSnapshot } from "@/lib/journal";

/**
 * Saves the solar return on screen to the journal, dated by its return moment. Mount it with a key
 * for the return shown (details, year and place): a different one is a new reading, not an update.
 */
export default function SaveSolarReturn({
  owner,
  snapshot,
  profileId,
  disabled,
  noteTarget,
}: {
  owner: string;
  snapshot: SolarReturnSnapshot;
  profileId?: string;
  disabled?: boolean;
  noteTarget?: HTMLElement | null;
}) {
  const [saveAttempt] = useState(createReadingSaveAttempt);
  return (
    <SaveReading
      owner={owner}
      calculatedFor={snapshot.moment}
      reading={snapshot}
      saveAttempt={saveAttempt}
      profileId={profileId}
      disabled={disabled}
      noteTarget={noteTarget}
    />
  );
}
