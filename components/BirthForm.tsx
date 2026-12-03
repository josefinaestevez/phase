"use client";

import { useState, useSyncExternalStore, FormEvent } from "react";
import { Button } from "@josefinaestevez/ui";
import PlaceSearch from "./PlaceSearch";
import { useLanguage } from "./LanguageProvider";
import type { BirthData } from "@/types";
import type { GeocodeResult } from "@/app/api/geocode/route";

function localIsoDate(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

const subscribeNever = () => () => {};

interface BirthFormProps {
  onSubmit: (data: BirthData) => void;
  isLoading: boolean;
}

export default function BirthForm({ onSubmit, isLoading }: BirthFormProps) {
  const { copy } = useLanguage();
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [place, setPlace] = useState<GeocodeResult | null>(null);

  // The page is prerendered, so read the date on the client, in the user's timezone.
  const today = useSyncExternalStore(subscribeNever, localIsoDate, () => undefined);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!birthDate || !place) return;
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

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Birth date */}
      <div>
        <label htmlFor="birthDate" className={labelClass}>
          {copy.birthDate}
        </label>
        <input
          id="birthDate"
          type="date"
          required
          max={today}
          value={birthDate}
          onChange={(e) => setBirthDate(e.target.value)}
          className={inputClass}
          style={{ colorScheme: "dark" }}
        />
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
          onChange={(e) => setBirthTime(e.target.value)}
          className={inputClass}
          style={{ colorScheme: "dark" }}
        />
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
          onSelect={(result) => setPlace(result)}
          onClear={() => setPlace(null)}
        />
        <p className="mt-1.5 font-sans text-xs text-arcana-mist/80">
          {copy.placeHint}
        </p>
      </div>

      <Button
        type="submit"
        disabled={isLoading || !birthDate || !place}
        shape="pill"
        className="w-full"
      >
        {isLoading ? copy.shortCalculating : copy.showTransits}
      </Button>
    </form>
  );
}
