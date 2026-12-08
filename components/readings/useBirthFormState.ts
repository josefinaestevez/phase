"use client";

import { useState } from "react";
import type { BirthDateRangeError } from "@/lib/birth-date";
import { NEW_PROFILE, type Profile } from "@/lib/profiles";
import { choosesMine, offersMine, resetKeepChoice, type KeepChoice } from "@/lib/readings/people";
import type { BirthData, TransitInputField } from "@/types";

/** What the birth form on the readings pages shows: who is picked, the keep choice and any errors. */
export function useBirthFormState(owner: string | undefined, savedPeople: Profile[]) {
  // The form only changes person when the reader picks one, so it never resets under them.
  // Scoped to the account, so another sign-in in this tab starts fresh.
  const [chosen, setChosen] = useState<{ owner: string; id: string }>();
  const chosenProfile = chosen && chosen.owner === owner ? chosen.id : undefined;
  const choose = (id: string) => owner && setChosen({ owner, id });
  const activeProfile = savedPeople.find((p) => p.id === chosenProfile) ?? null;
  // Details last entered by hand, so "Change details" lets the reader edit them rather than start over.
  const [initial, setInitial] = useState<BirthData>();
  // Optional name for someone not saved yet: labels their results and prefills "Save details".
  // The form's opt-in to keep these details; the name also labels the results.
  const [keepChoice, setKeepChoice] = useState<KeepChoice>({ keep: false, name: "" });
  const canBeMe = offersMine(savedPeople);
  // Keeps the reader's "Mine" / "Someone else's" choice: only the name and the opt-in start over.
  const resetKeep = () => setKeepChoice(resetKeepChoice);
  // "Mine" by default until the reader's own details are saved; then new details are someone else's.
  const keepIsMe = choosesMine(canBeMe, keepChoice);

  const [invalidField, setInvalidField] = useState<TransitInputField | null>(null);
  const [birthDateError, setBirthDateError] = useState<BirthDateRangeError>();
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);

  /** Marks a field the browser or the API rejected. */
  function reject(field: TransitInputField, dateError?: BirthDateRangeError) {
    setCheckFailed(false);
    setInvalidField(field);
    setBirthDateError(dateError);
  }

  /** The reader changed a field: its error no longer applies. */
  function edit(field: TransitInputField) {
    setCheckFailed(false);
    const changedDate = field === "birthDate" || (field === "birthPlace" && birthDateError === "future");
    if (changedDate) setBirthDateError(undefined);
    if (invalidField === field || (changedDate && invalidField === "birthDate")) setInvalidField(null);
  }

  function clearErrors() {
    setInvalidField(null);
    setBirthDateError(undefined);
    setCheckFailed(false);
  }

  /** The reader picked someone in the form: it shows their details, with nothing carried over. */
  function pick(id: string) {
    clearErrors();
    setInitial(undefined);
    resetKeep();
    choose(id);
  }

  return {
    activeProfile,
    profileId: activeProfile?.id ?? NEW_PROFILE,
    choose,
    pick,
    /** Restores the person picked for results kept from this account. */
    restoreChosen: (account: string, id: string) => setChosen({ owner: account, id }),
    initial,
    setInitial,
    keepChoice,
    setKeepChoice,
    canBeMe,
    keepIsMe,
    resetKeep,
    invalidField,
    setInvalidField,
    birthDateError,
    checking,
    setChecking,
    checkFailed,
    setCheckFailed,
    reject,
    edit,
    clearErrors,
  };
}
