"use client";

import { useEffect, useEffectEvent, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, TextField } from "@josefinaestevez/ui";
import { EARLIEST_BIRTH_DATE, type BirthDateRangeError } from "@/lib/birth-date";
import PlaceSearch from "./PlaceSearch";
import { useLanguage } from "./LanguageProvider";
import type { BirthData, BirthPlaceError, TransitInputField } from "@/types";
import type { GeocodeResult } from "@/app/api/geocode/route";

interface BirthFormProps {
  onSubmit: (data: BirthData) => void;
  isLoading: boolean;
  invalidField: TransitInputField | null;
  birthDateError?: BirthDateRangeError;
  birthPlaceError?: BirthPlaceError;
  checkFailed: boolean;
  onEdit: (field: TransitInputField) => void;
  onInvalid: (field: TransitInputField, dateError?: BirthDateRangeError) => void;
  /** Prefilled details, e.g. a saved profile. Remount the form (change its key) to apply new ones. */
  initial?: BirthData;
  /** Label of the submit button; defaults to "Show my transits". */
  submitLabel?: string;
  /** Label of the submit button while `isLoading`; defaults to "Calculating…". */
  loadingLabel?: string;
  /** Extra fields shown before the birth date (they take part in the form's validation). */
  leading?: ReactNode;
  /** Extra fields shown above the submit button (they take part in the form's validation). */
  children?: ReactNode;
  /** Called with the details as typed (null until a date and a place are chosen), on mount and on every change. */
  onDetailsChange?: (data: BirthData | null) => void;
}

function initialPlace(data?: BirthData): GeocodeResult | undefined {
  if (!data || data.lat == null || data.lon == null) return undefined;
  return { placeId: 0, displayName: data.birthPlace, lat: data.lat, lon: data.lon };
}

/** The details as typed, once a date and a place are chosen. */
function formDetails(birthDate: string, birthTime: string, place: GeocodeResult | null): BirthData | null {
  if (!birthDate || !place) return null;
  return {
    birthDate,
    birthPlace: place.displayName,
    birthTime: birthTime || undefined,
    lat: place.lat,
    lon: place.lon,
  };
}

export default function BirthForm({
  onSubmit,
  isLoading,
  invalidField,
  birthDateError,
  birthPlaceError,
  checkFailed,
  onEdit,
  onInvalid,
  initial,
  submitLabel,
  loadingLabel,
  leading,
  children,
  onDetailsChange,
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

  const details = formDetails(birthDate, birthTime, place);
  const reportDetails = useEffectEvent(() => onDetailsChange?.(formDetails(birthDate, birthTime, place)));
  useEffect(() => {
    reportDetails();
  }, [birthDate, birthTime, place]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading || !details) return;
    onSubmit(details);
  }

  const descriptionId = invalidField ? `${invalidField}-error` : undefined;

  function errorMessage(field: TransitInputField) {
    if (invalidField !== field) return undefined;
    if (field === "birthDate" && birthDateError) return copy.birthDateRange[birthDateError];
    if (field === "birthPlace" && birthPlaceError) return copy.birthPlaceError[birthPlaceError];
    return copy.fieldError[field];
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isLoading}>
      <fieldset disabled={isLoading} className="min-w-0 space-y-5">
        {leading}
        <TextField
          ref={dateInput}
          id="birthDate"
          type="date"
          label={copy.birthDate}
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
          error={invalidField === "birthDate" ? <span role="alert">{errorMessage("birthDate")}</span> : undefined}
        />

        <TextField
          id="birthTime"
          type="time"
          label={
            <>
              {copy.birthTime} <span className="text-arcana-muted">{copy.optional}</span>
            </>
          }
          value={birthTime}
          onChange={(event) => {
            setBirthTime(event.target.value);
            onEdit("birthTime");
          }}
          onInvalid={(event) => {
            event.preventDefault();
            onInvalid("birthTime");
            event.currentTarget.focus();
          }}
          error={invalidField === "birthTime" ? <span role="alert">{errorMessage("birthTime")}</span> : undefined}
          hint={birthTime ? undefined : copy.birthTimeHint}
        />

        {/* Birth place */}
        <div>
          <label htmlFor="birthPlace" className="mb-1.5 block font-sans text-sm text-arcana-mist">
            {copy.birthPlace}
            <span aria-hidden="true" className="ml-1 text-arcana-accent">
              *
            </span>
          </label>
          <PlaceSearch
            id="birthPlace"
            required
            initial={startPlace}
            onSelect={(result) => {
              setPlace(result);
              onEdit("birthPlace");
            }}
            onClear={() => {
              setPlace(null);
              onEdit("birthPlace");
            }}
            invalid={invalidField === "birthPlace"}
            describedBy={invalidField === "birthPlace" ? descriptionId : undefined}
          />
          {invalidField === "birthPlace" && (
            <p id={descriptionId} role="alert" className="mt-1.5 font-sans text-sm text-arcana-danger">
              {errorMessage("birthPlace")}
            </p>
          )}
          <p className="mt-1.5 font-sans text-xs text-arcana-muted">
            {copy.placeHint} {copy.placeCredit}{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline">
              Open-Meteo.com
            </a>
            .
          </p>
        </div>

        {children}

        {checkFailed && (
          <p role="alert" className="text-sm text-arcana-danger">
            {copy.birthDetailsCheckFailed}
          </p>
        )}
        <Button type="submit" disabled={isLoading || !birthDate || !place} shape="pill" className="w-full">
          {isLoading ? (loadingLabel ?? copy.shortCalculating) : (submitLabel ?? copy.showTransits)}
        </Button>
      </fieldset>
    </form>
  );
}
