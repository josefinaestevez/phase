export type Language = "en" | "es";

export const LANGUAGE_COOKIE = "phase-language";

/** How the language cookie is stored, by the language buttons (app/language-action.ts) and proxy.ts. */
export const LANGUAGE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
} as const;

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "es";
}

export function summaryLanguage(body: unknown): Language | null {
  const value = body && typeof body === "object" && "language" in body ? body.language : undefined;
  return value === undefined ? "en" : isLanguage(value) ? value : null;
}

export const summaryLanguageInstruction: Record<Language, string> = {
  en: "Write every JSON value in English. Keep the JSON field names unchanged.",
  es: "Write every JSON value in Spanish from Spain (español de España), never using vos or usted. Keep the JSON field names unchanged.",
};

/** Whose details a summary is for: the reader's own unless the request says otherwise; null if invalid. */
export function summaryForSelf(body: unknown): boolean | null {
  const value = body && typeof body === "object" && "forSelf" in body ? body.forSelf : undefined;
  return value === undefined ? true : typeof value === "boolean" ? value : null;
}

/** Whose details these are, so generated text is worded like the rest of the page (lib/readings/wording.ts). */
export const wordingInstruction = (forSelf: boolean) =>
  forSelf
    ? 'These are the reader\'s own details: address them as "you" (in Spanish, "tú").'
    : 'These are someone else\'s details, not the reader\'s: refer to "this person" (in Spanish, "esta persona") and never address the reader as "you".';

/** The supported language the `Accept-Language` header prefers most, if it names one. */
export function acceptedLanguage(header: string | null | undefined): Language | null {
  const preferred = (header ?? "")
    .split(",")
    .map((entry) => {
      const [tag, ...params] = entry
        .toLowerCase()
        .split(";")
        .map((part) => part.trim());
      const weight = params.find((param) => /^q\s*=/.test(param));
      return {
        language: tag.split("-")[0],
        quality: weight === undefined ? 1 : Number(weight.replace(/^q\s*=/, "").trim()),
      };
    })
    .filter(({ quality }) => quality > 0 && quality <= 1)
    .sort((a, b) => b.quality - a.quality)
    .find(({ language }) => isLanguage(language))?.language;
  return isLanguage(preferred) ? preferred : null;
}
