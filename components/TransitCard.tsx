import type { Transit, AspectType, TransitIntensity } from "@/types";

interface TransitCardProps {
  transit: Transit;
}

const PLANET_SYMBOLS: Record<string, string> = {
  Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂",
  Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇",
};

const ASPECT_SYMBOLS: Record<AspectType, string> = {
  conjunction: "☌", sextile: "✶", square: "□", trine: "△", opposition: "☍",
};

const ASPECT_COLORS: Record<AspectType, string> = {
  conjunction: "text-arcana-gold",
  sextile:     "text-emerald-400",
  square:      "text-rose-400",
  trine:       "text-sky-400",
  opposition:  "text-violet-400",
};

const INTENSITY_BADGES: Record<TransitIntensity, { label: string; class: string }> = {
  strong:   { label: "Strong",   class: "bg-arcana-gold/10 text-arcana-gold border border-arcana-gold/30" },
  moderate: { label: "Moderate", class: "bg-arcana-mist/10 text-arcana-mist border border-arcana-mist/20" },
  mild:     { label: "Mild",     class: "text-arcana-mist/40 border border-arcana-mist/10" },
};

export default function TransitCard({ transit }: TransitCardProps) {
  const { transitPlanet, natalPlanet, aspect, intensity, label, description } = transit;
  const aspectColor = ASPECT_COLORS[aspect.type];
  const badge = INTENSITY_BADGES[intensity];

  return (
    <article className="rounded-xl border border-arcana-gold/15 bg-arcana-ink/80 p-5 sm:p-6">
      {/* Header row */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1.5 font-sans font-medium text-arcana-parchment">
            <span className="text-arcana-gold/70" aria-hidden>{PLANET_SYMBOLS[transitPlanet]}</span>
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
    </article>
  );
}
