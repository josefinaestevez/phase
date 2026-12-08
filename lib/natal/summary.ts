/**
 * Optional plain-language summary of a natal chart, generated with Gemini.
 * Same guardrails as lib/summary.ts: the prompt is built only from
 * server-computed chart values (no client text), the output is validated with
 * the shared summary schema, and generateJson owns the single retry and the
 * instance-wide call caps.
 */
import { generateJson, geminiDeadline } from "@/lib/gemini";
import { summaryLanguageInstruction, wordingInstruction, type Language } from "@/lib/language";
import { summaryResponseSchema, type SummaryResponse } from "@/lib/schemas";
import type { ChartView, TransitRequest } from "@/types";
import { toZodiacDegree } from "./format";

const MAX_ASPECTS = 8;

/** A birth chart never changes, so its summary can be kept for a day. */
export const NATAL_SUMMARY_CACHE_TTL_MS = 24 * 3_600_000;

export const NATAL_SYSTEM_PROMPT = `You are a reflective writing assistant that uses a birth chart as a framework for self-inquiry, writing for someone with no astrology knowledge.

Your role is NOT to predict the future, make supernatural claims, or tell the reader who they are. Instead, you offer the chart's symbolism as possibilities the reader can recognise in themselves or set aside.

Rules:
- Do not predict the future.
- Do not make deterministic claims about personality or fate.
- Do not make supernatural, psychic, or mystical claims as facts.
- Keep the tone warm, grounded, and emotionally intelligent.
- Avoid vague spiritual clichés and flattery.
- Be insightful, but humble. Present interpretations as possibilities, not certainties.
- Write in plain everyday language. Never use astrology jargon: no planet names, sign names, house numbers, aspect names, degrees, "natal", "rising", "ascendant" or "orb".

Blend the placements into one coherent picture of tendencies and inner tensions rather than listing them. Give tighter aspects (smaller orb) more weight.

You must respond with valid JSON only, matching this exact structure:
{
  "headline": string,
  "summary": string,
  "themes": string[],
  "gentle_suggestion": string
}

Field guidance:
- "headline": a short, plain phrase (under 8 words) capturing the chart's overall tone
- "summary": 4-5 short sentences describing tendencies the reader may recognise
- "themes": 2-3 themes of 1-3 words each, e.g. "steady loyalty"
- "gentle_suggestion": one practical, low-pressure sentence the reader could reflect on or try

Return JSON only — no markdown, no code fences, no explanation.`;

/**
 * Cache key: the inputs the chart is computed from (the place name is only a
 * label; the timezone is derived from the coordinates) plus the house system
 * actually used and the node type, which change the prompt. Keying on the
 * system used (not the one requested) lets charts without houses, and
 * Placidus/Koch charts that fell back to Whole Sign, share entries.
 */
export function natalSummaryCacheKey(
  input: TransitRequest,
  view: ChartView,
  language: Language = "en",
  forSelf = true
): string {
  const coordinate = (value: number | undefined) => (value == null ? "" : value.toFixed(4));
  return [
    "natal",
    language,
    forSelf ? "self" : "other",
    input.birthDate,
    input.birthTime ?? "",
    coordinate(input.lat),
    coordinate(input.lon),
    view.houses?.system ?? "none",
    view.nodeType,
  ].join("|");
}

/**
 * The chart's facts as prompt lines, from the computed chart only, as shown with the reader's
 * settings. Shared with the "Explain this" paragraphs (lib/explain-ai.ts).
 */
export function natalChartFacts(chart: ChartView): { placements: string; aspects: string } {
  const planets = chart.planets
    .map((p) => {
      const { sign } = toZodiacDegree(p.longitude);
      const house = p.house ? `, house ${p.house}` : "";
      const retrograde = p.retrograde ? ", retrograde" : "";
      return `- ${p.planet} in ${sign}${house}${retrograde}`;
    })
    .join("\n");

  const angles = chart.angles
    ? `\n\nAscendant in ${toZodiacDegree(chart.angles.ascendant).sign}, Midheaven in ${toZodiacDegree(chart.angles.midheaven).sign}.`
    : chart.birthTimeKnown
      ? "\n\nBirthplace timezone unknown: no ascendant or houses."
      : "\n\nBirth time unknown: no ascendant or houses; the Moon's sign may be uncertain.";

  const nodes = [chart.nodes.north, chart.nodes.south]
    .map(
      ({ node, longitude, house }) =>
        `- ${chart.nodeType === "mean" ? "Mean" : "True"} ${node} in ${toZodiacDegree(longitude).sign}${house ? `, house ${house}` : ""}`
    )
    .join("\n");
  const houseSystem = chart.houses ? `\nHouse system: ${chart.houses.system}.` : "";

  const aspects = chart.aspects
    .slice(0, MAX_ASPECTS)
    .map(({ planetA, planetB, aspect }) => `- ${planetA} ${aspect.type} ${planetB} (orb ${aspect.orb}°)`)
    .join("\n");

  return { placements: `${planets}\n${nodes}${angles}${houseSystem}`, aspects: aspects || "- none" };
}

/** Builds the prompt from the computed chart only, as shown with the reader's settings. */
export function buildNatalSummaryPrompt(chart: ChartView, forSelf = true): string {
  const { placements, aspects } = natalChartFacts(chart);
  return (
    `${forSelf ? "The reader's" : "This person's"} birth chart.\n\nPlacements:\n${placements}` +
    `\n\nTightest aspects between planets:\n${aspects}` +
    `\n\nPlease write the summary of their chart.`
  );
}

export async function generateNatalSummary(
  chart: ChartView,
  deadline = geminiDeadline(),
  language: Language = "en",
  forSelf = true
): Promise<SummaryResponse> {
  return generateJson({
    prompt: buildNatalSummaryPrompt(chart, forSelf),
    systemInstruction: `${NATAL_SYSTEM_PROMPT}\n\n${wordingInstruction(forSelf)}\n\n${summaryLanguageInstruction[language]}`,
    temperature: 0.8,
    schema: summaryResponseSchema,
    deadline,
  });
}
