/**
 * Optional plain-language summary of a solar return, generated with Gemini. Same guardrails as
 * lib/natal/summary.ts: the prompt is built only from server-computed values (no client text), the
 * output is validated with the shared summary schema, and generateJson owns the retry and the caps.
 */
import { generateJson, geminiDeadline } from "@/lib/gemini";
import { summaryLanguageInstruction, wordingInstruction, type Language } from "@/lib/language";
import { natalChartFacts } from "@/lib/natal/summary";
import { summaryResponseSchema, type SummaryResponse } from "@/lib/schemas";
import type { ReturnOverlay } from "@/lib/solar-return-overlay";
import type { ChartView, TransitRequest } from "@/types";

/** Aspects between the return and the birth chart given to the model, tightest first. */
const MAX_CROSS_ASPECTS = 8;

/** A return never changes, so its summary can be kept for a day. */
export const SOLAR_RETURN_SUMMARY_CACHE_TTL_MS = 24 * 3_600_000;

export const SOLAR_RETURN_SYSTEM_PROMPT = `You are a reflective writing assistant that uses a solar return chart (the chart of the moment each year when the Sun returns to its birth position) as a framework for reflecting on the year that starts on a birthday, read against the person's birth chart, writing for someone with no astrology knowledge.

Your role is NOT to predict the future, make supernatural claims, or tell the reader what will happen. Instead, you offer the chart's symbolism as themes the reader can consider for the year ahead, or set aside.

Rules:
- Do not predict events or outcomes.
- Do not make deterministic claims about the year or about fate.
- Do not make supernatural, psychic, or mystical claims as facts.
- Keep the tone warm, grounded, and emotionally intelligent.
- Avoid vague spiritual clichés and flattery.
- Be insightful, but humble. Present interpretations as possibilities, not certainties.
- Write in plain everyday language. Never use astrology jargon: no planet names, sign names, house numbers, aspect names, degrees, "solar return", "natal", "rising", "ascendant" or "orb".

Blend the placements into one coherent picture of the year's emphasis rather than listing them. The year's chart is read in light of the birth chart: give most weight to the year's focus, to where the year's rising point and planets fall among the birth chart's areas of life, and to the tightest aspects between the two charts. Give tighter aspects (smaller orb) more weight.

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

/** How the return compares with the birth chart, as prompt lines (see lib/solar-return-overlay.ts). */
export function comparisonFacts(overlay: ReturnOverlay): string {
  const lines: string[] = [];
  // Without a birth time the return moment is off by up to half a day: its houses and both Moons are unsure.
  const timed = overlay.natal.birthTimeKnown;
  const unsure = " (uncertain: birth time unknown, give it little weight)";
  if (overlay.focusHouse) {
    lines.push(
      `- The year's focus: the Sun in house ${overlay.focusHouse} of the solar return chart${timed ? "" : unsure}.`
    );
  }
  if (overlay.anglesInNatal) {
    const { ascendant, midheaven } = overlay.anglesInNatal;
    lines.push(
      `- The solar return Ascendant falls in house ${ascendant} of the birth chart, its Midheaven in house ${midheaven}.`
    );
  }
  if (overlay.natal.houses?.fallback) {
    lines.push(
      `- Birth chart houses: whole sign, since ${overlay.natal.houses.requested} can't be calculated this close to the poles.`
    );
  }
  if (overlay.planetsInNatal) {
    lines.push(
      `- Solar return planets in the birth chart's houses: ${overlay.planetsInNatal.map(({ planet, house }) => `${planet} in house ${house}`).join(", ")}.`
    );
  } else {
    lines.push("- The birth chart has no houses (birth time or birthplace timezone unknown).");
  }
  const aspects = overlay.aspects
    .slice(0, MAX_CROSS_ASPECTS)
    .map(
      ({ returnPlanet, natalPlanet, aspect }) =>
        `- solar return ${returnPlanet} ${aspect.type} birth ${natalPlanet} (orb ${aspect.orb}°)` +
        (!timed && (returnPlanet === "Moon" || natalPlanet === "Moon") ? unsure : "")
    );
  return `${lines.join("\n")}\n\nTightest aspects from the solar return planets to the birth chart planets:\n${aspects.join("\n") || "- none"}`;
}

/**
 * Builds the prompt from the computed return chart only, as shown with the reader's settings, and
 * from its comparison with the birth chart when given.
 */
export function buildSolarReturnSummaryPrompt(
  chart: ChartView,
  year: number,
  forSelf = true,
  overlay?: ReturnOverlay
): string {
  const { placements, aspects } = natalChartFacts(chart);
  return (
    `${forSelf ? "The reader's" : "This person's"} solar return chart for the year that starts on their birthday in ${year}.` +
    `\n\nPlacements:\n${placements}` +
    `\n\nTightest aspects between planets:\n${aspects}` +
    (overlay ? `\n\nAgainst the birth chart:\n${comparisonFacts(overlay)}` : "") +
    `\n\nPlease write the summary of this year.`
  );
}

export async function generateSolarReturnSummary(
  chart: ChartView,
  year: number,
  deadline = geminiDeadline(),
  language: Language = "en",
  forSelf = true,
  overlay?: ReturnOverlay
): Promise<SummaryResponse> {
  return generateJson({
    prompt: buildSolarReturnSummaryPrompt(chart, year, forSelf, overlay),
    systemInstruction: `${SOLAR_RETURN_SYSTEM_PROMPT}\n\n${wordingInstruction(forSelf)}\n\n${summaryLanguageInstruction[language]}`,
    temperature: 0.8,
    schema: summaryResponseSchema,
    deadline,
  });
}
