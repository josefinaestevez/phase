"use client";

import { useState, FormEvent } from "react";
import type { BirthData } from "@/types";

interface BirthFormProps {
  onSubmit: (data: BirthData) => void;
  isLoading: boolean;
}

// All supported UTC offsets in hours, including common fractional zones
const UTC_OFFSETS: number[] = [
  -12, -11, -10, -9.5, -9, -8, -7, -6, -5, -4, -3.5, -3, -2, -1,
  0,
  1, 2, 3, 3.5, 4, 4.5, 5, 5.5, 5.75, 6, 6.5, 7, 8, 8.75, 9, 9.5,
  10, 10.5, 11, 12, 12.75, 13, 14,
];

function formatOffset(offset: number): string {
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const hours = Math.floor(abs);
  const minutes = Math.round((abs % 1) * 60);
  if (minutes === 0) return `UTC${sign}${hours}`;
  return `UTC${sign}${hours}:${String(minutes).padStart(2, "0")}`;
}

export default function BirthForm({ onSubmit, isLoading }: BirthFormProps) {
  const [birthDate, setBirthDate] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [utcOffset, setUtcOffset] = useState(0);

  const today = new Date().toISOString().split("T")[0];

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!birthDate || !birthPlace.trim()) return;
    onSubmit({
      birthDate,
      birthPlace: birthPlace.trim(),
      birthTime: birthTime || undefined,
      utcOffset: birthTime ? utcOffset : undefined,
    });
  }

  const inputClass =
    "w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-300";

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

      {/* Birth time + UTC offset (side by side when time is entered) */}
      <div className={birthTime ? "grid grid-cols-2 gap-3" : undefined}>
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
              Improves Moon accuracy by up to ±12°.
            </p>
          )}
        </div>

        {/* UTC offset — only shown when a time is entered */}
        {birthTime && (
          <div>
            <label htmlFor="utcOffset" className={labelClass}>
              UTC offset
            </label>
            <select
              id="utcOffset"
              value={utcOffset}
              onChange={(e) => setUtcOffset(Number(e.target.value))}
              className={inputClass}
              style={{ colorScheme: "dark" }}
            >
              {UTC_OFFSETS.map((offset) => (
                <option key={offset} value={offset}>
                  {formatOffset(offset)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Birth place */}
      <div>
        <label htmlFor="birthPlace" className={labelClass}>
          Birth place
        </label>
        <input
          id="birthPlace"
          type="text"
          required
          placeholder="e.g. New York, NY"
          value={birthPlace}
          onChange={(e) => setBirthPlace(e.target.value)}
          className={inputClass}
        />
        <p className="mt-1.5 text-xs text-slate-500">
          City and country or state. Used for display in this version.
        </p>
      </div>

      <button
        type="submit"
        disabled={isLoading || !birthDate || !birthPlace.trim()}
        className="w-full rounded-full bg-amber-400 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
      >
        {isLoading ? "Calculating..." : "Show my transits"}
      </button>
    </form>
  );
}
