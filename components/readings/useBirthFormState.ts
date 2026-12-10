"use client";

import { useState } from "react";
import type { BirthDateRangeError } from "@/lib/birth-date";
import { NEW_PROFILE, type Profile } from "@/lib/profiles";
import { NO_FIELD_ERRORS, afterEdit, type FieldErrors } from "@/lib/readings/field-errors";
import { choosesMine, offersMine, resetKeepChoice, type KeepChoice } from "@/lib/readings/people";
import type { BirthData, BirthPlaceError, TransitInputField } from "@/types";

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

  const [errors, setErrors] = useState<FieldErrors>(NO_FIELD_ERRORS);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);

  /** Marks a field the browser or the API rejected. */
  function reject(field: TransitInputField, birthDateError?: BirthDateRangeError, birthPlaceError?: BirthPlaceError) {
    setCheckFailed(false);
    setErrors({ invalidField: field, birthDateError, birthPlaceError });
  }

  /** The reader changed a field: its error no longer applies. */
  function edit(field: TransitInputField) {
    setCheckFailed(false);
    setErrors((current) => afterEdit(current, field));
  }

  /** Marks or unmarks a field, keeping any specific reason. */
  const setInvalidField = (invalidField: TransitInputField | null) =>
    setErrors((current) => ({ ...current, invalidField }));

  function clearErrors() {
    setErrors(NO_FIELD_ERRORS);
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
    ...errors,
    setInvalidField,
    checking,
    setChecking,
    checkFailed,
    setCheckFailed,
    reject,
    edit,
    clearErrors,
  };
}
