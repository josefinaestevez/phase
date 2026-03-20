"use client";

import { useState, FormEvent } from "react";
import type { BirthData } from "@/types";

interface BirthFormProps {
  onSubmit: (data: BirthData) => void;
  isLoading: boolean;
}

export default function BirthForm({ onSubmit, isLoading }: BirthFormProps) {
  const [birthDate, setBirthDate] = useState("");
  const [birthPlace, setBirthPlace] = useState("");

  // Max date is today (can't be born in the future)
  const today = new Date().toISOString().split("T")[0];

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!birthDate || !birthPlace.trim()) return;
    onSubmit({ birthDate, birthPlace: birthPlace.trim() });
  }

  const inputClass =
    "w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400";

  const labelClass = "mb-1.5 block text-sm font-medium text-slate-300";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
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
        <p className="mt-1.5 text-xs text-slate-500">
          Time of birth is not required for this version.
        </p>
      </div>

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
