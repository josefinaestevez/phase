/**
 * Optional plain-language summary of a synastry (#21), generated with Gemini. Same guardrails as
 * lib/natal/summary.ts: the prompt is built only from server-computed values (no client text, so
 * not the names the reader typed), the output is validated with the shared summary schema, and
 * generateJson owns the retry and the caps. It describes dynamics to explore, never a verdict or a score.
 */
import { createHash } from "node:crypto";
import { generateJson, geminiDeadline } from "@/lib/gemini";
import { summaryLanguageInstruction, type Language } from "@/lib/language";
import { toZodiacDegree } from "@/lib/natal/format";
import { summaryResponseSchema, type SummaryResponse } from "@/lib/schemas";
import type { KeyContact, SynastryOverlay } from "@/lib/synastry-overlay";
import type { BirthData, ChartView, Planet, SynastryAngleContact } from "@/types";

/** Aspects between the two charts given to the model, tightest first, besides the key contacts. */
const MAX_ASPECTS = 12;

/** Two birth charts never change, so their summary can be kept for a day. */
export const SYNASTRY_SUMMARY_CACHE_TTL_MS = 24 * 3_600_000;

export const SYNASTRY_SYSTEM_PROMPT = `You are a reflective writing assistant that uses synastry (the comparison of two people's birth charts) as a framework for reflecting on the dynamics between two people, writing for someone with no astrology knowledge. The relationship may be a couple, friends, family or colleagues: never assume it is romantic.

Your role is NOT to judge the relationship, predict its future or say whether two people are compatible. Never give a verdict, a score, a percentage or advice to stay or leave. Instead, you offer the charts' symbolism as dynamics the two people could notice and explore, or set aside.

Rules:
- Do not predict events or outcomes, and do not say whether the relationship will work.
- Do not make deterministic claims about either person or about fate.
- Do not make supernatural, psychic, or mystical claims as facts.
- Keep the tone warm, grounded, and emotionally intelligent. Name tensions honestly but kindly, as places to grow rather than flaws.
- Avoid vague spiritual clichés and flattery.
- Be insightful, but humble. Present interpretations as possibilities, not certainties.
- Write in plain everyday language. Never use astrology jargon: no planet names, sign names, house numbers, aspect names, degrees, "synastry", "natal", "rising", "ascendant" or "orb".

Blend the contacts into one coherent picture of how the two may meet, talk, support each other and rub against each other, rather than listing them. Give tighter aspects (smaller orb) more weight, and give contacts marked uncertain little weight.

You must respond with valid JSON only, matching this exact structure:
{
  "headline": string,
  "summary": string,
  "themes": string[],
  "gentle_suggestion": string
}

Field guidance:
- "headline": a short, plain phrase (under 8 words) capturing the connection's overall tone
- "summary": 4-5 short sentences describing dynamics the two may recognise between them
- "themes": 2-3 themes of 1-3 words each, e.g. "different rhythms"
- "gentle_suggestion": one practical, low-pressure sentence about something the two could try or talk about

Return JSON only — no markdown, no code fences, no explanation.`;

/** Whose details these are: the reader and someone else, or two people who may not include the reader. */
export const synastryWordingInstruction = (forSelf: boolean) =>
  forSelf
    ? 'The first person is the reader: address them as "you" (in Spanish, "tú") and refer to the second person as "the other person" (in Spanish, "la otra persona"). Never use names.'
    : 'These may not be the reader\'s own details: refer to "these two people" or "the two of them" (in Spanish, "estas dos personas", "las dos personas") and never address the reader as "you". Never use names.';

/**
 * Cache key: what both charts are computed from (birth date, time and coordinates to four decimals;
 * place names and people's names are only labels), the house system actually used by each chart, the
 * language and the wording (nodes aren't in the prompt). Hashed, so the server's memory holds no one's
 * birth details: the page says nothing is kept.
 */
export function synastryCacheKey(
  a: BirthData,
  b: BirthData,
  overlay: SynastryOverlay,
  language: Language = "en",
  forSelf = true
): string {
  const coordinate = (value: number | undefined) => (value == null ? "" : value.toFixed(4));
  const person = (data: BirthData, view: ChartView) => [
    data.birthDate,
    data.birthTime ?? "",
    coordinate(data.lat),
    coordinate(data.lon),
    view.houses?.system ?? "none",
  ];
  // The prompt's version: a new one (v2 added the angle contacts, #198) doesn't reuse summaries of the old.
  const fields = [
    "synastry",
    "v2",
    language,
    forSelf ? "self" : "other",
    ...person(a, overlay.a),
    ...person(b, overlay.b),
  ];
  return `synastry|${createHash("sha256").update(fields.join("|")).digest("hex")}`;
}

const KEY_PLANETS: Planet[] = ["Sun", "Moon", "Mercury", "Venus", "Mars"];

/** A person's core placements, as prompt lines. */
function personFacts(chart: ChartView): string {
  const planets = chart.planets
    .filter((p) => KEY_PLANETS.includes(p.planet))
    .map((p) => {
      const unsure = p.planet === "Moon" && !chart.birthTimeKnown ? " (uncertain: birth time unknown)" : "";
      return `${p.planet} in ${toZodiacDegree(p.longitude).sign}${unsure}`;
    })
    .join(", ");
  const rising = chart.angles ? `; Ascendant in ${toZodiacDegree(chart.angles.ascendant).sign}` : "";
  return `${planets}${rising}.`;
}

/** Builds the prompt from the computed charts only, as shown with the reader's settings. */
export function buildSynastryPrompt(overlay: SynastryOverlay, forSelf = true): string {
  const uncertain = (planet: Planet, chart: ChartView) => planet === "Moon" && !chart.birthTimeKnown;
  // The key contacts the page shows first, and the tightest aspects overall, then grouped by theme.
  const key = new Set<KeyContact>(overlay.keyContacts);
  const kept = new Set<KeyContact>([...overlay.keyContacts, ...overlay.aspects.slice(0, MAX_ASPECTS)]);
  const themes = overlay.themes
    .map(({ theme, aspects }) => ({ theme, aspects: aspects.filter((aspect) => kept.has(aspect)) }))
    .filter(({ aspects }) => aspects.length > 0)
    .map(({ theme, aspects }) => {
      const lines = aspects.map(
        (contact) =>
          `- first person's ${contact.planetA} ${contact.aspect.type} second person's ${contact.planetB} (orb ${contact.aspect.orb}°)` +
          (uncertain(contact.planetA, overlay.a) || uncertain(contact.planetB, overlay.b) ? " (uncertain)" : "") +
          (key.has(contact) ? " (key contact)" : "")
      );
      return `${theme}:\n${lines.join("\n")}`;
    })
    .join("\n\n");
  const angles = (label: string, from: ChartView, to: ChartView, contacts?: SynastryAngleContact[]) =>
    contacts
      ? `- ${label}: ${
          contacts
            .map(
              (contact) =>
                `${contact.planet} ${contact.aspect.type} ${contact.angle === "ascendant" ? "Ascendant" : "Midheaven"} (orb ${contact.aspect.orb}°)` +
                (uncertain(contact.planet, from) ? " (uncertain)" : "") +
                (key.has(contact) ? " (key contact)" : "")
            )
            .join(", ") || "none"
        }.`
      : `- ${label}: unknown (${to === overlay.a ? "the first" : "the second"} person's chart has no angles without a birth time).`;
  const houses = (label: string, from: ChartView, placed?: { planet: Planet; house: number }[]) =>
    placed
      ? `- ${label}: ${placed.map(({ planet, house }) => `${planet} in house ${house}${uncertain(planet, from) ? " (uncertain)" : ""}`).join(", ")}.`
      : `- ${label}: unknown (that chart has no houses without a birth time and birthplace).`;
  return (
    `${forSelf ? "The reader (first person)" : "The first person"}: ${personFacts(overlay.a)}` +
    `\nThe second person: ${personFacts(overlay.b)}` +
    `\n\nAspects between the two charts, grouped by theme, tightest first; the strongest are marked key contact:\n${themes || "- none"}` +
    `\n\nWhere each person's planets fall in the other's houses:` +
    `\n${houses("First person's planets in the second person's houses", overlay.a, overlay.aInB)}` +
    `\n${houses("Second person's planets in the first person's houses", overlay.b, overlay.bInA)}` +
    `\n\nPlanets on the other person's Ascendant or Midheaven (conjunct, or opposite: on the Descendant or IC):` +
    `\n${angles("First person's planets on the second person's angles", overlay.a, overlay.b, overlay.aOnB)}` +
    `\n${angles("Second person's planets on the first person's angles", overlay.b, overlay.a, overlay.bOnA)}` +
    `\n\nPlease write the summary of the dynamics between these two people.`
  );
}

export async function generateSynastrySummary(
  overlay: SynastryOverlay,
  deadline = geminiDeadline(),
  language: Language = "en",
  forSelf = true
): Promise<SummaryResponse> {
  return generateJson({
    prompt: buildSynastryPrompt(overlay, forSelf),
    systemInstruction: `${SYNASTRY_SYSTEM_PROMPT}\n\n${synastryWordingInstruction(forSelf)}\n\n${summaryLanguageInstruction[language]}`,
    temperature: 0.8,
    schema: summaryResponseSchema,
    deadline,
  });
}
