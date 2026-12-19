"use client";

import { cardVariants } from "@josefinaestevez/ui";
import Link from "next/link";
import { useId, useSyncExternalStore } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { useChartSettings } from "@/components/readings/useChartSettings";
import { useReadingRequest } from "@/components/readings/useReadingRequest";
import { daysToBirthday } from "@/lib/guest-sky";
import { type BigThree, bigThree } from "@/lib/natal/overview";
import { chartView } from "@/lib/natal/view";
import { isNatalChart, isTransitResult } from "@/lib/readings/replies";
import { ASPECT_SYMBOLS, PLANET_SYMBOLS, SIGN_SYMBOLS } from "@/lib/symbols";
import { rankTransits } from "@/lib/transits/rank";
import type { BirthData } from "@/types";

/** The pieces the home page's personal views share: a guest's "Your sky" (#374) and a reader's "Your day" (#366). */

export type ReadingKey = "transits" | "chart" | "solarReturn" | "synastry";

/** The four readings, in the order the home page offers them; transits, the daily one, first. */
export const READINGS: { key: ReadingKey; path: string; glyph: string }[] = [
  { key: "transits", path: "/transits", glyph: PLANET_SYMBOLS.Moon },
  { key: "chart", path: "/chart", glyph: "✦" },
  { key: "solarReturn", path: "/solar-return", glyph: PLANET_SYMBOLS.Sun },
  { key: "synastry", path: "/synastry", glyph: ASPECT_SYMBOLS.conjunction },
];

const subscribeNever = () => () => {};

/**
 * Someone's chart and today's transits, for the home page: their Sun, Moon and Ascendant, their transits strongest
 * first, and a line for each reading's card.
 */
export function useSky(birthData: BirthData) {
  const { copy, t } = useLanguage();
  const { homeSky } = copy;
  const [settings] = useChartSettings();
  const chart = useReadingRequest("/api/chart", birthData, [birthData], isNatalChart);
  const transits = useReadingRequest("/api/transits", birthData, [birthData], isTransitResult);
  const three = typeof chart.state === "object" ? bigThree(chartView(chart.state, settings)) : null;
  const ranked =
    typeof transits.state === "object"
      ? rankTransits(transits.state.transits, Boolean(birthData.birthTime))
      : undefined;
  // The reader's own date, read in the browser only.
  const days = useSyncExternalStore(
    subscribeNever,
    () => daysToBirthday(birthData.birthDate, new Date()),
    () => null
  );
  const lines: Record<ReadingKey, string | undefined> = {
    transits: !ranked
      ? undefined
      : ranked[0]
        ? homeSky.transits(t.transitCard.label(ranked[0]))
        : homeSky.transitsQuiet,
    chart: homeSky.chart,
    solarReturn: days === null ? undefined : homeSky.solarReturn(days),
    synastry: homeSky.synastry,
  };
  return { chart, transits, three, ranked, lines };
}

/**
 * Sun, Moon and Ascendant as chips; the Ascendant asks for a birth time when there's none, and with `onAddTime` the
 * ask is a button that opens the details with the time field ready (#384).
 */
export function BigThreeChips({ three, onAddTime }: { three: BigThree; onAddTime?: () => void }) {
  const { copy, names } = useLanguage();
  const { homeSky } = copy;
  return (
    <ul role="list" aria-label={homeSky.bigThreeLabel} className="flex flex-wrap justify-center gap-2">
      {(
        [
          ["sun", homeSky.sun, PLANET_SYMBOLS.Sun, three.sun],
          ["moon", homeSky.moon, PLANET_SYMBOLS.Moon, three.moon],
          ["ascendant", homeSky.ascendant, "AC", three.ascendant],
        ] as const
      ).map(([key, label, glyph, sign]) => (
        <li
          key={key}
          className="flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-4 py-1.5 font-text text-sm text-text"
        >
          <span aria-hidden className="font-display text-accent">
            {glyph}
          </span>
          <span className="text-text-secondary">{label}</span>{" "}
          {sign ? (
            <span>
              <span aria-hidden className="text-accent">
                {SIGN_SYMBOLS[sign]}
              </span>{" "}
              {names(sign)}
            </span>
          ) : onAddTime ? (
            <button
              type="button"
              onClick={onAddTime}
              className="focus-ring rounded-sm text-accent underline underline-offset-4 hover:no-underline"
            >
              {homeSky.noAscendant}
            </button>
          ) : (
            <span className="text-text-muted">{homeSky.noAscendant}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * A reading as a card. The title's link stretches over the whole card, so the card is one link named by its title
 * (its visible text, for voice control), while the label and description stay outside the name.
 */
export function ReadingCard({
  href,
  glyph,
  eyebrow,
  title,
  description,
  className = "",
}: {
  href: string;
  glyph: string;
  className?: string;
  eyebrow: string;
  title: string;
  description: string;
}) {
  const descriptionId = useId();
  return (
    <li
      className={cardVariants({
        // All four alike (#311): no card looks picked before the reader picks one.
        variant: "default",
        className: `group relative flex flex-col transition-colors hover:border-accent/45 hover:bg-accent/10 has-focus-visible:ring-2 has-focus-visible:ring-accent has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-surface ${className}`,
      })}
    >
      <p className="mb-2 flex items-center justify-between">
        <span className="eyebrow">{eyebrow}</span>
        <span aria-hidden className="font-display text-xl text-accent/70">
          {glyph}
        </span>
      </p>
      <h2 className="mb-2 flex items-baseline justify-between gap-3 font-display text-2xl text-text">
        <Link
          href={href}
          aria-describedby={descriptionId}
          className="rounded-sm outline-hidden after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {title}
        </Link>
        <span
          aria-hidden
          className="pointer-events-none font-text text-sm text-accent transition-transform group-hover:translate-x-1"
        >
          →
        </span>
      </h2>
      <p id={descriptionId} className="font-text text-sm leading-relaxed text-text-secondary">
        {description}
      </p>
    </li>
  );
}
