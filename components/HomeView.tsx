"use client";

import { cardVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { useId } from "react";
import AccountMenu from "@/components/AccountMenu";
import { useLanguage } from "@/components/LanguageProvider";
import { supabaseConfig } from "@/lib/supabase/config";
import { ASPECT_SYMBOLS, PLANET_SYMBOLS } from "@/lib/symbols";

type ReadingKey = "transits" | "chart" | "solarReturn" | "synastry";

/** The four readings, in the order the home page offers them; transits, the daily one, first. */
const READINGS: { key: ReadingKey; path: string; glyph: string }[] = [
  { key: "transits", path: "/transits", glyph: PLANET_SYMBOLS.Moon },
  { key: "chart", path: "/chart", glyph: "✦" },
  { key: "solarReturn", path: "/solar-return", glyph: PLANET_SYMBOLS.Sun },
  { key: "synastry", path: "/synastry", glyph: ASPECT_SYMBOLS.conjunction },
];

export default function HomeView() {
  const { copy, href } = useLanguage();
  return (
    <main className="relative flex flex-1 flex-col items-center px-4 pb-12 pt-16 text-center sm:pt-20">
      <div className="absolute right-4 top-2 z-10">
        <AccountMenu />
      </div>
      {/* Subtle radial glow behind content */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 30%, color-mix(in srgb, var(--color-arcana-accent) 7%, transparent) 0%, transparent 70%)",
        }}
      />

      <div className="relative w-full max-w-3xl">
        {/* Wordmark */}
        <div className="mb-4 font-serif text-arcana-accent tracking-[0.35em] uppercase text-sm">Phase</div>

        {/* Headline */}
        <h1 className="mb-5 font-serif font-light text-5xl sm:text-6xl leading-tight text-arcana-parchment">
          {copy.heroStart}
          <br />
          <span className="text-arcana-accent">{copy.heroEnd}</span>
        </h1>

        {/* Subtitle */}
        <p className="mx-auto mb-10 max-w-lg font-sans text-lg text-arcana-mist leading-relaxed">{copy.heroIntro}</p>

        {/* The readings: each card is one link, named by its title. role="list" keeps the list in Safari, which drops
            it from lists styled without bullets. */}
        <ul role="list" aria-label={copy.readingsLabel} className="grid gap-4 text-left sm:grid-cols-2">
          {READINGS.map(({ key, path, glyph }) => (
            <ReadingCard
              key={key}
              href={href(path)}
              glyph={glyph}
              featured={key === "transits"}
              {...copy.readings[key]}
            />
          ))}
        </ul>

        {/* Accounts only: a guest's link goes through the sign-in page to the journal. A plain link, so proxy.ts
            decides on each visit: the client router would keep a guest's redirect to the sign-in page for /journal,
            and send the reader back there after signing in. */}
        {supabaseConfig && (
          <p className="mx-auto mt-8 max-w-md font-sans text-sm text-arcana-mist">
            {copy.journalNote} {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see above */}
            <a href="/journal" className="focus-ring rounded-sm text-arcana-accent underline-offset-4 hover:underline">
              {copy.journalLink}
            </a>
          </p>
        )}

        <p className="mx-auto mt-6 max-w-lg font-sans text-xs text-arcana-mist">{copy.privacy}</p>
      </div>
    </main>
  );
}

/**
 * A reading as a card. The title's link stretches over the whole card, so the card is one link named by its title
 * (its visible text, for voice control), while the label and description stay outside the name.
 */
function ReadingCard({
  href,
  glyph,
  featured,
  eyebrow,
  title,
  description,
}: {
  href: string;
  glyph: string;
  featured: boolean;
  eyebrow: string;
  title: string;
  description: string;
}) {
  const descriptionId = useId();
  return (
    <li
      className={cardVariants({
        variant: featured ? "accent" : "default",
        className:
          "group relative flex flex-col transition-colors hover:border-arcana-accent/45 hover:bg-arcana-accent/10 has-focus-visible:ring-2 has-focus-visible:ring-arcana-accent has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-arcana-ink",
      })}
    >
      <p className="mb-3 flex items-center justify-between">
        <span className="arcana-eyebrow">{eyebrow}</span>
        <span aria-hidden className="font-serif text-xl text-arcana-accent/70">
          {glyph}
        </span>
      </p>
      <h2 className="mb-2 font-serif text-2xl text-arcana-parchment">
        <Link
          href={href}
          aria-describedby={descriptionId}
          className="rounded-sm outline-hidden after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {title}
        </Link>
      </h2>
      <p id={descriptionId} className="font-sans text-sm leading-relaxed text-arcana-mist">
        {description}
      </p>
      <span
        aria-hidden
        className="mt-4 font-sans text-sm text-arcana-accent transition-transform group-hover:translate-x-1"
      >
        →
      </span>
    </li>
  );
}
