/**
 * Optional plain-language summary of a solar return, generated with Gemini. Same guardrails as
 * lib/natal/summary.ts: the prompt is built only from server-computed values (no client text), the
 * output is validated with the shared summary schema, and generateJson owns the retry and the caps.
 */
import { generateJson, geminiDeadline } from "@/lib/gemini";
import { summaryLanguageInstruction, wordingInstruction, type Language } from "@/lib/language";
import { natalChartFacts } from "@/lib/natal/summary";
import { summaryResponseSchema, type SummaryResponse } from "@/lib/schemas";
import type { ChartView, TransitRequest } from "@/types";

/** A return never changes, so its summary can be kept for a day. */
export const SOLAR_RETURN_SUMMARY_CACHE_TTL_MS = 24 * 3_600_000;

export const SOLAR_RETURN_SYSTEM_PROMPT = `You are a reflective writing assistant that uses a solar return chart (the chart of the moment each year when the Sun returns to its birth position) as a framework for reflecting on the year that starts on a birthday, writing for someone with no astrology knowledge.

Your role is NOT to predict the future, make supernatural claims, or tell the reader what will happen. Instead, you offer the chart's symbolism as themes the reader can consider for the year ahead, or set aside.

Rules:
- Do not predict events or outcomes.
- Do not make deterministic claims about the year or about fate.
- Do not make supernatural, psychic, or mystical claims as facts.
- Keep the tone warm, grounded, and emotionally intelligent.
- Avoid vague spiritual clichés and flattery.
- Be insightful, but humble. Present interpretations as possibilities, not certainties.
- Write in plain everyday language. Never use astrology jargon: no planet names, sign names, house numbers, aspect names, degrees, "solar return", "natal", "rising", "ascendant" or "orb".

Blend the placements into one coherent picture of the year's emphasis rather than listing them. Give tighter aspects (smaller orb) more weight.

You must respond with valid JSON only, matching this exact structure:
{
  "headline": string,
  "summary": string,
  "themes": string[],
  "gentle_suggestion": string
}

Field guidance:
- "headline": a short, plain phrase (under 8 words) capturing the year's overall tone
- "summary": 4-5 short sentences describing what the year may ask of the reader or invite them to notice
- "themes": 2-3 themes of 1-3 words each, e.g. "slower mornings"
- "gentle_suggestion": one practical, low-pressure sentence the reader could reflect on or try

Return JSON only — no markdown, no code fences, no explanation.`;

/**
 * Cache key: what the return is computed from (the birth details and the place it is cast for, to
 * four decimals; names are only labels), the house system actually used and the node type.
 */
export function solarReturnSummaryCacheKey(
  input: TransitRequest,
  year: number,
  place: { lat: number; lon: number } | null,
  view: ChartView,
  language: Language = "en",
  forSelf = true
): string {
  const coordinate = (value: number | undefined) => (value == null ? "" : value.toFixed(4));
  return [
    "solar-return",
    language,
    forSelf ? "self" : "other",
    input.birthDate,
    input.birthTime ?? "",
    coordinate(input.lat),
    coordinate(input.lon),
    year,
    coordinate(place?.lat),
    coordinate(place?.lon),
    view.houses?.system ?? "none",
    view.nodeType,
  ].join("|");
}

/** Builds the prompt from the computed return chart only, as shown with the reader's settings. */
export function buildSolarReturnSummaryPrompt(chart: ChartView, year: number, forSelf = true): string {
  const { placements, aspects } = natalChartFacts(chart);
  return (
    `${forSelf ? "The reader's" : "This person's"} solar return chart for the year that starts on their birthday in ${year}.` +
    `\n\nPlacements:\n${placements}` +
    `\n\nTightest aspects between planets:\n${aspects}` +
    `\n\nPlease write the summary of this year.`
  );
}

export async function generateSolarReturnSummary(
  chart: ChartView,
  year: number,
  deadline = geminiDeadline(),
  language: Language = "en",
  forSelf = true
): Promise<SummaryResponse> {
  return generateJson({
    prompt: buildSolarReturnSummaryPrompt(chart, year, forSelf),
    systemInstruction: `${SOLAR_RETURN_SYSTEM_PROMPT}\n\n${wordingInstruction(forSelf)}\n\n${summaryLanguageInstruction[language]}`,
    temperature: 0.8,
    schema: summaryResponseSchema,
    deadline,
  });
}
