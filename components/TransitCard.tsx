import { Card, Disclosure } from "@josefinaestevez/ui";
import type { Transit, TransitIntensity } from "@/types";
import { define, type GlossaryTerm } from "@/lib/glossary";
import { translations } from "@/lib/translations";
import { ASPECT_COLORS, ASPECT_SYMBOLS, PLANET_SYMBOLS } from "@/lib/symbols";

const t = translations.en;

interface TransitCardProps {
  transit: Transit;
}

const INTENSITY_BADGES: Record<TransitIntensity, { label: string; class: string }> = {
  strong:   { label: "Strong",   class: "bg-arcana-accent/10 text-arcana-accent border border-arcana-accent/30" },
  moderate: { label: "Moderate", class: "bg-arcana-mist/10 text-arcana-mist border border-arcana-mist/20" },
  mild:     { label: "Mild",     class: "text-arcana-mist/40 border border-arcana-mist/10" },
};

export default function TransitCard({ transit }: TransitCardProps) {
  const { transitPlanet, natalPlanet, aspect, intensity, label, description } = transit;
  const aspectColor = ASPECT_COLORS[aspect.type];
  const badge = INTENSITY_BADGES[intensity];
  const terms = new Map<GlossaryTerm, string>([
    [transitPlanet, transitPlanet],
    [aspect.type, aspect.type],
    [natalPlanet, natalPlanet],
    ["natal", t.terms.natal],
    ["orb", t.terms.orb],
  ]);

  return (
    <Card as="article">
      {/* Header row */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1.5 font-sans font-medium text-arcana-parchment">
            <span className="text-arcana-accent/70" aria-hidden>{PLANET_SYMBOLS[transitPlanet]}</span>
            {transitPlanet}
          </span>
          <span className={`text-base ${aspectColor}`} aria-hidden>
            {ASPECT_SYMBOLS[aspect.type]}
          </span>
          <span className="flex items-center gap-1.5 font-sans text-arcana-mist">
            <span aria-hidden>{PLANET_SYMBOLS[natalPlanet]}</span>
            natal {natalPlanet}
          </span>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-sans text-xs ${badge.class}`}>
          {badge.label}
        </span>
      </div>

      {/* Label */}
      <h3 className="mb-2 font-serif text-base font-medium text-arcana-parchment capitalize">
        {label}
      </h3>

      {/* Description */}
      <p className="font-sans text-sm leading-relaxed text-arcana-mist">{description}</p>

      <Disclosure
        className="mt-4"
        summary={<>{t.terms.toggle}<span className="sr-only"> ({label})</span></>}
      >
        <dl className="space-y-2 border-l border-arcana-accent/15 pl-3 text-xs">
          {[...terms].map(([term, name]) => (
            <div key={term}>
              <dt className="font-medium capitalize text-arcana-parchment/80">{name}</dt>
              <dd className="leading-relaxed text-arcana-mist">{define(term)}</dd>
            </div>
          ))}
        </dl>
      </Disclosure>

      {/* Footer metadata */}
      <div className="mt-4 flex items-center gap-3 font-sans text-xs text-arcana-mist/30">
        <span className={`capitalize font-medium ${aspectColor}`}>{aspect.type}</span>
        <span>·</span>
        <span>{aspect.orb}° orb</span>
        <span>·</span>
        <span>
          {transit.transitPosition.sign} {Math.floor(transit.transitPosition.degreeInSign)}°
          {" → "}
          {transit.natalPosition.sign} {Math.floor(transit.natalPosition.degreeInSign)}°
        </span>
      </div>
    </Card>
  );
}
