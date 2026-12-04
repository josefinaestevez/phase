"use client";

import { useId, useState } from "react";
import { Button } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import { profilesCopy } from "@/lib/profiles-copy";
import { profileLabel, type Profile } from "@/lib/profiles";

export const NEW_PROFILE = "new";

export { profileLabel } from "@/lib/profiles";

/** Switches the form between saved people. */
export function ProfilePicker({ profiles, value, onChange }: {
  profiles: Profile[];
  value: string;
  onChange: (id: string) => void;
}) {
  const { language } = useLanguage();
  const copy = profilesCopy[language];
  const id = useId();

  return (
    <div className="mb-5">
      <label htmlFor={id} className="mb-1.5 block font-sans text-sm text-arcana-mist">{copy.whose}</label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          // The native arrow ignores the dark theme, so it's replaced by the chevron below.
          className="w-full cursor-pointer appearance-none rounded-lg border border-arcana-accent/20 bg-arcana-ink py-3 pl-4 pr-11 font-sans text-arcana-parchment focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30"
          style={{ colorScheme: "dark" }}
        >
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>{profileLabel(profile, language)}</option>
          ))}
          <option value={NEW_PROFILE}>{copy.someoneElse}</option>
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 stroke-current text-arcana-mist"
        >
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
}

const UNSAVED = "unsaved";

/**
 * Compact "whose results" dropdown for the results header. Picking a saved person shows their
 * results; "Someone else…" goes back to the form. Results for details that aren't saved show
 * as "Entered details".
 */
export function PersonSwitcher({ people, value, unsavedLabel, onChange }: {
  people: Profile[];
  /** The saved person the results belong to, if any. */
  value?: string;
  /** What to call results for details that aren't saved, e.g. the name typed in the form. */
  unsavedLabel?: string;
  onChange: (id: string) => void;
}) {
  const { language } = useLanguage();
  const copy = profilesCopy[language];
  const current = value && people.some((p) => p.id === value) ? value : UNSAVED;

  return (
    <div className="relative inline-block">
      <select
        aria-label={copy.whoseResults}
        value={current}
        onChange={(event) => onChange(event.target.value)}
        className="cursor-pointer appearance-none rounded-full border border-arcana-accent/25 bg-arcana-ink py-1.5 pl-3 pr-8 text-sm text-arcana-parchment hover:border-arcana-accent/60 focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30"
        style={{ colorScheme: "dark" }}
      >
        {current === UNSAVED && <option value={UNSAVED} disabled>{unsavedLabel || copy.enteredDetails}</option>}
        {people.map((person) => (
          <option key={person.id} value={person.id}>{profileLabel(person, language)}</option>
        ))}
        <option value={NEW_PROFILE}>{copy.someoneElse}</option>
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 stroke-current text-arcana-mist"
      >
        <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export type DetailsSaveStatus = "saving" | "saved" | "failed" | "duplicate" | "selfExists";

/**
 * Shown with the results: offers to keep the birth details just used. Saving is
 * always an explicit click, and only after the reader has seen what the details give.
 */
export function SaveDetails({ submitted, alreadySaved, canBeMe, defaultIsMe, defaultName, status, onSave }: {
  /** The saved person selected when the form was submitted, if any. */
  submitted: Profile | null;
  /** Whether the calculation used someone's saved details unchanged. */
  alreadySaved: boolean;
  canBeMe: boolean;
  defaultIsMe: boolean;
  /** The name typed in the form, if any. */
  defaultName?: string;
  status?: DetailsSaveStatus;
  onSave: (choice: { isSelf: boolean; name: string }) => void;
}) {
  const { language } = useLanguage();
  const copy = profilesCopy[language];
  const noteId = useId();
  const nameId = useId();
  const [isMe, setIsMe] = useState(canBeMe && defaultIsMe);

  if (status === "saved") return <p role="status" className="mb-6 text-center text-sm text-arcana-mist">{copy.saved}</p>;
  // Nothing new to keep: these are already someone's saved details.
  if (alreadySaved) return null;

  const errorText = { failed: copy.saveFailed, duplicate: copy.duplicateName, selfExists: copy.selfExists }[
    status as "failed" | "duplicate" | "selfExists"
  ];
  const error = errorText ? <p role="alert" className="text-sm text-red-300">{errorText}</p> : null;
  const note = <p id={noteId} className="text-xs text-arcana-mist/80">{copy.storedNote}</p>;
  const cardClass = "mb-6 space-y-3 rounded-xl border border-arcana-accent/15 p-4 text-left";

  if (submitted) {
    const name = profileLabel(submitted, language);
    return (
      <section className={cardClass}>
        <p className="text-sm text-arcana-parchment">{submitted.is_self ? copy.changedMine : copy.changed(name)}</p>
        <Button size="sm" shape="pill" aria-describedby={noteId} isLoading={status === "saving"}
          onClick={() => onSave({ isSelf: submitted.is_self, name: submitted.name })}>
          {submitted.is_self ? copy.updateMine : copy.update(name)}
        </Button>
        {error}
        {note}
      </section>
    );
  }

  return (
    <form
      className={cardClass}
      onSubmit={(event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("profileName") ?? "");
        // A "me" that's no longer offered (it was saved meanwhile) doesn't count.
        onSave({ isSelf: isMe && canBeMe, name });
      }}
    >
      <p className="text-sm text-arcana-parchment">{copy.offer}</p>
      {canBeMe && (
        <label className="flex items-center gap-2 text-sm text-arcana-parchment">
          <input type="checkbox" checked={isMe} onChange={(event) => setIsMe(event.target.checked)} className="h-4 w-4 accent-arcana-accent" />
          {copy.isMe}
        </label>
      )}
      <div>
        <label htmlFor={nameId} className="mb-1.5 block text-sm text-arcana-mist">{copy.name}</label>
        <input
          id={nameId}
          name="profileName"
          defaultValue={defaultName}
          required
          maxLength={80}
          // Must contain a non-space character; `title` is the browser's validation message.
          pattern=".*\S.*"
          title={copy.nameRequired}
          autoComplete="off"
          placeholder={isMe && canBeMe ? copy.yourNamePlaceholder : copy.namePlaceholder}
          className="w-full rounded-lg border border-arcana-accent/20 bg-arcana-ink px-4 py-3 text-arcana-parchment placeholder-arcana-mist/30 focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30"
        />
      </div>
      <Button type="submit" size="sm" shape="pill" aria-describedby={noteId} isLoading={status === "saving"}>
        {copy.saveDetails}
      </Button>
      {error}
      {note}
    </form>
  );
}
