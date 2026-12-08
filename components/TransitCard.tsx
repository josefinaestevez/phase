import { Card, Disclosure } from "@josefinaestevez/ui";
import type { Transit, TransitIntensity } from "@/types";
import { define, type GlossaryTerm } from "@/lib/glossary";
import GlossaryLink from "@/components/GlossaryLink";
import { useLanguage } from "@/components/LanguageProvider";
import { formatTransitDegree } from "@/lib/transits/format";
import ApproximateMark from "@/components/ApproximateMark";
import ExplainSection from "@/components/ExplainSection";
import { transitSection } from "@/lib/explain-sections";
import { ASPECT_COLORS, ASPECT_SYMBOLS, PLANET_SYMBOLS } from "@/lib/symbols";

interface TransitCardProps {
  transit: Transit;
  /** Depends on a birth time that wasn't given (a transit to the natal Moon). */
  approximate?: boolean;
}

const INTENSITY_BADGES: Record<TransitIntensity, string> = {
  strong: "bg-arcana-accent/10 text-arcana-accent border border-arcana-accent/30",
  moderate: "bg-arcana-mist/10 text-arcana-mist border border-arcana-mist/20",
  mild: "text-arcana-mist border border-arcana-mist/10",
};

export default function TransitCard({ transit, approximate = false }: TransitCardProps) {
  const { t, language, locale, names } = useLanguage();
  const { transitPlanet, natalPlanet, aspect, intensity } = transit;
  const label = t.transitCard.label(transit);
  const description = t.transitCard.description(transit);
  const aspectColor = ASPECT_COLORS[aspect.type];
  const terms = new Map<GlossaryTerm, string>([
    [transitPlanet, names(transitPlanet)],
    [aspect.type, names(aspect.type)],
    [natalPlanet, names(natalPlanet)],
    ["natal", t.terms.natal],
    ["orb", t.terms.orb],
  ]);

  return (
    <Card as="article">
      {/* Header row */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1.5 font-sans font-medium text-arcana-parchment">
            <span className="text-arcana-accent" aria-hidden>
              {PLANET_SYMBOLS[transitPlanet]}
            </span>
            {names(transitPlanet)}
          </span>
          <span className={`text-base ${aspectColor}`} aria-hidden>
            {ASPECT_SYMBOLS[aspect.type]}
          </span>
          <span className="flex items-center gap-1.5 font-sans text-arcana-mist">
            <span aria-hidden>{PLANET_SYMBOLS[natalPlanet]}</span>
            {t.transitCard.natalPlanet(natalPlanet)}
          </span>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {approximate && <ApproximateMark badge />}
          <span className={`rounded-full px-2.5 py-0.5 font-sans text-xs ${INTENSITY_BADGES[intensity]}`}>
            {t.transitCard.intensity[intensity]}
          </span>
        </div>
      </div>

      {/* Label */}
      <h3 className="mb-2 font-serif text-base font-medium text-arcana-parchment">{label}</h3>

      {/* Description */}
      <p className="font-sans text-sm leading-relaxed text-arcana-mist">{description}</p>

      <ExplainSection
        className="mt-3"
        context={label}
        target={{ kind: "transit", id: transit.id }}
        // `approximate` already means "no birth time, and this transit depends on it".
        section={transitSection(transit, !approximate)}
      />

      <Disclosure
        className="mt-1"
        summary={
          <>
            {t.terms.toggle}
            <span className="sr-only"> ({label})</span>
          </>
        }
      >
        <dl className="space-y-2 border-l border-arcana-accent/15 pl-3 text-xs">
          {[...terms].map(([term, name]) => (
            <div key={term}>
              <dt className="font-medium capitalize text-arcana-parchment/80">
                <GlossaryLink term={term} inline>
                  {name}
                </GlossaryLink>
              </dt>
              <dd className="leading-relaxed text-arcana-mist">{define(term, language)}</dd>
            </div>
          ))}
        </dl>
      </Disclosure>

      {/* Footer metadata */}
      <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1.5 font-sans text-xs text-arcana-mist">
        <span className="inline-flex items-baseline gap-2">
          <span className={`capitalize font-medium ${aspectColor}`}>{names(aspect.type)}</span>
          <span aria-hidden>·</span>
          <span>
            {aspect.orb.toLocaleString(locale)}° {t.terms.orb}
          </span>
        </span>
        <span>
          {names(transit.transitPosition.sign)} {formatTransitDegree(transit.transitPosition.degreeInSign, locale)}
          {" → "}
          {names(transit.natalPosition.sign)} {formatTransitDegree(transit.natalPosition.degreeInSign, locale)}
        </span>
      </div>
    </Card>
  );
}
