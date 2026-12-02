"use client";

import { useEffect, useState } from "react";
import type { SummaryResponse } from "@/lib/schemas";
import { translations } from "@/lib/translations";
import type { BirthData } from "@/types";

const t = translations.en.summary;

export default function SummaryCard({ birthData }: { birthData: BirthData }) {
  const [summary, setSummary] = useState<SummaryResponse | "loading" | "hidden">("loading");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(birthData),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then(setSummary)
      .catch(() => {
        if (!controller.signal.aborted) setSummary("hidden");
      });
    return () => controller.abort();
  }, [birthData]);

  if (summary === "hidden") return null;

  if (summary === "loading") {
    return (
      <div
        role="status"
        className="mb-6 rounded-xl border border-arcana-gold/15 bg-arcana-ink/80 p-5 sm:p-6"
      >
        <p className="mb-4 font-sans text-xs text-arcana-mist/40">{t.loading}</p>
        <div className="animate-pulse space-y-2" aria-hidden>
          <div className="h-3 w-2/3 rounded bg-arcana-mist/10" />
          <div className="h-3 w-full rounded bg-arcana-mist/10" />
          <div className="h-3 w-5/6 rounded bg-arcana-mist/10" />
        </div>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="summary-title"
      className="mb-6 rounded-xl border border-arcana-gold/25 bg-arcana-gold/5 p-5 sm:p-6"
    >
      <h2
        id="summary-title"
        className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-gold/70"
      >
        {t.title}
      </h2>
      {summary.headline && (
        <p className="mb-2 font-serif text-xl font-light text-arcana-parchment">{summary.headline}</p>
      )}
      <p className="font-sans text-sm leading-relaxed text-arcana-mist">{summary.summary}</p>

      {summary.themes.length > 0 && (
        <ul aria-label={t.themes} className="mt-4 flex flex-wrap gap-2">
          {summary.themes.map((theme) => (
            <li
              key={theme}
              className="rounded-full border border-arcana-gold/20 px-2.5 py-0.5 font-sans text-xs text-arcana-parchment/80"
            >
              {theme}
            </li>
          ))}
        </ul>
      )}

      {summary.gentle_suggestion && (
        <p className="mt-4 font-sans text-sm text-arcana-parchment/80">
          <span className="font-medium text-arcana-gold/80">{t.suggestion}: </span>
          {summary.gentle_suggestion}
        </p>
      )}

      <p className="mt-4 font-sans text-xs text-arcana-mist/40">{t.disclaimer}</p>
    </section>
  );
}
