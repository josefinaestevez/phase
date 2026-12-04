"use client";

import { useId, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { profilesCopy } from "@/lib/profiles-copy";
import type { Profile } from "@/lib/profiles";

export const NEW_PROFILE = "new";

/** Form field names read by TransitsView when the form is submitted. */
export const SAVE_FIELDS = { remember: "rememberProfile", isMe: "profileIsMe", name: "profileName" } as const;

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

/**
 * Opt-in to keep the entered birth details. Rendered inside BirthForm so the
 * browser validates the name together with the other fields.
 */
export function SaveDetailsFields({ active, canBeMe, defaultIsMe }: {
  active: Profile | null;
  canBeMe: boolean;
  defaultIsMe: boolean;
}) {
  const { language } = useLanguage();
  const copy = profilesCopy[language];
  const noteId = useId();
  const nameId = useId();
  // Saving is always opt-in, including updates to a saved person.
  const [remember, setRemember] = useState(false);
  const [isMe, setIsMe] = useState(canBeMe && defaultIsMe);
  const needsName = remember && !active && !isMe;

  const checkboxClass = "h-4 w-4 accent-arcana-accent";

  return (
    <fieldset className="space-y-3 rounded-lg border border-arcana-accent/15 p-4">
      <label className="flex items-center gap-2 font-sans text-sm text-arcana-parchment">
        <input
          type="checkbox"
          name={SAVE_FIELDS.remember}
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
          aria-describedby={noteId}
          className={checkboxClass}
        />
        {active ? copy.update(profileLabel(active, copy.me)) : copy.remember}
      </label>

      {remember && !active && canBeMe && (
        <label className="flex items-center gap-2 font-sans text-sm text-arcana-parchment">
          <input
            type="checkbox"
            name={SAVE_FIELDS.isMe}
            checked={isMe}
            onChange={(event) => setIsMe(event.target.checked)}
            className={checkboxClass}
          />
          {copy.isMe}
        </label>
      )}

      {needsName && (
        <div>
          <label htmlFor={nameId} className="mb-1.5 block font-sans text-sm text-arcana-mist">{copy.name}</label>
          <input
            id={nameId}
            name={SAVE_FIELDS.name}
            required
            maxLength={80}
            // Must contain a non-space character; `title` is the browser's validation message.
            pattern=".*\S.*"
            title={copy.nameRequired}
            autoComplete="off"
            placeholder={copy.namePlaceholder}
            className="w-full rounded-lg border border-arcana-accent/20 bg-arcana-ink px-4 py-3 font-sans text-arcana-parchment placeholder-arcana-mist/30 focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30"
          />
        </div>
      )}

      <p id={noteId} className="font-sans text-xs text-arcana-mist/80">{copy.storedNote}</p>
    </fieldset>
  );
}
