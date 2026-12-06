/**
 * Static "Explain this" content for each section of a reading (#23): what the section is, how to read
 * it and why it matters, for readers new to astrology. Per-item text (a planet, a transit) is put
 * together from the data, the glossary's definitions (lib/glossary.ts, the single source of terms) and
 * the framing in lib/explain-copy.ts, so no definition is written twice.
 */
import { GLOSSARY, define, type GlossaryTerm, type HouseTerm } from "@/lib/glossary";
import { explainCopy, type ExplanationText } from "@/lib/explain-copy";
import type { Language } from "@/lib/language";
import { ordinal } from "@/lib/natal/interpretations";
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
  | { kind: "natalPositions"; approximate: boolean }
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

/** "the [Sun](Sun)", "[Mars](Mars)", "la [Luna](Moon)": the Sun and Moon take an article. */
function thePlanet(planet: Planet, language: Language): string {
  const name = link(planet, names[language](planet));
  if (planet !== "Sun" && planet !== "Moon") return name;
  if (language === "en") return `the ${name}`;
  return `${planet === "Sun" ? "el" : "la"} ${name}`;
}

/** "a [square](square)", "an [opposition](opposition)", "una [cuadratura](square)". */
function anAspect(aspect: AspectType, language: Language): string {
  const name = link(aspect, names[language](aspect));
  if (language === "en") return `${aspect === "opposition" ? "an" : "a"} ${name}`;
  return `${aspect === "trine" || aspect === "sextile" ? "un" : "una"} ${name}`;
}

const houseTerm = (house: number) => `house-${house}` as HouseTerm;

/** "[7th house](house-7)", "[casa 7.ª](house-7)". */
function houseLink(house: number, language: Language): string {
  const label = language === "es" ? `casa ${ordinal(house, language)}` : `${ordinal(house, language)} house`;
  return link(houseTerm(house), label);
}

/** One layer of an item: "[Mars](Mars) (the planet). Associated with energy…". */
function point(term: GlossaryTerm, name: string, role: string, language: Language): string {
  return `${link(term, capitalize(name))} (${role}). ${define(term, language)}`;
}

function texts(section: ExplainSection, { language, forSelf }: ExplainOptions): ExplanationText {
  const copy = explainCopy[language];
  const name = names[language];
  switch (section.kind) {
    case "transit": {
      const { transitPlanet, natalPlanet, aspect } = section;
      return copy.transit({
        theTransit: thePlanet(transitPlanet, language),
        theNatal: thePlanet(natalPlanet, language),
        natal: name(natalPlanet),
        anAspect: anAspect(aspect, language),
        orb: section.orb.toLocaleString(language === "es" ? "es" : "en-US"),
        intensity: name(section.intensity).toLocaleLowerCase(language),
        points: [
          point(transitPlanet, name(transitPlanet), copy.roles.today, language),
          point(natalPlanet, name(natalPlanet), copy.roles.natal, language),
          point(aspect, name(aspect), copy.roles.aspect, language),
        ],
      }, forSelf);
    }
    case "natalPositions":
      return copy.natalPositions(forSelf);
    case "wheel":
      return copy.wheel(section.hasHouses, forSelf);
    case "planet": {
      const { planet, sign, house } = section;
      return copy.planet({
        thePlanet: thePlanet(planet, language),
        sign: link(sign, name(sign)),
        house: house ? houseLink(house, language) : undefined,
        planetWhy: GLOSSARY[planet][language].why,
        points: [
          point(planet, name(planet), copy.roles.planet, language),
          point(sign, name(sign), copy.roles.sign, language),
          ...(house ? [point(houseTerm(house), GLOSSARY[houseTerm(house)][language].name, copy.roles.house, language)] : []),
          ...(section.retrograde ? [`${link("retrograde", capitalize(name("retrograde")))} (℞). ${define("retrograde", language)}`] : []),
        ],
      }, forSelf);
    }
    case "nodes": {
      const { north, south } = section;
      const nodeTerm: GlossaryTerm = section.nodeType === "true" ? "true node" : "mean node";
      return copy.nodes({
        northSign: link(north.sign, name(north.sign)),
        southSign: link(south.sign, name(south.sign)),
        northHouse: north.house ? houseLink(north.house, language) : undefined,
        southHouse: south.house ? houseLink(south.house, language) : undefined,
        nodeType: link(nodeTerm, name(nodeTerm)),
      }, forSelf);
    }
    case "angles": {
      const { ascendant, midheaven } = section;
      return copy.angles({
        ascendant: link(ascendant, name(ascendant)),
        midheaven: link(midheaven, name(midheaven)),
        points: [
          `${copy.rising(link(ascendant, name(ascendant)))}. ${define(ascendant, language)}`,
          `${copy.midheavenIn(link(midheaven, name(midheaven)))}. ${define(midheaven, language)}`,
        ],
      }, forSelf);
    }
    case "houses":
      return copy.houses(translations[language].chart.houseSystems[section.system].label, forSelf);
    case "aspects":
      return copy.aspects(section.count, forSelf);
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
    approximate: isApproximate(section) ? parseRichText(explainCopy[options.language].approximate(options.forSelf)) : undefined,
  };
}
