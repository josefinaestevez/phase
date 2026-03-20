import type { Transit, AspectType, TransitIntensity } from "@/types";

interface TransitCardProps {
  transit: Transit;
}

const PLANET_SYMBOLS: Record<string, string> = {
  Sun: "☉",
  Moon: "☽",
  Mercury: "☿",
  Venus: "♀",
  Mars: "♂",
  Jupiter: "♃",
  Saturn: "♄",
  Uranus: "♅",
  Neptune: "♆",
  Pluto: "♇",
};

const ASPECT_SYMBOLS: Record<AspectType, string> = {
  conjunction: "☌",
  sextile: "✶",
  square: "□",
  trine: "△",
  opposition: "☍",
};

const ASPECT_COLORS: Record<AspectType, string> = {
  conjunction: "text-amber-400",
  sextile: "text-emerald-400",
  square: "text-rose-400",
  trine: "text-sky-400",
  opposition: "text-violet-400",
};

const INTENSITY_BADGES: Record<TransitIntensity, { label: string; class: string }> = {
  strong: { label: "Strong", class: "bg-amber-400/15 text-amber-400 border border-amber-400/30" },
  moderate: { label: "Moderate", class: "bg-slate-700/60 text-slate-300 border border-slate-600" },
  mild: { label: "Mild", class: "bg-slate-800/60 text-slate-500 border border-slate-700" },
};

export default function TransitCard({ transit }: TransitCardProps) {
  const { transitPlanet, natalPlanet, aspect, intensity, label, description } = transit;

  const aspectColor = ASPECT_COLORS[aspect.type];
  const badge = INTENSITY_BADGES[intensity];

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
      {/* Header row */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Transiting planet */}
          <span className="flex items-center gap-1.5 font-medium text-slate-100">
            <span className="text-amber-400" aria-hidden>
              {PLANET_SYMBOLS[transitPlanet]}
            </span>
            {transitPlanet}
          </span>

          {/* Aspect symbol */}
          <span className={`text-lg font-light ${aspectColor}`} aria-hidden>
            {ASPECT_SYMBOLS[aspect.type]}
          </span>

          {/* Natal planet */}
          <span className="flex items-center gap-1.5 text-slate-400">
            <span aria-hidden>{PLANET_SYMBOLS[natalPlanet]}</span>
            natal {natalPlanet}
          </span>
        </div>

        {/* Intensity badge */}
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${badge.class}`}>
          {badge.label}
        </span>
      </div>

      {/* Label (human-readable transit name) */}
      <h3 className="mb-2 text-base font-semibold text-slate-100 capitalize">
        {label}
      </h3>

      {/* Grounded description */}
      <p className="text-sm leading-relaxed text-slate-400">{description}</p>

      {/* Footer: aspect type + orb */}
      <div className="mt-4 flex items-center gap-3 text-xs text-slate-600">
        <span className={`capitalize font-medium ${aspectColor}`}>
          {aspect.type}
        </span>
        <span>·</span>
        <span>{aspect.orb}° orb</span>
        <span>·</span>
        <span>
          {transit.transitPosition.sign} {Math.floor(transit.transitPosition.degreeInSign)}° →{" "}
          {transit.natalPosition.sign} {Math.floor(transit.natalPosition.degreeInSign)}°
        </span>
      </div>
    </article>
  );
}
