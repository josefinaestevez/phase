"use client";

import { Card } from "@josefinaestevez/ui";
import HowToRead from "@/components/HowToRead";
import TransitCard from "@/components/TransitCard";
import { usePersonLanguage } from "@/components/ForSelf";
import { formatTransitDegree } from "@/lib/transits/format";
import type { PlanetPosition, Transit } from "@/types";

export default function TransitReading({ transits, natalPositions, birthTimeKnown, onOpenChart }: {
  transits: Transit[];
  natalPositions: PlanetPosition[];
  birthTimeKnown?: boolean;
  onOpenChart?: () => void;
}) {
  const { copy, t, locale, names } = usePersonLanguage();

  return (
    <>
      {transits.length === 0 ? (
        <Card className="p-8 text-center sm:p-8">
          <p className="font-sans text-arcana-mist">{copy.noTransits}</p>
        </Card>
      ) : (
        <>
          <HowToRead />
          {/* The cards' h3 titles sit under this heading, not straight under the page's h1. */}
          <h2 className="sr-only">{t.transitList.title}</h2>
          <div className="mb-4 flex items-center justify-between">
            <p className="font-sans text-xs text-arcana-muted">
              {copy.transitCount(transits.length.toLocaleString(locale), transits.length === 1)}
            </p>
            <p className="font-sans text-xs text-arcana-muted">{copy.sort}</p>
          </div>
          <div className="space-y-3">
            {transits.map((transit) => <TransitCard key={transit.id} transit={transit} />)}
          </div>
        </>
      )}

      <section className="mt-10">
        <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-muted">
          {copy.natalPositions}
        </h2>
        <Card variant="muted" className="px-5 py-4 sm:px-5 sm:py-4">
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            {natalPositions.map((position) => (
              <div key={position.planet} className="flex items-baseline gap-1.5">
                <span className="w-16 shrink-0 font-sans text-xs text-arcana-muted">
                  {names(position.planet)}
                </span>
                <span className="font-sans text-xs font-medium text-arcana-parchment/70">
                  {names(position.sign)} {formatTransitDegree(position.degreeInSign, locale)}
                </span>
              </div>
            ))}
          </div>
        </Card>
        {onOpenChart && (
          <button
            type="button"
            onClick={onOpenChart}
            className="mt-1 inline-flex min-h-11 cursor-pointer items-center rounded-sm font-sans text-sm text-arcana-accent underline-offset-4 hover:underline focus-ring"
          >
            {t.chart.openChart} →
          </button>
        )}
      </section>

      {birthTimeKnown !== undefined && (
        <p className="mt-8 text-center font-sans text-xs text-arcana-muted">
          {birthTimeKnown ? copy.precise : copy.approximate}
        </p>
      )}
    </>
  );
}
