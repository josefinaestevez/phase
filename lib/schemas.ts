import { z } from "zod";

// Model output is shaped leniently: overlong text is truncated, overlong
// lists are trimmed and optional fields default to empty, so a slightly-off
// response still renders. Only a missing summary fails the parse.
const MAX_TEXT_LENGTH = 1000;
const MAX_THEMES = 3;
const text = z.string().trim().transform((value) => value.slice(0, MAX_TEXT_LENGTH));

export const summaryResponseSchema = z.object({
  headline: text.default(""),
  summary: text.pipe(z.string().min(1)),
  themes: z
    .array(text)
    .default([])
    .transform((themes) => themes.filter(Boolean).slice(0, MAX_THEMES)),
  gentle_suggestion: text.default(""),
});

export type SummaryResponse = z.infer<typeof summaryResponseSchema>;
