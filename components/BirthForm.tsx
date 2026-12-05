"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@josefinaestevez/ui";
import { EARLIEST_BIRTH_DATE, type BirthDateRangeError } from "@/lib/birth-date";
import PlaceSearch from "./PlaceSearch";
import { useLanguage } from "./LanguageProvider";
import type { BirthData, TransitInputField } from "@/types";
import type { GeocodeResult } from "@/app/api/geocode/route";

interface BirthFormProps {
  onSubmit: (data: BirthData) => void;
  isLoading: boolean;
  invalidField: TransitInputField | null;
  birthDateError?: BirthDateRangeError;
  checkFailed: boolean;
  onEdit: (field: TransitInputField) => void;
  onInvalid: (field: TransitInputField, dateError?: BirthDateRangeError) => void;
  /** Prefilled details, e.g. a saved profile. Remount the form (change its key) to apply new ones. */
  initial?: BirthData;
  /** Label of the submit button; defaults to "Show my transits". */
  submitLabel?: string;
  /** Extra fields shown above the submit button (they take part in the form's validation). */
  children?: ReactNode;
}

function initialPlace(data?: BirthData): GeocodeResult | undefined {
  if (!data || data.lat == null || data.lon == null) return undefined;
  return { placeId: 0, displayName: data.birthPlace, lat: data.lat, lon: data.lon };
}

export default function BirthForm({
  onSubmit, isLoading, invalidField, birthDateError, checkFailed, onEdit, onInvalid, initial, submitLabel, children,
}: BirthFormProps) {
  const { copy } = useLanguage();
  const [birthDate, setBirthDate] = useState(initial?.birthDate ?? "");
  const [birthTime, setBirthTime] = useState(initial?.birthTime ?? "");
  const [startPlace] = useState(() => initialPlace(initial));
  const [place, setPlace] = useState<GeocodeResult | null>(startPlace ?? null);
  const dateInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!isLoading && invalidField === "birthDate") dateInput.current?.focus();
  }, [invalidField, isLoading]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading || !birthDate || !place) return;
    onSubmit({
      birthDate,
      birthPlace: place.displayName,
      birthTime: birthTime || undefined,
      lat: place.lat,
      lon: place.lon,
    });
  }

  const inputClass =
    "w-full rounded-lg border border-arcana-accent/20 bg-arcana-ink px-4 py-3 font-sans text-arcana-parchment placeholder-arcana-mist/30 focus:border-arcana-accent/60 focus:outline-none focus:ring-1 focus:ring-arcana-accent/30";

  const labelClass = "mb-1.5 block font-sans text-sm text-arcana-mist";
  const descriptionId = invalidField ? `${invalidField}-error` : undefined;

  function fieldError(field: TransitInputField) {
    if (invalidField !== field) return null;
    const message = field === "birthDate" && birthDateError
      ? copy.birthDateRange[birthDateError]
      : copy.fieldError[field];
    return <p id={descriptionId} role="alert" className="mt-1.5 text-sm text-rose-300">{message}</p>;
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isLoading}>
      <fieldset disabled={isLoading} className="min-w-0 space-y-5">
      {/* Birth date */}
      <div>
        <label htmlFor="birthDate" className={labelClass}>
          {copy.birthDate}
        </label>
        <input
          ref={dateInput}
          id="birthDate"
          type="date"
          required
          min={EARLIEST_BIRTH_DATE}
          value={birthDate}
          onChange={(event) => {
            setBirthDate(event.target.value);
            onEdit("birthDate");
          }}
          onInvalid={(event) => {
            event.preventDefault();
            onInvalid("birthDate", event.currentTarget.validity.rangeUnderflow ? "tooEarly" : undefined);
            event.currentTarget.focus();
          }}
          aria-invalid={invalidField === "birthDate" || undefined}
          aria-describedby={invalidField === "birthDate" ? descriptionId : undefined}
          className={inputClass}
          style={{ colorScheme: "dark" }}
        />
        {fieldError("birthDate")}
      </div>

      {/* Birth time (optional) */}
      <div>
        <label htmlFor="birthTime" className={labelClass}>
          {copy.birthTime}{" "}
          <span className="text-arcana-mist/80">{copy.optional}</span>
        </label>
        <input
          id="birthTime"
          type="time"
          value={birthTime}
          onChange={(event) => { setBirthTime(event.target.value); onEdit("birthTime"); }}
          onInvalid={(event) => {
            event.preventDefault();
            onInvalid("birthTime");
            event.currentTarget.focus();
          }}
          aria-invalid={invalidField === "birthTime" || undefined}
          aria-describedby={invalidField === "birthTime" ? descriptionId : undefined}
          className={inputClass}
          style={{ colorScheme: "dark" }}
        />
        {fieldError("birthTime")}
        {!birthTime && (
          <p className="mt-1.5 font-sans text-xs text-arcana-mist/80">
            {copy.birthTimeHint}
          </p>
        )}
      </div>

      {/* Birth place */}
      <div>
        <label htmlFor="birthPlace" className={labelClass}>
          {copy.birthPlace}
        </label>
        <PlaceSearch
          id="birthPlace"
          initial={startPlace}
          onSelect={(result) => { setPlace(result); onEdit("birthPlace"); }}
          onClear={() => { setPlace(null); onEdit("birthPlace"); }}
          invalid={invalidField === "birthPlace"}
          describedBy={invalidField === "birthPlace" ? descriptionId : undefined}
        />
        {fieldError("birthPlace")}
        <p className="mt-1.5 font-sans text-xs text-arcana-mist/80">
          {copy.placeHint}
        </p>
      </div>

      {children}

      {checkFailed && <p role="alert" className="text-sm text-rose-300">{copy.birthDetailsCheckFailed}</p>}
      <Button
        type="submit"
        disabled={isLoading || !birthDate || !place}
        shape="pill"
        className="w-full"
      >
        {isLoading ? copy.shortCalculating : submitLabel ?? copy.showTransits}
      </Button>
      </fieldset>
    </form>
  );
}
