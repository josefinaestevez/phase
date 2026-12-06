/**
 * Static "Explain this" content for each section of a reading (#23): what the section is, how to read
 * it and why it matters, for readers new to astrology. Per-item text (a planet, a transit) is put
 * together from the data, the glossary's definitions (lib/glossary.ts, the single source of terms) and
 * the framing in lib/explain-copy.ts, so no definition is written twice.
 */
import { GLOSSARY, define, whyItMatters, type GlossaryTerm, type HouseTerm } from "@/lib/glossary";
import { explainCopy, type ExplanationText } from "@/lib/explain-copy";
import type { Language } from "@/lib/language";
import { names } from "@/lib/page-copy";
import { translations } from "@/lib/translations";
import type { AspectType, HouseSystem, NodeType, Planet, TransitIntensity, ZodiacSign } from "@/types";

/** Plain text, or text linking to a glossary entry. */
export type Segment = string | { text: string; term: GlossaryTerm };
export type RichText = Segment[];

export interface Explanation {
  what: RichText;
  how: RichText;
  /** One per layer of an item (planet, sign, house…), listed under "how". */
  points: RichText[];
  why: RichText;
  /** Only when the section depends on a birth time that wasn't given (#19). */
  approximate?: RichText;
}

/** Every section that has an "Explain this". The data in each is all its text depends on. */
export type ExplainSection =
  | {
      kind: "transit";
      transitPlanet: Planet;
      natalPlanet: Planet;
      aspect: AspectType;
      orb: number;
      intensity: TransitIntensity;
      approximate: boolean;
    }
  | { kind: "natalPositions"; hasTransits: boolean; approximate: boolean }
  | { kind: "wheel"; hasHouses: boolean; approximate: boolean }
  | { kind: "planet"; planet: Planet; sign: ZodiacSign; house?: number; retrograde: boolean; approximate: boolean }
  | {
      kind: "nodes";
      north: { sign: ZodiacSign; house?: number };
      south: { sign: ZodiacSign; house?: number };
      nodeType: NodeType;
    }
  | { kind: "angles"; ascendant: ZodiacSign; midheaven: ZodiacSign }
  | { kind: "houses"; system: HouseSystem }
  | { kind: "aspects"; count: number; approximate: boolean };

export type ExplainSectionKind = ExplainSection["kind"];

export interface ExplainOptions {
  language: Language;
  /** The reader's own details ("you") or someone else's (neutral); see lib/readings/wording.ts. */
  forSelf: boolean;
}

const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;

/** Whether `term` names a glossary entry, so its link has an anchor on /glossary. */
export function isGlossaryTerm(term: string): term is GlossaryTerm {
  return Object.hasOwn(GLOSSARY, term);
}

/** Splits `[shown text](glossary term)` markup into segments. An unknown term stays plain text. */
export function parseRichText(markup: string): RichText {
  const segments: RichText = [];
  let last = 0;
  for (const match of markup.matchAll(LINK)) {
    const [whole, text, term] = match;
    if (match.index > last) segments.push(markup.slice(last, match.index));
    segments.push(isGlossaryTerm(term) ? { text, term } : text);
    last = match.index + whole.length;
  }
  if (last < markup.length) segments.push(markup.slice(last));
  return segments;
}

/** The text without links, e.g. for checks and screen reader labels. */
export function plainText(text: RichText): string {
  return text.map((segment) => (typeof segment === "string" ? segment : segment.text)).join("");
}

const link = (term: GlossaryTerm, text: string) => `[${text}](${term})`;
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
const houseTerm = (house: number) => `house-${house}` as HouseTerm;
const ASPECT_TYPES: AspectType[] = ["conjunction", "sextile", "square", "trine", "opposition"];

function texts(section: ExplainSection, { language, forSelf }: ExplainOptions): ExplanationText {
  const copy = explainCopy[language];
  const name = names[language];
  const named = (term: Parameters<typeof name>[0] & GlossaryTerm) => link(term, name(term));
  const houseLink = (house: number) => link(houseTerm(house), copy.houseName(house));
  /** The term's name as its glossary entry spells it ("Medio Cielo", "Nodos lunares"). */
  const entryName = (term: GlossaryTerm) => GLOSSARY[term][language].name;
  /** One term of an item, defined by the glossary: "[Mars](Mars) (the planet). Associated with energy…". */
  const point = (term: GlossaryTerm, shown: string, role?: string) =>
    `${link(term, capitalize(shown))}${role ? ` (${role})` : ""}. ${define(term, language, forSelf)}`;

  switch (section.kind) {
    case "transit": {
      const { transitPlanet, natalPlanet, aspect } = section;
      const orb = section.orb.toLocaleString(language === "es" ? "es" : "en-US");
      return copy.transit(
        {
          theTransit: copy.thePlanet(transitPlanet, named(transitPlanet)),
          theNatal: copy.thePlanet(natalPlanet, named(natalPlanet)),
          natal: name(natalPlanet),
          anAspect: copy.anAspect(aspect, named(aspect)),
          orb,
          intensity: name(section.intensity).toLocaleLowerCase(language),
          transitWhy: whyItMatters("transit", language, forSelf),
          points: [
            point(transitPlanet, name(transitPlanet), copy.roles.today),
            point(natalPlanet, name(natalPlanet), copy.roles.natal),
            point(aspect, name(aspect), copy.roles.aspect),
            `${link("orb", copy.orbPoint(orb))}. ${define("orb", language, forSelf)}`,
          ],
        },
        forSelf
      );
    }
    case "natalPositions":
      return copy.natalPositions(forSelf, section.hasTransits);
    case "wheel":
      return copy.wheel(section.hasHouses, forSelf);
    case "planet": {
      const { planet, sign, house } = section;
      return copy.planet(
        {
          thePlanet: copy.thePlanet(planet, named(planet)),
          sign: named(sign),
          house: house ? houseLink(house) : undefined,
          planetWhy: whyItMatters(planet, language, forSelf),
          points: [
            point(planet, name(planet), copy.roles.planet),
            point(sign, name(sign), copy.roles.sign),
            ...(house ? [point(houseTerm(house), copy.houseName(house), copy.roles.house)] : []),
            ...(section.retrograde ? [point("retrograde", `${entryName("retrograde")} (℞)`)] : []),
          ],
        },
        forSelf
      );
    }
    case "nodes": {
      const { north, south } = section;
      const nodeTerm: GlossaryTerm = section.nodeType === "true" ? "true node" : "mean node";
      return copy.nodes(
        {
          northSign: named(north.sign),
          southSign: named(south.sign),
          northHouse: north.house ? houseLink(north.house) : undefined,
          southHouse: south.house ? houseLink(south.house) : undefined,
          nodesWhy: whyItMatters("lunar nodes", language, forSelf),
          points: [point("lunar nodes", entryName("lunar nodes")), point(nodeTerm, entryName(nodeTerm))],
        },
        forSelf
      );
    }
    case "angles": {
      const { ascendant, midheaven } = section;
      return copy.angles(
        {
          ascendant: named(ascendant),
          midheaven: named(midheaven),
          points: [
            point("ascendant", entryName("ascendant")),
            `${copy.rising(named(ascendant))}. ${define(ascendant, language, forSelf)}`,
            point("midheaven", entryName("midheaven")),
            `${copy.midheavenIn(named(midheaven))}. ${define(midheaven, language, forSelf)}`,
          ],
        },
        forSelf
      );
    }
    case "houses":
      return copy.houses(
        {
          system: translations[language].chart.houseSystems[section.system].label,
          houseWhy: whyItMatters("house", language, forSelf),
        },
        forSelf
      );
    case "aspects":
      return copy.aspects(
        section.count,
        [...ASPECT_TYPES.map((aspect) => point(aspect, name(aspect))), point("orb", entryName("orb"))],
        forSelf
      );
  }
}

/** Whether the section's text depends on a missing birth time. */
const isApproximate = (section: ExplainSection) => "approximate" in section && section.approximate;

/** The static explanation for a section, in the reader's language and wording. */
export function explain(section: ExplainSection, options: ExplainOptions): Explanation {
  const text = texts(section, options);
  return {
    what: parseRichText(text.what),
    how: parseRichText(text.how),
    points: (text.points ?? []).map(parseRichText),
    why: parseRichText(text.why),
    approximate: isApproximate(section)
      ? parseRichText(
          explainCopy[options.language].approximate(
            whyItMatters("Moon", options.language, options.forSelf),
            GLOSSARY["birth time accuracy"][options.language].where
          )
        )
      : undefined,
  };
}
