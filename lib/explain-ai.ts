/**
 * The personalised "Explain this" paragraph (#23, part 2): what one section of a reading may mean for
 * the person it was made for, generated with Gemini when the reader first opens it. Same guardrails
 * as the summaries (lib/summary.ts, lib/natal/summary.ts): the prompt holds only server-computed facts
 * plus the section's static explanation (built from the glossary), the output is validated, and
 * generateJson owns the single retry and the instance-wide call caps.
 */
import { generateJson, geminiDeadline } from "@/lib/gemini";
import { explain, plainText, type ExplainSection } from "@/lib/explain";
import { chartSection, natalPositionsSection, transitSection } from "@/lib/explain-sections";
import { sectionKey, type ExplainTarget } from "@/lib/explanations";
import { summaryLanguageInstruction, type Language } from "@/lib/language";
import { toZodiacDegree } from "@/lib/natal/format";
import { NATAL_SUMMARY_CACHE_TTL_MS, natalChartFacts } from "@/lib/natal/summary";
import { explanationResponseSchema, type ExplanationResponse } from "@/lib/schemas";
import { summaryCacheTtlMs } from "@/lib/summary";
import type { ChartView, Transit, TransitRequest, TransitResult } from "@/types";

const MAX_LISTED = 8;

export const EXPLAIN_SYSTEM_PROMPT = `You write one short paragraph for a reader with no astrology knowledge, saying what one part of an astrology reading may mean for the person it was made for. The reader has just read a general explanation of this part (given below, built from a glossary); your paragraph adds what it may mean for this person, using only the chart facts given.

Your role is NOT to predict the future, make supernatural claims, or tell anyone who they are. You offer the symbolism as possibilities the reader can recognise or set aside.

Rules:
- Use only the facts given. Never mention a planet, sign, house, aspect, angle or placement that is not listed in the facts.
- Base every meaning on the general explanation given; do not bring in other meanings.
- Do not predict the future or make deterministic claims about personality or fate.
- Present interpretations as possibilities ("may", "could"), not certainties.
- Keep the tone warm, grounded and humble. Avoid spiritual clichés and flattery.
- Write in plain everyday language. You may name the planets, signs and houses in the facts, since the explanation defines them, but say what they mean rather than leaning on jargon.
- 2-3 short sentences, under 70 words. Do not repeat the general explanation.

You must respond with valid JSON only, matching this exact structure:
{
  "paragraph": string
}

Return JSON only — no markdown, no code fences, no explanation.`;

/** Whose details these are, so the paragraph is worded like the rest of the page (lib/readings/wording.ts). */
export const wordingInstruction = (forSelf: boolean) =>
  forSelf
    ? 'These are the reader\'s own details: address them as "you" (in Spanish, "tú").'
    : 'These are someone else\'s details, not the reader\'s: refer to "this person" (in Spanish, "esta persona") and never address the reader as "you".';

/** Where a section's data comes from: today's transits, or the birth chart with the reader's settings. */
export type ExplainSource =
  { kind: "transits"; result: TransitResult; birthTimeKnown: boolean } | { kind: "chart"; chart: ChartView };

export interface ResolvedExplanation {
  section: ExplainSection;
  /** Prompt lines with the facts the paragraph may use. */
  facts: string;
}

const transitLine = ({ transitPlanet, aspect, natalPlanet, intensity }: Transit) =>
  `- Today's ${transitPlanet} ${aspect.type} natal ${natalPlanet} (orb ${aspect.orb}°, ${intensity})`;

const BIRTH_TIME_UNKNOWN =
  "Birth time unknown: the Moon's sign may be uncertain, and there are no houses or ascendant.";

/**
 * The section named by `target` and the facts about it, both computed from `source`; undefined
 * when the reading has no such section (e.g. a transit that is no longer active).
 */
export function resolveExplanation(target: ExplainTarget, source: ExplainSource): ResolvedExplanation | undefined {
  if (source.kind === "transits") {
    const { result, birthTimeKnown } = source;
    const timeNote = birthTimeKnown ? "" : `\n${BIRTH_TIME_UNKNOWN}`;
    if (target.kind === "transit") {
      const transit = result.transits.find(({ id }) => id === target.id);
      if (!transit) return undefined;
      return {
        section: transitSection(transit, birthTimeKnown),
        facts:
          `${transitLine(transit)}\n- Today's ${transit.transitPlanet} is in ${transit.transitPosition.sign}; ` +
          `natal ${transit.natalPlanet} is in ${transit.natalPosition.sign}.${timeNote}`,
      };
    }
    if (target.kind === "natalPositions") {
      const positions = result.natalPositions.map(({ planet, sign }) => `- Natal ${planet} in ${sign}`).join("\n");
      const transits = result.transits.slice(0, MAX_LISTED).map(transitLine).join("\n") || "- none";
      return {
        section: natalPositionsSection(result.transits, result.natalPositions, birthTimeKnown),
        facts: `Natal positions:\n${positions}\n\nToday's strongest transits to them:\n${transits}${timeNote}`,
      };
    }
    return undefined;
  }

  const { chart } = source;
  const section = chartSection(chart, target);
  if (!section) return undefined;
  return { section, facts: chartFacts(chart, target) };
}

function chartFacts(chart: ChartView, target: ExplainTarget): string {
  const sign = (longitude: number) => toZodiacDegree(longitude).sign;
  const house = (n?: number) => (n ? `, house ${n}` : "");
  const contacts = chart.nodes.contacts.map(
    ({ planet, node, orb }) => `- ${planet} conjunct the ${node} (orb ${orb}°)`
  );
  const timeNote = chart.birthTimeKnown ? "" : `\n${BIRTH_TIME_UNKNOWN}`;
  switch (target.kind) {
    case "planet": {
      const planet = chart.planets.find((p) => p.planet === target.planet)!;
      const aspects = chart.aspects
        .filter(({ planetA, planetB }) => planetA === planet.planet || planetB === planet.planet)
        .slice(0, MAX_LISTED)
        .map(({ planetA, planetB, aspect }) => `- ${planetA} ${aspect.type} ${planetB} (orb ${aspect.orb}°)`);
      const touching = chart.nodes.contacts
        .filter((c) => c.planet === planet.planet)
        .map(({ planet: p, node, orb }) => `- ${p} conjunct the ${node} (orb ${orb}°)`);
      return (
        `- ${planet.planet} in ${sign(planet.longitude)}${house(planet.house)}${planet.retrograde ? ", retrograde" : ""}` +
        `\n\nIts aspects:\n${[...aspects, ...touching].join("\n") || "- none"}${timeNote}`
      );
    }
    case "nodes": {
      const { north, south } = chart.nodes;
      const type = chart.nodeType === "mean" ? "Mean" : "True";
      return (
        `- ${type} North Node in ${sign(north.longitude)}${house(north.house)}` +
        `\n- ${type} South Node in ${sign(south.longitude)}${house(south.house)}` +
        `\n\nPlanets touching the nodes:\n${contacts.join("\n") || "- none"}`
      );
    }
    case "angles": {
      const inHouse = (n: number) =>
        chart.planets
          .filter((p) => p.house === n)
          .map((p) => p.planet)
          .join(", ") || "none";
      return (
        `- Ascendant in ${sign(chart.angles!.ascendant)}\n- Midheaven in ${sign(chart.angles!.midheaven)}` +
        `\n- Planets in house 1: ${inHouse(1)}\n- Planets in house 10: ${inHouse(10)}`
      );
    }
    case "houses": {
      const byHouse = Array.from({ length: 12 }, (_, i) => i + 1)
        .map((n) => [n, chart.planets.filter((p) => p.house === n).map((p) => p.planet)] as const)
        .filter(([, planets]) => planets.length > 0)
        .map(([n, planets]) => `- House ${n}: ${planets.join(", ")}`);
      return `House system: ${chart.houses!.system}.\n\nPlanets by house:\n${byHouse.join("\n")}`;
    }
    case "aspects": {
      const aspects = chart.aspects
        .slice(0, MAX_LISTED)
        .map(({ planetA, planetB, aspect }) => `- ${planetA} ${aspect.type} ${planetB} (orb ${aspect.orb}°)`);
      return `Tightest aspects:\n${[...aspects, ...contacts].join("\n") || "- none"}${timeNote}`;
    }
    default: {
      const { placements, aspects } = natalChartFacts(chart);
      return `Placements:\n${placements}\n\nTightest aspects between planets:\n${aspects}`;
    }
  }
}

/** The static explanation the reader has just read, as plain text, to ground the paragraph. */
export function staticExplanationText(section: ExplainSection, language: Language, forSelf: boolean): string {
  const { what, how, points, why, approximate } = explain(section, { language, forSelf });
  return [what, how, ...points, why, ...(approximate ? [approximate] : [])].map(plainText).join("\n");
}

export function buildExplanationPrompt(
  { section, facts }: ResolvedExplanation,
  language: Language,
  forSelf: boolean
): string {
  return (
    `Part of the reading: ${section.kind}.\n\nFacts:\n${facts}` +
    `\n\nThe general explanation the reader has just read:\n${staticExplanationText(section, language, forSelf)}` +
    `\n\nPlease write the paragraph on what this part may mean for this person.`
  );
}

/**
 * Cache key: the birth inputs (the place name is only a label), the language and wording, and the
 * section with its data. Today's sections also key on the UTC day; their orbs move during the day,
 * so the orb is left out, as in summaryCacheKey. Chart sections key on the settings actually used.
 */
export function explanationCacheKey(
  input: TransitRequest,
  target: ExplainTarget,
  { section }: ResolvedExplanation,
  source: ExplainSource,
  { language, forSelf, now }: { language: Language; forSelf: boolean; now: Date }
): string {
  const coordinate = (value: number | undefined) => (value == null ? "" : value.toFixed(4));
  const data = section.kind === "transit" ? { ...section, orb: undefined } : section;
  const scope =
    source.kind === "transits"
      ? now.toISOString().slice(0, 10)
      : `${source.chart.houses?.system ?? "none"}|${source.chart.nodeType}`;
  return [
    "explain",
    language,
    forSelf ? "self" : "other",
    input.birthDate,
    input.birthTime ?? "",
    coordinate(input.lat),
    coordinate(input.lon),
    sectionKey(target),
    scope,
    JSON.stringify(data),
  ].join("|");
}

/** Today's paragraphs last until the end of the UTC day (at most 3 h), the chart's for a day. */
export function explanationCacheTtlMs(source: ExplainSource, now: Date): number {
  return source.kind === "transits" ? summaryCacheTtlMs(now) : NATAL_SUMMARY_CACHE_TTL_MS;
}

export async function generateExplanation(
  resolved: ResolvedExplanation,
  { language, forSelf }: { language: Language; forSelf: boolean },
  deadline = geminiDeadline()
): Promise<ExplanationResponse> {
  return generateJson({
    prompt: buildExplanationPrompt(resolved, language, forSelf),
    systemInstruction: `${EXPLAIN_SYSTEM_PROMPT}\n\n${wordingInstruction(forSelf)}\n\n${summaryLanguageInstruction[language]}`,
    temperature: 0.7,
    schema: explanationResponseSchema,
    deadline,
  });
}
