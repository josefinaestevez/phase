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
          <div className="mb-4 flex items-center justify-between">
            <p className="font-sans text-xs text-arcana-mist/80">
              {copy.transitCount(transits.length.toLocaleString(locale), transits.length === 1)}
            </p>
            <p className="font-sans text-xs text-arcana-mist/80">{copy.sort}</p>
          </div>
          <div className="space-y-3">
            {transits.map((transit) => <TransitCard key={transit.id} transit={transit} />)}
          </div>
        </>
      )}

      <section className="mt-10">
        <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-widest text-arcana-mist/80">
          {copy.natalPositions}
        </h2>
        <Card variant="muted" className="px-5 py-4 sm:px-5 sm:py-4">
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
            {natalPositions.map((position) => (
              <div key={position.planet} className="flex items-baseline gap-1.5">
                <span className="w-16 shrink-0 font-sans text-xs text-arcana-mist/80">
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
            className="mt-3 font-sans text-sm text-arcana-accent/80 hover:text-arcana-accent focus:outline-none focus-visible:underline"
          >
            {t.chart.openChart} →
          </button>
        )}
      </section>

      {birthTimeKnown !== undefined && (
        <p className="mt-8 text-center font-sans text-xs text-arcana-mist/80">
          {birthTimeKnown ? copy.precise : copy.approximate}
        </p>
      )}
    </>
  );
}
