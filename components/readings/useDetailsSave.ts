"use client";

import { useState, type RefObject } from "react";
import { profileFields, type Profile } from "@/lib/profiles";
import type { DetailsChoice, DetailsSaveStatus } from "@/lib/readings/save";
import { insertProfile, updateProfile } from "@/lib/supabase/profiles";
import type { BirthData } from "@/types";

/** Saves or updates the details shown in the results, at the reader's request. */
export function useDetailsSave({
  owner,
  submission,
  onSaved,
}: {
  owner?: string;
  /** Changes on every submit and reset: a save that finishes later must not touch that page. */
  submission: RefObject<number>;
  /** `current` is false when the page has moved on since the save started. */
  onSaved: (saved: { id: string; added: boolean; current: boolean }) => void;
}) {
  const [status, setStatus] = useState<DetailsSaveStatus>();

  /** Updates `active`, or adds a new person. True once saved. */
  async function save(choice: DetailsChoice, data: BirthData | null, active: Profile | null): Promise<boolean> {
    if (!owner || !data || status === "saving") return false;
    const fields = profileFields(data, choice.name);
    if (!fields) {
      setStatus("failed");
      return false;
    }
    const token = submission.current;
    const current = () => submission.current === token;
    setStatus("saving");

    let outcome: Awaited<ReturnType<typeof insertProfile>>;
    if (active) {
      outcome = (await updateProfile(owner, active.id, fields)) === "saved" ? { id: active.id } : "failed";
    } else {
      outcome = await insertProfile(owner, fields, choice.isSelf);
    }
    if (typeof outcome === "string") {
      if (current()) setStatus(outcome);
      return false;
    }
    onSaved({ id: outcome.id, added: !active, current: current() });
    if (current()) setStatus("saved");
    return true;
  }

  return { status, setStatus, save };
}
