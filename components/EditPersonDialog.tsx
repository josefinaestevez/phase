"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Dialog, TextField } from "@josefinaestevez/ui";
import BirthForm from "@/components/BirthForm";
import { useLanguage } from "@/components/LanguageProvider";
import { EARLIEST_BIRTH_DATE, type BirthDateRangeError } from "@/lib/birth-date";
import {
  PROFILES_TABLE,
  isDefaultMeName,
  profileBirthData,
  profileEdit,
  profileUpdateOutcome,
  sameBirthDetails,
  type Profile,
} from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { READING_REQUEST_TIMEOUT_MS } from "@/lib/reading-request";
import { createAuthBrowserClient } from "@/lib/supabase/browser";
import type { BirthData, TransitInputField } from "@/types";

/**
 * Edits a saved person from My data: name and birth details in the birth form, prefilled. Save
 * checks the details like the form does (/api/birth-details) and updates the row; Cancel, Escape
 * or closing leave it unchanged. Changing the details unlinks readings saved for the old ones, so
 * a note says so above Save.
 */
export default function EditPersonDialog({
  profile,
  owner,
  onSaved,
  onGone,
  onClose,
}: {
  profile: Profile;
  owner: string;
  /** Saved, under this name. */
  onSaved: (name: string) => void;
  /** The person was no longer saved (deleted meanwhile, e.g. in another tab). */
  onGone: () => void;
  onClose: () => void;
}) {
  const { language, copy: page } = useLanguage();
  const copy = profilesCopy[language];
  const saved = profileBirthData(profile);
  // Own details saved without a name are called "Me": start empty rather than "Me".
  const [name, setName] = useState(profile.is_self && isDefaultMeName(profile.name) ? "" : profile.name);
  const [details, setDetails] = useState<BirthData | null>(saved);
  const [invalidField, setInvalidField] = useState<TransitInputField | null>(null);
  const [birthDateError, setBirthDateError] = useState<BirthDateRangeError>();
  const [checkFailed, setCheckFailed] = useState(false);
  const [state, setState] = useState<"saving" | "failed" | "taken" | "nameMissing">();
  const nameInput = useRef<HTMLInputElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // Only complete details that differ: clearing the place to search again isn't a change yet.
  const detailsChanged = details !== null && !sameBirthDetails(saved, details);

  // The form is disabled while saving, so Save loses focus. When a save doesn't go through, focus
  // goes to the field to fix (a taken name, a rejected time or place; BirthForm focuses a rejected
  // date) or back to Save.
  const refocus = useRef(false);
  useEffect(() => {
    if (state === "saving" || !refocus.current) return;
    refocus.current = false;
    const active = document.activeElement;
    if (active && active !== document.body && content.current?.contains(active)) return;
    const field =
      state === "taken" || state === "nameMissing"
        ? nameInput.current
        : invalidField && invalidField !== "birthDate"
          ? document.getElementById(invalidField)
          : content.current?.querySelector<HTMLElement>("button[type=submit]");
    field?.focus();
  });

  async function save(data: BirthData) {
    if (state === "saving") return;
    const edit = profileEdit(profile, data, name, copy.me);
    // The browser checks these first, so this rarely shows; when it does, it marks the field to fix.
    if ("invalid" in edit) {
      refocus.current = true;
      if (edit.invalid === "name") return setState("nameMissing");
      setInvalidField(edit.invalid);
      setBirthDateError(edit.invalid === "birthDate" && data.birthDate < EARLIEST_BIRTH_DATE ? "tooEarly" : undefined);
      return;
    }
    if (edit.unchanged) return onClose();
    const client = createAuthBrowserClient();
    if (!client) return setState("failed");
    setState("saving");
    setCheckFailed(false);
    refocus.current = true;

    // New details get the same check as the form's before they're written.
    if (edit.detailsChanged) {
      try {
        const response = await fetch("/api/birth-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...data, language }),
          signal: AbortSignal.timeout(READING_REQUEST_TIMEOUT_MS),
        });
        const checked: { field?: TransitInputField; birthDateError?: BirthDateRangeError } = await response.json();
        if (response.status === 400 && checked.field) {
          setState(undefined);
          setInvalidField(checked.field);
          setBirthDateError(checked.birthDateError);
          return;
        }
        if (!response.ok) throw new Error("Birth details check failed");
      } catch {
        setState(undefined);
        setCheckFailed(true);
        return;
      }
    }

    try {
      const { data: rows, error } = await client
        .from(PROFILES_TABLE)
        .update({ ...edit.changes, updated_at: new Date().toISOString() })
        .eq("id", profile.id)
        .eq("user_id", owner)
        .select("id");
      const outcome = profileUpdateOutcome(error, rows);
      if (outcome === "saved") return onSaved(edit.changes.name);
      if (outcome === "gone") return onGone();
      setState(outcome);
    } catch {
      setState("failed");
    }
  }

  return (
    <Dialog
      open
      // Escape and Cancel close without saving; there's no backdrop click, so edits aren't lost by
      // accident. Not while saving: closing wouldn't stop the save, and its result would go unseen.
      onOpenChange={(open) => {
        if (!open && state !== "saving") onClose();
      }}
      showCloseButton={false}
      closeOnBackdropClick={false}
      title={profile.is_self ? copy.editMineTitle : copy.editTitle(profile.name)}
      className="max-w-md"
    >
      <div ref={content}>
        <BirthForm
          initial={saved}
          submitLabel={copy.saveChanges}
          loadingLabel={copy.saving}
          onSubmit={(data) => void save(data)}
          onDetailsChange={setDetails}
          isLoading={state === "saving"}
          invalidField={invalidField}
          birthDateError={birthDateError}
          checkFailed={checkFailed}
          onEdit={(field) => {
            setCheckFailed(false);
            if (state === "failed") setState(undefined);
            const changedDate = field === "birthDate" || (field === "birthPlace" && birthDateError === "future");
            if (changedDate) setBirthDateError(undefined);
            if (invalidField === field || (changedDate && invalidField === "birthDate")) setInvalidField(null);
          }}
          onInvalid={(field, dateError) => {
            setCheckFailed(false);
            setInvalidField(field);
            setBirthDateError(dateError);
          }}
          leading={
            <TextField
              ref={nameInput}
              label={
                <>
                  {copy.name}
                  {profile.is_self && (
                    <>
                      {" "}
                      <span className="text-arcana-muted">{page.optional}</span>
                    </>
                  )}
                </>
              }
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (state && state !== "saving") setState(undefined);
              }}
              required={!profile.is_self}
              maxLength={80}
              // Must contain a non-space character; `title` is the browser's validation message.
              pattern=".*\S.*"
              title={copy.nameRequired}
              autoComplete="off"
              placeholder={profile.is_self ? copy.yourNamePlaceholder : copy.namePlaceholder}
              error={
                state === "taken" || state === "nameMissing" ? (
                  <span role="alert">{state === "taken" ? copy.nameTaken : copy.nameRequired}</span>
                ) : undefined
              }
            />
          }
        >
          <div className="space-y-2 font-sans text-xs">
            {/* Announced when it appears, i.e. as soon as the date, time or place changes. */}
            <p aria-live="polite" className="text-arcana-parchment empty:hidden">
              {detailsChanged && copy.readingsUnlinked}
            </p>
            <p className="text-arcana-muted">{copy.storedNote}</p>
          </div>
          {state === "failed" && (
            <p role="alert" className="text-sm text-arcana-danger">
              {copy.editFailed}
            </p>
          )}
        </BirthForm>
        <Button
          type="button"
          variant="ghost"
          shape="pill"
          className="mt-3 min-h-11 w-full"
          disabled={state === "saving"}
          onClick={onClose}
        >
          {copy.cancel}
        </Button>
      </div>
    </Dialog>
  );
}
