/**
 * Personalised "Explain this" paragraphs (#23, part 2): which section one is for, how the page keeps
 * the ones loaded (per section and language) and how they're saved with a journal reading.
 * Client-safe; the generation itself is in lib/explain-ai.ts.
 */
import { z } from "@/lib/zod";
import type { Language } from "@/lib/language";
import type { Planet, Transit } from "@/types";

const PLANETS = [
  "Sun",
  "Moon",
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
  "Pluto",
] as const satisfies readonly Planet[];

/** Longest paragraph kept: the model is asked for 2-3 sentences, so this only trims a runaway answer. */
export const MAX_EXPLANATION_LENGTH = 700;

/**
 * What a paragraph is about, as the page names it in a request. Only names a section: the server
 * recalculates its data from the birth details, so no client text reaches the prompt.
 */
export const explainTargetSchema = z.union([
  z.object({ kind: z.literal("transit"), id: z.string().regex(/^[A-Za-z-]{1,60}$/) }),
  z.object({ kind: z.literal("planet"), planet: z.enum(PLANETS) }),
  z.object({ kind: z.enum(["natalPositions", "wheel", "nodes", "angles", "houses", "aspects"]) }),
]);

export type ExplainTarget = z.infer<typeof explainTargetSchema>;

/** The request fields besides the birth details (validated by validateTransitRequest) and chart settings. */
export const explainRequestSchema = z.object({
  section: explainTargetSchema,
  language: z.enum(["en", "es"]).default("en"),
  /** The reader's own details ("you") or someone else's (neutral wording). */
  forSelf: z.boolean().default(true),
});

/** Sections shown with today's transits (and saved with them); the rest belong to the birth chart. */
export const isTransitTarget = (target: ExplainTarget) => target.kind === "transit" || target.kind === "natalPositions";

/** A stable name for the section: "transit:Sun-square-Moon", "planet:Venus", "houses". */
export function sectionKey(target: ExplainTarget): string {
  if (target.kind === "transit") return `transit:${target.id}`;
  if (target.kind === "planet") return `planet:${target.planet}`;
  return target.kind;
}

/** Paragraphs loaded on the page or saved with a reading: section key → language → text. */
export type Explanations = Record<string, Partial<Record<Language, string>>>;

const text = z
  .string()
  .trim()
  .min(1)
  .transform((value) => value.slice(0, MAX_EXPLANATION_LENGTH));

/** As saved in a journal reading. At most one entry per transit plus the natal positions. */
export const explanationsSchema = z
  .record(z.string().max(80), z.object({ en: text.optional(), es: text.optional() }))
  .refine((all) => Object.keys(all).length <= 101);

/** `all` with `text` for the section in `language`, keeping the other language's. */
export function withExplanation(all: Explanations, key: string, language: Language, text: string): Explanations {
  return { ...all, [key]: { ...all[key], [language]: text } };
}

/**
 * The paragraph to show for a section: the one in `language`, else (`fallback`, for saved readings,
 * which can't ask for another) the other language's, marked with its language for screen readers.
 */
export function shownExplanation(
  all: Explanations | undefined,
  key: string,
  language: Language,
  fallback = false
): { text: string; language: Language } | undefined {
  const entry = all?.[key];
  if (!entry) return undefined;
  const own = entry[language];
  if (own) return { text: own, language };
  if (!fallback) return undefined;
  const other: Language = language === "en" ? "es" : "en";
  const text = entry[other];
  return text ? { text, language: other } : undefined;
}

/**
 * What a transit reading saves: the paragraphs loaded for its own sections (its transit cards and
 * the natal positions), or undefined when there are none.
 */
export function readingExplanations(all: Explanations, transits: Transit[]): Explanations | undefined {
  const keys = new Set([
    sectionKey({ kind: "natalPositions" }),
    ...transits.map(({ id }) => sectionKey({ kind: "transit", id })),
  ]);
  const kept = Object.entries(all).filter(([key, entry]) => keys.has(key) && (entry.en || entry.es));
  return kept.length > 0 ? Object.fromEntries(kept) : undefined;
}
