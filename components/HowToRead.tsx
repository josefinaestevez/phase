import type { AspectType } from "@/types";
import { define } from "@/lib/glossary";
import { translations } from "@/lib/translations";

const t = translations.en;
const ASPECT_TYPES: AspectType[] = ["conjunction", "sextile", "square", "trine", "opposition"];

export default function HowToRead() {
  return (
    <details className="mb-6 rounded-xl border border-arcana-gold/10 bg-arcana-ink/40 px-5 py-4 font-sans text-sm">
      <summary className="cursor-pointer font-medium text-arcana-parchment/80 hover:text-arcana-parchment focus-visible:outline focus-visible:outline-arcana-gold/50">
        {t.howToRead.title}
      </summary>
      <div className="mt-3 space-y-3 leading-relaxed text-arcana-mist">
        <p>{t.howToRead.intro}</p>
        <div>
          <p className="mb-2">{t.howToRead.aspects}</p>
          <dl className="space-y-1.5 border-l border-arcana-gold/15 pl-3 text-xs">
            {ASPECT_TYPES.map((type) => (
              <div key={type}>
                <dt className="inline font-medium capitalize text-arcana-parchment/80">{type}</dt>
                <dd className="inline"> — {define(type)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p>{t.howToRead.orb}</p>
        <p>{t.howToRead.intensity}</p>
      </div>
    </details>
  );
}
