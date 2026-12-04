"use client";

import { useId, useState } from "react";
import { Button } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import { profilesCopy } from "@/lib/profiles-copy";
import type { Profile } from "@/lib/profiles";

export const NEW_PROFILE = "new";

export function profileLabel(profile: Pick<Profile, "name" | "is_self">, me: string) {
  return profile.is_self ? me : profile.name;
}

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
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-arcana-accent/20 bg-arcana-ink px-4 py-3 font-sans text-arcana-parchment focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30"
      >
        {profiles.map((profile) => (
          <option key={profile.id} value={profile.id}>{profileLabel(profile, copy.me)}</option>
        ))}
        <option value={NEW_PROFILE}>{copy.someoneNew}</option>
      </select>
    </div>
  );
}

export type DetailsSaveStatus = "saving" | "saved" | "failed" | "duplicate";

/**
 * Shown with the results: offers to keep the birth details just used. Saving is
 * always an explicit click, and only after the reader has seen what the details give.
 */
export function SaveDetails({ submitted, matchesSubmitted, canBeMe, defaultIsMe, status, onSave }: {
  /** The saved person selected when the form was submitted, if any. */
  submitted: Profile | null;
  /** Whether the calculation used that person's saved details unchanged. */
  matchesSubmitted: boolean;
  canBeMe: boolean;
  defaultIsMe: boolean;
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
  if (submitted && matchesSubmitted) return null;

  const error = status === "failed" || status === "duplicate" ? (
    <p role="alert" className="text-sm text-red-300">{status === "duplicate" ? copy.duplicateName : copy.saveFailed}</p>
  ) : null;
  const note = <p id={noteId} className="text-xs text-arcana-mist/80">{copy.storedNote}</p>;
  const cardClass = "mb-6 space-y-3 rounded-xl border border-arcana-accent/15 p-4 text-left";

  if (submitted) {
    const name = profileLabel(submitted, copy.me);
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
        onSave({ isSelf: isMe, name: isMe ? copy.me : name });
      }}
    >
      <p className="text-sm text-arcana-parchment">{copy.offer}</p>
      {canBeMe && (
        <label className="flex items-center gap-2 text-sm text-arcana-parchment">
          <input type="checkbox" checked={isMe} onChange={(event) => setIsMe(event.target.checked)} className="h-4 w-4 accent-arcana-accent" />
          {copy.isMe}
        </label>
      )}
      {!isMe && (
        <div>
          <label htmlFor={nameId} className="mb-1.5 block text-sm text-arcana-mist">{copy.name}</label>
          <input
            id={nameId}
            name="profileName"
            required
            maxLength={80}
            // Must contain a non-space character; `title` is the browser's validation message.
            pattern=".*\S.*"
            title={copy.nameRequired}
            autoComplete="off"
            placeholder={copy.namePlaceholder}
            className="w-full rounded-lg border border-arcana-accent/20 bg-arcana-ink px-4 py-3 text-arcana-parchment placeholder-arcana-mist/30 focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30"
          />
        </div>
      )}
      <Button type="submit" size="sm" shape="pill" aria-describedby={noteId} isLoading={status === "saving"}>
        {copy.saveDetails}
      </Button>
      {error}
      {note}
    </form>
  );
}
