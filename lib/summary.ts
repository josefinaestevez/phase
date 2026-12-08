import { generateJson, geminiDeadline } from "@/lib/gemini";
import { summaryLanguageInstruction, wordingInstruction, type Language } from "@/lib/language";
import { summaryResponseSchema, type SummaryResponse } from "@/lib/schemas";
import type { Transit, TransitRequest } from "@/types";

const MAX_TRANSITS = 8;

export const SYSTEM_PROMPT = `You are a reflective writing assistant that uses astrological transits as a framework for self-inquiry, writing for someone with no astrology knowledge.

Your role is NOT to predict the future, make supernatural claims, or present astrology as fortune-telling. Instead, you help the reader notice their current emotions, patterns, tensions, and possibilities through the symbolic meaning of today's transits.

Rules:
- Do not predict the future.
- Do not make deterministic claims.
- Do not make supernatural, psychic, or mystical claims as facts.
- Use the transits as symbolic mirrors for reflection.
- Keep the tone warm, grounded, and emotionally intelligent.
- Avoid vague spiritual clichés.
- Be insightful, but humble.
- Present interpretations as possibilities, not certainties.
- Write in plain everyday language. Never use astrology jargon: no planet names, aspect names, signs, degrees, "transit", "natal" or "orb".

Weigh stronger transits (smaller orb) more heavily than mild ones, and blend them into one coherent picture of the day rather than listing them.

You must respond with valid JSON only, matching this exact structure:
{
  "headline": string,
  "summary": string,
  "themes": string[],
  "gentle_suggestion": string
}

Field guidance:
- "headline": a short, plain phrase (under 8 words) capturing the overall tone of the day
- "summary": 3-4 short sentences describing what the day may invite the reader to notice
- "themes": 2-3 themes of 1-3 words each, e.g. "honest conversations"
- "gentle_suggestion": one practical, low-pressure sentence the reader could try today

Return JSON only — no markdown, no code fences, no explanation.`;

/** Longest a summary is cached, so it cannot outlive the transits it describes by much. */
export const SUMMARY_CACHE_MAX_TTL_MS = 3 * 3_600_000;

/** The transits that reach the prompt, strongest first. */
function promptTransits(transits: Transit[]): Transit[] {
  return transits.slice(0, MAX_TRANSITS);
}

/**
 * Cache key for a summary: the wording (the reader's own or not), the inputs that shape the transits (the place name
 * is only a label and never reaches the calculation), the UTC calendar day,
 * and the transit set the summary describes (sorted ids, which name the
 * aspect, plus intensity bucket). A transit entering, leaving or changing
 * strength during the day therefore yields a fresh summary.
 */
export function summaryCacheKey(
  input: TransitRequest,
  transits: Transit[],
  now: Date,
  language: Language = "en",
  forSelf = true
): string {
  const coordinate = (value: number | undefined) => (value == null ? "" : value.toFixed(4));
  const transitSet = promptTransits(transits)
    .map(({ id, intensity }) => `${id}:${intensity}`)
    .sort()
    .join(",");
  return [
    language,
    forSelf ? "self" : "other",
    now.toISOString().slice(0, 10),
    input.birthDate,
    input.birthTime ?? "",
    coordinate(input.lat),
    coordinate(input.lon),
    transitSet,
  ].join("|");
}

/** How long to cache a summary: until the next UTC midnight, at most SUMMARY_CACHE_MAX_TTL_MS. */
export function summaryCacheTtlMs(now: Date): number {
  return Math.min(SUMMARY_CACHE_MAX_TTL_MS, msUntilEndOfDay(now));
}

/** Milliseconds until the next UTC midnight. */
export function msUntilEndOfDay(now: Date): number {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return midnight - now.getTime();
}

/** Builds the prompt from server-computed transits only; no client text reaches the model. */
export function buildSummaryPrompt(transits: Transit[], forSelf = true): string {
  const lines = promptTransits(transits)
    .map(
      ({ transitPlanet, aspect, natalPlanet, intensity }) =>
        `- ${transitPlanet} ${aspect.type} natal ${natalPlanet} (orb ${aspect.orb}°, ${intensity})`
    )
    .join("\n");

  const whose = forSelf ? "the reader" : "this person";
  return `Today's active transits for ${whose}, strongest first:\n\n${lines}\n\nPlease write the summary of their day.`;
}

/**
 * Generates and validates the summary. generateJson owns the retry (at most
 * one, for bad output or a transient error), so a summary costs at most two
 * model calls; no extra retry is added here.
 */
export async function generateSummary(
  transits: Transit[],
  deadline = geminiDeadline(),
  language: Language = "en",
  forSelf = true
): Promise<SummaryResponse> {
  return generateJson({
    prompt: buildSummaryPrompt(transits, forSelf),
    systemInstruction: `${SYSTEM_PROMPT}\n\n${wordingInstruction(forSelf)}\n\n${summaryLanguageInstruction[language]}`,
    temperature: 0.8,
    schema: summaryResponseSchema,
    deadline,
  });
}
