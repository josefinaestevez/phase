import { z } from "zod";
import { MAX_EXPLANATION_LENGTH } from "@/lib/explanations";

// Model output is shaped leniently: overlong text is truncated, overlong
// lists are trimmed and optional fields default to empty, so a slightly-off
// response still renders. Only a missing summary fails the parse. Themes are
// deduplicated ignoring case, so the UI can key list items by theme text.
const MAX_TEXT_LENGTH = 1000;
const MAX_THEMES = 3;
const text = z.string().trim().transform((value) => value.slice(0, MAX_TEXT_LENGTH));

export const summaryResponseSchema = z.object({
  headline: text.default(""),
  summary: text.pipe(z.string().min(1)),
  themes: z
    .array(text)
    .default([])
    .transform((themes) => uniqueIgnoringCase(themes.filter(Boolean)).slice(0, MAX_THEMES)),
  gentle_suggestion: text.default(""),
});

function uniqueIgnoringCase(values: string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export type SummaryResponse = z.infer<typeof summaryResponseSchema>;

/** An "Explain this" paragraph (#23): trimmed like the summary fields, cut at MAX_EXPLANATION_LENGTH. */
export const explanationResponseSchema = z.object({
  paragraph: z.string().trim().transform((value) => value.slice(0, MAX_EXPLANATION_LENGTH)).pipe(z.string().min(1)),
});

export type ExplanationResponse = z.infer<typeof explanationResponseSchema>;
