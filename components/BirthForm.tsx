"use client";

import { useState, FormEvent } from "react";
import PlaceAutocomplete from "./PlaceAutocomplete";
import type { BirthData } from "@/types";
import type { GeocodeResult } from "@/app/api/geocode/route";

interface BirthFormProps {
  onSubmit: (data: BirthData) => void;
  isLoading: boolean;
}

export default function BirthForm({ onSubmit, isLoading }: BirthFormProps) {
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [place, setPlace] = useState<GeocodeResult | null>(null);

  const today = new Date().toISOString().split("T")[0];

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
    "w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-300";

  const canSubmit = !isLoading && !!birthDate && !!place;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Birth date */}
      <div>
        <label htmlFor="birthDate" className={labelClass}>
          Birth date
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
          Birth time{" "}
          <span className="font-normal text-slate-500">(optional)</span>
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
          <p className="mt-1.5 text-xs text-slate-500">
            Improves Moon sign accuracy when provided.
          </p>
        )}
      </div>

      {/* Birth place — autocomplete resolves timezone automatically */}
      <div>
        <label htmlFor="birthPlace" className={labelClass}>
          Birth place
        </label>
        <PlaceAutocomplete
          id="birthPlace"
          onSelect={(result) => setPlace(result)}
          onClear={() => setPlace(null)}
        />
        <p className="mt-1.5 text-xs text-slate-500">
          Select from the suggestions to enable accurate timezone detection.
        </p>
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full rounded-full bg-amber-400 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
      >
        {isLoading ? "Calculating..." : "Show my transits"}
      </button>
    </form>
  );
}
