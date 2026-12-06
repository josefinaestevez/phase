"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button, Disclosure, TextField } from "@josefinaestevez/ui";
import { birthTimeCopy, lessAccurate } from "@/lib/birth-time-copy";
import { profileLabel, type Profile } from "@/lib/profiles";
import { profilesCopy } from "@/lib/profiles-copy";
import { isBirthTime } from "@/lib/readings/birth-time";
import type { ReadingsView } from "@/lib/readings/unsaved";
import { useLanguage } from "@/components/LanguageProvider";

/**
 * Shown with results calculated without a birth time (#19): what that makes less accurate, why,
 * and where to find the time, with Add birth time to enter it in place and recalculate. For a saved
 * person, the reader can also save the time to their details ("Update … saved details", unticked).
 */
export default function BirthTimeNotice({
  view,
  signedIn,
  saveTarget,
  busy = false,
  marked = true,
  onAdd,
}: {
  view: ReadingsView;
  /** Whether the results carry ≈ marks (sample transits don't), so the intro can refer to them. */
  marked?: boolean;
  /** The details with the time are being checked before recalculating. */
  busy?: boolean;
  signedIn: boolean;
  /** The saved person the time can be saved to, if any (see timeSaveTarget). */
  saveTarget?: Profile;
  onAdd: (time: string, saveToPerson: boolean) => void;
}) {
  const { language, copy: page } = useLanguage();
  const copy = birthTimeCopy[language];
  const people = profilesCopy[language];
  const headingId = useId();
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [saveToPerson, setSaveToPerson] = useState(false);
  const timeInput = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  // Where focus goes after opening or closing the time field: into it, or back to Add birth time.
  const focusNext = useRef<"time" | "add" | null>(null);
  useEffect(() => {
    if (focusNext.current === "time") timeInput.current?.focus();
    if (focusNext.current === "add") addButton.current?.focus();
    focusNext.current = null;
  }, [open]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!isBirthTime(time)) {
      setInvalid(true);
      timeInput.current?.focus();
      return;
    }
    onAdd(time, Boolean(saveTarget) && saveToPerson);
  }

  function close() {
    if (busy) return;
    focusNext.current = "add";
    setOpen(false);
    setTime("");
    setInvalid(false);
  }

  return (
    <section
      aria-labelledby={headingId}
      className="mb-8 rounded-lg border border-arcana-accent/20 bg-arcana-accent/5 px-5 py-4 font-sans text-sm leading-relaxed text-arcana-parchment/90"
    >
      <h2 id={headingId} className="mb-2 font-serif text-lg font-light text-arcana-parchment">
        {copy.title}
      </h2>
      <p className="text-arcana-mist">{marked ? copy.intro : copy.introUnmarked}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-arcana-parchment/80">
        {lessAccurate(language, view).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <Disclosure className="mt-3" summary={copy.more}>
        <div className="space-y-2 border-l border-arcana-accent/15 pl-3 text-arcana-mist">
          <p>{copy.why}</p>
          <p>{copy.where}</p>
        </div>
      </Disclosure>

      {open ? (
        <form
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
          }}
          noValidate
          aria-busy={busy}
          className="mt-4 space-y-4"
        >
          <TextField
            ref={timeInput}
            id="added-birth-time"
            type="time"
            label={copy.timeLabel}
            required
            value={time}
            onChange={(event) => {
              setTime(event.target.value);
              setInvalid(false);
            }}
            hint={invalid ? undefined : copy.timeHint}
            error={invalid ? <span role="alert">{page.fieldError.birthTime}</span> : undefined}
          />
          {saveTarget && (
            <label className="flex min-h-11 items-center gap-2 text-arcana-parchment">
              <input
                type="checkbox"
                checked={saveToPerson}
                onChange={(event) => setSaveToPerson(event.target.checked)}
                className="h-4 w-4 accent-arcana-accent"
              />
              {saveTarget.is_self ? people.updateMine : people.update(profileLabel(saveTarget, language))}
            </label>
          )}
          {signedIn && <p className="text-xs text-arcana-muted">{copy.newReading}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" shape="pill" className="min-h-11" isLoading={busy}>
              {copy.recalculate}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              shape="pill"
              className="min-h-11"
              disabled={busy}
              onClick={close}
            >
              {copy.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <Button
          ref={addButton}
          variant="ghost"
          size="sm"
          shape="pill"
          className="mt-4 min-h-11"
          onClick={() => {
            focusNext.current = "time";
            setOpen(true);
          }}
        >
          {copy.add}
        </Button>
      )}
    </section>
  );
}
