export type Language = "en" | "es";

export const LANGUAGE_COOKIE = "phase-language";

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "es";
}

export function summaryLanguage(body: unknown): Language | null {
  const value = body && typeof body === "object" && "language" in body
    ? body.language
    : undefined;
  return value === undefined ? "en" : isLanguage(value) ? value : null;
}

export const summaryLanguageInstruction: Record<Language, string> = {
  en: "Write every JSON value in English. Keep the JSON field names unchanged.",
  es: "Write every JSON value in Spanish. Keep the JSON field names unchanged.",
};
