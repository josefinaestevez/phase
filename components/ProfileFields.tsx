"use client";

import { useId, useRef, useState } from "react";
import { TextField, inputVariants } from "@josefinaestevez/ui";
import { useLanguage } from "@/components/LanguageProvider";
import { profilesCopy } from "@/lib/profiles-copy";
import { profileLabel, type Profile } from "@/lib/profiles";

export const NEW_PROFILE = "new";

export { profileLabel } from "@/lib/profiles";

/** Switches the form between saved people. */
export function ProfilePicker({ profiles, value, onChange, label }: {
  profiles: Profile[];
  value: string;
  onChange: (id: string) => void;
  /** Defaults to "Whose birth details?". */
  label?: string;
}) {
  const { language } = useLanguage();
  const copy = profilesCopy[language];
  const id = useId();

  return (
    <div className="mb-5">
      <label htmlFor={id} className="mb-1.5 block font-sans text-sm text-arcana-mist">{label ?? copy.whose}</label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          // The native arrow ignores the dark theme, so it's replaced by the chevron below.
          className={inputVariants({ className: "cursor-pointer appearance-none pr-11" })}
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
 * The "whose results" dropdown for the results header. Picking a saved person shows their
 * results; "Someone else…" goes back to the form. Results for details that aren't saved show
 * as "Entered details". Changing a closed select with the keyboard (arrows, Home/End, typing a
 * letter: Windows and Linux change the value right away) only previews a choice (WCAG 3.2.2): Enter
 * applies it, leaving drops it. A pick with the mouse, touch or the open list applies right away.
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
  // The option browsed to with the keyboard, not applied yet.
  const [draft, setDraft] = useState<string>();
  // True only while a key press is being handled: a `change` then comes from that key, not from a
  // pick in the open list (which on macOS follows an ArrowDown that only opened the list).
  const keyChange = useRef(false);
  const apply = (id: string | undefined) => {
    setDraft(undefined);
    if (id && id !== current) onChange(id);
  };

  return (
    <div className="relative min-w-0 max-w-1/2 sm:max-w-48">
      <select
        aria-label={copy.whoseResults}
        value={draft ?? current}
        onKeyDown={(event) => {
          // Alt+Arrow opens the list; a choice made in it applies like a click.
          if (!event.altKey) {
            keyChange.current = true;
            // A key's own change happens during its default action, before this timer runs.
            setTimeout(() => (keyChange.current = false));
          }
          if (event.key === "Enter" && draft) {
            // Without this, the same Enter would also press whatever takes focus next (e.g. the
            // first button of the "save before leaving?" window that the switch can open).
            event.preventDefault();
            apply(draft);
          }
          if (event.key === "Escape") setDraft(undefined);
        }}
        onChange={(event) => {
          if (keyChange.current) setDraft(event.target.value);
          else apply(event.target.value);
        }}
        // Leaving drops a preview: clicking Change details after arrowing must not switch first.
        onBlur={() => setDraft(undefined)}
        // A light, squared border: clearly a dropdown, without a pill's weight in the bar.
        className={inputVariants({ className: "w-auto max-w-full cursor-pointer appearance-none truncate rounded-md py-1.5 pl-2.5 pr-7 text-sm font-medium" })}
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
        className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 stroke-current text-arcana-mist"
      >
        <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export type DetailsSaveStatus = "saving" | "saved" | "failed" | "duplicate" | "selfExists";

/** The form's choice to keep (or update) the birth details being submitted. */
export type KeepChoice = { keep: boolean; isMe?: boolean; name: string };

/**
 * Inside the birth form, last: whose details these are, the optional name for someone new, and
 * whether to keep them. The reader's own new details are always kept; someone else's, or changes
 * to a saved person, only when ticked.
 */
export function KeepDetailsFields({ self, others, selected, onSelect, defaultIsMe, value, onChange }: {
  /** The reader's own saved details, if any. */
  self?: Profile;
  /** Other saved people. */
  others: Profile[];
  /** The saved person the form shows, if any. */
  selected: Profile | null;
  onSelect: (id: string) => void;
  /** Whether "Mine" starts selected for new details. */
  defaultIsMe: boolean;
  value: KeepChoice;
  onChange: (value: KeepChoice) => void;
}) {
  const { language, copy: page } = useLanguage();
  const copy = profilesCopy[language];
  const noteId = useId();
  const whoseId = useId();
  // Whose details these are, from one place: the person picked, if any; otherwise the reader's
  // choice for new details (only offered until their own are saved).
  const isMe = selected ? selected.is_self : !self && (value.isMe ?? defaultIsMe);
  const alwaysKept = !selected && isMe;
  const nameRequired = value.keep && !alwaysKept;
  const checkbox = "h-4 w-4 accent-arcana-accent";
  const row = "flex min-h-11 items-center gap-2 font-sans text-sm text-arcana-parchment";

  return (
    <div className="space-y-3">
      {/* Asked only until the reader's own details are saved; after that, new details are someone else's. */}
      {!self && <fieldset aria-labelledby={whoseId}>
        <p id={whoseId} className="mb-1.5 font-sans text-sm text-arcana-mist">{copy.whose}</p>
        <div className="flex flex-wrap gap-x-5">
          {([true, false] as const).map((mine) => (
            <label key={String(mine)} className={row}>
              <input type="radio" name={whoseId} checked={isMe === mine} className={checkbox}
                onChange={() => {
                  // "Mine" leaves a saved person picked below for new details of the reader's own.
                  if (mine && selected) onSelect(NEW_PROFILE);
                  onChange({ ...value, isMe: mine });
                }} />
              {mine ? copy.mine : copy.someoneElses}
            </label>
          ))}
        </div>
      </fieldset>}
      {/* Once the reader's own details are saved, one picker covers everyone: them, others, or new. */}
      {self ? (
        <ProfilePicker profiles={[self, ...others]} value={selected?.id ?? NEW_PROFILE} onChange={onSelect} />
      ) : (
        !isMe && others.length > 0 && (
          <ProfilePicker label={copy.savedPerson} profiles={others} value={selected?.id ?? NEW_PROFILE} onChange={onSelect} />
        )
      )}
      {!selected && (
        <TextField
          label={<>{copy.name}{!nameRequired && <> <span className="text-arcana-muted">{page.optional}</span></>}</>}
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
          required={nameRequired}
          maxLength={80}
          // Must contain a non-space character; `title` is the browser's validation message.
          pattern=".*\S.*"
          title={copy.nameRequired}
          autoComplete="off"
          placeholder={isMe ? copy.yourNamePlaceholder : copy.whoIsThis}
        />
      )}
      {!alwaysKept && (
        <label className={row}>
          <input type="checkbox" checked={value.keep} aria-describedby={value.keep ? noteId : undefined}
            onChange={(event) => onChange({ ...value, keep: event.target.checked })} className={`${checkbox} shrink-0`} />
          <span className="wrap-anywhere">
            {selected ? (selected.is_self ? copy.updateMine : copy.update(profileLabel(selected, language))) : copy.offer}
          </span>
        </label>
      )}
      {(value.keep || alwaysKept) && (
        <p id={noteId} className="font-sans text-xs text-arcana-muted">
          {alwaysKept && <>{copy.mineSaved} </>}{copy.storedNote}
        </p>
      )}
    </div>
  );
}
